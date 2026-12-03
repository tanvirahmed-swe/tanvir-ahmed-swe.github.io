/* =====================================================================
   Admin panel — Lunar Logbook
   Login, posts and photos are handled by Supabase (see supabase/setup.sql).
   No password is stored in this code: Supabase checks it on its servers,
   and database rules only let the admin account write.
   ===================================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cfg = window.SITE_CONFIG || {};
  const BUCKET = cfg.photoBucket || 'blog-photos';
  const MAX_PHOTOS = 8;
  const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
  const VIEWS = ['loadingView', 'setupView', 'loginView', 'resetView', 'dashView'];
  const show = v => VIEWS.forEach(id => { $(id).hidden = id !== v; });

  const url = String(cfg.supabaseUrl || '').trim().replace(/\/+$/, '');
  const key = String(cfg.supabaseAnonKey || '').trim();
  if (!url.startsWith('https://') || key.length < 20 || !window.supabase) { show('setupView'); return; }

  const sb = window.supabase.createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  let posts = [];
  let editing = null;          // post being edited
  let draft = [];              // photos: {path, preview} existing | {file, preview} new
  let dirty = false;
  let saving = false;
  let signedInAs = null;
  let recovering = false;

  /* ---------------- small UI helpers ---------------- */
  let toastTimer;
  function toast(msg, kind = 'ok') {
    const t = $('toast');
    t.textContent = msg; t.className = 'toast show ' + kind;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, 3800);
  }
  function setMsg(id, msg, kind = '') { const el = $(id); el.textContent = msg; el.className = 'msg ' + kind; }
  const publicUrl = path => sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const isRls = e => e && (e.code === '42501' || /row-level security|violates|unauthorized|not allowed/i.test(e.message || ''));

  /* ---------------- auth ---------------- */
  sb.auth.onAuthStateChange((event, session) => {
    // run outside the callback: Supabase advises against awaiting its calls in here
    setTimeout(() => {
      if (event === 'PASSWORD_RECOVERY') { recovering = true; show('resetView'); return; }
      if (recovering) return;
      if (session && session.user) enterDash(session.user);
      else enterLogin();
    }, 0);
  });

  function enterLogin() {
    signedInAs = null;
    $('signOutBtn').hidden = true;
    show('loginView');
  }

  async function enterDash(user) {
    if (signedInAs === user.id) return;
    signedInAs = user.id;
    $('signOutBtn').hidden = false;
    $('whoami').textContent = 'Signed in as ' + (user.email || 'admin');
    show('dashView');
    resetEditor();
    await loadPosts();
  }

  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('loginEmail').value.trim(), password = $('loginPassword').value;
    if (!email || !password) return setMsg('loginMsg', 'Enter your email and password.', 'err');
    $('loginBtn').disabled = true; setMsg('loginMsg', 'Signing in…');
    const { error } = await sb.auth.signInWithPassword({ email, password });
    $('loginBtn').disabled = false;
    if (error) {
      const tooMany = error.status === 429 || /rate|too many/i.test(error.message || '');
      return setMsg('loginMsg', tooMany ? 'Too many attempts. Wait a few minutes and try again.' : 'Wrong email or password.', 'err');
    }
    $('loginPassword').value = '';
    setMsg('loginMsg', '');
  });

  $('pwToggle').addEventListener('click', () => {
    const i = $('loginPassword'); const showIt = i.type === 'password';
    i.type = showIt ? 'text' : 'password';
    $('pwToggle').textContent = showIt ? 'Hide' : 'Show';
    $('pwToggle').setAttribute('aria-label', showIt ? 'Hide password' : 'Show password');
  });

  $('forgotBtn').addEventListener('click', async () => {
    const email = $('loginEmail').value.trim();
    if (!email) return setMsg('loginMsg', 'Type your email above first, then press "Forgot password?".', 'err');
    setMsg('loginMsg', 'Sending reset link…');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    setMsg('loginMsg', error ? 'Could not send the email right now. Try again later.' : 'If that email belongs to the admin account, a reset link is on its way.', error ? 'err' : 'ok');
  });

  $('resetForm').addEventListener('submit', async e => {
    e.preventDefault();
    const pw = $('newPassword').value;
    if (pw.length < 10) return setMsg('resetMsg', 'Use at least 10 characters.', 'err');
    const { data, error } = await sb.auth.updateUser({ password: pw });
    if (error) return setMsg('resetMsg', 'Could not save the password. Open the reset link from your email again.', 'err');
    recovering = false;
    history.replaceState(null, '', location.pathname);
    toast('Password updated.');
    if (data && data.user) enterDash(data.user);
  });

  $('signOutBtn').addEventListener('click', async () => {
    if (dirty && !window.confirm('You have an unsaved log. Sign out anyway?')) return;
    dirty = false;
    await sb.auth.signOut();
    enterLogin();
  });

  /* ---------------- posts list ---------------- */
  async function loadPosts() {
    const { data, error } = await sb.from('posts').select('*')
      .order('date', { ascending: false }).order('created_at', { ascending: false });
    if (error) { toast('Could not load logs. Check that supabase/setup.sql was run.', 'err'); return; }
    posts = Array.isArray(data) ? data : [];
    renderList();
  }

  function renderList() {
    const q = $('search').value.trim().toLowerCase();
    const shown = posts.filter(p => !q || (p.title + ' ' + p.body + ' ' + p.category).toLowerCase().includes(q));
    $('statPosts').textContent = posts.length;
    $('statPhotos').textContent = posts.reduce((n, p) => n + (p.photos || []).length, 0);
    $('listEmpty').hidden = shown.length > 0;
    $('listEmpty').textContent = posts.length ? 'No logs match your search.' : 'No logs yet. Your first one will appear here.';
    $('postList').innerHTML = shown.map(p => {
      const photos = p.photos || [];
      const thumb = photos[0] ? `<img src="${esc(publicUrl(photos[0]))}" alt="" loading="lazy">` : '<span class="thumb-moon" aria-hidden="true"></span>';
      return `<li class="post${editing && editing.id === p.id ? ' editing' : ''}" data-id="${esc(p.id)}">
        <div class="post-thumb">${thumb}</div>
        <div class="post-info">
          <b>${esc(p.title)}</b>
          <span class="mono small muted">${esc(fmtDate(p.date))} · ${esc(p.category)}${photos.length ? ` · ${photos.length} photo${photos.length > 1 ? 's' : ''}` : ''}</span>
        </div>
        <div class="post-actions">
          <button class="btn ghost small" data-act="edit">Edit</button>
          <button class="btn ghost small danger" data-act="delete">Delete</button>
        </div>
      </li>`;
    }).join('');
  }
  $('search').addEventListener('input', renderList);

  $('postList').addEventListener('click', async e => {
    const btn = e.target.closest('button'); if (!btn) return;
    const li = btn.closest('.post'); const post = posts.find(p => p.id === li.dataset.id); if (!post) return;
    if (btn.dataset.act === 'edit') {
      if (dirty && !window.confirm('Discard the log you are writing and edit this one?')) return;
      startEdit(post);
    } else if (btn.dataset.act === 'delete') {
      if (!btn.classList.contains('armed')) {
        btn.classList.add('armed'); btn.textContent = 'Confirm delete';
        setTimeout(() => { btn.classList.remove('armed'); btn.textContent = 'Delete'; }, 4000);
        return;
      }
      btn.disabled = true;
      const { error } = await sb.from('posts').delete().eq('id', post.id);
      if (error) { btn.disabled = false; return toast(isRls(error) ? 'This account is not allowed to delete logs.' : 'Could not delete the log.', 'err'); }
      if ((post.photos || []).length) await sb.storage.from(BUCKET).remove(post.photos);
      if (editing && editing.id === post.id) resetEditor();
      toast('Log deleted.');
      await loadPosts();
    }
  });

  /* ---------------- editor ---------------- */
  function resetEditor() {
    editing = null;
    draft.forEach(d => d.file && URL.revokeObjectURL(d.preview));
    draft = [];
    $('postForm').reset();
    $('pDate').value = today();
    $('editorTitle').textContent = 'New log';
    $('saveBtn').textContent = 'Publish log';
    $('cancelEdit').hidden = true;
    setMsg('postMsg', '');
    dirty = false;
    drawThumbs();
    renderList();
  }

  function startEdit(post) {
    resetEditor();
    editing = post;
    $('pTitle').value = post.title;
    $('pCat').value = post.category;
    $('pDate').value = post.date;
    $('pBody').value = post.body || '';
    draft = (post.photos || []).map(path => ({ path, preview: publicUrl(path) }));
    $('editorTitle').textContent = 'Edit log';
    $('saveBtn').textContent = 'Save changes';
    $('cancelEdit').hidden = false;
    drawThumbs();
    renderList();
    $('postForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('cancelEdit').addEventListener('click', resetEditor);
  ['pTitle', 'pCat', 'pDate', 'pBody'].forEach(id => $(id).addEventListener('input', () => { dirty = true; }));

  function drawThumbs() {
    $('thumbs').innerHTML = draft.map((d, i) => `<div class="thumb">
        <img src="${esc(d.preview)}" alt="">
        ${i === 0 ? '<span class="tag">cover</span>' : `<button type="button" class="mk-cover" data-i="${i}" title="Make cover">★</button>`}
        <button type="button" class="rm" data-i="${i}" aria-label="Remove photo">×</button>
      </div>`).join('');
    $('photoHint').textContent = `${draft.length} / ${MAX_PHOTOS} · the first photo is the cover`;
  }
  $('thumbs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i;
    if (b.classList.contains('rm')) { const [gone] = draft.splice(i, 1); if (gone && gone.file) URL.revokeObjectURL(gone.preview); }
    if (b.classList.contains('mk-cover')) { const [m] = draft.splice(i, 1); draft.unshift(m); }
    dirty = true; drawThumbs();
  });

  function addFiles(list) {
    let skipped = 0;
    for (const f of list) {
      if (!TYPES[f.type] || f.size > 30 * 1024 * 1024) { skipped++; continue; }
      if (draft.length >= MAX_PHOTOS) { skipped++; continue; }
      draft.push({ file: f, preview: URL.createObjectURL(f) });
    }
    if (skipped) toast(`${skipped} file${skipped > 1 ? 's' : ''} skipped (not an image, too large, or over ${MAX_PHOTOS} photos).`, 'err');
    dirty = true; drawThumbs();
  }
  $('pPhotos').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
  const dz = $('dropZone');
  ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => addFiles([...e.dataTransfer.files]));

  async function shrink(file) {
    if (file.type === 'image/gif' || typeof createImageBitmap !== 'function') return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.86));
    } catch { return file; }
  }
  const newPath = type => {
    const d = new Date();
    const rand = Math.random().toString(36).slice(2, 10);
    return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${Date.now()}-${rand}.${TYPES[type] || 'jpg'}`;
  };

  $('postForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (saving) return;
    const title = $('pTitle').value.trim(), body = $('pBody').value.trim(), date = $('pDate').value;
    if (!title) return setMsg('postMsg', 'Give your log a title.', 'err');
    if (!date) return setMsg('postMsg', 'Pick a date.', 'err');
    if (!body && !draft.length) return setMsg('postMsg', 'Write something or add at least one photo.', 'err');

    saving = true; $('saveBtn').disabled = true;
    try {
      const toUpload = draft.filter(d => d.file).length; let n = 0;
      for (const d of draft) {
        if (!d.file) continue;
        n++; setMsg('postMsg', `Uploading photo ${n} of ${toUpload}…`);
        const blob = await shrink(d.file);
        const type = TYPES[blob.type] ? blob.type : 'image/jpeg';
        const path = newPath(type);
        const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
        if (error) throw error;
        URL.revokeObjectURL(d.preview);
        d.path = path; d.file = null; d.preview = publicUrl(path);   // never re-upload on retry
      }
      setMsg('postMsg', 'Saving…');
      const paths = draft.map(d => d.path);
      const row = { title, category: $('pCat').value, date, body, photos: paths, updated_at: new Date().toISOString() };
      const { error } = editing
        ? await sb.from('posts').update(row).eq('id', editing.id)
        : await sb.from('posts').insert(row);
      if (error) throw error;
      if (editing) {
        const removed = (editing.photos || []).filter(p => !paths.includes(p));
        if (removed.length) await sb.storage.from(BUCKET).remove(removed);
      }
      toast(editing ? 'Log updated.' : 'Log published — it is live on your blog.');
      resetEditor();
      await loadPosts();
    } catch (err) {
      setMsg('postMsg', isRls(err) ? 'This account is not allowed to publish. Check the admin email in supabase/setup.sql.'
        : 'Could not save. Check your connection and try again — photos already uploaded will not upload twice.', 'err');
    } finally {
      saving = false; $('saveBtn').disabled = false;
    }
  });

  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();

/* =====================================================================
   Lunar Logbook — blog, articles and photo gallery (Moon theme)

   - Posts from js/posts.js work on any host.
   - On the published claude.ai page, posts are also kept in the page's
     database: the owner gets a "+ New log" editor to write posts and
     upload photos; everyone who can open the page reads them.
   ===================================================================== */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const grid = $('#logGrid'), gallery = $('#moonGallery'), empty = $('#logEmpty');
  const statusEl = $('#logStatus'), newBtn = $('#newLogBtn');
  const reader = $('#logReader'), composer = $('#logComposer');
  if (!grid) return;

  const CATS = ['Blog', 'Article', 'Photo story'];
  const MAX_PHOTOS = 8;
  const state = {
    staticPosts: (window.STATIC_POSTS || []).map(p => normalize(p, 'static')),
    livePosts: [],
    cloudPosts: [],         // from Supabase (written in admin.html)
    cat: 'all',
    view: 'logs',
    db: null, assets: null, owner: false,
    editing: null,          // post being edited
    draftPhotos: [],        // [{assetId}] or [{file, preview}]
  };

  /* ---------------- data helpers ---------------- */
  function normalize(raw, source, id) {
    const d = raw || {};
    const photos = (Array.isArray(d.photos) ? d.photos : []).filter(x => typeof x === 'string' && x);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(d.date)) ? String(d.date) : new Date().toISOString().slice(0, 10);
    return {
      id: String(id || d.id || Math.random().toString(36).slice(2)),
      source,
      title: String(d.title || 'Untitled log').slice(0, 200),
      category: CATS.includes(d.category) ? d.category : 'Blog',
      date,
      body: String(d.body || ''),
      photoIds: source === 'live' ? photos : [],
      photos: photos.map(p => (source === 'live' ? '/_blob/' + encodeURIComponent(p) : source === 'cloud' ? cloudPhotoUrl(p) : p)),
      createdAt: String(d.createdAt || d.created_at || date),
    };
  }
  const cloudCfg = (() => {
    const c = window.SITE_CONFIG || {};
    const url = String(c.supabaseUrl || '').trim().replace(/\/+$/, '');
    const key = String(c.supabaseAnonKey || '').trim();
    return url.startsWith('https://') && key.length >= 20 ? { url, key, bucket: c.photoBucket || 'blog-photos' } : null;
  })();
  function cloudPhotoUrl(path) {
    if (/^https:\/\//.test(path)) return path;
    return `${cloudCfg.url}/storage/v1/object/public/${encodeURIComponent(cloudCfg.bucket)}/${path.split('/').map(encodeURIComponent).join('/')}`;
  }
  const allPosts = () => [...state.cloudPosts, ...state.livePosts, ...state.staticPosts]
    .sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  const findPost = id => allPosts().find(p => p.id === id);
  const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const readTime = body => Math.max(1, Math.round(body.trim().split(/\s+/).filter(Boolean).length / 200));
  const excerpt = body => { const t = body.replace(/\s+/g, ' ').trim(); return t.length > 170 ? t.slice(0, 167).trimEnd() + '…' : t; };
  const paragraphs = body => body.trim().split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('');

  /* ---------------- moon phase (computed from the post date) ---------------- */
  function moonPhase(dateStr) {
    const t = Date.parse(dateStr + 'T12:00:00Z');
    const ref = Date.UTC(2000, 0, 6, 18, 14);          // a known new moon
    const syn = 29.530588853;
    let p = ((t - ref) / 864e5 / syn) % 1;
    return p < 0 ? p + 1 : p;
  }
  const PHASES = ['New Moon', 'Waxing Crescent', 'First Quarter', 'Waxing Gibbous', 'Full Moon', 'Waning Gibbous', 'Last Quarter', 'Waning Crescent'];
  const phaseName = p => PHASES[Math.floor(p * 8 + 0.5) % 8];
  function phaseSVG(p, cls = '') {
    const k = Math.cos(2 * Math.PI * p);
    const rx = Math.max(0.01, 10 * Math.abs(k)).toFixed(2);
    const waxing = p < 0.5;
    const outer = waxing ? 'A10 10 0 0 1 12 22' : 'A10 10 0 0 0 12 22';
    const sweep = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    const lit = p < 0.015 || p > 0.985 ? '' : `<path d="M12 2 ${outer} A${rx} 10 0 0 ${sweep} 12 2Z" class="lit"/>`;
    return `<svg class="phase ${cls}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" class="dark"/>${lit}</svg>`;
  }

  /* ---------------- rendering ---------------- */
  function card(p) {
    const ph = moonPhase(p.date);
    const cover = p.photos[0]
      ? `<img src="${esc(p.photos[0])}" alt="" loading="lazy">`
      : `<div class="log-cover-art">${phaseSVG(ph, 'big')}<span class="mono">${esc(phaseName(ph))}</span></div>`;
    const count = p.photos.length > 1 ? `<span class="log-count mono">${p.photos.length} photos</span>` : '';
    return `<article class="log-card" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="Read: ${esc(p.title)}">
      <div class="log-cover">${cover}${count}</div>
      <div class="log-body">
        <div class="log-meta mono">${phaseSVG(ph)}<span title="${esc(phaseName(ph))}">${esc(fmtDate(p.date))}</span><span class="log-cat">${esc(p.category)}</span></div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(excerpt(p.body))}</p>
        <span class="log-read mono">Read log · ${readTime(p.body)} min →</span>
      </div>
    </article>`;
  }

  function render() {
    const posts = allPosts().filter(p => state.cat === 'all' || p.category === state.cat);
    grid.innerHTML = posts.map(card).join('');
    const photos = allPosts().flatMap(p => p.photos.map((url, i) => ({ url, i, p })));
    gallery.innerHTML = photos.map(({ url, i, p }) =>
      `<button class="moon-photo" data-id="${esc(p.id)}" data-i="${i}" aria-label="Open photo from ${esc(p.title)}">
         <img src="${esc(url)}" alt="" loading="lazy"><span>${esc(p.title)}</span></button>`).join('');
    const isLogs = state.view === 'logs';
    grid.hidden = !isLogs;
    gallery.hidden = isLogs;
    $('.log-filters').hidden = !isLogs;
    const none = isLogs ? posts.length === 0 : photos.length === 0;
    empty.hidden = !none;
    empty.querySelector('p').textContent = isLogs
      ? 'No logs in this phase yet — new entries are on their way from the Moon.'
      : 'No photos in the Moon Gallery yet.';
  }

  /* ---------------- tabs & filters ---------------- */
  $$('.log-tab').forEach(b => b.addEventListener('click', () => {
    $$('.log-tab').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', x === b); });
    state.view = b.dataset.view; render();
  }));
  $$('.log-filter').forEach(b => b.addEventListener('click', () => {
    $$('.log-filter').forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-selected', x === b); });
    state.cat = b.dataset.cat; render();
  }));
  grid.addEventListener('click', e => { const c = e.target.closest('.log-card'); if (c) openReader(c.dataset.id, 0); });
  grid.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('log-card')) { e.preventDefault(); openReader(e.target.dataset.id, 0); } });
  gallery.addEventListener('click', e => { const b = e.target.closest('.moon-photo'); if (b) openReader(b.dataset.id, +b.dataset.i); });

  /* ---------------- reader ---------------- */
  function openReader(id, photoIndex) {
    const p = findPost(id);
    if (!p) return;
    const ph = moonPhase(p.date);
    const photos = p.photos;
    const main = photos.length
      ? `<figure class="rd-main"><img id="rdMainImg" src="${esc(photos[photoIndex] || photos[0])}" alt=""></figure>
         ${photos.length > 1 ? `<div class="rd-thumbs">${photos.map((u, i) => `<button data-i="${i}" class="${i === photoIndex ? 'on' : ''}" aria-label="Photo ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join('')}</div>` : ''}`
      : `<div class="rd-art">${phaseSVG(ph, 'huge')}</div>`;
    const ownerTools = state.owner && p.source === 'live'
      ? `<div class="rd-tools"><button class="btn-moon" data-act="edit">Edit</button><button class="btn-moon danger" data-act="delete">Delete</button></div>` : '';
    $('.rd-content', reader).innerHTML = `${main}
      <div class="rd-text">
        <div class="log-meta mono">${phaseSVG(ph)}<span>${esc(fmtDate(p.date))} · ${esc(phaseName(ph))}</span><span class="log-cat">${esc(p.category)}</span><span>${readTime(p.body)} min read</span></div>
        <h3 class="rd-title">${esc(p.title)}</h3>
        <div class="rd-body">${paragraphs(p.body)}</div>
        ${ownerTools}
      </div>`;
    $$('.rd-thumbs button', reader).forEach(b => b.addEventListener('click', () => {
      $('#rdMainImg').src = photos[+b.dataset.i];
      $$('.rd-thumbs button', reader).forEach(x => x.classList.toggle('on', x === b));
    }));
    const del = $('[data-act="delete"]', reader);
    if (del) del.addEventListener('click', () => {
      if (!del.classList.contains('armed')) { del.classList.add('armed'); del.textContent = 'Tap again to delete'; return; }
      deletePost(p);
    });
    const ed = $('[data-act="edit"]', reader);
    if (ed) ed.addEventListener('click', () => { reader.close(); openComposer(p); });
    reader.showModal();
    $('.rd-scroll', reader).scrollTop = 0;
  }
  $$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  [reader, composer].forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

  /* ---------------- cloud posts (Supabase, managed in admin.html) ---------------- */
  (async () => {
    if (!cloudCfg) return;
    try {
      const res = await fetch(`${cloudCfg.url}/rest/v1/posts?select=*&order=date.desc,created_at.desc`, {
        headers: { apikey: cloudCfg.key, Authorization: 'Bearer ' + cloudCfg.key },
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows)) return;
      state.cloudPosts = rows.map(r => normalize(r, 'cloud', 'c-' + r.id));
      render();
    } catch { /* offline or blocked: keep showing saved logs */ }
  })();

  /* ---------------- owner: live posts ---------------- */
  function setStatus(msg, kind = '') { statusEl.textContent = msg; statusEl.className = 'log-status mono ' + kind; }

  (async () => {
    if (!window.claude || typeof window.claude.use !== 'function') return; // static hosting
    const [db, user, assets] = await Promise.all(['db', 'user', 'assets'].map(n => window.claude.use(n).catch(() => null)));
    state.db = db; state.assets = assets;
    if (db) {
      let loaded = false;
      const timer = setTimeout(() => { if (!loaded) setStatus('Live logs can’t be reached yet — showing saved logs.'); }, 10000);
      db.collection('posts').orderBy('createdAt', 'desc').onSnapshot(snap => {
        state.livePosts = snap.docs.filter(d => d.exists).map(d => normalize(d.data(), 'live', d.id));
        if (!snap.metadata.fromCache) { loaded = true; clearTimeout(timer); if (!statusEl.classList.contains('err')) setStatus(''); }
        render();
      }, () => { clearTimeout(timer); setStatus('Live logs are unavailable right now — showing saved logs.'); });
    }
    const owner = user ? ((await user.isOwner().catch(() => false)) ?? false) : false;
    state.owner = !!owner;
    if (state.owner && db && assets) newBtn.hidden = false;
  })();

  /* ---------------- composer ---------------- */
  const form = $('#logForm');
  const photoInput = $('#lfPhotos'), photoList = $('#lfPhotoList'), formMsg = $('#lfMsg');

  function openComposer(post = null) {
    state.editing = post;
    form.reset();
    formMsg.textContent = ''; formMsg.className = 'lf-msg mono';
    $('#lfTitle').value = post ? post.title : '';
    $('#lfCat').value = post ? post.category : 'Blog';
    $('#lfDate').value = post ? post.date : new Date().toISOString().slice(0, 10);
    $('#lfBody').value = post ? post.body : '';
    state.draftPhotos = post ? post.photoIds.map(id => ({ assetId: id, preview: '/_blob/' + encodeURIComponent(id) })) : [];
    $('#composerTitle').textContent = post ? 'Edit log' : 'New log entry';
    $('#lfSubmit span').textContent = post ? 'Save changes' : 'Publish to the Moon';
    drawPhotos();
    composer.showModal();
  }
  newBtn.addEventListener('click', () => openComposer());

  function drawPhotos() {
    photoList.innerHTML = state.draftPhotos.map((ph, i) =>
      `<div class="lf-photo">${i === 0 ? '<span class="mono">cover</span>' : ''}<img src="${esc(ph.preview)}" alt="">
        <button type="button" data-i="${i}" aria-label="Remove photo">×</button></div>`).join('');
    $$('button', photoList).forEach(b => b.addEventListener('click', () => {
      const [gone] = state.draftPhotos.splice(+b.dataset.i, 1);
      if (gone && gone.file) URL.revokeObjectURL(gone.preview);
      drawPhotos();
    }));
    $('#lfPhotoHint').textContent = `${state.draftPhotos.length} / ${MAX_PHOTOS} photos · the first one is the cover`;
  }
  photoInput.addEventListener('change', () => {
    const files = [...photoInput.files].filter(f => f.type.startsWith('image/'));
    for (const f of files) {
      if (state.draftPhotos.length >= MAX_PHOTOS) break;
      state.draftPhotos.push({ file: f, preview: URL.createObjectURL(f) });
    }
    photoInput.value = '';
    drawPhotos();
  });

  async function shrink(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || typeof createImageBitmap !== 'function') return file;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.86));
    } catch { return file; }
  }

  let saving = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (saving || !state.db || !state.assets) return;
    const title = $('#lfTitle').value.trim();
    const body = $('#lfBody').value.trim();
    if (!title) { formMsg.textContent = 'Give your log a title.'; formMsg.className = 'lf-msg mono err'; return; }
    if (!body && !state.draftPhotos.length) { formMsg.textContent = 'Write something or add at least one photo.'; formMsg.className = 'lf-msg mono err'; return; }
    saving = true;
    const submit = $('#lfSubmit'); submit.disabled = true;
    try {
      const ids = [];
      const toUpload = state.draftPhotos.filter(p => p.file).length;
      let n = 0;
      for (const ph of state.draftPhotos) {
        if (ph.assetId) { ids.push(ph.assetId); continue; }
        n++;
        formMsg.className = 'lf-msg mono'; formMsg.textContent = `Uploading photo ${n} of ${toUpload}…`;
        const res = await state.assets.upload(await shrink(ph.file));
        ph.assetId = res.id; ph.file = null;   // never upload twice on retry
        ids.push(res.id);
      }
      formMsg.textContent = 'Saving log…';
      const editing = state.editing;
      const ref = editing ? state.db.collection('posts').doc(editing.id) : state.db.collection('posts').doc();
      const now = new Date().toISOString();
      await ref.set({
        title, body, photos: ids,
        category: $('#lfCat').value,
        date: $('#lfDate').value || now.slice(0, 10),
        createdAt: editing ? editing.createdAt : now,
        updatedAt: now,
      });
      // photos removed while editing are deleted from storage
      if (editing) for (const old of editing.photoIds) if (!ids.includes(old)) state.assets.delete(old).catch(() => {});
      composer.close();
      setStatus(editing ? '✔ Log updated.' : '✔ Log published.', 'ok');
      setTimeout(() => setStatus(''), 4000);
    } catch (err) {
      const code = err && err.code;
      formMsg.className = 'lf-msg mono err';
      formMsg.textContent = code === 'quota_exceeded'
        ? 'Storage is full. Delete some old logs or photos, then try again.'
        : 'Could not save this log. Check your connection and try again.';
    } finally {
      saving = false; submit.disabled = false;
    }
  });

  async function deletePost(p) {
    try {
      await state.db.collection('posts').doc(p.id).delete();
      for (const id of p.photoIds) state.assets && state.assets.delete(id).catch(() => {});
      reader.close();
      setStatus('Log deleted.', 'ok');
      setTimeout(() => setStatus(''), 4000);
    } catch {
      setStatus('Could not delete that log. Try again.', 'err');
    }
  }

  render();
})();

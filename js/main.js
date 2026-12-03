/* =====================================================================
   Site interactions: boot loader, starfield, nav, typing, reveals,
   tilt cards, filters, timeline rocket, terminal and contact form.
   ===================================================================== */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const EMAIL = 'tanvir.ahmed.swe@gmail.com';

  /* ---------------- boot loader ---------------- */
  const bootLines = [
    ['Booting Mission Control kernel v2.0.26', 'ok'],
    ['Compiling gravitational lensing shaders', 'ok'],
    ['Generating planetary surfaces (procedural)', 'ok'],
    ['Calibrating firewall shields · AES-256', 'ok'],
    ['Scanning ports for intruders · 0 threats found', 'ok'],
    ['Establishing uplink with Earth', 'ok'],
  ];
  const log = $('#bootLog'), bar = $('#loaderBar'), pct = $('#loaderPct'), loader = $('#loader');
  let bootDone = false, pageLoaded = document.readyState === 'complete';
  const finishBoot = () => {
    if (!bootDone || !pageLoaded) return;
    loader.classList.add('done');
    document.body.classList.remove('loading');
    setTimeout(() => $$('.hero .reveal').forEach((el, i) => setTimeout(() => el.classList.add('in'), i * 120)), 200);
  };
  window.addEventListener('load', () => { pageLoaded = true; finishBoot(); });
  (async () => {
    const stepDelay = reduceMotion ? 40 : 230;
    for (let i = 0; i < bootLines.length; i++) {
      const [txt, st] = bootLines[i];
      const d = document.createElement('div');
      d.innerHTML = `<span class="${st}">[  OK  ]</span> ${txt}`;
      log.appendChild(d);
      const p = Math.round(((i + 1) / bootLines.length) * 100);
      bar.style.width = p + '%';
      pct.textContent = p;
      await new Promise(r => setTimeout(r, stepDelay));
    }
    bootDone = true;
    setTimeout(finishBoot, reduceMotion ? 0 : 250);
  })();
  // safety net: never trap the visitor behind the loader
  setTimeout(() => { bootDone = true; pageLoaded = true; finishBoot(); }, 6000);

  /* ---------------- starfield background ---------------- */
  const sc = $('#stars'), sctx = sc.getContext('2d');
  let stars = [], shooting = [], sw = 0, sh = 0, sdpr = 1;
  const smouse = { x: 0, y: 0, tx: 0, ty: 0 };
  function initStars() {
    sdpr = Math.min(window.devicePixelRatio || 1, 1.5);
    sw = window.innerWidth; sh = window.innerHeight;
    sc.width = sw * sdpr; sc.height = sh * sdpr;
    sctx.setTransform(sdpr, 0, 0, sdpr, 0, 0);
    const count = Math.min(420, Math.round((sw * sh) / 4200));
    const palette = ['255,255,255', '200,220,255', '255,230,200', '180,200,255', '255,210,170'];
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * sw,
      y: Math.random() * sh,
      z: Math.random() * 0.9 + 0.1,
      r: Math.random() * 1.2 + 0.2,
      p: Math.random() * Math.PI * 2,
      c: palette[(Math.random() * palette.length) | 0],
    }));
  }
  function spawnShooting() {
    if (reduceMotion || document.hidden) return;
    shooting.push({ x: Math.random() * sw * 0.8 + sw * 0.1, y: Math.random() * sh * 0.4, vx: -(6 + Math.random() * 6), vy: 3 + Math.random() * 3, life: 1 });
  }
  setInterval(() => { if (Math.random() < 0.6) spawnShooting(); }, 3500);
  let st = 0;
  function drawStars() {
    requestAnimationFrame(drawStars);
    if (document.hidden) return;
    st += 0.016;
    smouse.x += (smouse.tx - smouse.x) * 0.05;
    smouse.y += (smouse.ty - smouse.y) * 0.05;
    sctx.clearRect(0, 0, sw, sh);
    const scrollY = window.scrollY;
    for (const s of stars) {
      const y = ((s.y - scrollY * s.z * 0.15 + smouse.y * s.z * 12) % sh + sh) % sh;
      const x = ((s.x + smouse.x * s.z * 12) % sw + sw) % sw;
      const tw = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(st * (1 + s.z * 2) + s.p);
      sctx.fillStyle = `rgba(${s.c},${(0.35 + s.z * 0.65) * tw})`;
      sctx.beginPath();
      sctx.arc(x, y, s.r * (0.6 + s.z * 0.6), 0, Math.PI * 2);
      sctx.fill();
    }
    for (let i = shooting.length - 1; i >= 0; i--) {
      const m = shooting[i];
      m.x += m.vx; m.y += m.vy; m.life -= 0.012;
      const g = sctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
      g.addColorStop(0, `rgba(255,235,210,${m.life})`);
      g.addColorStop(1, 'rgba(255,160,90,0)');
      sctx.strokeStyle = g; sctx.lineWidth = 1.6;
      sctx.beginPath(); sctx.moveTo(m.x, m.y); sctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14); sctx.stroke();
      if (m.life <= 0 || m.x < -200 || m.y > sh + 200) shooting.splice(i, 1);
    }
  }
  initStars();
  window.addEventListener('resize', initStars);
  requestAnimationFrame(drawStars);

  /* ---------------- custom cursor ---------------- */
  const dot = $('.cursor-dot'), ring = $('.cursor-ring');
  const cur = { x: -100, y: -100, rx: -100, ry: -100 };
  if (finePointer) {
    document.body.classList.add('has-cursor');
    (function moveRing() {
      cur.rx += (cur.x - cur.rx) * 0.18;
      cur.ry += (cur.y - cur.ry) * 0.18;
      ring.style.transform = `translate(${cur.rx}px, ${cur.ry}px)`;
      requestAnimationFrame(moveRing);
    })();
    document.addEventListener('mouseover', e => {
      ring.classList.toggle('hover', !!e.target.closest('a, button, input, textarea, .chips li, .sat b, .project'));
    });
  }
  window.addEventListener('pointermove', e => {
    cur.x = e.clientX; cur.y = e.clientY;
    if (finePointer) dot.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    smouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    smouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  /* ---------------- nav, progress, active section ---------------- */
  const nav = $('#nav'), toggle = $('#navToggle'), links = $('#navLinks');
  const progress = $('.scroll-progress span');
  let lastY = window.scrollY;
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 40);
    nav.classList.toggle('hidden', y > lastY && y > 500 && !links.classList.contains('open'));
    lastY = y;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    updateTimeline();
    heroParallax();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('a', links).forEach(a => a.addEventListener('click', () => {
    links.classList.remove('open'); toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false'); document.body.style.overflow = '';
  }));

  const sections = $$('main section[id]');
  const navMap = new Map($$('a', links).map(a => [a.getAttribute('href').slice(1), a]));
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        navMap.forEach(a => a.classList.remove('active'));
        const a = navMap.get(en.target.id);
        if (a) a.classList.add('active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach(s => sectionObserver.observe(s));

  /* ---------------- typing effect ---------------- */
  const roles = [
    'Software Engineer',
    'Cyber Security Enthusiast',
    'Researcher',
    'Ethical Hacker in training',
    'Explorer of the digital universe',
  ];
  const typed = $('#typed');
  (async function typeLoop() {
    let i = 0;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(1800);
    while (true) {
      const word = roles[i % roles.length];
      for (let c = 1; c <= word.length; c++) { typed.textContent = word.slice(0, c); await wait(reduceMotion ? 0 : 55 + Math.random() * 50); }
      await wait(1700);
      for (let c = word.length; c >= 0; c--) { typed.textContent = word.slice(0, c); await wait(reduceMotion ? 0 : 28); }
      await wait(350);
      i++;
    }
  })();

  // occasional automatic glitch on the name
  setInterval(() => {
    if (reduceMotion) return;
    const g = $$('.hero-title .glitch');
    g.forEach(el => el.classList.add('glitching'));
    setTimeout(() => g.forEach(el => el.classList.remove('glitching')), 380);
  }, 5200);

  /* ---------------- clocks ---------------- */
  const startT = Date.now();
  const pad = n => String(n).padStart(2, '0');
  setInterval(() => {
    const s = Math.floor((Date.now() - startT) / 1000);
    $('#missionClock').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
    const d = new Date();
    $('#utcClock').textContent = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  }, 1000);
  $('#year').textContent = new Date().getFullYear();

  /* ---------------- reveal on scroll ---------------- */
  const revealObs = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el, i) => {
    if (el.closest('.hero')) return; // hero reveals after boot
    const sib = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
    el.style.transitionDelay = Math.min(sib.indexOf(el) * 80, 400) + 'ms';
    revealObs.observe(el);
  });

  /* ---------------- hero parallax ---------------- */
  const hps = $$('.hp');
  const hpMouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', e => {
    hpMouse.tx = e.clientX / window.innerWidth - 0.5;
    hpMouse.ty = e.clientY / window.innerHeight - 0.5;
  }, { passive: true });
  function heroParallax() {
    const y = window.scrollY;
    if (y > window.innerHeight * 1.2) return;
    hps.forEach(el => {
      const d = parseFloat(el.dataset.depth || 1);
      el.style.transform = `translate3d(${hpMouse.x * -40 * d}px, ${hpMouse.y * -30 * d - y * 0.25 * d}px, 0)`;
    });
  }
  (function hpLoop() {
    hpMouse.x += (hpMouse.tx - hpMouse.x) * 0.06;
    hpMouse.y += (hpMouse.ty - hpMouse.y) * 0.06;
    if (!reduceMotion) heroParallax();
    requestAnimationFrame(hpLoop);
  })();

  /* ---------------- magnetic buttons ---------------- */
  if (finePointer && !reduceMotion) {
    $$('.magnetic').forEach(btn => {
      btn.addEventListener('mousemove', e => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.22}px, ${y * 0.3}px)`;
      });
      btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
    });
  }

  /* ---------------- 3D tilt cards + spotlight ---------------- */
  if (finePointer && !reduceMotion) {
    $$('.tilt').forEach(card => {
      card.addEventListener('mousemove', e => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 8}deg) rotateY(${(px - 0.5) * 10}deg) translateY(-4px)`;
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------------- project filters ---------------- */
  $$('#projects .filter').forEach(btn => btn.addEventListener('click', () => {
    $$('#projects .filter').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
    const f = btn.dataset.filter;
    $$('.project').forEach(p => {
      const show = f === 'all' || p.dataset.cat.split(' ').includes(f);
      p.classList.toggle('hide', !show);
      if (show) p.classList.add('in');
    });
  }));

  /* ---------------- publication filters ---------------- */
  $$('.pfilter').forEach(btn => btn.addEventListener('click', () => {
    $$('.pfilter').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
    const f = btn.dataset.filter;
    $$('.pub-group').forEach(g => {
      const show = f === 'all' || g.dataset.type === f;
      g.classList.toggle('hide', !show);
      if (show) g.classList.add('in');
    });
  }));

  /* ---------------- timeline rocket ---------------- */
  const tl = $('#timeline'), tlProg = $('.tl-progress'), rocket = $('.tl-rocket');
  function updateTimeline() {
    if (!tl) return;
    const r = tl.getBoundingClientRect();
    const start = window.innerHeight * 0.7;
    const p = Math.min(Math.max((start - r.top) / r.height, 0), 1);
    tlProg.style.height = p * 100 + '%';
    rocket.style.top = p * 100 + '%';
  }

  /* ---------------- interactive terminal ---------------- */
  const tBody = $('#termBody'), tForm = $('#termForm'), tInput = $('#termInput');
  const history = []; let hIdx = 0;
  const print = (html, cls = '') => {
    const d = document.createElement('div');
    d.className = 'line ' + cls;
    d.innerHTML = html;
    tBody.appendChild(d);
    tBody.scrollTop = tBody.scrollHeight;
  };
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const commands = {
    help: () => print(
`<span class="hl">Available commands:</span>
  <span class="cy">whoami</span>      who is behind this mission
  <span class="cy">about</span>       short bio
  <span class="cy">skills</span>      tech stack
  <span class="cy">missions</span>    list of projects
  <span class="cy">research</span>    research interests
  <span class="cy">publications</span> papers, abstracts &amp; posters
  <span class="cy">blog</span>        lunar logbook: blogs &amp; photos
  <span class="cy">contact</span>     how to reach me
  <span class="cy">email</span>       open your mail client
  <span class="cy">goto</span> &lt;section&gt;  fly to a section (about, skills, projects, research, journey)
  <span class="cy">blackhole</span>   fun facts
  <span class="cy">date</span>        current stardate
  <span class="cy">clear</span>       clear the screen`),
    whoami: () => print('tanvir_ahmed · software engineer · cyber security · researcher'),
    about: () => print('BSc in Software Engineering student majoring in <span class="hl">Cyber Security</span>.\nResearcher who loves building — and breaking — systems to make them stronger.'),
    skills: () => print('<span class="hl">security</span>  network security · pentesting · cryptography · forensics\n<span class="hl">code</span>      python · c/c++ · java · javascript · sql · bash\n<span class="hl">tools</span>     linux · wireshark · nmap · burp suite · metasploit · git · docker'),
    missions: () => {
      $$('.project').forEach(p => print(`<span class="muted">${esc($('.pj-id', p).textContent)}</span>  ${esc($('h3', p).textContent)}`));
      print('<span class="muted">run "goto projects" to view details</span>');
    },
    projects: () => commands.missions(),
    research: () => print('· Network & System Security\n· AI for Cyber Defense\n· Cryptography & Privacy\n· Secure Software Engineering'),
    publications: () => {
      print('<span class="hl">21 research works</span> · 2 published · 11 presented · 4 abstracts · 4 posters');
      $$('.pub-group').forEach(g => print(`<span class="cy">${esc($('.pub-group-title', g).textContent.replace(/^\d+/, '').trim())}</span> — ${$$('.pub-item', g).length}`));
      print('<span class="muted">run "goto publications" to read them all</span>');
    },
    papers: () => commands.publications(),
    blog: () => {
      const n = document.querySelectorAll('#logGrid .log-card').length;
      print(`<span class="hl">Lunar Logbook</span> · ${n} log${n === 1 ? '' : 's'} · blogs, articles &amp; photos`);
      print('<span class="muted">run "goto blog" to read them</span>');
    },
    contact: () => print(`email: <a href="mailto:${EMAIL}">${EMAIL}</a>\nor use the transmission form on this page.`),
    email: () => { print(`opening mail client → ${EMAIL}\n(if nothing opens, copy the address above)`, 'hl'); window.location.href = `mailto:${EMAIL}`; },
    date: () => {
      const d = new Date();
      const start = new Date(d.getFullYear(), 0, 0);
      const day = Math.floor((d - start) / 864e5);
      print(`stardate ${d.getFullYear()}.${String(day).padStart(3, '0')} · ${d.toUTCString()}`);
    },
    blackhole: () => {
      const facts = [
        'The black hole on the home page is ray-traced live: each pixel follows a bent light path through curved spacetime.',
        'The bright arc above the shadow is the far side of the accretion disk, lensed over the top by gravity.',
        'One side of the disk is brighter because of relativistic Doppler beaming — matter there moves toward you.',
        'Nothing escapes from inside the event horizon. Not even light. Not even unpatched vulnerabilities.',
      ];
      print(facts[(Math.random() * facts.length) | 0]);
    },
    goto: arg => {
      const map = { about: 'about', skills: 'skills', projects: 'projects', missions: 'projects', research: 'research', publications: 'publications', papers: 'publications', journey: 'journey', blog: 'blog', logbook: 'blog', moon: 'blog', contact: 'contact', home: 'home' };
      const id = map[(arg || '').toLowerCase()];
      if (!id) return print('usage: goto &lt;about|skills|projects|research|publications|journey|blog|contact|home&gt;', 'err');
      print(`engaging warp drive → #${id}`, 'hl');
      setTimeout(() => document.getElementById(id).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' }), 400);
    },
    ls: () => print('about.md  skills.json  missions/  research/  journey.log  contact.sh'),
    sudo: () => print('Permission denied: nice try 😉 — this incident will be reported to the security team (me).', 'err'),
    hack: () => print('Access denied. Ethical hackers ask for permission first. 🛡️', 'err'),
    clear: () => { tBody.innerHTML = ''; },
    exit: () => print('There is no escape from the event horizon. 🕳️'),
  };
  function run(raw) {
    const input = raw.trim();
    print(`<span class="t-user">tanvir@space</span>:<span class="cy">~</span>$ ${esc(input)}`, 'cmd');
    if (!input) return;
    history.push(input); hIdx = history.length;
    const [cmd, ...args] = input.split(/\s+/);
    const key = cmd.toLowerCase();
    if (key === 'sudo' || key.startsWith('rm')) return commands.sudo();
    const fn = commands[key];
    if (fn) fn(args.join(' '));
    else print(`command not found: ${esc(cmd)} — type <span class="cy">help</span>`, 'err');
  }
  print('<span class="hl">Mission Control Terminal v2.0.26</span>');
  print('<span class="muted">Secure channel established · encryption: on</span>');
  print('Type <span class="cy">help</span> to see available commands.\n');
  tForm.addEventListener('submit', e => { e.preventDefault(); run(tInput.value); tInput.value = ''; });
  tInput.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' && history.length) { hIdx = Math.max(0, hIdx - 1); tInput.value = history[hIdx]; e.preventDefault(); }
    if (e.key === 'ArrowDown' && history.length) { hIdx = Math.min(history.length, hIdx + 1); tInput.value = history[hIdx] || ''; e.preventDefault(); }
  });
  $('#terminal').addEventListener('click', () => tInput.focus({ preventScroll: true }));

  /* ---------------- contact form (opens mail client) ---------------- */
  const form = $('#contactForm'), status = $('#formStatus');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const name = form.name.value.trim(), email = form.email.value.trim(), msg = form.message.value.trim();
    status.classList.remove('err');
    if (!name || !email || !msg) { status.textContent = '⚠ All fields are required to transmit.'; status.classList.add('err'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = '⚠ That email address looks off-course.'; status.classList.add('err'); return; }
    const subject = encodeURIComponent(`Portfolio message from ${name}`);
    const body = encodeURIComponent(`${msg}\n\n— ${name} (${email})`);
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
    status.textContent = `✔ Opening your mail app… If nothing opens, email ${EMAIL} directly.`;
    form.reset();
  });

  onScroll();
})();

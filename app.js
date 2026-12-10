// Script Motion Studio site: links from config, the demo player with live script, scroll reveals.
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const cfg = window.SMS_CONFIG || {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Links from config.js
  document.querySelectorAll('[data-link]').forEach((a) => {
    const key = a.dataset.link;
    const v = cfg[key];
    if (key === 'support') {
      if (v) { a.href = `mailto:${v}`; if (a.dataset.showValue !== undefined) a.textContent = v; }
      else a.removeAttribute('href');
      return;
    }
    if (v) a.href = v;
    else if (key === 'checkout') a.href = 'download.html#buy-soon';
  });

  // Header rule once scrolled
  const top = document.querySelector('.top');
  if (top) {
    const onScroll = () => top.classList.toggle('scrolled', scrollY > 8);
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Line art: measure each stroke so it can draw itself
  document.querySelectorAll('.draw').forEach((svg) => {
    svg.querySelectorAll('path, line, rect, circle, polyline').forEach((el, i) => {
      try { el.style.setProperty('--len', Math.ceil(el.getTotalLength()) + 2); } catch { /* not measurable */ }
      el.style.setProperty('--i', i);
    });
  });

  // Reveal on scroll
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  document.querySelectorAll('.rise, .draw').forEach((el) => io.observe(el));

  // Demo player: real renders + the script lighting up on the spoken word
  const stage = document.querySelector('[data-stage]');
  if (!stage) return;
  const video = stage.querySelector('video');
  const scriptEl = stage.querySelector('.script');
  const bar = stage.querySelector('.progress i');
  const tabs = [...stage.querySelectorAll('.topic')];
  const soundBtn = stage.querySelector('[data-sound]');
  const playBtn = stage.querySelector('[data-play]');
  const attaches = (w) => /^[,.;:!?%)\]'’]/.test(w);
  let words = {};
  let spans = [];
  let current = tabs[0]?.dataset.id;

  // Long scripts: show only the sentence being spoken and the one after it.
  let sents = [];
  const renderScript = (id) => {
    const list = words[id] || [];
    scriptEl.textContent = '';
    sents = [];
    let cur = null;
    spans = list.map((w, i) => {
      if (!cur) { cur = document.createElement('span'); cur.className = 'sent'; scriptEl.append(cur); sents.push({ el: cur, s: w.s, e: w.e }); }
      else if (!attaches(w.w)) cur.append(' ');
      const sp = document.createElement('span');
      sp.className = 'w';
      sp.textContent = w.w;
      cur.append(sp);
      sents[sents.length - 1].e = w.e;
      if (/[.!?]["'”’)]?$/.test(w.w)) { cur.append(' '); cur = null; }
      return { el: sp, s: w.s, e: w.e };
    });
  };
  const showSentences = (t) => {
    if (!sents.length) return;
    let i = sents.findIndex((x) => t < x.e + 0.12);
    if (i < 0) i = sents.length - 1;
    sents.forEach((x, k) => x.el.classList.toggle('show', k === i || k === i + 1));
  };

  const select = (id, play = true) => {
    current = id;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.id === id)));
    video.poster = `media/${id}.jpg`;
    video.src = `media/${id}.mp4`;
    renderScript(id);
    if (play && !reduced) video.play().catch(() => {});
  };

  const tick = () => {
    const t = video.currentTime;
    for (const sp of spans) {
      sp.el.classList.toggle('now', t >= sp.s && t < sp.e + 0.12);
      sp.el.classList.toggle('said', t >= sp.e + 0.12);
    }
    showSentences(t);
    if (bar && video.duration) bar.style.width = `${(t / video.duration) * 100}%`;
    if (!video.paused) requestAnimationFrame(tick);
  };

  video.addEventListener('play', () => { requestAnimationFrame(tick); playBtn?.setAttribute('aria-label', 'Pause'); playBtn?.classList.add('playing'); });
  video.addEventListener('pause', () => { tick(); playBtn?.setAttribute('aria-label', 'Play'); playBtn?.classList.remove('playing'); });
  video.addEventListener('seeked', tick);
  video.addEventListener('ended', () => {
    // Move on to the next topic so the hero keeps showing range
    const i = tabs.findIndex((t) => t.dataset.id === current);
    select(tabs[(i + 1) % tabs.length].dataset.id);
  });

  tabs.forEach((t) => t.addEventListener('click', () => select(t.dataset.id)));
  stage.querySelector('.topics')?.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.dataset.id === current);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    select(n.dataset.id); n.focus(); e.preventDefault();
  });
  soundBtn?.addEventListener('click', () => {
    video.muted = !video.muted;
    soundBtn.setAttribute('aria-pressed', String(!video.muted));
    soundBtn.setAttribute('aria-label', video.muted ? 'Turn sound on' : 'Turn sound off');
    if (video.paused) video.play().catch(() => {});
  });
  playBtn?.addEventListener('click', () => (video.paused ? video.play() : video.pause()).catch?.(() => {}));

  fetch('media/words.json').then((r) => r.json()).then((j) => { words = j; renderScript(current); tick(); }).catch(() => {});
  select(current, false);
  // Start playing only once the player is on screen
  const vio = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !reduced) video.play().catch(() => {});
    else if (!e.isIntersecting) video.pause();
  }, { threshold: 0.35 });
  vio.observe(video);

  // Secondary looping clips (formats section): play only while visible
  document.querySelectorAll('video[data-loop]').forEach((v) => {
    new IntersectionObserver(([e]) => { if (e.isIntersecting && !reduced) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.3 }).observe(v);
  });
})();

// Page behaviour: nav state, hero entrance, word-highlight moment, video play/pause.
const root = document.documentElement;
const reduced = root.dataset.motion === 'off';

// Nav background once the page moves.
const nav = document.querySelector('[data-nav]');
const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
onScroll();
addEventListener('scroll', onScroll, { passive: true });

// Giant name: split into letters and fit it to the content width exactly.
const word = document.querySelector('[data-fit]');
if (word) {
  if (word.hasAttribute('data-split')) {
    word.innerHTML = [...word.textContent.trim()].map((ch, i) => `<span class="ch" style="--i:${i}">${ch}</span>`).join('');
  }
  const fit = () => {
    word.style.fontSize = '100px';
    const box = word.closest('.wrap');
    const cs = getComputedStyle(box);
    const target = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const w = word.getBoundingClientRect().width;
    // fill the width, but never taller than about a third of the screen
    const byWidth = (100 * target) / w;
    const byHeight = innerHeight * 0.36 / 0.96;
    if (w) word.style.fontSize = `${Math.min(byWidth, byHeight).toFixed(2)}px`;
  };
  fit();
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
}

// Hero enters once on load.
const enter = document.querySelector('[data-enter]');
const heroWord = document.querySelector('.hero-word');
requestAnimationFrame(() => requestAnimationFrame(() => {
  enter && enter.classList.add('is-in');
  heroWord && heroWord.classList.add('is-in');
}));

// Word-highlight moment: words light up as the statement crosses the viewport.
const statement = document.querySelector('[data-words]');
if (statement) {
  const keys = new Set(['Rust,', 'React,', 'Three.js,']);
  const words = statement.textContent.trim().split(/\s+/);
  statement.setAttribute('aria-label', statement.textContent.trim());
  statement.innerHTML = words
    .map((w) => `<span class="w${keys.has(w) ? ' is-key' : ''}" aria-hidden="true">${w}</span>`)
    .join(' ');
  const spans = [...statement.querySelectorAll('.w')];
  if (!reduced) {
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = statement.getBoundingClientRect();
      const vh = innerHeight;
      // 0 when the block's top hits 85% of the viewport, 1 when its bottom reaches 45%.
      const start = vh * 0.85, end = vh * 0.45;
      const t = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height)));
      const lit = Math.round(t * spans.length);
      spans.forEach((s, i) => s.classList.toggle('is-lit', i < lit));
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) addEventListener('scroll', req, { passive: true });
      else removeEventListener('scroll', req);
      update();
    });
    const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    io.observe(statement);
    update();
  }
}

// Autoplay muted loops only while visible; a real pause control.
document.querySelectorAll('video[data-autoplay]').forEach((video) => {
  const btn = video.parentElement.querySelector('[data-video-toggle]');
  let userPaused = reduced;
  const sync = () => {
    btn.setAttribute('aria-pressed', String(video.paused));
    btn.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
  };
  btn.addEventListener('click', () => {
    if (video.paused) { userPaused = false; video.play().catch(() => {}); }
    else { userPaused = true; video.pause(); }
  });
  video.addEventListener('play', sync);
  video.addEventListener('pause', sync);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !userPaused) { video.preload = 'auto'; video.play().catch(() => {}); }
    else if (!e.isIntersecting) video.pause();
  }, { threshold: 0.35 }).observe(video);
  sync();
});

// Blue / gold theme switch, remembered per visitor.
const toggle = document.querySelector('[data-theme-toggle]');
const label = document.querySelector('[data-theme-label]');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const applyTheme = (name) => {
  if (name === 'gold') root.dataset.theme = 'gold'; else delete root.dataset.theme;
  const gold = name === 'gold';
  toggle?.setAttribute('aria-pressed', String(gold));
  toggle?.setAttribute('aria-label', gold ? 'Switch to the blue theme' : 'Switch to the gold theme');
  if (label) label.textContent = gold ? 'Blue' : 'Gold';
  themeMeta?.setAttribute('content', gold ? '#120c04' : '#06101f');
  dispatchEvent(new Event('themechange'));
};
applyTheme(root.dataset.theme === 'gold' ? 'gold' : 'blue');
toggle?.addEventListener('click', () => {
  const next = root.dataset.theme === 'gold' ? 'blue' : 'gold';
  applyTheme(next);
  try { localStorage.setItem('ab-theme', next); } catch (e) {}
});

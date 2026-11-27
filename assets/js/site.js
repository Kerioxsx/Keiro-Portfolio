// Page behaviour: nav state, hero entrance, word-highlight moment, video play/pause.
const root = document.documentElement;
const reduced = root.dataset.motion === 'off';

// Nav background once the page moves.
const nav = document.querySelector('[data-nav]');
const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
onScroll();
addEventListener('scroll', onScroll, { passive: true });

// Hero enters once on load.
const enter = document.querySelector('[data-enter]');
requestAnimationFrame(() => requestAnimationFrame(() => enter && enter.classList.add('is-in')));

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

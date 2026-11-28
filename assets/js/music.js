// Background song. Plays on arrival when the browser allows it; otherwise it
// starts on the visitor's first click, tap or key press. A pause choice is remembered.
const audio = document.querySelector('[data-music]');
const pill = document.querySelector('[data-player]');
const btn = document.querySelector('[data-player-toggle]');
const VOLUME = 0.35;
let fadeRaf = 0;

const store = {
  get() { try { return localStorage.getItem('ab-music'); } catch { return null; } },
  set(v) { try { localStorage.setItem('ab-music', v); } catch {} },
};

function fadeTo(target, ms, done) {
  cancelAnimationFrame(fadeRaf);
  const from = audio.volume, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    audio.volume = Math.min(1, Math.max(0, from + (target - from) * k));
    if (k < 1) fadeRaf = requestAnimationFrame(step); else done && done();
  };
  fadeRaf = requestAnimationFrame(step);
}

function sync() {
  const playing = !audio.paused;
  pill.classList.toggle('is-playing', playing);
  btn.setAttribute('aria-pressed', String(playing));
  btn.setAttribute('aria-label', playing ? 'Pause the music' : 'Play the music');
}

function play() {
  audio.volume = 0;
  return audio.play().then(() => { fadeTo(VOLUME, 1600); sync(); });
}
function pause() {
  fadeTo(0, 350, () => { audio.pause(); sync(); });
}

if (audio && pill && btn) {
  audio.addEventListener('play', sync);
  audio.addEventListener('pause', sync);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    unlockOff();
    if (audio.paused) { store.set('on'); play().catch(() => {}); }
    else { store.set('off'); pause(); }
  });

  const unlock = () => { unlockOff(); if (audio.paused) play().catch(() => {}); };
  const events = ['pointerdown', 'keydown', 'touchstart'];
  const unlockOff = () => events.forEach((ev) => removeEventListener(ev, unlock, true));

  if (store.get() !== 'off') {
    play().catch(() => {
      // Autoplay with sound was blocked: wait for the first interaction.
      pill.classList.add('is-waiting');
      events.forEach((ev) => addEventListener(ev, unlock, { capture: true, passive: true }));
    });
  }
  audio.addEventListener('playing', () => pill.classList.remove('is-waiting'));
  sync();
}

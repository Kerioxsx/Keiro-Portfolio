// The story scene: one ring of real app screens that follows the page.
// - On load the screens fly in from a scattered cloud and lock into the ring.
// - In the hero you can drag it, hover a screen to name it, click to jump.
// - Scrolling, the ring turns so each app's screen lands exactly in that
//   section's picture slot, the other screens dim, and the backdrop takes the
//   app's colour. At the end it breaks apart behind the contact screen.
// Desktop only for the scroll story; phones and reduced motion keep the hero
// ring and the page's own pictures. One WebGL context, DPR capped.
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const canvas = document.querySelector('[data-canvas]');
const loadBar = document.querySelector('[data-load]');
const pick = document.querySelector('[data-pick]');
const hero = document.querySelector('.hero');
const reduced = root.dataset.motion === 'off';

// Station screens first (their slot in the page), then the rest of the ring.
const SCREENS = [
  { src: 'nyxen-chat.webp', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'noctune-disc.webp', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
  { src: 'omnihub-storage.webp', id: 'omnihub', name: 'OmniHub', aspect: 1.6 },
  { src: 'tex-piccasso-guided.jpg', id: 'piccasso', name: 'Piccasso', aspect: 1.5 },
  { src: 'mirra-dresser.webp', id: 'mirra', name: 'Mirra', aspect: 1.6 },
  { src: 'tex-nyxen-profile.jpg', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'tex-noctune-player.jpg', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
  { src: 'tex-omnihub-vault.jpg', id: 'omnihub', name: 'OmniHub', aspect: 1.6 },
  { src: 'tex-piccasso-studio.jpg', id: 'piccasso', name: 'Piccasso', aspect: 1.6 },
  { src: 'tex-mirra-home.jpg', id: 'mirra', name: 'Mirra', aspect: 1.6 },
  { src: 'tex-nyxen-social.jpg', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'tex-noctune-night.jpg', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
];
// Which panel sits in which section's slot, and the colour the backdrop takes there.
const STATIONS = {
  nyxen: { panel: 0, accent: '#ff6fae' },
  noctune: { panel: 1, accent: '#f3b04f' },
  omnihub: { panel: 2, accent: '#7fb2ff' },
  mirra: { panel: 4, accent: '#d8f24b' },
};

const fail = () => root.classList.add('no-webgl');
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

if (!canvas || !hasWebGL()) fail();
else {
  try { start(); } catch (err) { console.warn('Scene off:', err); fail(); }
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const FOV = 30, CZ = 20;
  const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.position.set(0, 0, CZ);

  const R = 7;
  const STEP = (Math.PI * 2) / SCREENS.length;
  const W = STEP * R * 0.88;          // every panel's width (arc length)
  const ring = new THREE.Group();      // spins
  const tilt = new THREE.Group();      // carries position + tilt
  tilt.add(ring);
  scene.add(tilt);

  const FOG = { blue: new THREE.Color('#0a1b36'), gold: new THREE.Color('#2a1a07') };
  const themeName = () => (root.dataset.theme === 'gold' ? 'gold' : 'blue');
  const BG = FOG[themeName()].clone();
  const shared = {
    uBg: { value: new THREE.Vector3(BG.r, BG.g, BG.b) },
    uFogNear: { value: 14 },
    uFogFar: { value: 30 },
  };

  const vert = /* glsl */`
    varying vec2 vUv;
    varying float vDepth;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;
  const frag = /* glsl */`
    uniform sampler2D map;
    uniform float uAspect, uHover, uAlpha, uFocus, uDim;
    uniform vec3 uBg;
    uniform float uFogNear, uFogFar;
    varying vec2 vUv;
    varying float vDepth;
    float sdRound(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }
    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float d = sdRound(p, vec2(uAspect * 0.5, 0.5), 0.045);
      float aa = fwidth(d);
      float mask = 1.0 - smoothstep(-aa, aa, d);
      if (mask < 0.01) discard;
      vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);
      vec3 c = texture2D(map, uv).rgb;
      float rim = 1.0 - smoothstep(0.0, 0.012, abs(d + 0.006));
      float lit = max(uHover, uFocus);
      c += rim * (0.10 + 0.22 * lit) * (1.0 - uFocus * 0.6);
      c *= 0.95 + 0.10 * uHover;
      float fog = smoothstep(uFogNear, uFogFar, vDepth) * (1.0 - uFocus);
      c = mix(c, uBg, fog * 0.88);
      c = mix(c, uBg, uDim * 0.72);
      if (!gl_FrontFacing) c = mix(c, uBg, 0.8);
      gl_FragColor = vec4(c, mask * uAlpha * (1.0 - uDim * 0.55));
    }`;

  // ---- Textures, with a visible progress line
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, loaded, total) => loadBar?.style.setProperty('--progress', String(loaded / total));
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const rand = (a, b) => a + Math.random() * (b - a);

  const panels = SCREENS.map((s, i) => {
    const tex = loader.load(`assets/img/${s.src}`);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.NoColorSpace;

    const height = W / s.aspect;
    const geo = new THREE.PlaneGeometry(W, height, 32, 1);
    // curve the plane around its own centre so it can tumble on its own
    const pos = geo.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v);
      const a = x / R;
      pos.setXYZ(v, Math.sin(a) * R, y, Math.cos(a) * R - R);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      transparent: true, side: THREE.DoubleSide,
      extensions: { derivatives: true },
      uniforms: {
        ...shared,
        map: { value: tex },
        uAspect: { value: s.aspect },
        uHover: { value: 0 }, uAlpha: { value: 0 }, uFocus: { value: 0 }, uDim: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    const angle = i * STEP;
    const yOff = (i % 2 ? 1 : -1) * 0.42;
    const dir = new THREE.Vector3(rand(-1, 1), rand(-0.7, 0.7), rand(-0.2, 1)).normalize();
    mesh.userData = {
      ...s, hover: 0, angle, yOff,
      home: new THREE.Vector3(Math.sin(angle) * R, yOff, Math.cos(angle) * R),
      scatter: dir.multiplyScalar(rand(7, 15)),
      spinAxis: new THREE.Euler(rand(-2.4, 2.4), rand(-2.4, 2.4), rand(-1.6, 1.6)),
      delay: rand(0, 0.55),
    };
    ring.add(mesh);
    return mesh;
  });

  // ---- Dust
  const DUST = 260;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const r = 3 + Math.random() * 12, a = Math.random() * Math.PI * 2;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    dustPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xcfe2ff, size: 0.045, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true,
  }));
  tilt.add(dust);

  // ---- Screen <-> world helpers (camera looks straight down -z)
  let vw = innerWidth, vh = innerHeight, story = false;
  const toWorld = (sx, sy, depth) => {
    const hgt = 2 * depth * TAN, wid = hgt * (vw / vh);
    return new THREE.Vector3((sx - 0.5) * wid, (0.5 - sy) * hgt, CZ - depth);
  };
  const depthFor = (worldW, pxW) => (worldW * vh) / (pxW * 2 * TAN);

  // ---- Stations: where the ring is at each scroll anchor
  let stations = [];
  const accentOf = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

  function heroStation() {
    const narrow = vw < 960;
    const diam = (narrow ? 1.05 : 0.56) * vw;
    const depth = depthFor(2 * R * 0.95, diam);
    const g = toWorld(narrow ? 0.5 : 0.7, narrow ? 0.6 : 0.37, depth);
    return { y: 0, g, rot: null, tilt: 0.2, scatter: 0, alpha: 1, focus: -1, accent: [0, 0, 0], amt: 0 };
  }

  function buildStations() {
    vw = innerWidth; vh = innerHeight;
    story = vw >= 960 && !reduced && !root.classList.contains('no-webgl');
    root.classList.toggle('story-on', story && root.classList.contains('scene-ready'));
    const list = [heroStation()];
    if (!story) { stations = list; return; }

    const anchorOf = (el) => {
      const top = el.getBoundingClientRect().top + scrollY;
      return Math.max(0, top + (el.offsetHeight - vh) / 2);
    };
    document.querySelectorAll('main > section.project').forEach((sec) => {
      const id = sec.id;
      const y = anchorOf(sec);
      const st = STATIONS[id];
      if (!st) { // Piccasso: a paper chapter, the ring steps out of the way
        const prev = list[list.length - 1];
        list.push({ ...prev, y, alpha: 0, scatter: 0.35, focus: -1, amt: 0, rot: null });
        return;
      }
      const slot = sec.querySelector('.media .shot-main');
      const sr = slot.getBoundingClientRect(), secr = sec.getBoundingClientRect();
      // slot rect as it will sit when the section is centred
      const top = sr.top - secr.top - (sec.offsetHeight - vh) / 2;
      const cx = (sr.left + sr.width / 2) / vw, cy = (top + sr.height / 2) / vh;
      const p = panels[st.panel];
      const depth = depthFor(W * 0.985, sr.width);
      const face = toWorld(cx, cy, depth);
      const g = face.clone().sub(new THREE.Vector3(0, p.userData.yOff, R));
      list.push({ y, g, rot: -p.userData.angle, tilt: 0, scatter: 0, alpha: 1, focus: st.panel, accent: accentOf(st.accent), amt: 1 });
    });
    const tools = document.getElementById('tools');
    if (tools) {
      const depth = depthFor(2 * R, vw * 0.62);
      list.push({ y: anchorOf(tools), g: toWorld(0.78, 0.42, depth), rot: null, tilt: 0.35, scatter: 0.12, alpha: 0.3, focus: -1, accent: [0, 0, 0], amt: 0 });
    }
    const contact = document.getElementById('contact');
    if (contact) {
      const depth = depthFor(2 * R, vw * 0.5);
      const maxY = document.documentElement.scrollHeight - vh;
      list.push({ y: Math.min(maxY, anchorOf(contact)), g: toWorld(0.7, 0.45, depth), rot: null, tilt: 0.2, scatter: 1, alpha: 0.55, focus: -1, accent: [0, 0, 0], amt: 0 });
    }
    list.sort((a, b) => a.y - b.y);
    stations = list;
  }

  function resize() {
    vw = innerWidth; vh = innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, vw < 960 ? 1.5 : 1.75));
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    buildStations();
  }
  resize();
  addEventListener('resize', resize);
  new ResizeObserver(() => buildStations()).observe(document.body);
  document.fonts?.ready.then(buildStations);

  // ---- Interaction (hero only)
  const st = {
    spin: 0, vel: reduced ? 0 : 0.06, idleVel: reduced ? 0 : 0.06,
    dragging: false, lastX: 0, downX: 0, downY: 0, moved: 0,
    px: 0, py: 0, tx: 0, ty: 0,
    intro: reduced ? 99 : 0, hovered: null,
    cur: null,
  };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const inHero = () => scrollY < (hero?.offsetHeight || vh) * 0.55;

  const setNdc = (e) => ndc.set((e.clientX / vw) * 2 - 1, -(e.clientY / vh) * 2 + 1);
  function hitTest() {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(panels, false);
    const hit = hits.find((h) => h.face && camera.position.clone().sub(h.point).dot(
      h.face.normal.clone().transformDirection(h.object.matrixWorld)) > 0);
    return hit ? hit.object : null;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!inHero()) return;
    st.dragging = true; st.lastX = st.downX = e.clientX; st.downY = e.clientY; st.moved = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    setNdc(e);
    st.tx = ndc.x; st.ty = ndc.y;
    if (st.dragging) {
      const dx = e.clientX - st.lastX;
      st.lastX = e.clientX;
      st.moved = Math.max(st.moved, Math.hypot(e.clientX - st.downX, e.clientY - st.downY));
      st.spin += dx * 0.005;
      st.vel = dx * 0.3;
    }
    if (finePointer && !st.dragging && inHero()) {
      const m = hitTest();
      st.hovered = m;
      canvas.style.cursor = m ? 'pointer' : 'grab';
      if (m) {
        pick.textContent = `${m.userData.name}, see it`;
        pick.style.setProperty('--x', `${e.clientX + 16}px`);
        pick.style.setProperty('--y', `${e.clientY + 18}px`);
      }
      pick.classList.toggle('is-on', !!m);
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!st.dragging) return;
    st.dragging = false;
    if (st.moved < 6) {
      setNdc(e);
      const m = hitTest();
      if (m) document.getElementById(m.userData.id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  });
  canvas.addEventListener('pointercancel', () => { st.dragging = false; });
  canvas.addEventListener('pointerleave', () => { st.hovered = null; pick.classList.remove('is-on'); st.tx = 0; st.ty = 0; });

  // ---- Blend between stations by scroll
  const smooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  const near = (from, to) => to + Math.PI * 2 * Math.round((from - to) / (Math.PI * 2));

  function target() {
    const y = scrollY;
    const free = st.spin + (reduced ? 0 : y * 0.0005);
    if (!story) {
      const h = heroStation();
      const fade = 1 - smooth(vh * 0.25, vh * 1.0, y);
      return { g: h.g, rot: free, tilt: h.tilt, scatter: 0, alpha: fade, focusA: -1, focusB: -1, e: 0, dimAmt: 0, accent: [0, 0, 0], amt: 0 };
    }
    let i = 0;
    while (i < stations.length - 1 && y >= stations[i + 1].y) i++;
    const A = stations[i], B = stations[Math.min(i + 1, stations.length - 1)];
    const span = Math.max(1, B.y - A.y);
    const e = A === B ? 0 : smooth(0.18, 0.82, (y - A.y) / span);
    const ra = A.rot ?? free;
    const rb = near(ra, B.rot ?? free);
    const L = (a, b) => a + (b - a) * e;
    return {
      g: A.g.clone().lerp(B.g, e), rot: L(ra, rb), tilt: L(A.tilt, B.tilt),
      scatter: L(A.scatter, B.scatter), alpha: L(A.alpha, B.alpha),
      focusA: A.focus, focusB: B.focus, e,
      dimAmt: (A.focus >= 0 ? 1 - e : 0) + (B.focus >= 0 ? e : 0),
      accent: A.accent.map((v, k) => L(v * A.amt, B.accent[k] * B.amt)), amt: L(A.amt, B.amt),
    };
  }

  // ---- Loop
  let raf = 0, last = performance.now(), running = false;
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  window.__storyTint = [0, 0, 0, 0];
  const tmpE = new THREE.Euler();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const ready = root.classList.contains('scene-ready');
    if (ready && st.intro < 99) st.intro += dt;

    if (!st.dragging) {
      st.vel += (st.idleVel - st.vel) * Math.min(1, dt * 1.6);
      st.spin += st.vel * dt;
    }
    st.px += (st.tx - st.px) * Math.min(1, dt * 3);
    st.py += (st.ty - st.py) * Math.min(1, dt * 3);

    const T = target();
    if (!st.cur) st.cur = { g: T.g.clone(), rot: T.rot, tilt: T.tilt, scatter: T.scatter, alpha: T.alpha, dim: T.dimAmt };
    const c = st.cur, k = Math.min(1, dt * 7);
    c.g.lerp(T.g, k);
    c.rot += (T.rot - c.rot) * k;
    c.tilt += (T.tilt - c.tilt) * k;
    c.scatter += (T.scatter - c.scatter) * k;
    c.alpha += (T.alpha - c.alpha) * k;
    c.dim += (T.dimAmt - c.dim) * k;

    tilt.position.copy(c.g);
    tilt.rotation.set(c.tilt - st.py * 0.04 * (1 - c.dim), 0, (st.px * 0.02 - 0.03) * (1 - c.dim));
    ring.rotation.y = c.rot;
    camera.position.set(st.px * 0.35 * (1 - c.dim), st.py * 0.22 * (1 - c.dim), CZ);
    camera.lookAt(camera.position.x, camera.position.y, 0);

    // fog follows the ring's distance
    const dist = CZ - c.g.z;
    shared.uFogNear.value = dist - R * 0.3;
    shared.uFogFar.value = dist + R * 1.25;

    for (let i = 0; i < panels.length; i++) {
      const m = panels[i], u = m.userData;
      // intro: fly in from the cloud, staggered
      const intro = reduced ? 0 : 1 - easeOutExpo(Math.min(1, Math.max(0, (st.intro - u.delay) / 1.9)));
      const s = Math.max(intro, c.scatter);
      m.position.copy(u.home).addScaledVector(u.scatter, s);
      m.rotation.set(u.spinAxis.x * s, u.angle + u.spinAxis.y * s, u.spinAxis.z * s);
      const focus = (T.focusA === i ? 1 - T.e : 0) + (T.focusB === i ? T.e : 0);
      const fu = m.material.uniforms;
      fu.uFocus.value += (focus - fu.uFocus.value) * k;
      fu.uDim.value = c.dim * (1 - fu.uFocus.value);
      const hoverT = m === st.hovered ? 1 : 0;
      u.hover += (hoverT - u.hover) * Math.min(1, dt * 10);
      fu.uHover.value = u.hover;
      const appear = ready ? (reduced ? 1 : Math.min(1, Math.max(0, (st.intro - u.delay * 0.6) / 0.6))) : 0;
      fu.uAlpha.value = appear * c.alpha;
    }
    dust.rotation.y += dt * 0.01;
    dust.material.opacity = 0.5 * c.alpha * (ready ? 1 : 0) * (1 - c.dim * 0.7);

    window.__storyTint = [T.accent[0], T.accent[1], T.accent[2], T.amt];
    canvas.style.opacity = c.alpha < 0.01 ? '0' : '';
    if (c.alpha > 0.005) renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  function play() { if (running || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));

  addEventListener('themechange', () => {
    const col = FOG[themeName()];
    shared.uBg.value.set(col.r, col.g, col.b);
    dust.material.color.set(themeName() === 'gold' ? 0xffe2a8 : 0xcfe2ff);
  });
  dust.material.color.set(themeName() === 'gold' ? 0xffe2a8 : 0xcfe2ff);

  manager.onLoad = () => {
    loadBar?.style.setProperty('--progress', '1');
    root.classList.add('scene-ready');
    buildStations();
  };
  manager.onError = (url) => console.warn('Texture failed:', url);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); fail(); root.classList.remove('story-on'); });
  play();
}

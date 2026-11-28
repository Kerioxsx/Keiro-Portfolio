// Hero scene: a slow ring of real app screens, bent to the ring's curve.
// Drag to spin, hover to name a screen, click to jump to that app.
// One WebGL context, DPR capped, paused off-screen, static fallback without WebGL.
import * as THREE from '../vendor/three.module.min.js';

const root = document.documentElement;
const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const loadBar = document.querySelector('[data-load]');
const pick = document.querySelector('[data-pick]');
const hero = stage?.closest('.hero');
const reduced = root.dataset.motion === 'off';

const SCREENS = [
  { src: 'tex-nyxen-chat.jpg', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'tex-noctune-library.jpg', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
  { src: 'tex-omnihub-storage.jpg', id: 'omnihub', name: 'OmniHub', aspect: 1.6 },
  { src: 'tex-piccasso-guided.jpg', id: 'piccasso', name: 'Piccasso', aspect: 1.5 },
  { src: 'tex-mirra-dresser.jpg', id: 'mirra', name: 'Mirra', aspect: 1.6 },
  { src: 'tex-nyxen-profile.jpg', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'tex-noctune-player.jpg', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
  { src: 'tex-omnihub-vault.jpg', id: 'omnihub', name: 'OmniHub', aspect: 1.6 },
  { src: 'tex-piccasso-studio.jpg', id: 'piccasso', name: 'Piccasso', aspect: 1.6 },
  { src: 'tex-mirra-home.jpg', id: 'mirra', name: 'Mirra', aspect: 1.6 },
  { src: 'tex-nyxen-social.jpg', id: 'nyxen', name: 'Nyxen', aspect: 16 / 9 },
  { src: 'tex-noctune-night.jpg', id: 'noctune', name: 'Noctune', aspect: 16 / 9 },
];

function fail() {
  root.classList.add('no-webgl');
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

if (!stage || !canvas || !hasWebGL()) fail();
else {
  try { start(); } catch (err) { console.warn('Scene off:', err); fail(); }
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const R = 7;                       // ring radius
  const STEP = (Math.PI * 2) / SCREENS.length;
  const ring = new THREE.Group();    // spins
  const tilt = new THREE.Group();    // follows the pointer
  tilt.add(ring);
  scene.add(tilt);

  const FOG = { blue: new THREE.Color('#0a1b36'), gold: new THREE.Color('#2a1a07') };
  const themeName = () => (root.dataset.theme === 'gold' ? 'gold' : 'blue');
  const BG = FOG[themeName()].clone();
  const uniformsShared = {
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
    uniform float uAspect;
    uniform float uHover;
    uniform float uAlpha;
    uniform vec3 uBg;
    uniform float uFogNear;
    uniform float uFogFar;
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
      c += rim * (0.10 + 0.25 * uHover);
      c *= 0.95 + 0.12 * uHover;
      float fog = smoothstep(uFogNear, uFogFar, vDepth);
      c = mix(c, uBg, fog * 0.88);
      if (!gl_FrontFacing) c = mix(c, uBg, 0.8);
      gl_FragColor = vec4(c, mask * uAlpha);
    }`;

  // ---- Load textures with a visible progress line
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, loaded, total) => loadBar?.style.setProperty('--progress', String(loaded / total));
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const panels = SCREENS.map((s, i) => {
    const tex = loader.load(`assets/img/${s.src}`);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.NoColorSpace; // pass sRGB straight through the raw shader

    const width = STEP * R * 0.88;
    const height = width / s.aspect;
    const geo = new THREE.PlaneGeometry(width, height, 32, 1);
    // bend the flat plane onto the ring's curve
    const pos = geo.attributes.position;
    const center = i * STEP;
    const yOff = (i % 2 ? 1 : -1) * 0.42;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v);
      const a = center + x / R;
      pos.setXYZ(v, Math.sin(a) * R, y + yOff, Math.cos(a) * R);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      side: THREE.DoubleSide,
      extensions: { derivatives: true },
      uniforms: {
        ...uniformsShared,
        map: { value: tex },
        uAspect: { value: s.aspect },
        uHover: { value: 0 },
        uAlpha: { value: 1 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData = { ...s, hover: 0 };
    ring.add(mesh);
    return mesh;
  });

  // ---- A little dust for depth
  const DUST = 260;
  const dustPos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const r = 3 + Math.random() * 12;
    const a = Math.random() * Math.PI * 2;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    dustPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xcfe2ff, size: 0.045, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true,
  }));
  tilt.add(dust);

  // ---- Layout per viewport
  const layout = { x: 0, y: 0, z: 22, camY: 2.4 };
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const narrow = w < 900;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrow ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (narrow) {
      layout.x = 0; layout.y = -3.7; layout.z = 25 + Math.max(0, (700 - w) / 40); layout.camY = 2.4;
    } else {
      layout.x = 4.2 + Math.max(0, (w - 1200) / 500); layout.y = -0.3; layout.z = 19.5; layout.camY = 2.2;
    }
    camera.updateProjectionMatrix();
    uniformsShared.uFogNear.value = layout.z - R * 0.2;
    uniformsShared.uFogFar.value = layout.z + R * 1.2;
  }
  resize();
  new ResizeObserver(resize).observe(stage);

  // ---- Interaction state
  const state = {
    spin: 0,
    vel: reduced ? 0 : 0.06,       // rad/s idle drift
    idleVel: reduced ? 0 : 0.06,
    dragging: false, lastX: 0, downX: 0, downY: 0, moved: 0,
    px: 0, py: 0, tx: 0, ty: 0,     // pointer parallax target / current
    scroll: 0,
    intro: reduced ? 1 : 0,
    hovered: null,
  };

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  function setNdc(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    return r;
  }
  function hitTest() {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(panels, false);
    // only the side facing the camera counts
    const hit = hits.find((h) => h.face && h.face.normal && camera.position.clone().sub(h.point).dot(
      h.face.normal.clone().transformDirection(h.object.matrixWorld)) > 0);
    return hit ? hit.object : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    state.dragging = true; state.lastX = e.clientX; state.downX = e.clientX; state.downY = e.clientY; state.moved = 0;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = setNdc(e);
    state.tx = ndc.x; state.ty = ndc.y;
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      state.lastX = e.clientX;
      state.moved = Math.max(state.moved, Math.hypot(e.clientX - state.downX, e.clientY - state.downY));
      state.spin += dx * 0.005;
      state.vel = dx * 0.3;               // fling
    }
    if (finePointer && !state.dragging) {
      const m = hitTest();
      state.hovered = m;
      canvas.style.cursor = m ? 'pointer' : 'grab';
      if (m) {
        pick.textContent = `${m.userData.name}, see it`;
        pick.style.setProperty('--x', `${e.clientX - r.left + 16}px`);
        pick.style.setProperty('--y', `${e.clientY - r.top + 18}px`);
      }
      pick.classList.toggle('is-on', !!m);
    }
  });
  const end = (e) => {
    if (!state.dragging) return;
    state.dragging = false;
    if (state.moved < 6) {
      setNdc(e);
      const m = hitTest();
      if (m) document.getElementById(m.userData.id)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', () => { state.dragging = false; });
  canvas.addEventListener('pointerleave', () => { state.hovered = null; pick.classList.remove('is-on'); state.tx = 0; state.ty = 0; });

  addEventListener('scroll', () => {
    state.scroll = Math.min(1, Math.max(0, window.scrollY / (hero.offsetHeight || 1)));
  }, { passive: true });

  // ---- Loop, paused when hidden
  let running = false, visible = true, raf = 0, last = performance.now();
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (root.classList.contains('scene-ready') && state.intro < 1) state.intro = Math.min(1, state.intro + dt / 1.8);
    const k = easeOutExpo(state.intro);

    if (!state.dragging) {
      state.vel += (state.idleVel - state.vel) * Math.min(1, dt * 1.6);   // settle back to the drift
      state.spin += state.vel * dt;
    }
    state.px += (state.tx - state.px) * Math.min(1, dt * 3);
    state.py += (state.ty - state.py) * Math.min(1, dt * 3);

    const scrollSpin = reduced ? 0 : state.scroll * 0.9;
    ring.rotation.y = state.spin + scrollSpin + (1 - k) * 1.4;
    tilt.rotation.x = 0.06 - state.py * 0.06;
    tilt.rotation.z = -0.05 + state.px * 0.02;
    const s = 0.9 + 0.1 * k;
    tilt.scale.setScalar(s);
    tilt.position.set(layout.x, layout.y, 0);

    camera.position.set(layout.x * 0.25 + state.px * 0.6, layout.camY + state.py * 0.3, layout.z - (reduced ? 0 : state.scroll * 5));
    camera.lookAt(layout.x * 0.55, layout.y * 0.6, 0);

    for (const m of panels) {
      const target = m === state.hovered ? 1 : 0;
      m.userData.hover += (target - m.userData.hover) * Math.min(1, dt * 10);
      m.material.uniforms.uHover.value = m.userData.hover;
      m.material.uniforms.uAlpha.value = k;
    }
    dust.rotation.y += dt * 0.01;
    dust.material.opacity = 0.55 * k;

    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  function play() {
    if (running || !visible || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? play() : stop(); }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));

  addEventListener('themechange', () => {
    const c = FOG[themeName()];
    uniformsShared.uBg.value.set(c.r, c.g, c.b);
    dust.material.color.set(themeName() === 'gold' ? 0xffe2a8 : 0xcfe2ff);
  });
  dust.material.color.set(themeName() === 'gold' ? 0xffe2a8 : 0xcfe2ff);

  manager.onLoad = () => {
    loadBar?.style.setProperty('--progress', '1');
    root.classList.add('scene-ready');
    play();
  };
  manager.onError = (url) => console.warn('Texture failed:', url);

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); fail(); });
  play();
}

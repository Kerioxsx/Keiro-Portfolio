// Console-menu backdrop: a deep blue field with a slow sheet of light lines
// drifting across it. Raw WebGL, one fullscreen triangle, ~30 fps, paused when hidden.
const canvas = document.querySelector('[data-wave]');
const reduced = document.documentElement.dataset.motion === 'off';
const gl = canvas && (canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false }));

if (gl) {
  const vs = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
  const fs = `
    precision mediump float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec3 uLow, uTop, uPool, uTint, uLine, uGlow, uAccent;
    uniform float uAmt;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      float t = uTime;
      // field: navy at the top, brighter blue low, a teal pool at the bottom left
      vec3 col = mix(uLow, uTop, smoothstep(0.0, 1.0, uv.y));
      col = mix(col, uPool, (1.0 - uv.x) * (1.0 - uv.y) * 0.55);
      col += uTint * uv.x * uv.y * 0.35;

      // the sheet: lines that converge and spread as it twists
      float x = uv.x;
      float centre = 0.34 + 0.085 * sin(x * 2.1 + t * 0.21) + 0.03 * sin(x * 4.7 - t * 0.33);
      float spread = 0.075 + 0.055 * sin(x * 2.9 - t * 0.27 + 1.3);
      float px = 1.0 / uRes.y;
      float sheet = 0.0;
      for (int i = 0; i < 18; i++) {
        float f = float(i) / 17.0 - 0.5;
        float y = centre + f * spread + 0.012 * sin(x * 7.0 + t * 0.5 + f * 6.0);
        float d = abs(uv.y - y);
        sheet += (1.0 - smoothstep(0.0, 1.6 * px, d)) * 0.10 + exp(-d * d * 9000.0) * 0.035;
      }
      float edge = smoothstep(0.0, 0.18, x) * smoothstep(1.0, 0.82, x) * 0.6 + 0.4;
      // each app's colour washes the backdrop while its chapter is on screen
      col = mix(col, col * 0.55 + uAccent * 0.16, uAmt * 0.85);
      col += uAccent * uAmt * 0.10 * (1.0 - uv.y);
      col += mix(uLine, uAccent * 1.15 + 0.15, uAmt * 0.55) * sheet * edge;
      // soft glow around the sheet
      float g = (uv.y - centre) / (spread * 1.9 + 0.05);
      col += mix(uGlow, uAccent, uAmt * 0.8) * exp(-g * g) * (0.11 + 0.08 * uAmt);

      // faint drifting motes
      vec2 gp = uv * vec2(uRes.x / uRes.y, 1.0) * 22.0 + vec2(t * 0.12, t * 0.03);
      vec2 cell = floor(gp);
      float h = hash(cell);
      vec2 off = vec2(hash(cell + 7.1), hash(cell + 3.7)) - 0.5;
      float r = length(fract(gp) - 0.5 - off * 0.6);
      float mote = 1.0 - smoothstep(0.015, 0.06, r);
      col += uLine * mote * step(0.93, h) * (0.4 + 0.6 * sin(t * 1.1 + h * 50.0) * 0.5 + 0.3) * 0.35;

      // grain so the gradient never bands
      col += (hash(gl_FragCoord.xy + t) - 0.5) / 255.0 * 2.0;
      gl_FragColor = vec4(col, 1.0);
    }`;

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);

  if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uAccent = gl.getUniformLocation(prog, 'uAccent');
    const uAmt = gl.getUniformLocation(prog, 'uAmt');
    const tint = [0, 0, 0, 0];
    const pushTint = (k) => {
      const t = window.__storyTint || [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) tint[i] += (t[i] - tint[i]) * k;
      gl.uniform3f(uAccent, tint[0], tint[1], tint[2]);
      gl.uniform1f(uAmt, tint[3]);
    };

    // theme palettes, eased between on switch
    const THEMES = {
      blue: { uLow: [0.050, 0.150, 0.330], uTop: [0.020, 0.050, 0.115], uPool: [0.030, 0.210, 0.330], uTint: [0.10, 0.06, 0.20], uLine: [0.80, 0.90, 1.00], uGlow: [0.45, 0.65, 1.00] },
      gold: { uLow: [0.330, 0.200, 0.050], uTop: [0.085, 0.050, 0.015], uPool: [0.360, 0.150, 0.040], uTint: [0.20, 0.10, 0.02], uLine: [1.00, 0.90, 0.70], uGlow: [1.00, 0.70, 0.30] },
    };
    const keys = Object.keys(THEMES.blue);
    const locs = Object.fromEntries(keys.map((k) => [k, gl.getUniformLocation(prog, k)]));
    const themeName = () => (document.documentElement.dataset.theme === 'gold' ? 'gold' : 'blue');
    const cur = JSON.parse(JSON.stringify(THEMES[themeName()]));
    let target = THEMES[themeName()];
    const pushTheme = (k) => {
      for (const key of keys) {
        for (let i = 0; i < 3; i++) cur[key][i] += (target[key][i] - cur[key][i]) * k;
        gl.uniform3fv(locs[key], cur[key]);
      }
    };
    pushTheme(1);
    let blendUntil = 0;
    addEventListener('themechange', () => {
      target = THEMES[themeName()];
      if (reduced) { pushTheme(1); draw(40); } else blendUntil = performance.now() + 1200;
    });

    const SCALE = 0.75; // the field is soft; render under native size
    const resize = () => {
      const w = Math.max(1, Math.round(innerWidth * SCALE));
      const h = Math.max(1, Math.round(innerHeight * SCALE));
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      if (reduced) draw(40);
    };
    const t0 = performance.now();
    const draw = (t) => { pushTint(0.08); gl.uniform1f(uTime, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };

    let raf = 0, last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return; // ~30 fps is plenty for a slow drift
      last = now;
      if (now < blendUntil) pushTheme(0.12); else if (blendUntil) { pushTheme(1); blendUntil = 0; }
      draw((now - t0) / 1000 + 40);
    };
    addEventListener('resize', resize);
    resize();
    document.documentElement.classList.add('wave-on');
    if (!reduced) {
      raf = requestAnimationFrame(loop);
      document.addEventListener('visibilitychange', () => {
        cancelAnimationFrame(raf);
        if (!document.hidden) raf = requestAnimationFrame(loop);
      });
    }
  }
}

// Console-style clock in the nav.
const clock = document.querySelector('[data-clock]');
if (clock) {
  const tick = () => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    clock.textContent = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}  ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    clock.dateTime = d.toISOString();
  };
  tick();
  setInterval(tick, 15000);
}

/**
 * lotus-om-breathing.js
 * ---------------------------------------------------------------------------
 * AyurGarbha · Pranayama / breathing exercise module
 *
 * A standalone, dependency-free Vanilla JS + HTML5 Canvas animation:
 *   - A multi-layered sacred lotus (16 outer / 12 middle / 8 inner petals and a
 *     luminous golden stamen core) that blooms on inhale and folds back into a
 *     half-closed bud on exhale.
 *   - A live seconds countdown (4… 3… 2… 1) inside the ring.
 *   - An optional luminous Devanagari ॐ with golden sound-wave ripples that
 *     pulse during the exhale, plus a soft-looping chant audio track.
 *
 * Usage:
 *   import { initLotusOmBreathing } from './lotus-om-breathing.js';
 *   const lotus = initLotusOmBreathing(document.getElementById('breath'), {
 *     inhaleSec: 4, exhaleSec: 4, omEnabled: false,
 *   });
 *   lotus.start();            // begin breathing cycle (call from a user gesture)
 *   lotus.setOmEnabled(true); // show ॐ + fade-in chant
 *   lotus.setPace(4, 6);      // inhale 4s / exhale 6s
 *   lotus.stop();
 *   lotus.dispose();
 */

const TAU = Math.PI * 2;
const REST = 0.24; // bloom value of the serene half-closed bud

const DEFAULTS = {
  inhaleSec: 4,
  exhaleSec: 4,
  omEnabled: false,
  audioPath: 'assets/audio/om-chant.mp3',
  audioVolume: 0.6,
  maxSize: 280,
  background:
    'radial-gradient(circle at 50% 38%, #FFFaf2 0%, #FFF1E4 55%, #FDE6DC 100%)',
  borderRadius: '28px',
  loadFonts: true,
  labels: {
    inhale: 'अब साँस लें',
    exhale: 'अब साँस छोड़ें',
    idle: 'तैयार हो जाएँ',
  },
  onPhaseChange: null,
};

const FONT_SANS = '"Noto Sans Devanagari", "Nirmala UI", "Mukta", system-ui, sans-serif';
const FONT_OM =
  '"Tiro Devanagari Hindi", "Noto Serif Devanagari", "Kokila", "Nirmala UI", serif';
const FONT_LINK_ID = 'ayurgarbha-lotus-fonts';
const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@500;600&family=Tiro+Devanagari+Hindi&display=swap';

/* ------------------------------ math helpers ------------------------------ */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));

/* ------------------------------ lotus layers ------------------------------ */
// len / hw / base are fractions of the lotus radius.
const LAYERS = [
  {
    n: 16, len: 1.0, closedLen: 0.52, hw: 0.152, base: 0.07, lag: 0, offset: 0,
    c0: '#FFEBDD', c1: '#FFCDD2', c2: '#F6A1B6',
    edge: 'rgba(222,120,140,0.28)',
  },
  {
    n: 12, len: 0.74, closedLen: 0.4, hw: 0.145, base: 0.05, lag: 0.1, offset: Math.PI / 12,
    c0: '#FFE0AE', c1: '#FFA68E', c2: '#EE6F8C',
    edge: 'rgba(214,100,110,0.3)',
  },
  {
    n: 8, len: 0.47, closedLen: 0.3, hw: 0.118, base: 0.03, lag: 0.22, offset: Math.PI / 16,
    c0: '#FFFDF0', c1: '#FFEDB3', c2: '#F6C75A',
    edge: 'rgba(222,160,50,0.34)',
  },
];

function petalPath(ctx, len, hw) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(hw * 1.4, -len * 0.15, hw * 0.9, -len * 0.78, 0, -len);
  ctx.bezierCurveTo(-hw * 0.9, -len * 0.78, -hw * 1.4, -len * 0.15, 0, 0);
  ctx.closePath();
}

function drawPetal(ctx, L, len, hw, base, ang, alpha) {
  ctx.save();
  ctx.rotate(ang);
  ctx.translate(0, -base);
  ctx.globalAlpha = alpha;
  petalPath(ctx, len, hw);

  const g = ctx.createRadialGradient(0, -len * 0.1, len * 0.02, 0, -len * 0.1, len * 1.02);
  g.addColorStop(0, L.c0);
  g.addColorStop(0.5, L.c1);
  g.addColorStop(1, L.c2);
  ctx.fillStyle = g;
  ctx.fill();

  // soft outline + luminous rim highlight (brighter toward the tip)
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = L.edge;
  ctx.stroke();
  const rim = ctx.createLinearGradient(0, 0, 0, -len);
  rim.addColorStop(0, 'rgba(255,255,255,0.08)');
  rim.addColorStop(1, 'rgba(255,255,255,0.92)');
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = rim;
  ctx.stroke();

  // gentle central vein
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.1);
  ctx.quadraticCurveTo(hw * 0.08, -len * 0.45, 0, -len * 0.82);
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------- main factory ------------------------------ */
export function initLotusOmBreathing(containerElement, options = {}) {
  if (!containerElement || typeof containerElement.appendChild !== 'function') {
    throw new Error('initLotusOmBreathing: a valid container element is required.');
  }

  const cfg = {
    ...DEFAULTS,
    ...options,
    labels: { ...DEFAULTS.labels, ...(options.labels || {}) },
  };

  let inhaleSec = clamp(Number(cfg.inhaleSec) || 4, 1, 30);
  let exhaleSec = clamp(Number(cfg.exhaleSec) || 4, 1, 30);
  let omEnabled = !!cfg.omEnabled;
  let audioPath = cfg.audioPath;
  let disposed = false;

  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = reduceMotion ? 0.25 : 1;

  /* ----------------------------- fonts (optional) ---------------------------- */
  if (cfg.loadFonts && !document.getElementById(FONT_LINK_ID)) {
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href = FONT_URL;
    document.head.appendChild(link);
  }
  if (cfg.loadFonts && document.fonts && document.fonts.load) {
    try {
      document.fonts.load('500 16px "Noto Sans Devanagari"', 'अब साँस ॐ').catch(() => {});
      document.fonts.load('400 40px "Tiro Devanagari Hindi"', 'ॐ').catch(() => {});
    } catch (e) {
      /* fonts are decorative – ignore */
    }
  }

  /* --------------------------------- DOM ------------------------------------ */
  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'group');
  wrapper.setAttribute('aria-label', 'Lotus breathing guide');
  Object.assign(wrapper.style, {
    width: '100%',
    maxWidth: cfg.maxSize + 'px',
    margin: '0 auto',
    boxSizing: 'border-box',
    overflow: 'hidden',
    position: 'relative',
    borderRadius: cfg.borderRadius,
    lineHeight: '0',
  });

  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, {
    display: 'block',
    width: '100%',
    height: 'auto',
    aspectRatio: '1 / 1',
    maxWidth: '100%',
    background: cfg.background,
    borderRadius: cfg.borderRadius,
    touchAction: 'manipulation',
  });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Animated lotus that opens as you inhale and closes as you exhale');

  const live = document.createElement('div');
  live.setAttribute('aria-live', 'polite');
  Object.assign(live.style, {
    position: 'absolute', width: '1px', height: '1px', overflow: 'hidden',
    clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
  });

  wrapper.appendChild(canvas);
  wrapper.appendChild(live);
  containerElement.appendChild(wrapper);

  const ctx = canvas.getContext('2d', { alpha: true });
  let S = cfg.maxSize; // css size of the square canvas
  let dpr = 1;

  function resize() {
    const w = Math.floor(wrapper.clientWidth || canvas.clientWidth || 0);
    if (!w) return;
    S = Math.min(w, cfg.maxSize);
    dpr = clamp(window.devicePixelRatio || 1, 1, 3);
    const px = Math.round(S * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
  }
  resize();

  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(resize);
    ro.observe(wrapper);
  }
  window.addEventListener('resize', resize);

  let visible = true;
  let io = null;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
    });
    io.observe(wrapper);
  }

  /* ------------------------------- sprites ---------------------------------- */
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 64;
  {
    const s = sprite.getContext('2d');
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,250,215,1)');
    g.addColorStop(0.22, 'rgba(255,214,110,0.85)');
    g.addColorStop(0.55, 'rgba(255,190,70,0.25)');
    g.addColorStop(1, 'rgba(255,190,70,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 64, 64);
  }

  // Deterministic pseudo-random so the layout is stable between sessions
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const particles = Array.from({ length: 26 }, () => ({
    a: rand() * TAU,
    r: lerp(0.32, 1.3, Math.sqrt(rand())),
    sp: (0.25 + rand() * 0.6) * (rand() < 0.5 ? -1 : 1),
    size: 0.6 + rand() * 1.0,
    ph: rand() * TAU,
    fl: 0.5 + rand() * 0.9,
  }));

  /* --------------------------------- state ---------------------------------- */
  let running = false;
  let phase = 'inhale';
  let elapsed = 0;
  let startVal = REST;
  let endVal = 1;
  let bloom = REST;
  let bloomVel = 0;
  let time = 0;

  let omMix = omEnabled ? 1 : 0;
  let omGlow = 0.35;
  let waveEnv = 0;
  let ripClock = 0;
  let numAlpha = 0;
  let numT = 1;
  let lastNum = 0;
  let exhaleP = 0;

  let labelCur = cfg.labels.idle;
  let labelPrev = '';
  let labelT = 1;

  function setPhase(next) {
    phase = next;
    startVal = bloom;
    endVal = next === 'inhale' ? 1 : REST;
    elapsed = 0;
    live.textContent = next === 'inhale' ? cfg.labels.inhale : cfg.labels.exhale;
    if (typeof cfg.onPhaseChange === 'function') {
      try { cfg.onPhaseChange(next); } catch (e) { /* user callback error */ }
    }
  }

  /* --------------------------------- audio ---------------------------------- */
  const audio = {
    el: null, failed: false, level: 0, swell: 1,
    fromLevel: 0, toLevel: 0, fadeStart: 0, fadeMs: 1, timer: null, onDone: null,
    gestureBound: false,
  };

  function audioApply() {
    if (audio.el) {
      try { audio.el.volume = clamp(audio.level * audio.swell, 0, 1); } catch (e) { /* ignore */ }
    }
  }

  function audioFade(to, ms, onDone) {
    audio.fromLevel = audio.level;
    audio.toLevel = to;
    audio.fadeStart = performance.now();
    audio.fadeMs = Math.max(1, ms);
    audio.onDone = onDone || null;
    if (audio.timer) clearInterval(audio.timer);
    audio.timer = setInterval(() => {
      const t = clamp((performance.now() - audio.fadeStart) / audio.fadeMs, 0, 1);
      audio.level = lerp(audio.fromLevel, audio.toLevel, smooth(t));
      audioApply();
      if (t >= 1) {
        clearInterval(audio.timer);
        audio.timer = null;
        const done = audio.onDone;
        audio.onDone = null;
        if (done) done();
      }
    }, 40);
  }

  function audioEnsure() {
    if (audio.el || audio.failed) return audio.el;
    try {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      // Missing / undecodable file → stay silent, no console noise or exceptions.
      el.addEventListener('error', () => {
        audio.failed = true;
        if (audio.timer) { clearInterval(audio.timer); audio.timer = null; }
        audio.level = 0;
      });
      el.src = audioPath;
      audio.el = el;
    } catch (e) {
      audio.failed = true;
    }
    return audio.el;
  }

  function audioTeardown() {
    if (audio.timer) { clearInterval(audio.timer); audio.timer = null; }
    if (audio.el) {
      try {
        audio.el.pause();
        audio.el.removeAttribute('src');
        audio.el.load();
      } catch (e) { /* ignore */ }
    }
    audio.el = null;
    audio.level = 0;
  }

  const gestureEvents = ['pointerdown', 'keydown', 'touchstart'];
  function onGesture() {
    gestureEvents.forEach((e) => window.removeEventListener(e, onGesture, true));
    audio.gestureBound = false;
    audioSync();
  }
  function armGestureRetry() {
    if (audio.gestureBound) return;
    audio.gestureBound = true;
    gestureEvents.forEach((e) => window.addEventListener(e, onGesture, true));
  }

  function audioSync() {
    if (disposed) return;
    const want = omEnabled && running;
    if (want) {
      const el = audioEnsure();
      if (!el || audio.failed) return;
      if (el.paused) {
        try {
          const p = el.play();
          if (p && typeof p.catch === 'function') {
            p.catch((err) => {
              // Autoplay blocked → retry on next user gesture; other errors → silent.
              if (err && err.name === 'NotAllowedError') armGestureRetry();
            });
          }
        } catch (e) { /* silent */ }
      }
      audioFade(clamp(cfg.audioVolume, 0, 1), 1800);
    } else if (audio.el) {
      const el = audio.el;
      audioFade(0, 900, () => {
        if (!(omEnabled && running)) {
          try { el.pause(); } catch (e) { /* ignore */ }
        }
      });
    }
  }

  /* --------------------------------- update --------------------------------- */
  function currentLabel() {
    if (!running) return cfg.labels.idle;
    return phase === 'inhale' ? cfg.labels.inhale : cfg.labels.exhale;
  }

  function update(dt) {
    time += dt;

    if (running) {
      elapsed += dt;
      let dur = phase === 'inhale' ? inhaleSec : exhaleSec;
      let guard = 0;
      while (elapsed >= dur && guard++ < 4) {
        elapsed -= dur;
        bloom = endVal;
        setPhase(phase === 'inhale' ? 'exhale' : 'inhale');
        dur = phase === 'inhale' ? inhaleSec : exhaleSec;
      }
      const p = clamp(elapsed / dur, 0, 1);
      const prev = bloom;
      bloom = lerp(startVal, endVal, easeInOutSine(p));
      bloomVel = (bloom - prev) / Math.max(dt, 1e-4);
      if (phase === 'exhale') exhaleP = p;

      const total = Math.ceil(dur - 1e-6);
      const n = Math.max(1, total - Math.floor(elapsed + 1e-6));
      if (n !== lastNum) { lastNum = n; numT = 0; }
    } else {
      // critically damped spring settles the lotus back to the serene bud
      const k = 16;
      const target = REST + 0.018 * Math.sin(time * 1.1) * motion;
      const steps = Math.ceil(dt / 0.008);
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const acc = k * (target - bloom) - 2 * Math.sqrt(k) * bloomVel;
        bloomVel += acc * h;
        bloom += bloomVel * h;
      }
      lastNum = 0;
    }

    numT = Math.min(1, numT + dt / 0.35);
    numAlpha = damp(numAlpha, running ? 1 : 0, 6, dt);

    // label cross-fade
    const want = currentLabel();
    if (want !== labelCur) {
      labelPrev = labelCur;
      labelCur = want;
      labelT = 0;
    }
    labelT = Math.min(1, labelT + dt / 0.7);

    // Om visuals
    omMix = damp(omMix, omEnabled ? 1 : 0, 2.4, dt);
    const exhaling = running && phase === 'exhale';
    omGlow = damp(omGlow, exhaling ? 1 : 0.35, 2.2, dt);
    waveEnv = damp(waveEnv, exhaling ? 1 : 0, 2.6, dt);
    ripClock += dt * (1.5 / exhaleSec) * (0.25 + 0.75 * waveEnv);

    audio.swell = 0.8 + 0.2 * omGlow;
    if (audio.el && audio.level > 0) audioApply();
  }

  /* ---------------------------------- draw ---------------------------------- */
  function draw() {
    if (S < 10) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);

    const b = clamp(bloom, 0, 1.02);
    const cx = S / 2;
    const cy = S * lerp(0.53, 0.4, omMix);
    const R = S * lerp(0.29, 0.255, omMix);
    const ringR = R * 1.13;
    const Rp = R * lerp(0.84, 1, smooth(b));
    const t = time;

    /* --- soft golden aura that expands with the bloom --- */
    {
      const ar = R * (0.85 + 0.65 * b);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ar * 1.25);
      const a = 0.16 + 0.42 * b;
      g.addColorStop(0, `rgba(255,224,150,${a})`);
      g.addColorStop(0.55, `rgba(255,205,140,${a * 0.45})`);
      g.addColorStop(1, 'rgba(255,200,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    }

    /* --- breath ring (track + progress arc tied to the bloom) --- */
    {
      ctx.lineCap = 'round';
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(232,160,110,0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, TAU);
      ctx.stroke();

      const frac = clamp((b - REST) / (1 - REST), 0, 1) * (running ? 1 : 0);
      if (frac > 0.002) {
        const a0 = -Math.PI / 2;
        const a1 = a0 + TAU * frac;
        const g = ctx.createLinearGradient(cx - ringR, cy, cx + ringR, cy);
        g.addColorStop(0, '#F5B850');
        g.addColorStop(1, '#F08A7E');
        ctx.lineWidth = 3;
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, a0, a1);
        ctx.stroke();
        // luminous head
        const hx = cx + Math.cos(a1) * ringR;
        const hy = cy + Math.sin(a1) * ringR;
        ctx.globalAlpha = 0.9;
        ctx.drawImage(sprite, hx - 9, hy - 9, 18, 18);
        ctx.globalAlpha = 1;
      }
    }

    /* --- lotus petals --- */
    ctx.save();
    ctx.translate(cx, cy);
    const rot = t * 0.05 * motion;
    const opens = LAYERS.map((L) => {
      const x = clamp((b - L.lag) / (1 - L.lag), 0, 1);
      return lerp(x, smooth(x), 0.55);
    });

    for (let li = 0; li < LAYERS.length; li++) {
      drawLayer(LAYERS[li], opens[li], 0.97, 0, 1, li === 0 ? rot : -rot * 0.6 * (li));
      if (li === 1) {
        // faint inner shadow between the layers for depth
        const sg = ctx.createRadialGradient(0, 0, Rp * 0.1, 0, 0, Rp * 0.8 * (0.5 + 0.5 * opens[1]));
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(1, 'rgba(210,100,110,0.07)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, Rp * 0.85, 0, TAU);
        ctx.fill();
      }
    }

    /* stamen core */
    const stamenA = 0.3 + 0.7 * smooth(b);
    const coreR = R * lerp(0.2, 0.28, smooth(b));
    {
      ctx.globalAlpha = stamenA;
      const fil = 14;
      for (let i = 0; i < fil; i++) {
        const a = (i / fil) * TAU + t * 0.1 * motion;
        const r0 = coreR * 0.85;
        const r1 = coreR * (1.25 + 0.35 * smooth(b)) + Math.sin(t * 1.4 + i) * 0.8 * motion;
        ctx.strokeStyle = 'rgba(240,175,60,0.75)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.stroke();
        ctx.fillStyle = '#F2A93B';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r1, Math.sin(a) * r1, 1.5, 0, TAU);
        ctx.fill();
      }
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR * 2.4);
      glow.addColorStop(0, 'rgba(255,236,160,0.85)');
      glow.addColorStop(0.5, 'rgba(255,205,100,0.3)');
      glow.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 2.4, 0, TAU);
      ctx.fill();

      const disc = ctx.createRadialGradient(0, -coreR * 0.2, 0, 0, 0, coreR);
      disc.addColorStop(0, '#FFFDF0');
      disc.addColorStop(0.6, '#FFE9A0');
      disc.addColorStop(1, '#F7BE55');
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    /* closed-bud cover: outer petals fold over the inner ones as the lotus closes */
    const cover = smooth((0.6 - opens[0]) / 0.6);
    if (cover > 0.01) {
      drawLayer(LAYERS[0], opens[0], 0.93 * cover, (TAU / LAYERS[0].n) * 0.5, 0.94, rot);
    }
    ctx.restore();

    /* --- prana particles --- */
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const ang = p.a + t * p.sp * 0.28 * motion;
      const rr = p.r * R * (1.12 - 0.22 * b) + Math.sin(t * p.fl + p.ph) * 4 * motion;
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr * 0.94 - Math.sin(t * 0.5 * p.fl + p.ph) * 3 * motion;
      const tw = Math.sin(t * 1.3 * p.fl + p.ph);
      const a = (0.3 + 0.5 * tw * tw) * (0.5 + 0.5 * b);
      const sz = (6 + p.size * 7) * (S / 280);
      ctx.globalAlpha = a;
      ctx.drawImage(sprite, x - sz / 2, y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    /* --- countdown number (centre of the lotus) --- */
    if (numAlpha > 0.01 && lastNum > 0) {
      const haloR = R * 0.34;
      const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
      hg.addColorStop(0, `rgba(255,251,238,${0.92 * numAlpha})`);
      hg.addColorStop(0.65, `rgba(255,244,215,${0.7 * numAlpha})`);
      hg.addColorStop(1, 'rgba(255,240,205,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, TAU);
      ctx.fill();

      const e = easeOutCubic(numT);
      const sc = lerp(1.18, 1, e);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.globalAlpha = numAlpha * clamp(numT / 0.4 + 0.15, 0, 1);
      ctx.font = `600 ${(S * 0.092).toFixed(1)}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255,200,110,0.9)';
      ctx.shadowBlur = 8 * dpr;
      ctx.fillStyle = '#7B3A2D';
      ctx.fillText(String(lastNum), 0, S * 0.004);
      ctx.restore();
    }

    /* --- phase label (above the ring) --- */
    {
      const ly = S * lerp(0.115, 0.07, omMix);
      ctx.font = `500 ${(S * 0.058).toFixed(1)}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#9A4B3C';
      const e = smooth(labelT);
      if (labelPrev && e < 1) {
        ctx.globalAlpha = 1 - e;
        ctx.fillText(labelPrev, cx, ly - 5 * e);
      }
      ctx.globalAlpha = running || labelCur !== cfg.labels.idle ? e : e * 0.75;
      ctx.fillText(labelCur, cx, ly + 5 * (1 - e));
      ctx.globalAlpha = 1;
    }

    /* --- sacred ॐ with sound-wave ripples --- */
    if (omMix > 0.01) drawOm(cx, S * 0.85);
  }

  function drawLayer(L, o, alpha, angleShift, lenMul, rot) {
    const R = S * lerp(0.29, 0.255, omMix);
    const Rp = R * lerp(0.84, 1, smooth(clamp(bloom, 0, 1)));
    const step = TAU / L.n;
    const len = Rp * lerp(L.closedLen, L.len, o) * lenMul;
    const hw = Rp * L.hw * lerp(0.7, 1, o) * 1.15;
    const base = Rp * L.base * lerp(0.6, 1, o);
    for (let i = 0; i < L.n; i++) {
      const ang =
        i * step + L.offset + rot + angleShift +
        Math.sin(time * 0.8 + i * 1.7 + L.n) * 0.012 * motion;
      const vary =
        1 + (((i * 7 + L.n) % 5) - 2) * 0.012 + Math.sin(time * 0.6 + i * 2.3) * 0.02 * motion;
      drawPetal(ctx, L, len * vary, hw, base, ang, alpha);
    }
  }

  function drawOm(cx, cy) {
    const size = S * 0.17;
    ctx.save();
    ctx.globalAlpha = omMix;

    // concentric golden ripples (elliptical, they travel outward on exhale)
    if (waveEnv > 0.01) {
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const ph = (ripClock + k / 3) % 1;
        const rx = S * lerp(0.1, 0.225, easeOutCubic(ph));
        const a = Math.pow(1 - ph, 1.6) * 0.55 * waveEnv * omMix;
        ctx.strokeStyle = `rgba(236,166,52,${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, rx * 0.5, 0, 0, TAU);
        ctx.stroke();
      }
    }

    const pulse = 1 + 0.045 * waveEnv * Math.sin(Math.PI * exhaleP);
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.font = `400 ${size.toFixed(1)}px ${FONT_OM}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // luminous glow pass
    ctx.shadowColor = `rgba(255,190,70,${0.55 + 0.4 * omGlow})`;
    ctx.shadowBlur = (10 + 16 * omGlow) * dpr;
    ctx.fillStyle = 'rgba(247,185,70,0.9)';
    ctx.fillText('ॐ', 0, 0);

    // crisp golden gradient pass
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    const g = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
    g.addColorStop(0, '#FFD777');
    g.addColorStop(0.55, '#EDA032');
    g.addColorStop(1, '#C97A1F');
    ctx.fillStyle = g;
    ctx.fillText('ॐ', 0, 0);
    ctx.restore();
  }

  /* ------------------------------- main loop -------------------------------- */
  let raf = 0;
  let last = 0;
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = clamp((ts - last) / 1000, 0, 0.1);
    last = ts;
    if (dt <= 0) return;
    update(dt);
    if (visible) draw();
  }
  raf = requestAnimationFrame(frame);

  /* ---------------------------------- API ----------------------------------- */
  function start() {
    if (disposed || running) return;
    running = true;
    lastNum = 0;
    setPhase('inhale');
    audioSync();
  }

  function stop() {
    if (disposed || !running) return;
    running = false;
    live.textContent = '';
    audioSync();
  }

  function setPace(inhale, exhale) {
    if (disposed) return;
    const i = clamp(Number(inhale) || inhaleSec, 1, 30);
    const e = clamp(Number(exhale) || exhaleSec, 1, 30);
    if (running) {
      // preserve phase progress so the bloom never jumps
      const oldDur = phase === 'inhale' ? inhaleSec : exhaleSec;
      const newDur = phase === 'inhale' ? i : e;
      elapsed = (elapsed / oldDur) * newDur;
    }
    inhaleSec = i;
    exhaleSec = e;
  }

  function setOmEnabled(enabled) {
    if (disposed) return;
    omEnabled = !!enabled;
    audioSync();
  }

  function setAudioPath(url) {
    if (disposed || typeof url !== 'string' || !url) return;
    audioPath = url;
    audioTeardown();
    audio.failed = false;
    audioSync();
  }

  function dispose() {
    if (disposed) return;
    running = false;
    omEnabled = false;
    disposed = true;
    cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    if (io) io.disconnect();
    window.removeEventListener('resize', resize);
    gestureEvents.forEach((e) => window.removeEventListener(e, onGesture, true));
    audioTeardown();
    if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
  }

  if (cfg.autoStart) start();

  return { start, stop, setPace, setOmEnabled, setAudioPath, dispose };
}

export default initLotusOmBreathing;

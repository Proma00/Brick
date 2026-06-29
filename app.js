/**
 * BRK — The Element of Substance
 * app.js — Premium Glassmorphism V2 Interaction Engine
 */

'use strict';

/* ───────────────────────────────────────────────
   1. CONFIG & STATE
─────────────────────────────────────────────── */
const IS_SERVER = window.location.protocol === 'http:' || window.location.protocol === 'https:';

const CONFIG = {
  hero: {
    dir: './assets/hero/',
    totalFrames: 180,
  },
  rain: {
    dir: './assets/rain/',
    totalFrames: 188,
  },
  smoothFactor: 0.1, // inertia scroll dampening
};

const STATE = {
  heroFrames: [],
  rainFrames: [],
  heroLoaded: 0,
  rainLoaded: 0,
  heroCurrentFrame: 0,
  rainCurrentFrame: 0,
  heroTargetFrame: 0,
  rainTargetFrame: 0,
  heroAnimId: null,
  rainAnimId: null,
  totalToLoad: CONFIG.hero.totalFrames + CONFIG.rain.totalFrames,
  totalLoaded: 0,
  ready: false,
};

/* ───────────────────────────────────────────────
   2. INITIAL PRELOADER
─────────────────────────────────────────────── */
function padNum(n, len = 3) {
  return String(n).padStart(len, '0');
}

function buildFramePath(dir, index) {
  return dir + 'ezgif-frame-' + padNum(index) + '.jpg';
}

function preloadSequence(dir, count, onProgress) {
  return new Promise((resolve) => {
    const frames = new Array(count);
    let loaded = 0;

    for (let i = 1; i <= count; i++) {
      const img = new Image();
      const idx = i;
      img.src = buildFramePath(dir, idx);
      img.decoding = 'async';

      const checkDone = () => {
        frames[idx - 1] = img;
        loaded++;
        STATE.totalLoaded++;
        onProgress(STATE.totalLoaded, STATE.totalToLoad);
        if (loaded === count) resolve(frames);
      };

      img.onload = checkDone;
      img.onerror = () => {
        console.error(`Failed to load frame asset: ${img.src}`);
        checkDone();
      };
    }
  });
}

function updateLoader(loaded, total) {
  const pct = Math.round((loaded / total) * 100);
  const fill = document.getElementById('load-fill');
  const pctEl = document.getElementById('load-pct');
  const specEl = document.getElementById('load-spec');
  
  if (fill) fill.style.width = pct + '%';
  if (pctEl) pctEl.textContent = pct + '%';
  if (specEl) {
    if (pct < 50) {
      specEl.textContent = `CACHING HERO ASSETS [${loaded}/${total}]`;
    } else if (pct < 99) {
      specEl.textContent = `CACHING RAIN ASSETS [${loaded}/${total}]`;
    } else {
      specEl.textContent = 'CACHING COMPLETE';
    }
  }
}

function hideLoader() {
  const screen = document.getElementById('loading-screen');
  if (screen) {
    screen.classList.add('hidden');
  }
}

/* ───────────────────────────────────────────────
   3. CANVAS RENDERING
─────────────────────────────────────────────── */
function resizeCanvas(canvas, frames, currentFrame) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  drawFrame(canvas, frames, Math.round(currentFrame));
}

function drawFrame(canvas, frames, index) {
  if (!canvas || !frames || !frames.length) return;

  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.clientWidth;
  const ch = canvas.clientHeight;

  // Auto-resize if backing store size doesn't match client size * dpr
  if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const roundedIndex = Math.round(index);
  const frame = frames[Math.max(0, Math.min(roundedIndex, frames.length - 1))];
  if (!frame || !frame.complete || frame.naturalWidth === 0) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // High fidelity canvas drawing - cover fit
  const iw = frame.naturalWidth;
  const ih = frame.naturalHeight;
  const scale = Math.max(canvas.width / iw, canvas.height / ih);
  
  const w = iw * scale;
  const h = ih * scale;
  const x = (canvas.width - w) / 2;
  const y = (canvas.height - h) / 2;

  ctx.drawImage(frame, x, y, w, h);
}

/* ───────────────────────────────────────────────
   4. SCROLL INTERACTION & TRANSITIONS
─────────────────────────────────────────────── */
const heroCanvas = document.getElementById('hero-canvas');
const rainCanvas = document.getElementById('rain-canvas');

function updateAnimations() {
  const scrollY = window.scrollY;
  const viewportH = window.innerHeight;

  // ── Section 1: Hero Scrubber ──
  const heroSection = document.getElementById('hero-section');
  const heroSpace = document.getElementById('hero-scroll-space');
  if (heroSection && heroSpace) {
    const heroTop = heroSection.offsetTop;
    const heroH = heroSpace.offsetHeight;
    const heroProgress = Math.max(0, Math.min(1, (scrollY - heroTop) / (heroH - viewportH)));
    
    STATE.heroTargetFrame = heroProgress * (CONFIG.hero.totalFrames - 1);

    // Text slide up and scale-down mask reveal simulation
    const heading = document.getElementById('hero-heading');
    const specPanel = document.getElementById('hero-spec-panel');
    const heroTextPanel = document.getElementById('hero-text-panel');
    const hudTl = document.getElementById('hero-hud-tl');

    if (heroTextPanel) {
      // Parallax move up at exactly 0.5x speed
      const pY = (scrollY - heroTop) * 0.5;
      heroTextPanel.style.transform = `translate3d(0, ${pY}px, 0)`;
      heroTextPanel.style.opacity = (1 - heroProgress * 1.5).toString();
    }
    
    if (hudTl) {
      const pHud = (scrollY - heroTop) * 0.15;
      hudTl.style.transform = `translate3d(0, ${pHud}px, 0)`;
      hudTl.style.opacity = (1 - heroProgress * 2.0).toString();
    }

    if (heroProgress > 0.18) {
      specPanel?.classList.add('visible');
    } else {
      specPanel?.classList.remove('visible');
    }
  }

  // ── Section 2: Rain Scrubber & Transition ──
  const rainSection = document.getElementById('rain-section');
  const rainSpace = document.getElementById('rain-scroll-space');
  if (rainSection && rainSpace) {
    const rainTop = rainSection.offsetTop;
    const rainH = rainSpace.offsetHeight;
    const rainProgress = Math.max(0, Math.min(1, (scrollY - rainTop) / (rainH - viewportH)));

    STATE.rainTargetFrame = rainProgress * (CONFIG.rain.totalFrames - 1);

    // Matched element fade transition veil
    const veil = document.getElementById('transition-veil');
    if (veil) {
      // Fade veil out as user enters the rain section
      const transitionThreshold = 0.2; // 20% scroll space transition
      const fadeProgress = Math.max(0, Math.min(1, rainProgress / transitionThreshold));
      veil.style.opacity = (1 - fadeProgress).toString();
    }

    // Dynamic blur adjustment on persistent glass panels
    const blurVal = 20 + Math.round(rainProgress * 10); // 20px -> 30px blur
    document.documentElement.style.setProperty('--glass-blur', blurVal + 'px');

    // Right full height panel parallax entry
    const rainTextPanel = document.getElementById('rain-text-panel');
    if (rainTextPanel) {
      const rainOffset = Math.max(0, scrollY - rainTop);
      const parallaxY = rainOffset * 0.12;
      rainTextPanel.style.transform = `translate3d(0, -${parallaxY}px, 0)`;
    }

    // Update frame counter
    const frameCounterVal = document.getElementById('fc-val');
    if (frameCounterVal) {
      const current = Math.round(STATE.rainCurrentFrame) + 1;
      frameCounterVal.textContent = `${padNum(current)}/188`;
    }
  }

  // ── Capsule Nav Scroll Class ──
  const siteNav = document.getElementById('site-nav');
  if (siteNav) {
    if (scrollY > 50) {
      siteNav.classList.add('scrolled');
    } else {
      siteNav.classList.remove('scrolled');
    }
  }

  // ── Hide Scroll Cue ──
  const scrollCue = document.getElementById('scroll-cue');
  if (scrollCue) {
    if (scrollY > 100) {
      scrollCue.classList.add('hidden');
    } else {
      scrollCue.classList.remove('hidden');
    }
  }
}

// Raf scrub loop
function scrubLoop() {
  // Hero canvas inertia
  const heroDiff = STATE.heroTargetFrame - STATE.heroCurrentFrame;
  if (Math.abs(heroDiff) > 0.05) {
    STATE.heroCurrentFrame += heroDiff * CONFIG.smoothFactor;
    drawFrame(heroCanvas, STATE.heroFrames, STATE.heroCurrentFrame);
  }

  // Rain canvas inertia
  const rainDiff = STATE.rainTargetFrame - STATE.rainCurrentFrame;
  if (Math.abs(rainDiff) > 0.05) {
    STATE.rainCurrentFrame += rainDiff * CONFIG.smoothFactor;
    drawFrame(rainCanvas, STATE.rainFrames, STATE.rainCurrentFrame);
  }

  requestAnimationFrame(scrubLoop);
}

/* ───────────────────────────────────────────────
   5. NAVIGATION
─────────────────────────────────────────────── */
function initNavigation() {
  const btn = document.getElementById('hamburger-btn');
  const drawer = document.getElementById('mobile-drawer');
  
  if (btn && drawer) {
    btn.addEventListener('click', () => {
      const active = btn.classList.toggle('active');
      drawer.classList.toggle('open', active);
      btn.setAttribute('aria-expanded', String(active));
      drawer.setAttribute('aria-hidden', String(!active));
    });

    drawer.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        btn.classList.remove('active');
        drawer.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        drawer.setAttribute('aria-hidden', 'true');
      });
    });
  }
}

/* ───────────────────────────────────────────────
   6. MONOLITH PHYSICS STACKING GAME
─────────────────────────────────────────────── */
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

function playSynthesizedHaptic(type) {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'thud') {
      // 120Hz -> 28Hz sweep + noise crunch
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.15);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(200, now);

      gain.gain.setValueAtTime(0.8, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);

      // Low end punch sub sweep
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(55, now);
      sub.frequency.linearRampToValueAtTime(20, now + 0.12);
      subGain.gain.setValueAtTime(0.9, now);
      subGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
      sub.connect(subGain);
      subGain.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.2);

    } else if (type === 'perfect') {
      // Premium crystal chime chord
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0, now + idx * 0.05);
        gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.05 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.5);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.6);
      });

    } else if (type === 'crash') {
      // White noise crumbling decay sweep
      const bufferSize = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.5);
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(250, now);
      filter.frequency.exponentialRampToValueAtTime(60, now + 0.45);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.75, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.5);
    }
  } catch (e) {
    console.warn("Haptic synthesis failed: ", e);
  }
}

function initGame() {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;

  const scoreEl = document.getElementById('game-score');
  const statusEl = document.getElementById('game-status');
  const startOverlay = document.getElementById('game-start');
  const overOverlay = document.getElementById('game-over');
  const finalScoreEl = document.getElementById('game-final-score');
  const restartBtn = document.getElementById('game-restart');
  const veil = document.getElementById('perfect-veil');
  
  // Spec info panels
  const panelPerfect = document.getElementById('gip-perfect');
  const panelBest = document.getElementById('gip-best');

  const W = 800;
  const H = 500;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.scale(dpr, dpr);

  const BRICK_H = 24;
  const BASE_W = 160;
  
  let stack = [];
  let moving = null;
  let score = 0;
  let best = 0;
  let perfectCount = 0;
  let perfectStreak = 0;
  let phase = 'idle'; // idle, playing, gameOver
  let speed = 2.5;
  let viewY = 0;
  let targetViewY = 0;

  function resetGame() {
    stack = [];
    moving = null;
    score = 0;
    perfectStreak = 0;
    phase = 'idle';
    speed = 2.5;
    viewY = 0;
    targetViewY = 0;

    // Platform brick
    const bx = (W - BASE_W) / 2;
    stack.push({
      x: bx,
      y: H - 40 - BRICK_H,
      w: BASE_W,
      color: '#404040'
    });

    if (scoreEl) scoreEl.textContent = '00';
    if (statusEl) statusEl.textContent = 'INITIALISED';
    if (panelPerfect) panelPerfect.textContent = '0';
    
    render();
  }

  function spawnMoving() {
    const top = stack[stack.length - 1];
    moving = {
      x: Math.random() < 0.5 ? -top.w : W,
      y: top.y - BRICK_H - 2,
      w: top.w,
      dir: Math.random() < 0.5 ? 1 : -1,
      color: '#8B1A1A' // terracotta red
    };
    speed = 2.5 + score * 0.15; // smooth speed ramp
  }

  function drop() {
    if (phase !== 'playing' || !moving) return;

    const top = stack[stack.length - 1];
    const topL = top.x;
    const topR = top.x + top.w;

    const movL = moving.x;
    const movR = moving.x + moving.w;

    const overlapL = Math.max(topL, movL);
    const overlapR = Math.min(topR, movR);
    const overlapW = overlapR - overlapL;

    if (overlapW <= 0) {
      // Missed structural lock
      triggerGameOver();
      return;
    }

    const diff = Math.abs(overlapL - topL);
    const isPerfect = diff <= 4;

    let placedW = overlapW;
    let placedX = overlapL;

    if (isPerfect) {
      // Align snaps perfectly on minor offset
      placedX = topL;
      placedW = top.w;
      perfectStreak++;
      perfectCount++;
      if (panelPerfect) panelPerfect.textContent = String(perfectCount);
      playSynthesizedHaptic('perfect');
      triggerPerfectFlash();
    } else {
      perfectStreak = 0;
      playSynthesizedHaptic('thud');
    }

    stack.push({
      x: placedX,
      y: moving.y,
      w: placedW,
      color: isPerfect ? '#A03024' : '#8B1A1A'
    });

    score++;
    if (scoreEl) scoreEl.textContent = String(score).padStart(2, '0');
    if (statusEl) {
      statusEl.textContent = isPerfect ? 'PERFECT LOCK' : 'PLACED';
    }

    // Camera pan up logic
    const stackHeight = H - 40 - (stack.length * BRICK_H);
    if (stackHeight - targetViewY < H * 0.4) {
      targetViewY += BRICK_H;
    }

    moving = null;
    spawnMoving();
  }

  function triggerGameOver() {
    phase = 'gameOver';
    moving = null;
    playSynthesizedHaptic('crash');
    if (finalScoreEl) finalScoreEl.textContent = String(score).padStart(2, '0');
    if (score > best) {
      best = score;
      if (panelBest) panelBest.textContent = String(best);
    }
    if (overOverlay) {
      overOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  function triggerPerfectFlash() {
    if (veil) {
      veil.classList.remove('flash');
      void veil.offsetWidth; // trigger layout reflow
      veil.classList.add('flash');
    }
  }

  function start() {
    resetGame();
    phase = 'playing';
    if (startOverlay) startOverlay.setAttribute('aria-hidden', 'true');
    if (overOverlay) overOverlay.setAttribute('aria-hidden', 'true');
    spawnMoving();
    canvas.focus(); // Focus canvas for keyboard controls
  }

  // Draw 3D Shaded Brick Block with premium gradients and sheen
  function drawBrick(b) {
    const y = b.y - viewY;
    if (y > H || y < -BRICK_H) return; // culled

    // Create a rich 3D gradient for the brick block
    const grad = ctx.createLinearGradient(b.x, y, b.x, y + BRICK_H);
    if (b.color === '#8B1A1A' || b.color === '#A03024') {
      // Premium terracotta red shades
      grad.addColorStop(0, '#A63326'); // bright top highlight
      grad.addColorStop(0.3, '#8C2518'); // rich middle
      grad.addColorStop(1, '#5C120B'); // dark bottom shadow
    } else if (b.color === '#404040') {
      // Platform base block (dark anthracite concrete)
      grad.addColorStop(0, '#555555');
      grad.addColorStop(0.3, '#3A3A3A');
      grad.addColorStop(1, '#222222');
    } else {
      // Generic fallback
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, '#000000');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(b.x, y, b.w, BRICK_H);

    // Bevel highlights & shadow occlusions
    // Top highlight (stark reflection edge)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(b.x + 1, y + 1, b.w - 2, 1);

    // Left border light sweep
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fillRect(b.x + 1, y + 1, 1, BRICK_H - 2);

    // Bottom dark shadow line
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(b.x + 1, y + BRICK_H - 2, b.w - 2, 1);

    // Right shadow border
    ctx.fillRect(b.x + b.w - 2, y + 1, 1, BRICK_H - 1);

    // Specular sheen overlay
    const sheen = ctx.createLinearGradient(b.x, y, b.x + b.w, y);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(0.2, 'rgba(255, 255, 255, 0.05)');
    sheen.addColorStop(0.25, 'rgba(255, 255, 255, 0.12)');
    sheen.addColorStop(0.3, 'rgba(255, 255, 255, 0.05)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(b.x, y, b.w, BRICK_H);
  }

  function render() {
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, W, H);

    // Subtle technical grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    const gridSpacing = 20;
    
    for (let x = 0; x < W; x += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    
    for (let y = -Math.round(viewY) % gridSpacing; y < H; y += gridSpacing) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Stacking blocks
    stack.forEach(drawBrick);

    // Moving block
    if (moving) {
      drawBrick(moving);

      // Sharp ultra-thin white laser alignment guide line
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(moving.x + moving.w / 2, 0);
      ctx.lineTo(moving.x + moving.w / 2, H);
      ctx.stroke();
    }
  }

  function loop() {
    if (phase === 'playing') {
      // Interpolate view camera
      viewY += (targetViewY - viewY) * 0.08;

      if (moving) {
        moving.x += moving.dir * speed;
        if (moving.x <= 0) {
          moving.x = 0;
          moving.dir = 1;
        } else if (moving.x + moving.w >= W) {
          moving.x = W - moving.w;
          moving.dir = -1;
        }
      }
    }

    render();
    requestAnimationFrame(loop);
  }

  // Interactive controls
  canvas.addEventListener('click', (e) => {
    e.stopPropagation();
    if (phase === 'idle' || phase === 'gameOver') {
      start();
    } else if (phase === 'playing') {
      drop();
    }
  });

  startOverlay?.addEventListener('click', (e) => {
    e.stopPropagation();
    start();
  });

  canvas.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      if (phase === 'idle' || phase === 'gameOver') {
        start();
      } else if (phase === 'playing') {
        drop();
      }
    }
  });

  restartBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    start();
  });

  // Run start frame loop
  resetGame();
  loop();
}

/* ───────────────────────────────────────────────
   7. RUNTIME INITIALIZATION
─────────────────────────────────────────────── */
async function init() {
  initNavigation();

  // Resize sequences
  window.addEventListener('resize', () => {
    resizeCanvas(heroCanvas, STATE.heroFrames, STATE.heroCurrentFrame);
    resizeCanvas(rainCanvas, STATE.rainFrames, STATE.rainCurrentFrame);
  });

  // Load and cache frame sequences in parallel
  const [heroSeq, rainSeq] = await Promise.all([
    preloadSequence(CONFIG.hero.dir, CONFIG.hero.totalFrames, updateLoader),
    preloadSequence(CONFIG.rain.dir, CONFIG.rain.totalFrames, updateLoader),
  ]);

  STATE.heroFrames = heroSeq;
  STATE.rainFrames = rainSeq;
  STATE.ready = true;

  // Render initial static states
  resizeCanvas(heroCanvas, STATE.heroFrames, 0);
  resizeCanvas(rainCanvas, STATE.rainFrames, 0);

  // Fade overlay
  hideLoader();

  // Scrub frame animation loop
  scrubLoop();

  // Stacking installation
  initGame();

  // Bind scrubber callback
  window.addEventListener('scroll', updateAnimations, { passive: true });
  updateAnimations();
}

document.addEventListener('DOMContentLoaded', init);

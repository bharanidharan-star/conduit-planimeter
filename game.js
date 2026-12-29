// ============================================================================
// CONDUIT PLANIMETER - 2D HTML5 Canvas Game & Menu System
// Futuristic Electrical Substation Theme
// ============================================================================

const bgCanvas = document.getElementById("bg-canvas");
const bgCtx = bgCanvas.getContext("2d");

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

// Screens
const screens = {
  menu: document.getElementById("menu-screen"),
  levels: document.getElementById("levels-screen"),
  instructions: document.getElementById("instructions-screen"),
  settings: document.getElementById("settings-screen"),
  exit: document.getElementById("exit-screen"),
  game: document.getElementById("game-screen"),
};

// Menu & Panel DOM
const menuPlayBtn = document.getElementById("menu-play-btn");
const menuPlaySectorEl = document.getElementById("menu-play-sector");
const menuLevelsBtn = document.getElementById("menu-levels-btn");
const menuInstructionsBtn = document.getElementById("menu-instructions-btn");
const menuSettingsBtn = document.getElementById("menu-settings-btn");
const menuExitBtn = document.getElementById("menu-exit-btn");
const levelGridEl = document.getElementById("level-grid");
const backToMenuBtns = document.querySelectorAll(".back-to-menu-btn");

// Settings DOM
const settingGlowEl = document.getElementById("setting-glow");
const settingBgFxEl = document.getElementById("setting-bg-fx");
const settingParticlesEl = document.getElementById("setting-particles");
const settingSoundEl = document.getElementById("setting-sound");
const settingMusicEl = document.getElementById("setting-music");
const saveSettingsBtn = document.getElementById("save-settings-btn");
const resetProgressBtn = document.getElementById("reset-progress-btn");

// Exit DOM
const exitCancelBtn = document.getElementById("exit-cancel-btn");
const exitConfirmBtn = document.getElementById("exit-confirm-btn");
const standbyMsgEl = document.getElementById("standby-msg");

// HUD DOM
const sectorLabelEl = document.getElementById("sector-label");
const scoreValueEl = document.getElementById("score-value");
const areaValueEl = document.getElementById("area-value");
const targetValueEl = document.getElementById("target-value");
const coresValueEl = document.getElementById("cores-value");
const capturedPctValueEl = document.getElementById("captured-pct-value");
const healthValueEl = document.getElementById("health-value");
const healthBarEl = document.getElementById("health-bar");
const captureBarEl = document.getElementById("capture-bar");
const timerValueEl = document.getElementById("timer-value");
const dangerBadgeEl = document.getElementById("danger-badge");
const statusToastEl = document.getElementById("status-toast");
const tutorialBannerEl = document.getElementById("tutorial-banner");
const victoryOverlayEl = document.getElementById("victory-overlay");
const victoryTitleEl = document.getElementById("victory-title");
const victoryStatsEl = document.getElementById("victory-stats");
const victoryNextBtn = document.getElementById("victory-next-btn");
const victoryReplayBtn = document.getElementById("victory-replay-btn");
const victoryMenuBtn = document.getElementById("victory-menu-btn");
const gameoverOverlayEl = document.getElementById("gameover-overlay");
const gameoverStatsEl = document.getElementById("gameover-stats");
const gameoverRetryBtn = document.getElementById("gameover-retry-btn");
const gameoverMenuBtn = document.getElementById("gameover-menu-btn");
const hudMenuBtn = document.getElementById("hud-menu-btn");
const undoBtn = document.getElementById("undo-btn");
const clearBtn = document.getElementById("clear-btn");
const resetBtn = document.getElementById("reset-btn");

// ============================================================================
// Configuration, Persistent Settings & Game Variables
// ============================================================================

const TOTAL_SECTORS = 5;

const CONFIG = {
  gridSize: 48,
  areaPerCell: 10,
  closeLoopRadius: 22,
  colors: {
    bg: "#07101d",
    gridMinor: "rgba(34, 211, 238, 0.08)",
    gridMajor: "rgba(34, 211, 238, 0.17)",
    junction: "rgba(125, 211, 252, 0.35)",
    junctionHover: "#22d3ee",
    conduit: "#22d3ee",
    conduitGlow: "rgba(34, 211, 238, 0.45)",
    loopFill: "rgba(16, 185, 129, 0.16)",
    loopStroke: "#10b981",
    core: "#10b981",
    coreGlow: "rgba(16, 185, 129, 0.55)",
    hazard: "#ef4444",
    hazardGlow: "rgba(239, 68, 68, 0.55)",
    amber: "#f59e0b",
  },
};

const defaultSettings = {
  glow: true,
  bgFx: true,
  particles: true,
  sound: true,
  music: true,
};

let settings = { ...defaultSettings };
let unlockedSector = 1;
let completedSectors = new Set();
let bestScores = {};
let bestStars = {};

try {
  const savedSettings = JSON.parse(localStorage.getItem("cp_settings") || "null");
  if (savedSettings) settings = { ...defaultSettings, ...savedSettings };
  const savedSector = parseInt(localStorage.getItem("cp_unlocked_sector") || "1", 10);
  if (!Number.isNaN(savedSector) && savedSector >= 1) {
    unlockedSector = Math.min(savedSector, TOTAL_SECTORS);
  }
  const savedCompleted = JSON.parse(localStorage.getItem("cp_completed_sectors") || "[]");
  if (Array.isArray(savedCompleted)) {
    completedSectors = new Set(savedCompleted);
  }
  bestScores = JSON.parse(localStorage.getItem("cp_best_scores") || "{}") || {};
  bestStars = JSON.parse(localStorage.getItem("cp_best_stars") || "{}") || {};
} catch {
  // Ignore storage errors
}

const gameState = {
  activeScreen: "menu",
  running: false,
  sector: 1,
  score: 0,
  targetArea: 120,
  measuredArea: 0,
  loopClosed: false,
  loopPoints: [],
  hoverNode: null,
  mouse: { x: 0, y: 0, inside: false },
  cores: [],
  hazards: [],
  cellStates: [], // 2D array: 'uncaptured' | 'captured' | 'safe' | 'danger'
  particles: [],
  sectorTimer: 0,
  sectorHits: 0,
  pulseTime: 0,
  lastFrameTime: 0,
  toastTimer: null,
  viewport: { width: 960, height: 580, offsetX: 0, offsetY: 0, cols: 0, rows: 0 },
  player: {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 14,
    angle: 0,
    speed: 280,
    accel: 1600,
    friction: 10,
    bobPhase: 0,
    hitCooldown: 0,
    trailTimer: 0,
    health: 100,
  },
  damageFlash: 0,
  keys: new Set(),
};

// Ambient background animation nodes
const bgState = {
  width: window.innerWidth,
  height: window.innerHeight,
  pulses: [],
};

// ============================================================================
// Subtle Web Audio Synth
// ============================================================================

let audioCtx = null;
let musicInterval = null;
let musicStep = 0;

function ensureAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function updateBackgroundMusic() {
  if (!settings.music) {
    if (musicInterval) {
      clearInterval(musicInterval);
      musicInterval = null;
    }
    return;
  }
  if (musicInterval) return;

  const notes = [110, 130.81, 146.83, 164.81, 146.83, 130.81, 98, 123.47];
  musicInterval = setInterval(() => {
    if (!settings.music || gameState.activeScreen !== "game") return;
    try {
      const ctxA = ensureAudioCtx();
      const osc = ctxA.createOscillator();
      const gain = ctxA.createGain();
      osc.type = "triangle";
      osc.frequency.value = notes[musicStep % notes.length];
      musicStep++;
      gain.gain.setValueAtTime(0.018, ctxA.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + 0.42);
      osc.connect(gain);
      gain.connect(ctxA.destination);
      osc.start();
      osc.stop(ctxA.currentTime + 0.44);
    } catch {
      // Ignore audio errors before user gesture
    }
  }, 520);
}

function playTone(freq = 520, duration = 0.08, type = "sine", volume = 0.04) {
  if (!settings.sound) return;
  try {
    const ctxA = ensureAudioCtx();
    const osc = ctxA.createOscillator();
    const gain = ctxA.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, ctxA.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctxA.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctxA.destination);
    osc.start();
    osc.stop(ctxA.currentTime + duration);
  } catch {
    // Audio unavailable
  }
}

// ============================================================================
// Screen Navigation
// ============================================================================

function showScreen(name) {
  gameState.activeScreen = name;
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle("active", key === name);
  });

  if (name === "game") {
    gameState.running = true;
    resizeCanvas();
    updateBackgroundMusic();
  } else {
    gameState.running = false;
  }

  if (name === "levels") renderLevelGrid();
  if (name === "settings") syncSettingsUI();
  if (name === "exit") standbyMsgEl.hidden = true;
  if (name === "menu") {
    menuPlaySectorEl.textContent = String(unlockedSector).padStart(2, "0");
  }
}

function renderLevelGrid() {
  levelGridEl.innerHTML = "";
  for (let i = 1; i <= TOTAL_SECTORS; i++) {
    const unlocked = i <= unlockedSector;
    const completed = completedSectors.has(i);
    const cores = i === 1 ? 2 : Math.min(3 + Math.floor((i - 1) / 2), 6);
    const hazards = i === 1 ? 0 : Math.min(1 + Math.floor(i / 2), 4);
    const target = 80 + i * 40;
    const stars = bestStars[i] || 0;
    const starText = stars > 0 ? `<span class="accent-amber">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</span>` : "";
    const statusLabel = completed
      ? `<span class="text-emerald">✓ COMPLETED</span> ${starText}`
      : unlocked
        ? '<span class="accent-amber">● AVAILABLE</span>'
        : "LOCKED • CLEAR PREVIOUS";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-tile";
    btn.disabled = !unlocked;
    btn.innerHTML = `
      <div class="level-num">SECTOR ${String(i).padStart(2, "0")}</div>
      <div class="level-meta">
        ${statusLabel}<br/>
        ${unlocked ? `CORES: ${cores} &bull; HAZARDS: ${hazards}<br/>TARGET: ${target} m&sup2;` : ""}
      </div>
    `;
    btn.addEventListener("click", () => {
      playTone(620, 0.09, "triangle");
      setupSector(i);
      showScreen("game");
      showToast(`SECTOR ${String(i).padStart(2, "0")} INITIALIZED`);
    });
    levelGridEl.appendChild(btn);
  }
}

function syncSettingsUI() {
  settingGlowEl.checked = settings.glow;
  settingBgFxEl.checked = settings.bgFx;
  settingParticlesEl.checked = settings.particles;
  settingSoundEl.checked = settings.sound;
  if (settingMusicEl) settingMusicEl.checked = settings.music;
}

function saveSettings() {
  settings.glow = settingGlowEl.checked;
  settings.bgFx = settingBgFxEl.checked;
  settings.particles = settingParticlesEl.checked;
  settings.sound = settingSoundEl.checked;
  if (settingMusicEl) settings.music = settingMusicEl.checked;
  updateBackgroundMusic();
  try {
    localStorage.setItem("cp_settings", JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// Futuristic Ambient Background Canvas
// ============================================================================

function resizeBgCanvas() {
  bgState.width = window.innerWidth;
  bgState.height = window.innerHeight;
  bgCanvas.width = bgState.width;
  bgCanvas.height = bgState.height;

  bgState.pulses = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    bgState.pulses.push({
      x: Math.random() * bgState.width,
      y: Math.random() * bgState.height,
      horizontal: Math.random() > 0.5,
      speed: 35 + Math.random() * 55,
      length: 50 + Math.random() * 90,
      alpha: 0.25 + Math.random() * 0.4,
    });
  }
}

function renderBackground(dt) {
  const { width, height } = bgState;
  const t = performance.now() * 0.001;

  bgCtx.fillStyle = "#040810";
  bgCtx.fillRect(0, 0, width, height);

  // Dual drifting cinematic neon radial glows
  const cx1 = width * (0.28 + Math.sin(t * 0.25) * 0.08);
  const cy1 = height * (0.35 + Math.cos(t * 0.2) * 0.08);
  const g1 = bgCtx.createRadialGradient(cx1, cy1, 20, cx1, cy1, width * 0.55);
  g1.addColorStop(0, "rgba(34, 211, 238, 0.2)");
  g1.addColorStop(0.45, "rgba(14, 165, 233, 0.07)");
  g1.addColorStop(1, "rgba(4, 8, 16, 0)");
  bgCtx.fillStyle = g1;
  bgCtx.fillRect(0, 0, width, height);

  const cx2 = width * (0.74 + Math.cos(t * 0.22) * 0.07);
  const cy2 = height * (0.68 + Math.sin(t * 0.18) * 0.07);
  const g2 = bgCtx.createRadialGradient(cx2, cy2, 20, cx2, cy2, width * 0.5);
  g2.addColorStop(0, "rgba(16, 185, 129, 0.16)");
  g2.addColorStop(0.5, "rgba(99, 102, 241, 0.06)");
  g2.addColorStop(1, "rgba(4, 8, 16, 0)");
  bgCtx.fillStyle = g2;
  bgCtx.fillRect(0, 0, width, height);

  // Background circuit grid
  const step = 64;
  bgCtx.strokeStyle = "rgba(34, 211, 238, 0.075)";
  bgCtx.lineWidth = 1;
  bgCtx.beginPath();
  for (let x = 0; x < width; x += step) {
    bgCtx.moveTo(x, 0);
    bgCtx.lineTo(x, height);
  }
  for (let y = 0; y < height; y += step) {
    bgCtx.moveTo(0, y);
    bgCtx.lineTo(width, y);
  }
  bgCtx.stroke();

  if (!settings.bgFx) return;

  // Flowing plasma pulses along grid lines
  for (const p of bgState.pulses) {
    bgCtx.save();
    if (p.horizontal) {
      p.x += p.speed * dt;
      if (p.x - p.length > width) p.x = -p.length;
      const g = bgCtx.createLinearGradient(p.x - p.length, p.y, p.x, p.y);
      g.addColorStop(0, "rgba(34, 211, 238, 0)");
      g.addColorStop(1, `rgba(34, 211, 238, ${p.alpha})`);
      bgCtx.strokeStyle = g;
      bgCtx.shadowColor = "rgba(34, 211, 238, 0.7)";
      bgCtx.shadowBlur = 10;
      bgCtx.lineWidth = 2.2;
      bgCtx.beginPath();
      bgCtx.moveTo(p.x - p.length, p.y);
      bgCtx.lineTo(p.x, p.y);
      bgCtx.stroke();
    } else {
      p.y += p.speed * dt;
      if (p.y - p.length > height) p.y = -p.length;
      const g = bgCtx.createLinearGradient(p.x, p.y - p.length, p.x, p.y);
      g.addColorStop(0, "rgba(16, 185, 129, 0)");
      g.addColorStop(1, `rgba(16, 185, 129, ${p.alpha * 0.9})`);
      bgCtx.strokeStyle = g;
      bgCtx.shadowColor = "rgba(16, 185, 129, 0.65)";
      bgCtx.shadowBlur = 10;
      bgCtx.lineWidth = 2.2;
      bgCtx.beginPath();
      bgCtx.moveTo(p.x, p.y - p.length);
      bgCtx.lineTo(p.x, p.y);
      bgCtx.stroke();
    }
    bgCtx.restore();
  }

  // Subtle ambient lightning arc flicker
  if (Math.sin(t * 7.3) > 0.94) {
    const lx = width * (0.15 + ((Math.floor(t * 3) * 37) % 70) / 100);
    const ly = height * 0.1;
    bgCtx.save();
    bgCtx.strokeStyle = "rgba(125, 211, 252, 0.45)";
    bgCtx.shadowColor = "#22d3ee";
    bgCtx.shadowBlur = 14;
    bgCtx.lineWidth = 1.5;
    bgCtx.beginPath();
    bgCtx.moveTo(lx, ly);
    for (let s = 1; s <= 5; s++) {
      bgCtx.lineTo(lx + (Math.random() - 0.5) * 36, ly + s * (height * 0.12));
    }
    bgCtx.stroke();
    bgCtx.restore();
  }

  // Cinematic dark vignette
  const vig = bgCtx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.72);
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(2, 5, 12, 0.62)");
  bgCtx.fillStyle = vig;
  bgCtx.fillRect(0, 0, width, height);
}

// ============================================================================
// Game Canvas Sizing & Grid Initialization
// ============================================================================

function resizeCanvas() {
  const stage = canvas.parentElement;
  if (!stage) return;
  const rect = stage.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(320, Math.floor(rect.width * dpr));
  canvas.height = Math.max(240, Math.floor(rect.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  gameState.viewport.width = rect.width;
  gameState.viewport.height = rect.height;

  const cols = Math.floor((rect.width - 40) / CONFIG.gridSize);
  const rows = Math.floor((rect.height - 40) / CONFIG.gridSize);
  gameState.viewport.cols = Math.max(6, cols);
  gameState.viewport.rows = Math.max(4, rows);

  const gridPixelW = gameState.viewport.cols * CONFIG.gridSize;
  const gridPixelH = gameState.viewport.rows * CONFIG.gridSize;
  gameState.viewport.offsetX = Math.floor((rect.width - gridPixelW) / 2);
  gameState.viewport.offsetY = Math.floor((rect.height - gridPixelH) / 2);

  syncEntityPositions();
}

function gridToScreen(gx, gy) {
  return {
    x: gameState.viewport.offsetX + gx * CONFIG.gridSize,
    y: gameState.viewport.offsetY + gy * CONFIG.gridSize,
  };
}

function screenToNearestGrid(x, y) {
  const gx = Math.round((x - gameState.viewport.offsetX) / CONFIG.gridSize);
  const gy = Math.round((y - gameState.viewport.offsetY) / CONFIG.gridSize);
  const clampedGx = Math.max(0, Math.min(gameState.viewport.cols, gx));
  const clampedGy = Math.max(0, Math.min(gameState.viewport.rows, gy));
  const pos = gridToScreen(clampedGx, clampedGy);
  return { gx: clampedGx, gy: clampedGy, x: pos.x, y: pos.y };
}

function syncEntityPositions() {
  for (const pt of gameState.loopPoints) {
    const pos = gridToScreen(pt.gx, pt.gy);
    pt.x = pos.x;
    pt.y = pos.y;
  }
  for (const core of gameState.cores) {
    const pos = gridToScreen(core.gx, core.gy);
    core.x = pos.x;
    core.y = pos.y;
  }
  for (const hazard of gameState.hazards) {
    const pos = gridToScreen(hazard.gx, hazard.gy);
    hazard.x = pos.x;
    hazard.y = pos.y;
  }
}

// ============================================================================
// Sector Generation
// ============================================================================

function setupSector(sectorNumber) {
  gameState.sector = sectorNumber;
  gameState.loopPoints = [];
  gameState.loopClosed = false;
  gameState.measuredArea = 0;
  gameState.cores = [];
  gameState.hazards = [];

  // Slightly denser grid for Sector 2+ to create a larger, more complex arena
  CONFIG.gridSize = sectorNumber === 1 ? 52 : sectorNumber === 2 ? 44 : 40;

  // Unique environment palette per sector
  const palettes = {
    1: { bg: "#07101d", major: "rgba(34, 211, 238, 0.2)", minor: "rgba(34, 211, 238, 0.08)" },
    2: { bg: "#061418", major: "rgba(20, 184, 166, 0.22)", minor: "rgba(20, 184, 166, 0.09)" },
    3: { bg: "#090d1f", major: "rgba(129, 140, 248, 0.22)", minor: "rgba(129, 140, 248, 0.08)" },
    4: { bg: "#121010", major: "rgba(245, 158, 11, 0.22)", minor: "rgba(245, 158, 11, 0.08)" },
    5: { bg: "#0a0914", major: "rgba(56, 189, 248, 0.26)", minor: "rgba(239, 68, 68, 0.09)" },
  };
  const pal = palettes[sectorNumber] || palettes[1];
  CONFIG.colors.bg = pal.bg;
  CONFIG.colors.gridMajor = pal.major;
  CONFIG.colors.gridMinor = pal.minor;

  resizeCanvas();

  const maxC = Math.max(4, gameState.viewport.cols - 2);
  const maxR = Math.max(3, gameState.viewport.rows - 2);
  const used = new Set();

  const pickCell = () => {
    for (let tries = 0; tries < 60; tries++) {
      const gx = 1 + Math.floor(Math.random() * maxC) + 0.5;
      const gy = 1 + Math.floor(Math.random() * maxR) + 0.5;
      const key = `${gx},${gy}`;
      if (!used.has(key)) {
        used.add(key);
        return { gx, gy };
      }
    }
    return { gx: 2.5, gy: 2.5 };
  };

  const coreCount = sectorNumber === 1 ? 2 : Math.min(3 + Math.floor((sectorNumber - 1) / 2), 6);
  const hazardCount = sectorNumber === 1 ? 0 : Math.min(1 + Math.floor(sectorNumber / 2), 4);

  if (victoryOverlayEl) victoryOverlayEl.hidden = true;
  if (gameoverOverlayEl) gameoverOverlayEl.hidden = true;
  if (tutorialBannerEl) tutorialBannerEl.hidden = sectorNumber !== 1;

  for (let i = 0; i < coreCount; i++) {
    const cell = pickCell();
    const pos = gridToScreen(cell.gx, cell.gy);
    gameState.cores.push({ gx: cell.gx, gy: cell.gy, x: pos.x, y: pos.y, captured: false, phase: Math.random() * Math.PI * 2 });
  }

  for (let i = 0; i < hazardCount; i++) {
    const cell = pickCell();
    const pos = gridToScreen(cell.gx, cell.gy);
    const isMoving = sectorNumber >= 2;
    const horiz = i % 2 === 0;
    const speed = isMoving ? 0.55 + (sectorNumber - 2) * 0.35 : 0; // faster surges on Sector 04+
    gameState.hazards.push({
      gx: cell.gx,
      gy: cell.gy,
      x: pos.x,
      y: pos.y,
      tripped: false,
      phase: Math.random() * Math.PI * 2,
      vgx: isMoving && horiz ? speed : 0,
      vgy: isMoving && !horiz ? speed : 0,
    });
  }

  gameState.targetArea = 80 + sectorNumber * 40;
  gameState.sectorTimer = sectorNumber === 4 ? 65 : sectorNumber === 5 ? 75 : 0;

  // Reset player drone to top-left safe area of the grid
  gameState.player.x = gameState.viewport.offsetX + CONFIG.gridSize * 0.5;
  gameState.player.y = gameState.viewport.offsetY + CONFIG.gridSize * 0.5;
  gameState.player.vx = 0;
  gameState.player.vy = 0;
  gameState.player.hitCooldown = 0;
  gameState.player.health = 100;
  gameState.damageFlash = 0;
  gameState.sectorHits = 0;

  buildTerritoryGrid();
  updateHUD();
}

function buildTerritoryGrid() {
  const { cols, rows } = gameState.viewport;
  gameState.cellStates = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push("uncaptured");
    }
    gameState.cellStates.push(row);
  }

  // Mark top-left spawn area as safe territory (limited on Sector 04+)
  const safeSpan = gameState.sector >= 4 ? 1 : 2;
  for (let r = 0; r < Math.min(safeSpan, rows); r++) {
    for (let c = 0; c < Math.min(safeSpan, cols); c++) {
      gameState.cellStates[r][c] = "safe";
    }
  }

  // Mark capacitor core cells as safe energy zones
  for (const core of gameState.cores) {
    const c = Math.floor(core.gx);
    const r = Math.floor(core.gy);
    if (r >= 0 && r < rows && c >= 0 && c < cols) {
      gameState.cellStates[r][c] = "safe";
    }
  }

  // Mark arc-fault hazard cells as dangerous territory
  for (const hazard of gameState.hazards) {
    const c = Math.floor(hazard.gx);
    const r = Math.floor(hazard.gy);
    if (r >= 0 && r < rows && c >= 0 && c < cols) {
      gameState.cellStates[r][c] = "danger";
    }
  }
}

// ============================================================================
// Planimeter Math
// ============================================================================

function computePolygonArea(points) {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.gx * b.gy - b.gx * a.gy;
  }
  return Math.abs(sum) * 0.5 * CONFIG.areaPerCell;
}

function isPointInPolygon(px, py, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const xi = points[i].gx;
    const yi = points[i].gy;
    const xj = points[j].gx;
    const yj = points[j].gy;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function segmentsIntersect(a, b, c, d) {
  const ccw = (p1, p2, p3) => (p3.gy - p1.gy) * (p2.gx - p1.gx) > (p2.gy - p1.gy) * (p3.gx - p1.gx);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function validateBoundary(points) {
  if (points.length < 3) {
    return { valid: false, reason: "INVALID BOUNDARY: NEED AT LEAST 3 JUNCTIONS" };
  }

  const area = computePolygonArea(points);
  if (area <= 0) {
    return { valid: false, reason: "INVALID BOUNDARY: ZERO ENCLOSED AREA" };
  }

  // Check for self-intersecting conduit segments
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      const c = points[j];
      const d = points[(j + 1) % points.length];
      if (segmentsIntersect(a, b, c, d)) {
        return { valid: false, reason: "INVALID BOUNDARY: CONDUIT SELF-INTERSECTS" };
      }
    }
  }

  return { valid: true, area };
}

function getCapturedPercentage() {
  const { cols, rows } = gameState.viewport;
  const total = Math.max(1, cols * rows);
  let captured = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (gameState.cellStates[r] && gameState.cellStates[r][c] === "captured") {
        captured++;
      }
    }
  }
  return Math.round((captured / total) * 100);
}

// ============================================================================
// Particles & Feedback
// ============================================================================

function spawnBurst(x, y, color, count = 14) {
  if (!settings.particles) return;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const speed = 40 + Math.random() * 90;
    gameState.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: 1.4 + Math.random() * 0.8,
      size: 2 + Math.random() * 2.5,
      color,
    });
  }
}

function showToast(message) {
  statusToastEl.textContent = message;
  statusToastEl.classList.add("visible");
  clearTimeout(gameState.toastTimer);
  gameState.toastTimer = setTimeout(() => {
    statusToastEl.classList.remove("visible");
  }, 2400);
}

function updateHUD() {
  const capturedCount = gameState.cores.filter((c) => c.captured).length;
  sectorLabelEl.textContent = String(gameState.sector).padStart(2, "0");
  scoreValueEl.textContent = String(gameState.score);
  areaValueEl.textContent = `${Math.round(gameState.measuredArea)} m²`;
  targetValueEl.textContent = `${gameState.targetArea} m²`;
  coresValueEl.textContent = `${capturedCount} / ${gameState.cores.length}`;
  const pct = getCapturedPercentage();
  if (capturedPctValueEl) {
    capturedPctValueEl.textContent = `${pct}%`;
  }
  if (captureBarEl) {
    captureBarEl.style.width = `${Math.min(100, pct)}%`;
  }
  const hp = Math.max(0, gameState.player.health);
  if (healthValueEl) {
    healthValueEl.textContent = `${hp}%`;
  }
  if (healthBarEl) {
    healthBarEl.style.width = `${hp}%`;
  }
  if (timerValueEl) {
    timerValueEl.textContent = gameState.sectorTimer > 0 ? `${Math.ceil(gameState.sectorTimer)}s` : "∞";
  }
  if (dangerBadgeEl) {
    dangerBadgeEl.hidden = gameState.sector < 2;
  }
}

// ============================================================================
// Gameplay Interaction
// ============================================================================

function closeAndMeasureLoop() {
  const check = validateBoundary(gameState.loopPoints);
  if (!check.valid) {
    playTone(180, 0.18, "sawtooth", 0.04);
    showToast(check.reason);
    return;
  }

  gameState.loopClosed = true;
  gameState.measuredArea = check.area;

  let hazardHit = false;
  for (const hazard of gameState.hazards) {
    hazard.tripped = isPointInPolygon(hazard.gx, hazard.gy, gameState.loopPoints);
    if (hazard.tripped) {
      hazardHit = true;
      spawnBurst(hazard.x, hazard.y, CONFIG.colors.hazard, 18);
    }
  }

  if (hazardHit) {
    playTone(180, 0.25, "sawtooth", 0.05);
    showToast("BOUNDARY REJECTED: ARC FAULT ENCLOSED!");
    updateHUD();
    return;
  }

  let newlyCaptured = 0;
  for (const core of gameState.cores) {
    if (isPointInPolygon(core.gx, core.gy, gameState.loopPoints)) {
      core.captured = true;
      newlyCaptured++;
      spawnBurst(core.x, core.y, CONFIG.colors.core, 16);
    }
  }

  // Mark all grid cells inside the closed planimeter loop as captured
  const { cols, rows } = gameState.viewport;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isPointInPolygon(c + 0.5, r + 0.5, gameState.loopPoints)) {
        if (gameState.cellStates[r] && gameState.cellStates[r][c] !== "danger") {
          gameState.cellStates[r][c] = "captured";
        }
      }
    }
  }

  const allCaptured = gameState.cores.every((c) => c.captured);
  if (allCaptured && gameState.measuredArea >= gameState.targetArea * 0.5) {
    const bonus = Math.round(gameState.measuredArea + newlyCaptured * 100);
    gameState.score += bonus;
    showVictoryScreen(bonus);
  } else {
    playTone(540, 0.1, "sine", 0.04);
    showToast(`MEASURED ${Math.round(gameState.measuredArea)} m² • ${newlyCaptured} CORES ENCLOSED`);
    updateHUD();
  }
}

function showVictoryScreen(bonus) {
  playTone(760, 0.16, "triangle", 0.06);
  const timeBonus = gameState.sectorTimer > 0 ? Math.round(gameState.sectorTimer * 5) : 50;
  const noHitBonus = gameState.sectorHits === 0 ? 150 : 0;
  const totalBonus = bonus + timeBonus + noHitBonus;
  gameState.score += timeBonus + noHitBonus;

  const earnedStars = gameState.sectorHits === 0 ? 3 : gameState.sectorHits === 1 ? 2 : 1;
  if (!bestStars[gameState.sector] || earnedStars > bestStars[gameState.sector]) {
    bestStars[gameState.sector] = earnedStars;
  }
  if (!bestScores[gameState.sector] || gameState.score > bestScores[gameState.sector]) {
    bestScores[gameState.sector] = gameState.score;
  }

  completedSectors.add(gameState.sector);
  if (gameState.sector >= unlockedSector && unlockedSector < TOTAL_SECTORS) {
    unlockedSector = gameState.sector + 1;
  }
  try {
    localStorage.setItem("cp_unlocked_sector", String(unlockedSector));
    localStorage.setItem("cp_completed_sectors", JSON.stringify([...completedSectors]));
    localStorage.setItem("cp_best_scores", JSON.stringify(bestScores));
    localStorage.setItem("cp_best_stars", JSON.stringify(bestStars));
  } catch {
    // Ignore storage errors
  }
  gameState.running = false;
  updateHUD();

  if (victoryTitleEl) {
    victoryTitleEl.textContent = gameState.sector === TOTAL_SECTORS
      ? "GRID MASTER — ALL 5 SECTORS CLEARED!"
      : `SECTOR ${String(gameState.sector).padStart(2, "0")} CLEARED`;
  }
  if (gameState.sector === TOTAL_SECTORS) {
    const { width, height } = gameState.viewport;
    spawnBurst(width * 0.25, height * 0.35, CONFIG.colors.core, 24);
    spawnBurst(width * 0.5, height * 0.28, CONFIG.colors.conduit, 28);
    spawnBurst(width * 0.75, height * 0.35, CONFIG.colors.amber, 24);
  }
  if (victoryStatsEl) {
    const starsStr = "★".repeat(earnedStars) + "☆".repeat(3 - earnedStars);
    victoryStatsEl.textContent = `${starsStr}  •  Captured: ${getCapturedPercentage()}%  •  Area: ${Math.round(gameState.measuredArea)} m²  •  Bonus: +${totalBonus}  •  Score: ${gameState.score}`;
  }
  if (victoryNextBtn) {
    victoryNextBtn.textContent = gameState.sector < TOTAL_SECTORS ? "NEXT SECTOR →" : "PLAY AGAIN →";
  }
  if (victoryOverlayEl) {
    victoryOverlayEl.hidden = false;
  }
}

function showGameOverScreen(reason = "Player health reached zero.") {
  playTone(130, 0.35, "sawtooth", 0.06);
  gameState.running = false;
  if (gameoverStatsEl) {
    gameoverStatsEl.textContent = `${reason}  •  Sector ${String(gameState.sector).padStart(2, "0")}  •  Captured: ${getCapturedPercentage()}%  •  Score: ${gameState.score}`;
  }
  if (gameoverOverlayEl) {
    gameoverOverlayEl.hidden = false;
  }
}

function handleCanvasClick(event) {
  if (!gameState.running) return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const node = screenToNearestGrid(x, y);

  if (gameState.loopClosed) {
    gameState.loopPoints = [];
    gameState.loopClosed = false;
    gameState.measuredArea = 0;
    for (const h of gameState.hazards) h.tripped = false;
  }

  if (gameState.loopPoints.length >= 3) {
    const first = gameState.loopPoints[0];
    if (Math.hypot(node.x - first.x, node.y - first.y) <= CONFIG.closeLoopRadius) {
      closeAndMeasureLoop();
      return;
    }
  }

  const last = gameState.loopPoints[gameState.loopPoints.length - 1];
  if (last && last.gx === node.gx && last.gy === node.gy) return;

  gameState.loopPoints.push(node);
  playTone(460 + gameState.loopPoints.length * 22, 0.05, "sine", 0.03);
  spawnBurst(node.x, node.y, CONFIG.colors.conduit, 6);
  updateHUD();
}

function handleMouseMove(event) {
  const rect = canvas.getBoundingClientRect();
  gameState.mouse.x = event.clientX - rect.left;
  gameState.mouse.y = event.clientY - rect.top;
  gameState.mouse.inside = true;
  gameState.hoverNode = screenToNearestGrid(gameState.mouse.x, gameState.mouse.y);
}

// ============================================================================
// Game Update & Render
// ============================================================================

function placeJunctionAt(node) {
  if (!gameState.running) return;

  if (gameState.loopClosed) {
    gameState.loopPoints = [];
    gameState.loopClosed = false;
    gameState.measuredArea = 0;
    for (const h of gameState.hazards) h.tripped = false;
  }

  if (gameState.loopPoints.length >= 3) {
    const first = gameState.loopPoints[0];
    if (Math.hypot(node.x - first.x, node.y - first.y) <= CONFIG.closeLoopRadius) {
      closeAndMeasureLoop();
      return;
    }
  }

  const last = gameState.loopPoints[gameState.loopPoints.length - 1];
  if (last && last.gx === node.gx && last.gy === node.gy) return;

  gameState.loopPoints.push(node);
  playTone(460 + gameState.loopPoints.length * 22, 0.05, "sine", 0.03);
  spawnBurst(node.x, node.y, CONFIG.colors.conduit, 6);
  updateHUD();
}

function updatePlayer(dt) {
  const p = gameState.player;
  const { offsetX, offsetY, cols, rows } = gameState.viewport;
  if (cols <= 0 || rows <= 0) return;

  let ax = 0;
  let ay = 0;
  if (gameState.keys.has("w") || gameState.keys.has("arrowup")) ay -= 1;
  if (gameState.keys.has("s") || gameState.keys.has("arrowdown")) ay += 1;
  if (gameState.keys.has("a") || gameState.keys.has("arrowleft")) ax -= 1;
  if (gameState.keys.has("d") || gameState.keys.has("arrowright")) ax += 1;

  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    ax /= len;
    ay /= len;
    p.vx += ax * p.accel * dt;
    p.vy += ay * p.accel * dt;
  } else {
    const damping = Math.exp(-p.friction * dt);
    p.vx *= damping;
    p.vy *= damping;
  }

  const speed = Math.hypot(p.vx, p.vy);
  if (speed > p.speed) {
    p.vx = (p.vx / speed) * p.speed;
    p.vy = (p.vy / speed) * p.speed;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Movement boundaries inside substation grid
  const minX = offsetX + p.radius;
  const maxX = offsetX + cols * CONFIG.gridSize - p.radius;
  const minY = offsetY + p.radius;
  const maxY = offsetY + rows * CONFIG.gridSize - p.radius;
  if (p.x < minX) { p.x = minX; p.vx = 0; }
  if (p.x > maxX) { p.x = maxX; p.vx = 0; }
  if (p.y < minY) { p.y = minY; p.vy = 0; }
  if (p.y > maxY) { p.y = maxY; p.vy = 0; }

  // Aim drone toward movement direction or mouse cursor
  if (speed > 18) {
    p.angle = Math.atan2(p.vy, p.vx);
  } else if (gameState.mouse.inside) {
    p.angle = Math.atan2(gameState.mouse.y - p.y, gameState.mouse.x - p.x);
  }

  // Subtle animation bobbing & thruster particles
  p.bobPhase += dt * (4 + speed * 0.02);
  if (p.hitCooldown > 0) p.hitCooldown -= dt;

  if (speed > 35 && settings.particles) {
    p.trailTimer -= dt;
    if (p.trailTimer <= 0) {
      p.trailTimer = 0.045;
      gameState.particles.push({
        x: p.x - Math.cos(p.angle) * (p.radius - 2),
        y: p.y - Math.sin(p.angle) * (p.radius - 2),
        vx: -p.vx * 0.25 + (Math.random() - 0.5) * 18,
        vy: -p.vy * 0.25 + (Math.random() - 0.5) * 18,
        life: 0.65,
        decay: 2.2,
        size: 2.2,
        color: CONFIG.colors.conduit,
      });
    }
  }

  // Accurate collision detection with arc-fault hazards
  for (const hazard of gameState.hazards) {
    const dx = p.x - hazard.x;
    const dy = p.y - hazard.y;
    const dist = Math.hypot(dx, dy);
    const minDist = p.radius + 11;
    if (dist < minDist) {
      const nx = dist > 0.001 ? dx / dist : 1;
      const ny = dist > 0.001 ? dy / dist : 0;
      p.x = hazard.x + nx * minDist;
      p.y = hazard.y + ny * minDist;
      p.vx = nx * 160;
      p.vy = ny * 160;
      if (p.hitCooldown <= 0) {
        p.hitCooldown = 0.7;
        const dmg = 15 + gameState.sector * 5;
        p.health = Math.max(0, p.health - dmg);
        gameState.sectorHits++;
        gameState.damageFlash = 0.45;
        hazard.tripped = true;
        playTone(170, 0.18, "sawtooth", 0.05);
        spawnBurst(hazard.x, hazard.y, CONFIG.colors.hazard, 14);
        updateHUD();
        if (p.health <= 0) {
          showGameOverScreen();
        } else {
          showToast(`VOLTAGE SURGE HIT (-${dmg}% HP)`);
        }
      }
    }
  }

  // Accurate collision detection with capacitor cores (direct energize pulse)
  for (const core of gameState.cores) {
    if (!core.captured) {
      const dist = Math.hypot(p.x - core.x, p.y - core.y);
      if (dist < p.radius + 11) {
        core.captured = true;
        gameState.score += 50;
        playTone(720, 0.12, "triangle", 0.05);
        spawnBurst(core.x, core.y, CONFIG.colors.core, 14);
        updateHUD();
        if (gameState.cores.every((c) => c.captured)) {
          const bonus = 100 + gameState.sector * 50;
          gameState.score += bonus;
          if (gameState.sector >= unlockedSector && unlockedSector < TOTAL_SECTORS) {
            unlockedSector = gameState.sector + 1;
            try {
              localStorage.setItem("cp_unlocked_sector", String(unlockedSector));
            } catch {
              // Ignore storage errors
            }
          }
          const nextSector = gameState.sector < TOTAL_SECTORS ? gameState.sector + 1 : 1;
          showToast(`SECTOR ${String(gameState.sector).padStart(2, "0")} CLEARED (+${bonus})`);
          setTimeout(() => setupSector(nextSector), 1200);
        } else {
          showToast("CAPACITOR CORE ENERGIZED (+50)");
        }
      }
    }
  }
}

function drawPlayer() {
  const p = gameState.player;
  const bob = Math.sin(p.bobPhase) * 1.5;

  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(p.angle);

  if (settings.glow) {
    ctx.shadowColor = p.hitCooldown > 0 ? CONFIG.colors.hazardGlow : CONFIG.colors.conduitGlow;
    ctx.shadowBlur = 18;
  }

  // Outer rotating energy ring
  ctx.strokeStyle = p.hitCooldown > 0 ? CONFIG.colors.hazard : CONFIG.colors.conduit;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Futuristic drone chassis
  ctx.fillStyle = "#0b1a2e";
  ctx.beginPath();
  ctx.moveTo(p.radius + 3, 0);
  ctx.lineTo(-p.radius * 0.7, -p.radius * 0.65);
  ctx.lineTo(-p.radius * 0.35, 0);
  ctx.lineTo(-p.radius * 0.7, p.radius * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Core emitter
  ctx.fillStyle = p.hitCooldown > 0 ? "#fca5a5" : "#67e8f9";
  ctx.beginPath();
  ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function updateHazards(dt) {
  const { cols, rows } = gameState.viewport;
  if (cols <= 2 || rows <= 2) return;

  for (const h of gameState.hazards) {
    if (h.vgx === 0 && h.vgy === 0) continue;

    // Clear old danger cell unless it's captured
    const oldC = Math.floor(h.gx);
    const oldR = Math.floor(h.gy);
    if (gameState.cellStates[oldR] && gameState.cellStates[oldR][oldC] === "danger") {
      gameState.cellStates[oldR][oldC] = "uncaptured";
    }

    h.gx += h.vgx * dt;
    h.gy += h.vgy * dt;

    if (h.gx < 1.5) { h.gx = 1.5; h.vgx = Math.abs(h.vgx); }
    if (h.gx > cols - 1.5) { h.gx = cols - 1.5; h.vgx = -Math.abs(h.vgx); }
    if (h.gy < 1.5) { h.gy = 1.5; h.vgy = Math.abs(h.vgy); }
    if (h.gy > rows - 1.5) { h.gy = rows - 1.5; h.vgy = -Math.abs(h.vgy); }

    const pos = gridToScreen(h.gx, h.gy);
    h.x = pos.x;
    h.y = pos.y;

    const newC = Math.floor(h.gx);
    const newR = Math.floor(h.gy);
    if (gameState.cellStates[newR] && gameState.cellStates[newR][newC] !== undefined) {
      gameState.cellStates[newR][newC] = "danger";
    }
  }
}

function update(dt) {
  gameState.pulseTime += dt;
  if (gameState.damageFlash > 0) gameState.damageFlash = Math.max(0, gameState.damageFlash - dt * 1.4);
  if (gameState.running) {
    if ((gameState.sector === 4 || gameState.sector === 5) && gameState.sectorTimer > 0) {
      gameState.sectorTimer -= dt;
      if (timerValueEl) {
        timerValueEl.textContent = `${Math.ceil(gameState.sectorTimer)}s`;
      }
      if (gameState.sectorTimer <= 0) {
        showGameOverScreen("TIME EXPIRED — OBJECTIVE FAILED");
        return;
      }
    }
    updateHazards(dt);
    updatePlayer(dt);
  }
  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= p.decay * dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }
}

function drawGrid() {
  const { width, height, offsetX, offsetY, cols, rows } = gameState.viewport;
  const gs = CONFIG.gridSize;
  const pad = 2;

  ctx.fillStyle = CONFIG.colors.bg;
  ctx.fillRect(0, 0, width, height);

  // Draw clearly visible territory grid cells with state colors
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const state = gameState.cellStates[r] ? gameState.cellStates[r][c] : "uncaptured";
      const x = offsetX + c * gs + pad;
      const y = offsetY + r * gs + pad;
      const size = gs - pad * 2;

      if (state === "captured") {
        ctx.fillStyle = "rgba(16, 185, 129, 0.24)";
        ctx.strokeStyle = "rgba(16, 185, 129, 0.58)";
      } else if (state === "danger") {
        ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
        ctx.strokeStyle = "rgba(239, 68, 68, 0.58)";
      } else if (state === "safe") {
        ctx.fillStyle = "rgba(34, 211, 238, 0.14)";
        ctx.strokeStyle = "rgba(34, 211, 238, 0.42)";
      } else {
        ctx.fillStyle = "rgba(13, 31, 53, 0.72)";
        ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      }

      ctx.lineWidth = 1;
      ctx.fillRect(x, y, size, size);
      ctx.strokeRect(x, y, size, size);
    }
  }

  // Substation major blueprint lines
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    const x = offsetX + c * gs;
    ctx.strokeStyle = c % 4 === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
    ctx.beginPath();
    ctx.moveTo(x, offsetY);
    ctx.lineTo(x, offsetY + rows * gs);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = offsetY + r * gs;
    ctx.strokeStyle = r % 4 === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
    ctx.beginPath();
    ctx.moveTo(offsetX, y);
    ctx.lineTo(offsetX + cols * gs, y);
    ctx.stroke();
  }

  // Junction nodes at grid intersections
  ctx.fillStyle = CONFIG.colors.junction;
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.arc(offsetX + c * gs, offsetY + r * gs, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEntities() {
  for (const core of gameState.cores) {
    const pulse = 1 + Math.sin(gameState.pulseTime * 3.5 + core.phase) * 0.14;
    ctx.save();
    ctx.translate(core.x, core.y);
    if (settings.glow) {
      ctx.shadowColor = CONFIG.colors.coreGlow;
      ctx.shadowBlur = core.captured ? 22 : 14;
    }
    ctx.strokeStyle = CONFIG.colors.core;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = core.captured ? "#6ee7b7" : CONFIG.colors.core;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const hazard of gameState.hazards) {
    const pulse = 1 + Math.sin(gameState.pulseTime * 5 + hazard.phase) * 0.1;
    const s = 11 * pulse;
    ctx.save();
    ctx.translate(hazard.x, hazard.y);
    if (settings.glow) {
      ctx.shadowColor = CONFIG.colors.hazardGlow;
      ctx.shadowBlur = hazard.tripped ? 26 : 14;
    }
    ctx.strokeStyle = CONFIG.colors.hazard;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s, s * 0.85);
    ctx.lineTo(-s, s * 0.85);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = hazard.tripped ? "#fca5a5" : "rgba(239, 68, 68, 0.35)";
    ctx.fill();

    // Animated electrical surge arcs radiating from moving hazards
    if (gameState.sector >= 2) {
      ctx.strokeStyle = "rgba(252, 165, 165, 0.7)";
      ctx.lineWidth = 1.2;
      for (let a = 0; a < 2; a++) {
        const ang = gameState.pulseTime * 9 + hazard.phase + a * Math.PI;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (s * 0.7), Math.sin(ang) * (s * 0.7));
        ctx.lineTo(
          Math.cos(ang + 0.35) * (s + 5),
          Math.sin(ang + 0.35) * (s + 5)
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawConduitLoop() {
  const pts = gameState.loopPoints;

  if (pts.length >= 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    if (gameState.loopClosed) {
      ctx.closePath();
      ctx.fillStyle = gameState.hazards.some((h) => h.tripped) ? "rgba(239, 68, 68, 0.16)" : CONFIG.colors.loopFill;
      ctx.fill();
    }
    ctx.strokeStyle = gameState.loopClosed
      ? gameState.hazards.some((h) => h.tripped) ? CONFIG.colors.hazard : CONFIG.colors.loopStroke
      : CONFIG.colors.conduit;
    ctx.lineWidth = 4;
    if (settings.glow) {
      ctx.shadowColor = gameState.loopClosed ? CONFIG.colors.coreGlow : CONFIG.colors.conduitGlow;
      ctx.shadowBlur = 16;
    }
    ctx.stroke();

    // Animated inner plasma flow line
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -gameState.pulseTime * 48;
    ctx.strokeStyle = gameState.loopClosed ? "#a7f3d0" : "#cffafe";
    ctx.lineWidth = 1.6;
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();
  }

  if (gameState.running && !gameState.loopClosed && pts.length > 0 && gameState.hoverNode) {
    const last = pts[pts.length - 1];
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(gameState.hoverNode.x, gameState.hoverNode.y);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const isStart = i === 0;
    ctx.save();
    ctx.fillStyle = isStart ? CONFIG.colors.amber : CONFIG.colors.conduit;
    if (settings.glow) {
      ctx.shadowColor = isStart ? CONFIG.colors.amber : CONFIG.colors.conduitGlow;
      ctx.shadowBlur = 12;
    }
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isStart ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (gameState.running && gameState.hoverNode && gameState.mouse.inside) {
    ctx.save();
    ctx.strokeStyle = CONFIG.colors.junctionHover;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(gameState.hoverNode.x, gameState.hoverNode.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles() {
  for (const p of gameState.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSpotlightMask() {
  // Progressive spotlight settings per level (Sector 1 stays fully lit for tutorial)
  const spotlightByLevel = {
    2: { darkness: 0.36, speed: 0.38, halfAngle: 0.58, halo: 120 },
    3: { darkness: 0.68, speed: 0.55, halfAngle: 0.42, halo: 88 },
    4: { darkness: 0.78, speed: 0.72, halfAngle: 0.38, halo: 76 },
    5: { darkness: 0.84, speed: 0.92, halfAngle: 0.34, halo: 68 },
  };
  const cfg = spotlightByLevel[gameState.sector];

  if (cfg) {
    const { width, height, offsetX, offsetY, cols, rows } = gameState.viewport;
    const cx = offsetX + (cols * CONFIG.gridSize) / 2;
    const cy = offsetY + (rows * CONFIG.gridSize) / 2;
    const angle = gameState.pulseTime * cfg.speed;
    const coneRadius = Math.max(width, height) * 0.7;

    ctx.save();
    ctx.fillStyle = `rgba(3, 8, 16, ${cfg.darkness})`;
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, coneRadius, angle - cfg.halfAngle, angle + cfg.halfAngle);
    ctx.closePath();
    ctx.moveTo(gameState.player.x + cfg.halo, gameState.player.y);
    ctx.arc(gameState.player.x, gameState.player.y, cfg.halo, 0, Math.PI * 2);
    ctx.fill("evenodd");

    ctx.strokeStyle = "rgba(34, 211, 238, 0.32)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle - cfg.halfAngle) * coneRadius, cy + Math.sin(angle - cfg.halfAngle) * coneRadius);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle + cfg.halfAngle) * coneRadius, cy + Math.sin(angle + cfg.halfAngle) * coneRadius);
    ctx.stroke();
    ctx.restore();
  }

  if ((gameState.sector === 4 || gameState.sector === 5) && gameState.sectorTimer > 0) {
    const { width } = gameState.viewport;
    ctx.save();
    ctx.font = "bold 14px Consolas, monospace";
    ctx.textAlign = "right";
    ctx.fillStyle = gameState.sectorTimer <= 15 ? "#ef4444" : "#f59e0b";
    ctx.fillText(`SURGE TIMER: ${Math.ceil(gameState.sectorTimer)}s`, width - 18, 26);
    ctx.restore();
  }
  if (gameState.damageFlash > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(239, 68, 68, ${gameState.damageFlash * 0.45})`;
    ctx.fillRect(0, 0, gameState.viewport.width, gameState.viewport.height);
    ctx.restore();
  }
}

function mainLoop(timestamp) {
  if (!gameState.lastFrameTime) gameState.lastFrameTime = timestamp;
  const dt = Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.05);
  gameState.lastFrameTime = timestamp;

  renderBackground(dt);

  if (gameState.activeScreen === "game") {
    update(dt);
    drawGrid();
    drawEntities();
    drawConduitLoop();
    drawPlayer();
    drawSpotlightMask();
    drawParticles();
  }

  requestAnimationFrame(mainLoop);
}

// ============================================================================
// Event Wiring
// ============================================================================

menuPlayBtn.addEventListener("click", () => {
  playTone(640, 0.09, "triangle");
  setupSector(unlockedSector);
  showScreen("game");
  showToast(`SECTOR ${String(unlockedSector).padStart(2, "0")} ONLINE`);
});

menuLevelsBtn.addEventListener("click", () => {
  playTone(540, 0.06, "sine");
  showScreen("levels");
});

menuInstructionsBtn.addEventListener("click", () => {
  playTone(540, 0.06, "sine");
  showScreen("instructions");
});

menuSettingsBtn.addEventListener("click", () => {
  playTone(540, 0.06, "sine");
  showScreen("settings");
});

menuExitBtn.addEventListener("click", () => {
  playTone(320, 0.1, "sawtooth", 0.03);
  showScreen("exit");
});

backToMenuBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    playTone(460, 0.05, "sine");
    showScreen("menu");
  });
});

saveSettingsBtn.addEventListener("click", () => {
  saveSettings();
  playTone(680, 0.08, "triangle");
  showScreen("menu");
});

resetProgressBtn.addEventListener("click", () => {
  unlockedSector = 1;
  completedSectors.clear();
  gameState.score = 0;
  try {
    localStorage.removeItem("cp_unlocked_sector");
    localStorage.removeItem("cp_completed_sectors");
  } catch {
    // Ignore storage errors
  }
  playTone(260, 0.14, "sawtooth", 0.04);
  menuPlaySectorEl.textContent = "01";
});

exitCancelBtn.addEventListener("click", () => {
  playTone(520, 0.06, "sine");
  showScreen("menu");
});

exitConfirmBtn.addEventListener("click", () => {
  playTone(180, 0.2, "sawtooth", 0.04);
  standbyMsgEl.hidden = false;
});

hudMenuBtn.addEventListener("click", () => {
  playTone(440, 0.06, "sine");
  showScreen("menu");
});

if (victoryNextBtn) {
  victoryNextBtn.addEventListener("click", () => {
    const nextSector = gameState.sector < TOTAL_SECTORS ? gameState.sector + 1 : 1;
    playTone(620, 0.09, "triangle");
    setupSector(nextSector);
    gameState.running = true;
    showToast(`SECTOR ${String(nextSector).padStart(2, "0")} ONLINE`);
  });
}

if (victoryReplayBtn) {
  victoryReplayBtn.addEventListener("click", () => {
    playTone(520, 0.08, "sine");
    setupSector(gameState.sector);
    gameState.running = true;
  });
}

if (victoryMenuBtn) {
  victoryMenuBtn.addEventListener("click", () => {
    playTone(440, 0.06, "sine");
    if (victoryOverlayEl) victoryOverlayEl.hidden = true;
    showScreen("menu");
  });
}

if (gameoverRetryBtn) {
  gameoverRetryBtn.addEventListener("click", () => {
    playTone(520, 0.08, "triangle");
    setupSector(gameState.sector);
    gameState.running = true;
  });
}

if (gameoverMenuBtn) {
  gameoverMenuBtn.addEventListener("click", () => {
    playTone(440, 0.06, "sine");
    if (gameoverOverlayEl) gameoverOverlayEl.hidden = true;
    showScreen("menu");
  });
}

undoBtn.addEventListener("click", () => {
  if (gameState.loopPoints.length > 0 && !gameState.loopClosed) {
    gameState.loopPoints.pop();
    playTone(380, 0.05, "sine");
    updateHUD();
  }
});

clearBtn.addEventListener("click", () => {
  gameState.loopPoints = [];
  gameState.loopClosed = false;
  gameState.measuredArea = 0;
  for (const h of gameState.hazards) h.tripped = false;
  playTone(320, 0.07, "sine");
  updateHUD();
});

resetBtn.addEventListener("click", () => {
  setupSector(gameState.sector);
  playTone(500, 0.08, "triangle");
  showToast(`SECTOR ${String(gameState.sector).padStart(2, "0")} RESET`);
});

canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("mousemove", handleMouseMove);
canvas.addEventListener("mouseleave", () => {
  gameState.mouse.inside = false;
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  gameState.keys.add(key);

  if (gameState.activeScreen !== "game") return;
  if (key === "z" && !gameState.loopClosed) {
    gameState.loopPoints.pop();
    updateHUD();
  } else if (key === " " || key === "enter") {
    const node = screenToNearestGrid(gameState.player.x, gameState.player.y);
    placeJunctionAt(node);
  } else if (event.key === "Escape") {
    gameState.loopPoints = [];
    gameState.loopClosed = false;
    gameState.measuredArea = 0;
    for (const h of gameState.hazards) h.tripped = false;
    updateHUD();
  } else if (key === "m") {
    showScreen("menu");
  }
});

window.addEventListener("keyup", (event) => {
  gameState.keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
  gameState.keys.clear();
});

window.addEventListener("resize", () => {
  resizeBgCanvas();
  if (gameState.activeScreen === "game") resizeCanvas();
});

// Boot
resizeBgCanvas();
resizeCanvas();
setupSector(unlockedSector);
showScreen("menu");
requestAnimationFrame(mainLoop);

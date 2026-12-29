// ============================================================================
// CONDUIT PLANIMETER - 2D HTML5 Canvas Game
// Futuristic Electrical Substation Theme
// ============================================================================

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

// HUD DOM references
const sectorLabelEl = document.getElementById("sector-label");
const scoreValueEl = document.getElementById("score-value");
const areaValueEl = document.getElementById("area-value");
const targetValueEl = document.getElementById("target-value");
const coresValueEl = document.getElementById("cores-value");
const startOverlayEl = document.getElementById("start-overlay");
const statusToastEl = document.getElementById("status-toast");

const startBtn = document.getElementById("start-btn");
const undoBtn = document.getElementById("undo-btn");
const clearBtn = document.getElementById("clear-btn");
const resetBtn = document.getElementById("reset-btn");

// ============================================================================
// Game Configuration & Variables
// ============================================================================

const CONFIG = {
  gridSize: 48, // pixels per substation grid cell (represents 10 m²)
  areaPerCell: 10,
  snapRadius: 20,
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

const gameState = {
  running: false,
  sector: 1,
  score: 0,
  targetArea: 120,
  measuredArea: 0,
  loopClosed: false,
  loopPoints: [], // array of { gx, gy, x, y }
  hoverNode: null, // snapped junction under mouse
  mouse: { x: 0, y: 0, inside: false },
  cores: [], // capacitor cores to enclose
  hazards: [], // arc-fault pylons to avoid
  particles: [],
  pulseTime: 0,
  lastFrameTime: 0,
  toastTimer: null,
  viewport: { width: 960, height: 580, offsetX: 0, offsetY: 0, cols: 0, rows: 0 },
};

// ============================================================================
// Canvas Sizing & Grid Initialization
// ============================================================================

function resizeCanvas() {
  const stage = canvas.parentElement;
  const rect = stage.getBoundingClientRect();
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

  // Recalculate screen positions for active entities after resize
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

  const coreCount = Math.min(3 + Math.floor((sectorNumber - 1) / 2), 6);
  const hazardCount = Math.min(1 + Math.floor(sectorNumber / 2), 4);

  for (let i = 0; i < coreCount; i++) {
    const cell = pickCell();
    const pos = gridToScreen(cell.gx, cell.gy);
    gameState.cores.push({
      gx: cell.gx,
      gy: cell.gy,
      x: pos.x,
      y: pos.y,
      captured: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  for (let i = 0; i < hazardCount; i++) {
    const cell = pickCell();
    const pos = gridToScreen(cell.gx, cell.gy);
    gameState.hazards.push({
      gx: cell.gx,
      gy: cell.gy,
      x: pos.x,
      y: pos.y,
      tripped: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  gameState.targetArea = 80 + sectorNumber * 40;
  updateHUD();
}

// ============================================================================
// Planimeter Math (Shoelace Formula & Point-in-Polygon)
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

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// ============================================================================
// Particles & Feedback
// ============================================================================

function spawnBurst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
    const speed = 40 + Math.random() * 90;
    gameState.particles.push({
      x,
      y,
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
}

// ============================================================================
// Player Interaction
// ============================================================================

function closeAndMeasureLoop() {
  if (gameState.loopPoints.length < 3) {
    showToast("NEED AT LEAST 3 JUNCTIONS TO CLOSE LOOP");
    return;
  }

  gameState.loopClosed = true;
  gameState.measuredArea = computePolygonArea(gameState.loopPoints);

  let hazardHit = false;
  for (const hazard of gameState.hazards) {
    hazard.tripped = isPointInPolygon(hazard.gx, hazard.gy, gameState.loopPoints);
    if (hazard.tripped) {
      hazardHit = true;
      spawnBurst(hazard.x, hazard.y, CONFIG.colors.hazard, 18);
    }
  }

  if (hazardHit) {
    showToast("ARC FAULT DETECTED! AVOID RED PYLONS");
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

  const allCaptured = gameState.cores.every((c) => c.captured);
  if (allCaptured && gameState.measuredArea >= gameState.targetArea * 0.5) {
    const bonus = Math.round(gameState.measuredArea + newlyCaptured * 100);
    gameState.score += bonus;
    showToast(`SECTOR ${String(gameState.sector).padStart(2, "0")} CLEARED (+${bonus})`);
    updateHUD();
    setTimeout(() => setupSector(gameState.sector + 1), 1300);
  } else {
    showToast(`MEASURED ${Math.round(gameState.measuredArea)} m² • ${newlyCaptured} CORES ENCLOSED`);
    updateHUD();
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

  // Closing the loop by clicking the starting junction
  if (gameState.loopPoints.length >= 3) {
    const first = gameState.loopPoints[0];
    const dist = Math.hypot(node.x - first.x, node.y - first.y);
    if (dist <= CONFIG.closeLoopRadius) {
      closeAndMeasureLoop();
      return;
    }
  }

  // Prevent duplicating the exact last vertex
  const last = gameState.loopPoints[gameState.loopPoints.length - 1];
  if (last && last.gx === node.gx && last.gy === node.gy) return;

  gameState.loopPoints.push(node);
  spawnBurst(node.x, node.y, CONFIG.colors.conduit, 6);
  updateHUD();
}

function handleMouseMove(event) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  gameState.mouse.x = x;
  gameState.mouse.y = y;
  gameState.mouse.inside = true;
  gameState.hoverNode = screenToNearestGrid(x, y);
}

// ============================================================================
// Update & Render Loop
// ============================================================================

function update(dt) {
  gameState.pulseTime += dt;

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

  ctx.fillStyle = CONFIG.colors.bg;
  ctx.fillRect(0, 0, width, height);

  // Substation blueprint lines
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    const x = offsetX + c * CONFIG.gridSize;
    ctx.strokeStyle = c % 4 === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
    ctx.beginPath();
    ctx.moveTo(x, offsetY);
    ctx.lineTo(x, offsetY + rows * CONFIG.gridSize);
    ctx.stroke();
  }

  for (let r = 0; r <= rows; r++) {
    const y = offsetY + r * CONFIG.gridSize;
    ctx.strokeStyle = r % 4 === 0 ? CONFIG.colors.gridMajor : CONFIG.colors.gridMinor;
    ctx.beginPath();
    ctx.moveTo(offsetX, y);
    ctx.lineTo(offsetX + cols * CONFIG.gridSize, y);
    ctx.stroke();
  }

  // Junction nodes
  ctx.fillStyle = CONFIG.colors.junction;
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r <= rows; r++) {
      const x = offsetX + c * CONFIG.gridSize;
      const y = offsetY + r * CONFIG.gridSize;
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEntities() {
  // Capacitor Cores (targets)
  for (const core of gameState.cores) {
    const pulse = 1 + Math.sin(gameState.pulseTime * 3.5 + core.phase) * 0.14;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.shadowColor = CONFIG.colors.coreGlow;
    ctx.shadowBlur = core.captured ? 22 : 14;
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

  // Arc-Fault Hazards
  for (const hazard of gameState.hazards) {
    const pulse = 1 + Math.sin(gameState.pulseTime * 5 + hazard.phase) * 0.1;
    const s = 11 * pulse;
    ctx.save();
    ctx.translate(hazard.x, hazard.y);
    ctx.shadowColor = CONFIG.colors.hazardGlow;
    ctx.shadowBlur = hazard.tripped ? 26 : 14;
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
    ctx.restore();
  }
}

function drawConduitLoop() {
  const pts = gameState.loopPoints;

  if (pts.length >= 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (gameState.loopClosed) {
      ctx.closePath();
      ctx.fillStyle = gameState.hazards.some((h) => h.tripped)
        ? "rgba(239, 68, 68, 0.16)"
        : CONFIG.colors.loopFill;
      ctx.fill();
    }
    ctx.strokeStyle = gameState.loopClosed
      ? gameState.hazards.some((h) => h.tripped)
        ? CONFIG.colors.hazard
        : CONFIG.colors.loopStroke
      : CONFIG.colors.conduit;
    ctx.lineWidth = 3;
    ctx.shadowColor = CONFIG.colors.conduitGlow;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }

  // Live preview segment from last point to hovered junction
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

  // Loop vertices
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const isStart = i === 0;
    ctx.save();
    ctx.fillStyle = isStart ? CONFIG.colors.amber : CONFIG.colors.conduit;
    ctx.shadowColor = isStart ? CONFIG.colors.amber : CONFIG.colors.conduitGlow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isStart ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hovered junction reticle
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

function render() {
  drawGrid();
  drawEntities();
  drawConduitLoop();
  drawParticles();
}

function gameLoop(timestamp) {
  if (!gameState.lastFrameTime) gameState.lastFrameTime = timestamp;
  const dt = Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.05);
  gameState.lastFrameTime = timestamp;

  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

// ============================================================================
// Controls & Event Listeners
// ============================================================================

startBtn.addEventListener("click", () => {
  gameState.running = true;
  startOverlayEl.classList.add("hidden");
  showToast("SUBSTATION ONLINE — ROUTE YOUR CONDUIT LOOP");
});

undoBtn.addEventListener("click", () => {
  if (gameState.loopPoints.length > 0 && !gameState.loopClosed) {
    gameState.loopPoints.pop();
    updateHUD();
  }
});

clearBtn.addEventListener("click", () => {
  gameState.loopPoints = [];
  gameState.loopClosed = false;
  gameState.measuredArea = 0;
  for (const h of gameState.hazards) h.tripped = false;
  updateHUD();
});

resetBtn.addEventListener("click", () => {
  setupSector(gameState.sector);
  showToast(`SECTOR ${String(gameState.sector).padStart(2, "0")} RESET`);
});

canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("mousemove", handleMouseMove);
canvas.addEventListener("mouseleave", () => {
  gameState.mouse.inside = false;
});

window.addEventListener("keydown", (event) => {
  if (!gameState.running) return;
  if (event.key.toLowerCase() === "z" && !gameState.loopClosed) {
    gameState.loopPoints.pop();
    updateHUD();
  } else if (event.key === "Escape") {
    gameState.loopPoints = [];
    gameState.loopClosed = false;
    gameState.measuredArea = 0;
    for (const h of gameState.hazards) h.tripped = false;
    updateHUD();
  }
});

window.addEventListener("resize", resizeCanvas);

// Boot
resizeCanvas();
setupSector(1);
requestAnimationFrame(gameLoop);

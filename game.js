const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const hudEl = document.getElementById("hud");
const timerFill = document.getElementById("timerFill");
const scoreVal = document.getElementById("scoreVal");
const hitsVal = document.getElementById("hitsVal");
const comboDisplay = document.getElementById("comboDisplay");

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScoreEl = document.getElementById("finalScore");
const statsGrid = document.getElementById("statsGrid");

document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("replayBtn").addEventListener("click", startGame);

const GAME_DURATION = 30000;
const SPAWN_INTERVAL_MIN = 650;
const SPAWN_INTERVAL_MAX = 1300;
const TARGET_LIFE_MIN = 1900;
const TARGET_LIFE_MAX = 3200;
const TARGET_R_MIN = 26;
const TARGET_R_MAX = 50;
const COMBO_THRESHOLDS = [3, 6, 10, 18];
const COMBO_MULTS = [2, 3, 5, 10];

const STATE = { IDLE: 0, PLAYING: 1, OVER: 2 };

let state = STATE.IDLE;
let targets = [];
let particles = [];
let floaters = [];
let score = 0;
let hits = 0;
let combo = 0;
let maxCombo = 0;
let spawnTimer = 0;
let gameEndTime = 0;
let lastFrame = 0;
let idCounter = 0;

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
resize();
window.addEventListener("resize", resize);

function getMultiplier() {
  for (let i = COMBO_THRESHOLDS.length - 1; i >= 0; i--) {
    if (combo >= COMBO_THRESHOLDS[i]) return COMBO_MULTS[i];
  }
  return 1;
}

function spawnTarget() {
  const margin = 80;
  const r = TARGET_R_MIN + Math.random() * (TARGET_R_MAX - TARGET_R_MIN);
  const x = margin + r + Math.random() * (canvas.width - margin * 2 - r * 2);
  const y = 100 + r + Math.random() * (canvas.height - 160 - r * 2);
  const life = TARGET_LIFE_MIN + Math.random() * (TARGET_LIFE_MAX - TARGET_LIFE_MIN);

  targets.push({
    id: idCounter++,
    x, y, r,
    born: performance.now(),
    life,
    phase: 0,
    state: "in",
  });
}

const PARTICLE_COLORS = ["#9D5CF0","#C084FC","#F43F5E","#F59E0B","#A78BFA"];

function spawnParticles(x, y, color) {
  const count = 12 + Math.floor(Math.random() * 6);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 2.5 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: Math.random() * 4 + 1.5,
      color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
      life: 1,
      decay: 0.025 + Math.random() * 0.025,
    });
  }
}

function spawnFloater(x, y, text, color) {
  floaters.push({ x, y, text, color, life: 1, vy: -1.8 });
}

function startGame() {
  targets = [];
  particles = [];
  floaters = [];
  score = 0;
  hits = 0;
  combo = 0;
  maxCombo = 0;
  spawnTimer = 0;

  scoreVal.textContent = "0";
  hitsVal.textContent = "0";
  comboDisplay.textContent = "";
  timerFill.style.width = "100%";
  timerFill.classList.remove("low");

  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  hudEl.style.display = "block";

  gameEndTime = performance.now() + GAME_DURATION;
  state = STATE.PLAYING;
  lastFrame = performance.now();
  spawnTarget();
  requestAnimationFrame(loop);
}

function endGame() {
  state = STATE.OVER;
  hudEl.style.display = "none";

  finalScoreEl.textContent = score.toLocaleString();

  const accuracy = hits > 0 ? Math.round((hits / (hits + Math.max(0, targets.length))) * 100) : 0;

  statsGrid.innerHTML = `
    <div class="stat-cell"><span class="stat-label">TARGETS HIT</span><span class="stat-value">${hits}</span></div>
    <div class="stat-cell"><span class="stat-label">MAX COMBO</span><span class="stat-value">${maxCombo}x</span></div>
    <div class="stat-cell"><span class="stat-label">BEST MULT</span><span class="stat-value">${getHighestMult()}x</span></div>
    <div class="stat-cell"><span class="stat-label">FINAL SCORE</span><span class="stat-value">${score.toLocaleString()}</span></div>
  `;

  gameOverScreen.classList.remove("hidden");
}

function getHighestMult() {
  for (let i = COMBO_THRESHOLDS.length - 1; i >= 0; i--) {
    if (maxCombo >= COMBO_THRESHOLDS[i]) return COMBO_MULTS[i];
  }
  return 1;
}

function hitTarget(t) {
  combo++;
  if (combo > maxCombo) maxCombo = combo;

  const mult = getMultiplier();
  const gained = 100 * mult;
  score += gained;
  hits++;

  spawnParticles(t.x, t.y, "#9D5CF0");
  spawnFloater(t.x, t.y - t.r, mult > 1 ? `+${gained} ×${mult}` : `+${gained}`, mult > 1 ? "#F59E0B" : "#C084FC");

  scoreVal.textContent = score.toLocaleString();
  hitsVal.textContent = hits;
  scoreVal.classList.remove("pop");
  void scoreVal.offsetWidth;
  scoreVal.classList.add("pop");
  setTimeout(() => scoreVal.classList.remove("pop"), 80);

  comboDisplay.textContent = combo >= COMBO_THRESHOLDS[0] ? `×${mult}` : "";

  t.state = "hit";
  t.hitTime = performance.now();
}

function loop(now) {
  if (state !== STATE.PLAYING) return;

  const dt = Math.min(now - lastFrame, 50);
  lastFrame = now;

  const remaining = Math.max(0, gameEndTime - now);
  const pct = remaining / GAME_DURATION;
  timerFill.style.width = (pct * 100) + "%";
  if (pct < 0.25) timerFill.classList.add("low");

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    if (targets.filter(t => t.state === "active" || t.state === "in").length < 7) {
      spawnTarget();
    }
    spawnTimer = SPAWN_INTERVAL_MIN + Math.random() * (SPAWN_INTERVAL_MAX - SPAWN_INTERVAL_MIN);
  }

  targets.forEach(t => {
    const age = now - t.born;
    if (t.state === "in") {
      t.phase = Math.min(age / 220, 1);
      if (t.phase >= 1) t.state = "active";
    }
    if (t.state === "active" && age >= t.life) {
      t.state = "expired";
      t.expireTime = now;
      combo = 0;
      comboDisplay.textContent = "";
    }
    if (t.state === "hit") {
      t.phase = Math.max(0, 1 - (now - t.hitTime) / 200);
    }
    if (t.state === "expired") {
      t.phase = Math.max(0, 1 - (now - t.expireTime) / 300);
    }
  });

  targets = targets.filter(t => {
    if (t.state === "hit" && now - t.hitTime > 250) return false;
    if (t.state === "expired" && now - t.expireTime > 320) return false;
    return true;
  });

  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.12;
    p.life -= p.decay;
  });
  particles = particles.filter(p => p.life > 0);

  floaters.forEach(f => {
    f.y += f.vy;
    f.life -= 0.022;
  });
  floaters = floaters.filter(f => f.life > 0);

  draw(now);

  if (remaining <= 0) {
    endGame();
    return;
  }

  requestAnimationFrame(loop);
}

function draw(now) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0D0D18";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  targets.forEach(t => {
    const age = now - t.born;
    const lifeRatio = t.state === "active" ? 1 - (age / t.life) : (t.state === "in" ? 1 : 0);
    const alpha = t.phase;

    if (alpha <= 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(t.x, t.y);

    const scale = t.state === "in" ? 0.4 + 0.6 * t.phase : t.state === "hit" ? 1 + (1 - t.phase) * 0.6 : 1;
    ctx.scale(scale, scale);

    const mainColor = t.state === "expired" ? "#F43F5E" : "#9D5CF0";
    const fillAlpha = t.state === "expired" ? "rgba(244,63,94,0.1)" : "rgba(124,58,237,0.1)";
    const glowColor = t.state === "expired" ? "rgba(244,63,94,0.4)" : "rgba(157,92,240,0.4)";

    ctx.beginPath();
    ctx.arc(0, 0, t.r, 0, Math.PI * 2);
    ctx.fillStyle = fillAlpha;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, t.r, 0, Math.PI * 2);
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = alpha * (t.state === "expired" ? 0.6 : 1);
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (t.state === "active" || t.state === "in") {
      const arcEnd = -Math.PI / 2 + lifeRatio * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, t.r + 7, -Math.PI / 2, arcEnd);
      ctx.strokeStyle = "#C084FC";
      ctx.lineWidth = 3;
      ctx.globalAlpha = alpha * 0.85;
      ctx.shadowColor = "#C084FC";
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(0, 0, t.r - 10, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(157,92,240,0.18)";
      ctx.lineWidth = 1;
      ctx.globalAlpha = alpha;
      ctx.stroke();
    }

    ctx.restore();
  });

  particles.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.life;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.restore();
  });

  floaters.forEach(f => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.fillStyle = f.color;
    ctx.font = "700 15px 'Space Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 10;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  });
}

function getTargetAt(x, y) {
  for (let i = targets.length - 1; i >= 0; i--) {
    const t = targets[i];
    if (t.state !== "active" && t.state !== "in") continue;
    const dx = t.x - x;
    const dy = t.y - y;
    if (dx * dx + dy * dy <= (t.r + 8) * (t.r + 8)) return t;
  }
  return null;
}

function handleTap(x, y) {
  if (state !== STATE.PLAYING) return;
  const t = getTargetAt(x, y);
  if (t) {
    hitTarget(t);
  } else {
    combo = 0;
    comboDisplay.textContent = "";
  }
}

canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  handleTap(e.clientX, e.clientY);
});

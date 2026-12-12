(() => {
const { RetroAudio } = window.Silkworm;
const {
  STAGE_THEMES,
  drawBackground,
  drawChopper,
  drawJeep,
  drawEnemy,
  drawPowerup,
  renderVehiclePreviews
} = window.Silkworm.Sprites;

const W = 480;
const H = 270;
const GROUND_Y = 224;
const HIGHSCORE_KEY = 'silkworm_retro_highscore_v1';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const audio = new RetroAudio();

// UI Elements
const menuOverlay = document.getElementById('menu-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const hudActions = document.getElementById('hud-actions');
const touchControls = document.getElementById('touch-controls');
const crtOverlay = document.getElementById('crt-overlay');
const rotateHint = document.getElementById('rotate-hint');

const menuHighscoreEl = document.getElementById('menu-highscore');
const btnAutofireHud = document.getElementById('btn-autofire');
const btnMuteHud = document.getElementById('btn-mute');
const btnPauseHud = document.getElementById('btn-pause');
const specialIconEl = document.getElementById('special-icon');
const specialLblEl = document.getElementById('special-lbl');

// Settings
const settings = {
  vehicle: 'chopper', // 'chopper' | 'jeep'
  coopAI: true,
  autoFire: true,
  crt: true,
  touchMode: 'auto' // 'auto' | 'on' | 'off'
};

let highScore = Number(localStorage.getItem(HIGHSCORE_KEY) || 0);
menuHighscoreEl.textContent = String(highScore).padStart(6, '0');

// Input State
const keys = new Set();
const touchInput = {
  dx: 0,
  dy: 0,
  fire: false,
  special: false,
  bomb: false,
  joyPointerId: null,
  joyOriginX: 0,
  joyOriginY: 0
};

let rotateDismissed = false;

// Game State
const state = {
  mode: 'menu', // 'menu' | 'playing' | 'paused' | 'gameover'
  tick: 0,
  scroll: 0,
  stage: 1,
  stageTimer: 0,
  stageDuration: 60 * 38, // ~38 seconds before boss
  score: 0,
  kills: 0,
  shake: 0,
  flash: 0,
  bannerText: '',
  bannerSub: '',
  bannerTimer: 0,
  bossActive: false,
  bossWarningTimer: 0,
  stageClearTimer: 0,
  spawnCooldown: 40,
  carrierCooldown: 420,
  player: null,
  partner: null,
  bullets: [],
  enemyBullets: [],
  enemies: [],
  powerups: [],
  particles: [],
  floatTexts: []
};

function isTouchDevice() {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

function updateTouchVisibility() {
  const show =
    state.mode === 'playing' &&
    (settings.touchMode === 'on' || (settings.touchMode === 'auto' && isTouchDevice()));
  touchControls.classList.toggle('hidden', !show);
}

function updateSpecialButtonLabel() {
  if (settings.vehicle === 'jeep') {
    specialIconEl.textContent = '▲';
    specialLblEl.textContent = 'ZIPLA';
  } else {
    specialIconEl.textContent = '🚀';
    specialLblEl.textContent = 'ROKET';
  }
}

function checkOrientation() {
  const portraitMobile = isTouchDevice() && window.innerHeight > window.innerWidth && window.innerWidth < 760;
  rotateHint.classList.toggle('hidden', !portraitMobile || rotateDismissed);
}

// Create Player & AI Partner
function createPlayer(vehicle) {
  return {
    vehicle,
    x: 78,
    y: vehicle === 'jeep' ? GROUND_Y - 5 : 112,
    vx: 0,
    vy: 0,
    onGround: vehicle === 'jeep',
    lives: 3,
    shield: 1,
    weaponLv: 1,
    bombs: 2,
    fireCd: 0,
    specialCd: 0,
    invuln: 90,
    muzzle: 0,
    aimAngle: -0.35
  };
}

function createPartner(playerVehicle) {
  const vehicle = playerVehicle === 'chopper' ? 'jeep' : 'chopper';
  return {
    vehicle,
    x: 56,
    y: vehicle === 'jeep' ? GROUND_Y - 5 : 74,
    vx: 0,
    vy: 0,
    onGround: vehicle === 'jeep',
    hp: 3,
    respawnTimer: 0,
    fireCd: 15,
    muzzle: 0,
    aimAngle: -0.45,
    invuln: 60
  };
}

function startGame() {
  audio.unlock();
  state.mode = 'playing';
  state.tick = 0;
  state.scroll = 0;
  state.stage = 1;
  state.stageTimer = 0;
  state.score = 0;
  state.kills = 0;
  state.shake = 0;
  state.flash = 0;
  state.bossActive = false;
  state.bossWarningTimer = 0;
  state.stageClearTimer = 0;
  state.spawnCooldown = 45;
  state.carrierCooldown = 360;
  state.bullets = [];
  state.enemyBullets = [];
  state.enemies = [];
  state.powerups = [];
  state.particles = [];
  state.floatTexts = [];

  state.player = createPlayer(settings.vehicle);
  state.partner = settings.coopAI ? createPartner(settings.vehicle) : null;

  showBanner(`BÖLÜM 1 — ${STAGE_THEMES[0].name}`, 'DÜŞMAN HATTINI YAR!', 150);

  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  hudActions.classList.remove('hidden');
  updateSpecialButtonLabel();
  updateTouchVisibility();

  audio.stopMusic();
  audio.startMusic(false);
}

function showBanner(text, sub = '', duration = 140) {
  state.bannerText = text;
  state.bannerSub = sub;
  state.bannerTimer = duration;
}

function addFloatText(x, y, text, color = '#ffe57f') {
  state.floatTexts.push({ x, y: Math.max(30, y), text, color, life: 42 });
}

function addScore(pts, x, y) {
  state.score += pts;
  if (state.score > highScore) {
    highScore = state.score;
    localStorage.setItem(HIGHSCORE_KEY, String(highScore));
    menuHighscoreEl.textContent = String(highScore).padStart(6, '0');
  }
  if (x !== undefined && y !== undefined) {
    addFloatText(x, y - 6, `+${pts}`, '#fff0a6');
  }
}

function spawnExplosion(x, y, big = false) {
  const count = big ? 28 : 14;
  const palette = ['#ffffff', '#fff299', '#ff9d2e', '#e83f25', '#544a4d'];
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = (big ? 0.9 : 0.6) + Math.random() * (big ? 3.4 : 2.3);
    state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - (big ? 0.4 : 0.2),
      size: big ? 2 + Math.random() * 4 : 1.5 + Math.random() * 2.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      life: (big ? 24 : 16) + Math.floor(Math.random() * 18),
      maxLife: 42,
      gravity: 0.04
    });
  }
  // Shockwave ring
  state.particles.push({
    x,
    y,
    ring: true,
    radius: big ? 6 : 3,
    maxRadius: big ? 34 : 18,
    color: '#ffd27a',
    life: big ? 14 : 9,
    maxLife: big ? 14 : 9
  });
  if (big) {
    state.shake = Math.max(state.shake, 9);
  } else {
    state.shake = Math.max(state.shake, 3);
  }
  audio.explode(big);
}

function spawnHitSparks(x, y) {
  for (let i = 0; i < 5; i++) {
    state.particles.push({
      x,
      y,
      vx: -1 - Math.random() * 2,
      vy: (Math.random() - 0.5) * 2.4,
      size: 2,
      color: i % 2 === 0 ? '#ffffff' : '#ffcf5c',
      life: 10 + Math.floor(Math.random() * 6),
      maxLife: 16,
      gravity: 0.02
    });
  }
}

function triggerSmartBomb() {
  const p = state.player;
  if (!p || p.bombs <= 0 || state.mode !== 'playing') return;
  p.bombs--;
  p.invuln = Math.max(p.invuln, 55);
  state.flash = 20;
  state.shake = 14;
  audio.smartBomb();

  // Clear all enemy bullets
  state.enemyBullets.length = 0;

  // Big expanding screen shockwave
  state.particles.push({
    x: p.x,
    y: p.y,
    ring: true,
    radius: 10,
    maxRadius: 280,
    color: '#d4b8ff',
    life: 24,
    maxLife: 24
  });

  // Heavy damage to all enemies
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    damageEnemy(e, e.isBoss ? 22 : 999);
  }
  addFloatText(p.x, p.y - 18, 'AKILLI BOMBA!', '#e2c2ff');
}

function firePlayerWeapons(entity, isPartner = false) {
  const lv = isPartner ? 1 : entity.weaponLv;
  entity.muzzle = 4;
  if (!isPartner) {
    audio.shoot(lv >= 2);
  }

  if (entity.vehicle === 'chopper') {
    const bx = entity.x + 18;
    const by = entity.y + 3;
    // Main forward vulcan
    state.bullets.push({
      x: bx,
      y: by,
      vx: 7.4,
      vy: 0,
      dmg: lv >= 3 ? 2 : 1,
      color: lv >= 3 ? '#7cf7ff' : '#ffe875',
      w: lv >= 3 ? 9 : 7,
      h: 2
    });

    if (lv >= 2) {
      // Twin upper forward shot
      state.bullets.push({
        x: bx - 2,
        y: by - 4,
        vx: 7.2,
        vy: -0.35,
        dmg: 1,
        color: '#ffbe4d',
        w: 6,
        h: 2
      });
    }

    // Classic Silkworm helicopter downward-angled ground cannon!
    if (lv >= 2 || state.tick % 2 === 0 || isPartner) {
      state.bullets.push({
        x: entity.x + 12,
        y: entity.y + 6,
        vx: 5.4,
        vy: 3.1,
        dmg: 1,
        color: '#ff9640',
        w: 5,
        h: 3
      });
    }

    if (lv >= 3) {
      // Spread upward air-defense shot
      state.bullets.push({
        x: bx - 2,
        y: by - 3,
        vx: 6.4,
        vy: -1.7,
        dmg: 1,
        color: '#7cf7ff',
        w: 6,
        h: 2
      });
    }
  } else {
    // JEEP: Aimable anti-air turret + forward bumper machine gun!
    const angle = entity.aimAngle;
    const tx = entity.x + Math.cos(angle) * 12;
    const ty = entity.y - 8 + Math.sin(angle) * 12;

    state.bullets.push({
      x: tx,
      y: ty,
      vx: Math.cos(angle) * 7.2,
      vy: Math.sin(angle) * 7.2,
      dmg: lv >= 3 ? 2 : 1,
      color: lv >= 3 ? '#7cf7ff' : '#fff080',
      w: 6,
      h: 3
    });

    // Forward horizontal shot to melt ground tanks
    state.bullets.push({
      x: entity.x + 14,
      y: entity.y - 2,
      vx: 7.0,
      vy: 0,
      dmg: 1,
      color: '#ffae42',
      w: 6,
      h: 2
    });

    if (lv >= 2) {
      // Second anti-air spread round
      const a2 = angle - 0.18;
      state.bullets.push({
        x: tx,
        y: ty,
        vx: Math.cos(a2) * 6.8,
        vy: Math.sin(a2) * 6.8,
        dmg: 1,
        color: '#ffe375',
        w: 5,
        h: 2
      });
    }

    if (lv >= 3) {
      // Steep flak cannon upward
      const a3 = Math.max(-1.35, angle - 0.36);
      state.bullets.push({
        x: tx,
        y: ty,
        vx: Math.cos(a3) * 6.6,
        vy: Math.sin(a3) * 6.6,
        dmg: 1,
        color: '#7cf7ff',
        w: 5,
        h: 3
      });
    }
  }
}

function fireChopperRockets(p) {
  if (p.specialCd > 0) return;
  p.specialCd = 78; // ~1.3s cooldown
  audio.rocket();
  for (let i = 0; i < 2; i++) {
    state.bullets.push({
      x: p.x + 10,
      y: p.y + 6 + i * 3,
      vx: 3.6 + i * 0.6,
      vy: 1.2 + i * 0.9,
      gravity: 0.04,
      dmg: 4,
      rocket: true,
      color: '#ff6038',
      w: 8,
      h: 4
    });
  }
}

function computeAutoAimAngle(originX, originY, preferredYDir = 0) {
  // Aim turret smoothly at nearest enemy in front/above the Jeep
  let best = null;
  let bestDist = Infinity;
  for (const e of state.enemies) {
    if (e.x < originX - 24) continue;
    const dx = e.x - originX;
    const dy = e.y - originY;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = e;
    }
  }
  if (best) {
    const raw = Math.atan2(best.y - originY, Math.max(12, best.x - originX));
    return Math.max(-1.35, Math.min(0.05, raw));
  }
  if (preferredYDir < -0.25) return -0.95;
  return -0.42;
}

// Enemy Spawner
function spawnWaveEnemy() {
  const stage = state.stage;
  const roll = Math.random();
  let type = 'scout';

  if (roll < 0.30) type = 'scout';
  else if (roll < 0.52) type = 'tank';
  else if (roll < 0.69) type = 'turret';
  else if (roll < 0.85) type = 'gunship';
  else type = 'jet';

  const hpScale = 1 + (stage - 1) * 0.35;

  if (type === 'scout') {
    const count = 2 + (Math.random() < 0.5 ? 1 : 0);
    const baseY = 46 + Math.random() * 95;
    for (let i = 0; i < count; i++) {
      state.enemies.push({
        type: 'scout',
        x: W + 24 + i * 34,
        y: baseY,
        baseY,
        vx: -(1.65 + stage * 0.14),
        phase: i * 0.8,
        w: 22,
        h: 14,
        hp: Math.round(2 * hpScale),
        maxHp: Math.round(2 * hpScale),
        score: 150,
        fireCd: 50 + i * 24,
        hitFlash: 0
      });
    }
  } else if (type === 'gunship') {
    state.enemies.push({
      type: 'gunship',
      x: W + 30,
      y: 52 + Math.random() * 75,
      baseY: 52 + Math.random() * 75,
      vx: -(1.1 + stage * 0.08),
      phase: Math.random() * 6,
      w: 32,
      h: 18,
      hp: Math.round(7 * hpScale),
      maxHp: Math.round(7 * hpScale),
      score: 400,
      fireCd: 55,
      hitFlash: 0
    });
  } else if (type === 'jet') {
    const y = 36 + Math.random() * 110;
    state.enemies.push({
      type: 'jet',
      x: W + 32,
      y,
      baseY: y,
      vx: -(4.1 + stage * 0.25),
      phase: 0,
      w: 26,
      h: 12,
      hp: Math.round(2 * hpScale),
      maxHp: Math.round(2 * hpScale),
      score: 250,
      fireCd: 34,
      hitFlash: 0
    });
  } else if (type === 'tank') {
    state.enemies.push({
      type: 'tank',
      x: W + 26,
      y: GROUND_Y - 4,
      vx: -(1.2 + stage * 0.08),
      w: 26,
      h: 14,
      hp: Math.round(5 * hpScale),
      maxHp: Math.round(5 * hpScale),
      score: 300,
      fireCd: 64,
      hitFlash: 0
    });
  } else if (type === 'turret') {
    state.enemies.push({
      type: 'turret',
      x: W + 22,
      y: GROUND_Y - 3,
      vx: -1.45, // matches road scroll speed
      w: 24,
      h: 14,
      hp: Math.round(4 * hpScale),
      maxHp: Math.round(4 * hpScale),
      score: 250,
      fireCd: 48,
      hitFlash: 0
    });
  }
}

function spawnSupplyCarrier() {
  state.enemies.push({
    type: 'carrier',
    x: W + 28,
    y: 44 + Math.random() * 68,
    baseY: 64,
    vx: -1.35,
    phase: 0,
    w: 26,
    h: 16,
    hp: 4,
    maxHp: 4,
    score: 350,
    fireCd: 9999,
    hitFlash: 0,
    dropsPowerup: true
  });
}

function spawnBoss() {
  state.bossActive = true;
  const isGoose = state.stage % 2 === 1;
  const maxHp = Math.round((isGoose ? 68 : 82) + (state.stage - 1) * 28);

  if (isGoose) {
    state.enemies.push({
      type: 'boss_goose',
      name: 'GOOSE MK-II',
      isBoss: true,
      x: W + 70,
      y: 88,
      targetX: W - 92,
      vx: -1.2,
      vy: 0,
      phase: 0,
      w: 76,
      h: 34,
      hp: maxHp,
      maxHp,
      score: 3500 * state.stage,
      fireCd: 55,
      altCd: 110,
      hitFlash: 0
    });
  } else {
    state.enemies.push({
      type: 'boss_crawler',
      name: 'IRON CRAWLER',
      isBoss: true,
      x: W + 76,
      y: GROUND_Y - 12,
      targetX: W - 96,
      vx: -0.9,
      vy: 0,
      phase: 0,
      w: 84,
      h: 38,
      hp: maxHp,
      maxHp,
      score: 4500 * state.stage,
      fireCd: 52,
      altCd: 105,
      hitFlash: 0
    });
  }
  audio.setBossMusic(true);
}

function dropPowerup(x, y) {
  const p = state.player;
  const roll = Math.random();
  let kind = 'weapon';
  if (p.weaponLv < 3 && roll < 0.45) kind = 'weapon';
  else if (roll < 0.72) kind = 'shield';
  else if (roll < 0.90) kind = 'bomb';
  else kind = 'life';

  state.powerups.push({
    x,
    y: Math.min(GROUND_Y - 16, Math.max(40, y)),
    vx: -0.65,
    vy: 0.35,
    kind
  });
}

function damageEnemy(e, dmg) {
  e.hp -= dmg;
  e.hitFlash = 4;
  if (e.hp > 0) {
    audio.hit();
    return false;
  }

  // Destroyed!
  const idx = state.enemies.indexOf(e);
  if (idx !== -1) state.enemies.splice(idx, 1);

  state.kills++;
  addScore(e.score, e.x, e.y);

  if (e.isBoss) {
    // Dramatic multi-explosion boss kill
    spawnExplosion(e.x, e.y, true);
    setTimeout(() => spawnExplosion(e.x - 24, e.y - 10, true), 110);
    setTimeout(() => spawnExplosion(e.x + 22, e.y + 8, true), 230);
    state.enemyBullets.length = 0;
    state.bossActive = false;
    state.stageClearTimer = 175;
    audio.setBossMusic(false);
    audio.stageClear();
    showBanner(`BÖLÜM ${state.stage} TEMİZLENDİ!`, `BONUS +${1000 * state.stage}`, 165);
    addScore(1000 * state.stage);
    if (state.player) {
      state.player.bombs = Math.min(5, state.player.bombs + 1);
      state.player.shield = Math.max(state.player.shield, 1);
    }
  } else {
    spawnExplosion(e.x, e.y, e.type === 'gunship');
    if (e.dropsPowerup || Math.random() < 0.11) {
      dropPowerup(e.x, e.y);
    }
  }
  return true;
}

function hitPlayer() {
  const p = state.player;
  if (!p || p.invuln > 0) return;

  if (p.shield > 0) {
    p.shield--;
    p.invuln = 65;
    state.shake = 7;
    audio.playerHit();
    spawnHitSparks(p.x, p.y);
    addFloatText(p.x, p.y - 14, 'KALKAN KIRILDI!', '#7ee8ff');
    return;
  }

  p.lives--;
  p.weaponLv = Math.max(1, p.weaponLv - 1);
  p.invuln = 115;
  state.shake = 11;
  spawnExplosion(p.x, p.y, true);
  audio.playerHit();

  if (p.lives <= 0) {
    endGame();
  } else {
    p.shield = 1;
    addFloatText(p.x, p.y - 16, 'HASAR ALDIN!', '#ff6e5e');
  }
}

function endGame() {
  state.mode = 'gameover';
  audio.stopMusic();
  hudActions.classList.add('hidden');
  touchControls.classList.add('hidden');

  document.getElementById('go-score').textContent = state.score;
  document.getElementById('go-high').textContent = highScore;
  document.getElementById('go-stage').textContent = state.stage;
  document.getElementById('go-kills').textContent = state.kills;
  gameoverOverlay.classList.remove('hidden');
}

// Main Update Loop (60 FPS fixed step feel)
function update() {
  state.tick++;

  if (state.mode === 'menu') {
    state.scroll += 0.9;
    return;
  }
  if (state.mode !== 'playing') return;

  state.scroll += state.bossActive ? 0.85 : 1.45;
  if (state.shake > 0) state.shake *= 0.84;
  if (state.shake < 0.25) state.shake = 0;
  if (state.flash > 0) state.flash--;
  if (state.bannerTimer > 0) state.bannerTimer--;

  // Stage Progression & Boss Trigger
  if (state.stageClearTimer > 0) {
    state.stageClearTimer--;
    if (state.stageClearTimer === 0) {
      state.stage++;
      state.stageTimer = 0;
      state.stageDuration = 60 * (38 + Math.min(18, state.stage * 4));
      const theme = STAGE_THEMES[(state.stage - 1) % STAGE_THEMES.length];
      showBanner(`BÖLÜM ${state.stage} — ${theme.name}`, 'HAZIR OL!', 150);
    }
  } else if (!state.bossActive) {
    if (state.bossWarningTimer > 0) {
      state.bossWarningTimer--;
      if (state.bossWarningTimer === 0) {
        spawnBoss();
      }
    } else {
      state.stageTimer++;
      if (state.stageTimer >= state.stageDuration) {
        state.bossWarningTimer = 135;
        const bossName = state.stage % 2 === 1 ? 'GOOSE MK-II HELİKOPTER' : 'IRON CRAWLER ZIRHLI';
        showBanner('⚠ DİKKAT! BOSS YAKLAŞIYOR', bossName, 130);
        audio.bossWarning();
      } else {
        state.spawnCooldown--;
        if (state.spawnCooldown <= 0) {
          spawnWaveEnemy();
          state.spawnCooldown = Math.max(32, 86 - state.stage * 7) + Math.floor(Math.random() * 28);
        }
        state.carrierCooldown--;
        if (state.carrierCooldown <= 0) {
          spawnSupplyCarrier();
          state.carrierCooldown = 480 + Math.floor(Math.random() * 180);
        }
      }
    }
  }

  updatePlayer();
  if (state.partner) updatePartner();
  updateBullets();
  updateEnemies();
  updateEnemyBullets();
  updatePowerups();
  updateParticles();
}

function updatePlayer() {
  const p = state.player;
  if (!p) return;

  if (p.invuln > 0) p.invuln--;
  if (p.fireCd > 0) p.fireCd--;
  if (p.specialCd > 0) p.specialCd--;
  if (p.muzzle > 0) p.muzzle--;

  // Gather combined keyboard + touch vector
  let ix = touchInput.dx;
  let iy = touchInput.dy;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) iy -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) iy += 1;

  const mag = Math.hypot(ix, iy);
  if (mag > 1) {
    ix /= mag;
    iy /= mag;
  }

  const firing =
    settings.autoFire ||
    touchInput.fire ||
    keys.has('Space') ||
    keys.has('KeyZ') ||
    keys.has('KeyJ');

  const specialPressed =
    touchInput.special ||
    keys.has('KeyX') ||
    keys.has('KeyK') ||
    keys.has('ShiftLeft') ||
    keys.has('ShiftRight');

  if (p.vehicle === 'chopper') {
    const speed = 3.1;
    p.vx = ix * speed;
    p.vy = iy * speed;
    p.x = Math.max(24, Math.min(W - 32, p.x + p.vx));
    p.y = Math.max(28, Math.min(GROUND_Y - 16, p.y + p.vy));

    if (specialPressed) {
      fireChopperRockets(p);
    }
  } else {
    // JEEP movement + Silkworm Jump!
    const speed = 3.3;
    p.vx = ix * speed;
    p.x = Math.max(24, Math.min(W - 32, p.x + p.vx));

    const wantJump = specialPressed || iy < -0.62;
    if (wantJump && p.onGround) {
      p.vy = -5.85;
      p.onGround = false;
      audio.jump();
    }

    p.vy += 0.25;
    p.y += p.vy;
    if (p.y >= GROUND_Y - 5) {
      p.y = GROUND_Y - 5;
      p.vy = 0;
      p.onGround = true;
    }

    const targetAngle = computeAutoAimAngle(p.x, p.y - 8, iy);
    p.aimAngle += (targetAngle - p.aimAngle) * 0.22;
  }

  if (firing && p.fireCd <= 0) {
    firePlayerWeapons(p, false);
    p.fireCd = p.weaponLv >= 3 ? 8 : 10;
  }
}

function updatePartner() {
  const ai = state.partner;
  if (!ai) return;

  if (ai.respawnTimer > 0) {
    ai.respawnTimer--;
    if (ai.respawnTimer === 0) {
      ai.hp = 3;
      ai.invuln = 80;
      ai.x = 50;
      ai.y = ai.vehicle === 'jeep' ? GROUND_Y - 5 : 70;
      addFloatText(ai.x, ai.y - 12, 'DESTEK GELDİ!', '#7cc8ff');
    }
    return;
  }

  if (ai.invuln > 0) ai.invuln--;
  if (ai.fireCd > 0) ai.fireCd--;
  if (ai.muzzle > 0) ai.muzzle--;

  if (ai.vehicle === 'jeep') {
    // Patrol lower left & jump over oncoming tanks/low bullets
    const desiredX = 68 + Math.sin(state.tick * 0.025) * 38;
    ai.x += (desiredX - ai.x) * 0.06;

    const threatClose =
      state.enemies.some((e) => e.y > GROUND_Y - 26 && Math.abs(e.x - ai.x) < 42 && e.x > ai.x - 10) ||
      state.enemyBullets.some((b) => b.y > GROUND_Y - 22 && Math.abs(b.x - ai.x) < 28 && b.vx < 0);

    if (threatClose && ai.onGround) {
      ai.vy = -5.6;
      ai.onGround = false;
    }
    ai.vy += 0.25;
    ai.y += ai.vy;
    if (ai.y >= GROUND_Y - 5) {
      ai.y = GROUND_Y - 5;
      ai.vy = 0;
      ai.onGround = true;
    }
    ai.aimAngle = computeAutoAimAngle(ai.x, ai.y - 8, 0);
  } else {
    // AI Helicopter patrols upper sky and lines up with targets
    const targetE = state.enemies[0];
    const desiredY = targetE ? Math.max(38, Math.min(145, targetE.y - 14)) : 74 + Math.sin(state.tick * 0.03) * 28;
    const desiredX = 64 + Math.cos(state.tick * 0.02) * 24;
    ai.vx = (desiredX - ai.x) * 0.05;
    ai.vy = (desiredY - ai.y) * 0.045;
    ai.x += ai.vx;
    ai.y += ai.vy;
  }

  if (state.enemies.length > 0 && ai.fireCd <= 0) {
    firePlayerWeapons(ai, true);
    ai.fireCd = 20;
  }
}

function updateBullets() {
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    if (b.gravity) b.vy += b.gravity;

    if (b.rocket && state.tick % 2 === 0) {
      state.particles.push({
        x: b.x - 4,
        y: b.y,
        vx: -0.6,
        vy: (Math.random() - 0.5) * 0.3,
        size: 2,
        color: '#cfcac2',
        life: 10,
        maxLife: 10,
        gravity: 0
      });
    }

    // Ground hit for downward bullets/rockets
    if (b.y >= GROUND_Y + 4) {
      if (b.rocket) {
        spawnExplosion(b.x, GROUND_Y, false);
        // Splash damage nearby ground enemies
        for (let k = state.enemies.length - 1; k >= 0; k--) {
          const e = state.enemies[k];
          if (Math.hypot(e.x - b.x, e.y - GROUND_Y) < 34) {
            damageEnemy(e, 3);
          }
        }
      }
      state.bullets.splice(i, 1);
      continue;
    }

    if (b.x > W + 24 || b.x < -24 || b.y < -20) {
      state.bullets.splice(i, 1);
      continue;
    }

    // Check enemy collisions
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      if (
        Math.abs(b.x - e.x) < e.w * 0.55 + b.w * 0.5 &&
        Math.abs(b.y - e.y) < e.h * 0.55 + b.h * 0.5
      ) {
        spawnHitSparks(b.x, b.y);
        damageEnemy(e, b.dmg);
        state.bullets.splice(i, 1);
        break;
      }
    }
  }
}

function shootAtTarget(ex, ey, speed, spread = 0) {
  const p = state.player;
  if (!p) return;
  const ang = Math.atan2(p.y - ey, p.x - ex) + spread;
  state.enemyBullets.push({
    x: ex,
    y: ey,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    r: 3
  });
}

function updateEnemies() {
  const p = state.player;
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hitFlash > 0) e.hitFlash--;

    if (e.type === 'scout') {
      e.x += e.vx;
      e.phase += 0.07;
      e.y = e.baseY + Math.sin(e.phase) * 20;
      e.fireCd--;
      if (e.fireCd <= 0 && e.x < W - 12 && e.x > 70) {
        shootAtTarget(e.x - 10, e.y + 2, 2.8);
        e.fireCd = Math.max(55, 95 - state.stage * 6);
      }
    } else if (e.type === 'gunship') {
      e.x += e.vx;
      e.phase += 0.04;
      e.y = e.baseY + Math.sin(e.phase) * 14;
      e.fireCd--;
      if (e.fireCd <= 0 && e.x < W - 20) {
        shootAtTarget(e.x - 12, e.y + 6, 2.7, -0.14);
        shootAtTarget(e.x - 12, e.y + 6, 2.7, 0.14);
        e.fireCd = Math.max(60, 96 - state.stage * 5);
      }
    } else if (e.type === 'jet') {
      e.x += e.vx;
      e.fireCd--;
      if (e.fireCd <= 0 && e.x < W - 20 && e.x > 110) {
        state.enemyBullets.push({ x: e.x - 12, y: e.y + 2, vx: -4.4, vy: 0.4, r: 3 });
        e.fireCd = 44;
      }
    } else if (e.type === 'tank') {
      e.x += e.vx;
      e.fireCd--;
      if (e.fireCd <= 0 && e.x < W - 16 && e.x > 60) {
        // Shoot forward shell (Jeep can jump over it!) or angled at Chopper
        if (p && p.vehicle === 'jeep') {
          state.enemyBullets.push({ x: e.x - 16, y: e.y - 5, vx: -3.1, vy: 0, r: 3.5 });
        } else {
          shootAtTarget(e.x - 14, e.y - 6, 2.7);
        }
        e.fireCd = Math.max(62, 100 - state.stage * 6);
      }
    } else if (e.type === 'turret') {
      e.x += e.vx;
      e.fireCd--;
      if (e.fireCd <= 0 && e.x < W - 12 && e.x > 50) {
        shootAtTarget(e.x - 6, e.y - 8, 2.5);
        e.fireCd = Math.max(55, 88 - state.stage * 5);
      }
    } else if (e.type === 'carrier') {
      e.x += e.vx;
      e.phase += 0.05;
      e.y = e.baseY + Math.sin(e.phase) * 16;
    } else if (e.type === 'boss_goose') {
      if (e.x > e.targetX) {
        e.x += e.vx;
      } else {
        e.phase += 0.032;
        e.x = e.targetX + Math.sin(e.phase * 0.7) * 32;
        e.y = 86 + Math.sin(e.phase) * 44;
      }
      e.fireCd--;
      e.altCd--;
      if (e.fireCd <= 0) {
        // 3-way aimed spread
        [-0.26, 0, 0.26].forEach((sp) => shootAtTarget(e.x - 36, e.y + 8, 3.0, sp));
        e.fireCd = Math.max(36, 58 - state.stage * 4);
      }
      if (e.altCd <= 0) {
        // Ground-sweeping bomb barrage
        for (let k = 0; k < 3; k++) {
          state.enemyBullets.push({
            x: e.x - 10 + k * 14,
            y: e.y + 16,
            vx: -1.8 - k * 0.4,
            vy: 2.1,
            r: 4
          });
        }
        e.altCd = 115;
      }
    } else if (e.type === 'boss_crawler') {
      if (e.x > e.targetX) {
        e.x += e.vx;
      } else {
        e.phase += 0.025;
        e.x = e.targetX + Math.sin(e.phase) * 38;
      }
      e.fireCd--;
      e.altCd--;
      if (e.fireCd <= 0) {
        // Heavy siege cannon low shot + AA dual shot
        state.enemyBullets.push({ x: e.x - 46, y: GROUND_Y - 12, vx: -3.5, vy: 0, r: 4.5 });
        shootAtTarget(e.x + 12, e.y - 24, 2.9, -0.12);
        shootAtTarget(e.x + 12, e.y - 24, 2.9, 0.12);
        e.fireCd = Math.max(40, 62 - state.stage * 4);
      }
      if (e.altCd <= 0) {
        // Deploy a mini scout escort
        state.enemies.push({
          type: 'scout',
          x: e.x,
          y: e.y - 42,
          baseY: 75 + Math.random() * 50,
          vx: -1.9,
          phase: 0,
          w: 22,
          h: 14,
          hp: 2,
          maxHp: 2,
          score: 120,
          fireCd: 55,
          hitFlash: 0
        });
        e.altCd = 170;
      }
    }

    // Off-screen removal (except bosses)
    if (!e.isBoss && e.x < -50) {
      state.enemies.splice(i, 1);
      continue;
    }

    // Collision with player
    if (p && Math.abs(p.x - e.x) < e.w * 0.45 + 11 && Math.abs(p.y - e.y) < e.h * 0.45 + 8) {
      hitPlayer();
      if (!e.isBoss) damageEnemy(e, 4);
    }
  }
}

function updateEnemyBullets() {
  const p = state.player;
  const ai = state.partner;

  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const b = state.enemyBullets[i];
    b.x += b.vx;
    b.y += b.vy;

    if (b.x < -16 || b.x > W + 16 || b.y < -16 || b.y > GROUND_Y + 6) {
      state.enemyBullets.splice(i, 1);
      continue;
    }

    if (p && Math.abs(b.x - p.x) < 12 && Math.abs(b.y - p.y) < 9) {
      state.enemyBullets.splice(i, 1);
      hitPlayer();
      continue;
    }

    if (ai && ai.respawnTimer === 0 && ai.invuln <= 0 && Math.abs(b.x - ai.x) < 12 && Math.abs(b.y - ai.y) < 9) {
      state.enemyBullets.splice(i, 1);
      ai.hp--;
      ai.invuln = 35;
      spawnHitSparks(ai.x, ai.y);
      if (ai.hp <= 0) {
        spawnExplosion(ai.x, ai.y, false);
        ai.respawnTimer = 260;
      }
    }
  }
}

function updatePowerups() {
  const p = state.player;
  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const u = state.powerups[i];
    u.x += u.vx;
    u.y += u.vy;
    if (u.y >= GROUND_Y - 12) {
      u.y = GROUND_Y - 12;
      u.vy = 0;
    }

    if (u.x < -20) {
      state.powerups.splice(i, 1);
      continue;
    }

    if (p && Math.abs(u.x - p.x) < 20 && Math.abs(u.y - p.y) < 18) {
      audio.powerup();
      if (u.kind === 'weapon') {
        if (p.weaponLv < 3) {
          p.weaponLv++;
          addFloatText(p.x, p.y - 14, `SİLAH SV.${p.weaponLv}!`, '#ffbe4d');
        } else {
          addScore(500, p.x, p.y - 12);
        }
      } else if (u.kind === 'shield') {
        p.shield = Math.min(2, p.shield + 1);
        addFloatText(p.x, p.y - 14, 'KALKAN +1', '#75f0ff');
      } else if (u.kind === 'bomb') {
        p.bombs = Math.min(5, p.bombs + 1);
        addFloatText(p.x, p.y - 14, 'BOMBA +1', '#dca8ff');
      } else if (u.kind === 'life') {
        p.lives = Math.min(5, p.lives + 1);
        addFloatText(p.x, p.y - 14, 'CAN +1', '#7dffb2');
      }
      state.powerups.splice(i, 1);
    }
  }
}

function updateParticles() {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life--;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    if (pt.ring) {
      pt.radius += (pt.maxRadius - pt.radius) * 0.25;
    } else {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.gravity || 0;
    }
  }

  for (let i = state.floatTexts.length - 1; i >= 0; i--) {
    const ft = state.floatTexts[i];
    ft.y -= 0.45;
    ft.life--;
    if (ft.life <= 0) state.floatTexts.splice(i, 1);
  }
}

// Rendering
function render() {
  ctx.save();
  if (state.shake > 0) {
    const sx = (Math.random() - 0.5) * state.shake;
    const sy = (Math.random() - 0.5) * state.shake;
    ctx.translate(Math.round(sx), Math.round(sy));
  }

  // 1. Background
  drawBackground(ctx, W, H, GROUND_Y, state.scroll, state.stage - 1, state.tick);

  if (state.mode === 'menu') {
    // Demo flyby on title background
    const demoY = 92 + Math.sin(state.tick * 0.04) * 14;
    drawChopper(ctx, 130 + Math.cos(state.tick * 0.02) * 16, demoY, state.tick, { tilt: 0.2 });
    drawJeep(ctx, 150 + Math.sin(state.tick * 0.025) * 24, GROUND_Y - 5, state.tick, { aimAngle: -0.45 });
    ctx.restore();
    return;
  }

  // 2. Power-ups
  for (const u of state.powerups) {
    drawPowerup(ctx, u, state.tick);
  }

  // 3. Enemies
  for (const e of state.enemies) {
    drawEnemy(ctx, e, state.tick);
  }

  // 4. AI Partner
  const ai = state.partner;
  if (ai && ai.respawnTimer === 0) {
    if (ai.vehicle === 'chopper') {
      drawChopper(ctx, ai.x, ai.y, state.tick, {
        tilt: ai.vx * 0.3,
        isPartner: true,
        invuln: ai.invuln,
        muzzle: ai.muzzle
      });
    } else {
      drawJeep(ctx, ai.x, ai.y, state.tick, {
        aimAngle: ai.aimAngle,
        onGround: ai.onGround,
        isPartner: true,
        invuln: ai.invuln,
        muzzle: ai.muzzle
      });
    }
  }

  // 5. Player
  const p = state.player;
  if (p) {
    if (p.vehicle === 'chopper') {
      drawChopper(ctx, p.x, p.y, state.tick, {
        tilt: p.vx * 0.35,
        invuln: p.invuln,
        shield: p.shield,
        muzzle: p.muzzle
      });
    } else {
      drawJeep(ctx, p.x, p.y, state.tick, {
        aimAngle: p.aimAngle,
        onGround: p.onGround,
        invuln: p.invuln,
        shield: p.shield,
        muzzle: p.muzzle
      });
    }
  }

  // 6. Player Bullets
  for (const b of state.bullets) {
    ctx.fillStyle = b.color;
    ctx.fillRect(Math.round(b.x - b.w / 2), Math.round(b.y - b.h / 2), b.w, b.h);
    if (b.rocket) {
      ctx.fillStyle = '#fff5a3';
      ctx.fillRect(Math.round(b.x - b.w / 2 - 3), Math.round(b.y - 1), 3, 2);
    }
  }

  // 7. Enemy Bullets
  for (const b of state.enemyBullets) {
    ctx.fillStyle = '#ff3838';
    ctx.beginPath();
    ctx.arc(Math.round(b.x), Math.round(b.y), b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 1), 2, 2);
  }

  // 8. Particles & Explosions
  for (const pt of state.particles) {
    if (pt.ring) {
      ctx.save();
      ctx.strokeStyle = pt.color;
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(Math.round(pt.x), Math.round(pt.y), pt.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.ceil(pt.size), Math.ceil(pt.size));
    }
  }

  // 9. Floating Score/Pickup Texts
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  for (const ft of state.floatTexts) {
    ctx.globalAlpha = Math.min(1, ft.life / 14);
    ctx.fillStyle = '#000';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
  }
  ctx.globalAlpha = 1;

  // Smart Bomb flash
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 244, 210, ${(state.flash / 20) * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();

  // 10. Retro Amiga HUD (Top Bar)
  drawHud();
}

function drawHud() {
  const p = state.player;
  if (!p) return;

  // Dark translucent arcade bar
  ctx.fillStyle = 'rgba(10, 7, 22, 0.78)';
  ctx.fillRect(0, 0, W, 20);
  ctx.fillStyle = 'rgba(232, 146, 56, 0.55)';
  ctx.fillRect(0, 20, W, 1);

  ctx.font = 'bold 8px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Score & Stage
  ctx.fillStyle = '#ffd966';
  ctx.fillText(`SKOR ${String(state.score).padStart(6, '0')}`, 8, 10);

  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`BLM ${state.stage}`, 96, 10);

  // Lives
  ctx.fillStyle = '#ff6b6b';
  ctx.fillText(`CAN:${'♥'.repeat(Math.max(0, p.lives))}`, 138, 10);

  // Weapon & Shield & Bombs
  ctx.fillStyle = '#ffae42';
  ctx.fillText(`SİL:Lv${p.weaponLv}`, 196, 10);

  ctx.fillStyle = p.shield > 0 ? '#6ef2ff' : '#6c7a89';
  ctx.fillText(`KLK:${p.shield}`, 246, 10);

  ctx.fillStyle = '#d4a6ff';
  ctx.fillText(`BMB:${p.bombs}`, 286, 10);

  // Boss HP Bar OR Stage Progress Bar
  const boss = state.enemies.find((e) => e.isBoss);
  if (boss) {
    const bw = 190;
    const bx = (W - bw) / 2;
    const by = 26;
    ctx.fillStyle = 'rgba(12, 6, 20, 0.8)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
    const pct = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = '#d92626';
    ctx.fillRect(bx, by, Math.round(bw * pct), 6);
    ctx.fillStyle = '#ff9966';
    ctx.fillRect(bx, by, Math.round(bw * pct), 2);
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${boss.name} HP`, W / 2, by + 13);
  } else {
    // Subtle stage progress bar under top HUD
    const pct = Math.min(1, state.stageTimer / state.stageDuration);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(8, 22, 110, 2);
    ctx.fillStyle = '#ffbe48';
    ctx.fillRect(8, 22, Math.round(110 * pct), 2);
  }

  // Center Stage/Boss Banner
  if (state.bannerTimer > 0) {
    const alpha = Math.min(1, state.bannerTimer / 20);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(14, 8, 28, 0.78)';
    ctx.fillRect(W / 2 - 140, 86, 280, 38);
    ctx.strokeStyle = '#ffae42';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W / 2 - 140, 86, 280, 38);

    ctx.textAlign = 'center';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#ffe07a';
    ctx.fillText(state.bannerText, W / 2, 100);
    if (state.bannerSub) {
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = '#d4e8ff';
      ctx.fillText(state.bannerSub, W / 2, 114);
    }
    ctx.restore();
  }
}

// Fixed-rate RAF loop (handles 60Hz, 90Hz, 120Hz Android screens evenly!)
let lastTime = performance.now();
let accumulator = 0;
const STEP = 1000 / 60;

function loop(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  accumulator += dt;

  while (accumulator >= STEP) {
    update();
    accumulator -= STEP;
  }
  render();
  requestAnimationFrame(loop);
}

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'KeyC' || e.code === 'KeyB' || e.code === 'KeyL') {
    triggerSmartBomb();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    togglePause();
  }
  if (e.code === 'KeyM') {
    toggleMute();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

// Multi-Touch Virtual Joystick & Action Buttons
const joyZone = document.getElementById('joy-zone');
const joyKnob = document.getElementById('joy-knob');
const MAX_JOY_RADIUS = 38;

function resetJoystick() {
  touchInput.joyPointerId = null;
  touchInput.dx = 0;
  touchInput.dy = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}

joyZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  joyZone.setPointerCapture(e.pointerId);
  touchInput.joyPointerId = e.pointerId;
  const rect = joyZone.getBoundingClientRect();
  touchInput.joyOriginX = rect.left + rect.width / 2;
  touchInput.joyOriginY = rect.top + rect.height / 2;
  updateJoystick(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touchInput.joyPointerId) return;
  e.preventDefault();
  updateJoystick(e.clientX, e.clientY);
});

joyZone.addEventListener('pointerup', (e) => {
  if (e.pointerId === touchInput.joyPointerId) resetJoystick();
});
joyZone.addEventListener('pointercancel', (e) => {
  if (e.pointerId === touchInput.joyPointerId) resetJoystick();
});

function updateJoystick(cx, cy) {
  let dx = cx - touchInput.joyOriginX;
  let dy = cy - touchInput.joyOriginY;
  const dist = Math.hypot(dx, dy);
  if (dist > MAX_JOY_RADIUS) {
    dx = (dx / dist) * MAX_JOY_RADIUS;
    dy = (dy / dist) * MAX_JOY_RADIUS;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  touchInput.dx = Math.abs(dx) < 5 ? 0 : dx / MAX_JOY_RADIUS;
  touchInput.dy = Math.abs(dy) < 5 ? 0 : dy / MAX_JOY_RADIUS;
}

function bindTouchBtn(el, onDown, onUp) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    el.setPointerCapture(e.pointerId);
    el.classList.add('pressed');
    onDown();
  });
  const release = (e) => {
    e.preventDefault();
    el.classList.remove('pressed');
    if (onUp) onUp();
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}

bindTouchBtn(
  document.getElementById('btn-fire'),
  () => { touchInput.fire = true; },
  () => { touchInput.fire = false; }
);
bindTouchBtn(
  document.getElementById('btn-special'),
  () => { touchInput.special = true; },
  () => { touchInput.special = false; }
);
bindTouchBtn(
  document.getElementById('btn-bomb'),
  () => { triggerSmartBomb(); },
  null
);

// Menu & HUD Button Wiring
function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    audio.stopMusic();
    pauseOverlay.classList.remove('hidden');
    touchControls.classList.add('hidden');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    pauseOverlay.classList.add('hidden');
    updateTouchVisibility();
    audio.startMusic(state.bossActive);
  }
}

function toggleMute() {
  const muted = audio.toggleMute();
  btnMuteHud.textContent = muted ? '🔇' : '🔊';
  if (!muted && state.mode === 'playing') {
    audio.startMusic(state.bossActive);
  }
}

function returnToMenu() {
  state.mode = 'menu';
  audio.stopMusic();
  pauseOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  hudActions.classList.add('hidden');
  touchControls.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
}

document.querySelectorAll('.vehicle-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.vehicle-card').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    settings.vehicle = card.dataset.vehicle;
    updateSpecialButtonLabel();
  });
});

const optCoop = document.getElementById('opt-coop');
optCoop.addEventListener('click', () => {
  settings.coopAI = !settings.coopAI;
  optCoop.classList.toggle('active', settings.coopAI);
  optCoop.textContent = `🤝 AI Ortak: ${settings.coopAI ? 'AÇIK' : 'KAPALI'}`;
});

const optAutofire = document.getElementById('opt-autofire');
function syncAutofireUI() {
  optAutofire.classList.toggle('active', settings.autoFire);
  optAutofire.textContent = `🔥 Oto-Ateş: ${settings.autoFire ? 'AÇIK' : 'KAPALI'}`;
  btnAutofireHud.textContent = `OTO: ${settings.autoFire ? 'AÇIK' : 'KAPALI'}`;
}
optAutofire.addEventListener('click', () => {
  settings.autoFire = !settings.autoFire;
  syncAutofireUI();
});
btnAutofireHud.addEventListener('click', () => {
  settings.autoFire = !settings.autoFire;
  syncAutofireUI();
});

const optCrt = document.getElementById('opt-crt');
optCrt.addEventListener('click', () => {
  settings.crt = !settings.crt;
  optCrt.classList.toggle('active', settings.crt);
  optCrt.textContent = `📺 CRT Efekt: ${settings.crt ? 'AÇIK' : 'KAPALI'}`;
  crtOverlay.classList.toggle('active', settings.crt);
});

const optTouch = document.getElementById('opt-touch');
optTouch.addEventListener('click', () => {
  const order = ['auto', 'on', 'off'];
  settings.touchMode = order[(order.indexOf(settings.touchMode) + 1) % order.length];
  const labels = { auto: 'OTO', on: 'AÇIK', off: 'KAPALI' };
  optTouch.textContent = `📱 Dokunmatik: ${labels[settings.touchMode]}`;
  optTouch.classList.toggle('active', settings.touchMode === 'on');
  updateTouchVisibility();
});

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-resume').addEventListener('click', togglePause);
document.getElementById('btn-restart-pause').addEventListener('click', startGame);
document.getElementById('btn-menu-pause').addEventListener('click', returnToMenu);
document.getElementById('btn-retry').addEventListener('click', startGame);
document.getElementById('btn-menu-go').addEventListener('click', returnToMenu);
btnPauseHud.addEventListener('click', togglePause);
btnMuteHud.addEventListener('click', toggleMute);

document.getElementById('btn-dismiss-rotate').addEventListener('click', () => {
  rotateDismissed = true;
  rotateHint.classList.add('hidden');
});

window.addEventListener('resize', checkOrientation);
window.addEventListener('orientationchange', checkOrientation);

// Register Service Worker for offline PWA support
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Init
renderVehiclePreviews();
syncAutofireUI();
checkOrientation();
requestAnimationFrame(loop);
})();

// Crisp 16-bit Amiga 500 style procedural pixel-art renderer (480x270 virtual resolution)

window.Silkworm = window.Silkworm || {};

const STAGE_THEMES = [
  {
    name: 'DESERT ASSAULT',
    sky: ['#120826', '#2a1142', '#641c4a', '#b83c34', '#e88233', '#f5be58'],
    farMtn: '#3d193d',
    midCity: '#26142c',
    midLight: '#ffad4c',
    groundTop: '#7a4b2a',
    groundRoad: '#43342c',
    groundLine: '#c9a66b',
    groundBase: '#271a14'
  },
  {
    name: 'RUINED METROPOLIS',
    sky: ['#080e24', '#102247', '#1d4466', '#3c6e78', '#89967a', '#d8a862'],
    farMtn: '#172d45',
    midCity: '#101d2e',
    midLight: '#6be6ff',
    groundTop: '#4e595e',
    groundRoad: '#2b3238',
    groundLine: '#8fa4b0',
    groundBase: '#191e24'
  },
  {
    name: 'RED ALERT FORTRESS',
    sky: ['#100514', '#2e081c', '#690f24', '#a81e22', '#df4d24', '#f79c34'],
    farMtn: '#380b18',
    midCity: '#210a12',
    midLight: '#ff5252',
    groundTop: '#592920',
    groundRoad: '#2e1d1c',
    groundLine: '#d67849',
    groundBase: '#1a0f0e'
  }
];

function r(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawBackground(ctx, width, height, groundY, scroll, stageIndex, tick) {
  const theme = STAGE_THEMES[stageIndex % STAGE_THEMES.length];

  // 1. Amiga Copper-list banded sky gradient
  const bands = theme.sky;
  const skyH = groundY;
  const bandH = Math.ceil(skyH / bands.length);
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, i * bandH, width, bandH + 1);
    // Dithered retro transition line between copper bands
    if (i > 0) {
      ctx.fillStyle = bands[i - 1];
      for (let dx = (i % 2) * 2; dx < width; dx += 4) {
        ctx.fillRect(dx, i * bandH, 2, 2);
      }
    }
  }

  // Stars in upper sky
  ctx.fillStyle = 'rgba(255,250,235,0.65)';
  for (let i = 0; i < 24; i++) {
    const sx = ((i * 73 + 19) - Math.floor(scroll * 0.08)) % width;
    const fx = sx < 0 ? sx + width : sx;
    const sy = (i * 29 + 7) % 62;
    const blink = ((tick >> 4) + i) % 9 === 0 ? 2 : 1;
    ctx.fillRect(fx, sy, blink, 1);
  }

  // Distant sun / moon disc
  const sunX = 368 - ((scroll * 0.02) % 80);
  const sunY = 76;
  ctx.fillStyle = 'rgba(255, 224, 130, 0.35)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe599';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
  ctx.fill();
  // Scan slices across sunset disc (classic 16-bit look)
  ctx.fillStyle = bands[3];
  ctx.fillRect(sunX - 18, sunY + 6, 36, 2);
  ctx.fillRect(sunX - 18, sunY + 11, 36, 3);

  // 2. Far mountain silhouette (parallax 0.2x)
  ctx.fillStyle = theme.farMtn;
  const farOffset = Math.floor(scroll * 0.2) % 160;
  for (let x = -farOffset - 160; x < width + 160; x += 160) {
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + 28, groundY - 46);
    ctx.lineTo(x + 60, groundY - 26);
    ctx.lineTo(x + 98, groundY - 62);
    ctx.lineTo(x + 135, groundY - 30);
    ctx.lineTo(x + 160, groundY);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Mid-ground ruined towers / radar bases (parallax 0.5x)
  const midOffset = Math.floor(scroll * 0.5) % 120;
  for (let x = -midOffset - 120; x < width + 120; x += 120) {
    // Tall ruined tower
    r(ctx, x + 8, groundY - 42, 22, 42, theme.midCity);
    r(ctx, x + 12, groundY - 48, 8, 6, theme.midCity);
    // Lit windows
    r(ctx, x + 13, groundY - 34, 3, 3, theme.midLight);
    r(ctx, x + 21, groundY - 24, 3, 3, theme.midLight);
    // Radar dome / bunker
    r(ctx, x + 46, groundY - 24, 30, 24, theme.midCity);
    r(ctx, x + 56, groundY - 34, 4, 10, theme.midCity);
    if ((tick >> 4) % 2 === 0) {
      r(ctx, x + 57, groundY - 36, 2, 2, '#ff4d4d');
    }
    // Industrial silo
    r(ctx, x + 90, groundY - 32, 18, 32, theme.midCity);
    r(ctx, x + 93, groundY - 26, 12, 2, theme.midLight);
  }

  // 4. Foreground Desert / Armored Highway (parallax 1.0x)
  r(ctx, 0, groundY, width, 5, theme.groundTop);
  r(ctx, 0, groundY + 5, width, 24, theme.groundRoad);
  r(ctx, 0, groundY + 29, width, height - (groundY + 29), theme.groundBase);

  // Scrolling road dashes & terrain rocks
  const roadOffset = Math.floor(scroll * 1.45) % 36;
  for (let x = -roadOffset; x < width + 36; x += 36) {
    r(ctx, x, groundY + 15, 18, 2, theme.groundLine);
    r(ctx, x + 6, groundY + 32, 8, 3, '#3b2b22');
    r(ctx, x + 22, groundY + 36, 5, 2, '#4a3629');
  }
}

function drawChopper(ctx, x, y, tick, opts = {}) {
  const {
    tilt = 0,
    isPartner = false,
    invuln = 0,
    shield = 0,
    muzzle = 0
  } = opts;

  if (invuln > 0 && Math.floor(invuln / 3) % 2 === 0) return;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(tilt * 0.14);

  const main = isPartner ? '#2f72b8' : '#3d8242';
  const dark = isPartner ? '#1d4675' : '#234f27';
  const light = isPartner ? '#66aef5' : '#6cc270';

  // Tail boom
  r(ctx, -20, -2, 14, 4, dark);
  r(ctx, -18, -2, 10, 2, main);
  // Tail fin & spinning tail rotor
  r(ctx, -22, -7, 4, 9, main);
  const tr = tick % 4 < 2 ? 7 : 3;
  r(ctx, -22, -4 - Math.floor(tr / 2), 2, tr, '#dce9f5');

  // Landing skids
  r(ctx, -6, 7, 2, 4, '#92a3b0');
  r(ctx, 5, 7, 2, 4, '#92a3b0');
  r(ctx, -10, 10, 22, 2, '#d1dfe8');

  // Fuselage body
  r(ctx, -9, -5, 21, 12, dark);
  r(ctx, -8, -4, 19, 9, main);
  r(ctx, -6, -4, 12, 3, light);

  // Nose & cockpit canopy
  r(ctx, 11, -2, 6, 7, main);
  r(ctx, 4, -4, 9, 5, '#42cfff');
  r(ctx, 6, -3, 5, 2, '#c7f6ff');

  // Engine exhaust & under-nose vulcan gun
  r(ctx, -5, -7, 8, 2, '#5e6d78');
  r(ctx, 13, 4, 7, 2, '#cad6de');
  r(ctx, 8, 5, 5, 3, '#6e7c85');

  // Rotor mast & spinning main rotor
  r(ctx, -1, -10, 3, 5, '#aab8c2');
  const rw = (tick % 4 < 2) ? 38 : 22;
  r(ctx, -rw / 2, -11, rw, 2, '#eef7ff');
  r(ctx, -rw / 2 + 4, -10, rw - 8, 1, 'rgba(180,220,255,0.55)');

  // Muzzle flash
  if (muzzle > 0) {
    r(ctx, 20, 2, 6, 5, '#fff4a3');
    r(ctx, 22, 3, 4, 3, '#ff8e2b');
  }

  ctx.restore();

  if (shield > 0) {
    drawShieldAura(ctx, x, y, 22, tick, shield);
  }
}

function drawJeep(ctx, x, y, tick, opts = {}) {
  const {
    aimAngle = -0.35,
    onGround = true,
    isPartner = false,
    invuln = 0,
    shield = 0,
    muzzle = 0
  } = opts;

  if (invuln > 0 && Math.floor(invuln / 3) % 2 === 0) return;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const main = isPartner ? '#4088c9' : '#d6972b';
  const dark = isPartner ? '#23517a' : '#855312';
  const light = isPartner ? '#7dc1ff' : '#ffd06b';

  // Suspension bounce when rolling
  const bounce = onGround ? ((tick >> 2) % 2) : -1;

  // Armored Chassis
  r(ctx, -14, -4 + bounce, 28, 9, dark);
  r(ctx, -13, -3 + bounce, 26, 7, main);
  r(ctx, -11, -3 + bounce, 22, 2, light);

  // Cab / Rollcage & Windshield
  r(ctx, -7, -9 + bounce, 14, 6, dark);
  r(ctx, -6, -8 + bounce, 12, 5, main);
  r(ctx, 1, -8 + bounce, 5, 4, '#5ce1ff');
  r(ctx, 2, -7 + bounce, 2, 2, '#d4faff');

  // Headlight
  r(ctx, 13, -2 + bounce, 2, 3, '#fff7a8');

  // Aimable Top Turret Cannon
  ctx.save();
  ctx.translate(0, -8 + bounce);
  ctx.rotate(aimAngle);
  r(ctx, -2, -2, 6, 4, '#60707d');
  r(ctx, 3, -1, 10, 2, '#dbe6ed');
  if (muzzle > 0) {
    r(ctx, 13, -2, 5, 4, '#fff299');
  }
  ctx.restore();

  // Front & Rear Chunky Wheels
  const wheelY = onGround ? 5 : 6;
  const drawWheel = (wx) => {
    r(ctx, wx - 4, wheelY - 4, 8, 8, '#17171a');
    r(ctx, wx - 3, wheelY - 3, 6, 6, '#343840');
    const spoke = (tick >> 1) % 2;
    r(ctx, wx - 1 + spoke, wheelY - 1, 2, 2, '#b0bec7');
  };
  drawWheel(-8);
  drawWheel(8);

  ctx.restore();

  if (shield > 0) {
    drawShieldAura(ctx, x, y - 2, 21, tick, shield);
  }
}

function drawShieldAura(ctx, x, y, radius, tick, shield) {
  ctx.save();
  ctx.strokeStyle = shield > 1 ? '#5cf2ff' : '#ffd257';
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.55 + Math.sin(tick * 0.25) * 0.25;
  ctx.beginPath();
  ctx.arc(Math.round(x), Math.round(y), radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(ctx, e, tick) {
  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));
  const flash = e.hitFlash > 0;

  if (e.type === 'scout') {
    const body = flash ? '#ffffff' : '#c9343e';
    const dark = flash ? '#ffd6d6' : '#73161f';
    // Facing left
    r(ctx, 6, -1, 10, 3, dark);
    r(ctx, 14, -5, 3, 7, body);
    r(ctx, -10, -4, 17, 9, dark);
    r(ctx, -9, -3, 15, 7, body);
    r(ctx, -9, -2, 6, 4, '#ffdf6b');
    // Rotor
    const rw = (tick % 4 < 2) ? 26 : 14;
    r(ctx, -rw / 2, -8, rw, 2, '#e8f1f8');
    r(ctx, -1, -7, 2, 3, '#98a6b3');
  } else if (e.type === 'gunship') {
    const body = flash ? '#ffffff' : '#6c4899';
    const dark = flash ? '#e8d9ff' : '#3a2359';
    const hi = flash ? '#ffffff' : '#a77ee0';
    r(ctx, -16, -6, 32, 13, dark);
    r(ctx, -14, -5, 28, 10, body);
    r(ctx, -12, -5, 22, 3, hi);
    r(ctx, -15, -3, 8, 5, '#ff9f43');
    // Twin rotors
    const rw = (tick % 4 < 2) ? 20 : 10;
    r(ctx, -10 - rw / 2, -10, rw, 2, '#eef5fa');
    r(ctx, 10 - rw / 2, -10, rw, 2, '#eef5fa');
    r(ctx, -11, -9, 2, 3, '#95a5b5');
    r(ctx, 9, -9, 2, 3, '#95a5b5');
    // Belly gun
    r(ctx, -12, 7, 8, 3, '#cfd8e3');
  } else if (e.type === 'jet') {
    const body = flash ? '#ffffff' : '#aebcc9';
    const accent = flash ? '#ffffff' : '#e03e3e';
    r(ctx, -14, -2, 26, 5, body);
    r(ctx, -4, -6, 12, 4, accent);
    r(ctx, 4, -8, 6, 4, accent);
    r(ctx, -10, -2, 6, 3, '#4ae3ff');
    // Afterburner flame
    const fl = 5 + (tick % 5);
    r(ctx, 12, -1, fl, 3, '#ff9d2e');
    r(ctx, 12, 0, fl - 2, 1, '#fff8b0');
  } else if (e.type === 'tank') {
    const body = flash ? '#ffffff' : '#6e7c63';
    const dark = flash ? '#e6f0de' : '#394233';
    // Treads
    r(ctx, -14, 2, 28, 6, '#1b1d1c');
    for (let wx = -11; wx <= 9; wx += 5) {
      r(ctx, wx + ((tick >> 2) % 2), 4, 3, 3, '#69706a');
    }
    // Hull & Turret
    r(ctx, -12, -3, 24, 6, dark);
    r(ctx, -10, -2, 20, 4, body);
    r(ctx, -6, -8, 12, 6, dark);
    r(ctx, -5, -7, 10, 4, body);
    // Cannon facing left
    r(ctx, -17, -6, 12, 2, '#c9d4cc');
  } else if (e.type === 'turret') {
    const body = flash ? '#ffffff' : '#736d7d';
    const dark = flash ? '#f0ebf7' : '#3d3847';
    r(ctx, -12, -1, 24, 9, dark);
    r(ctx, -10, 0, 20, 7, body);
    // Angled SAM launcher tubes
    ctx.save();
    ctx.rotate(-0.6);
    r(ctx, -10, -7, 14, 5, '#4c5766');
    r(ctx, -12, -6, 4, 3, '#ff5938');
    ctx.restore();
    // Blinking radar
    r(ctx, 4, -5, 4, 4, (tick >> 3) % 2 === 0 ? '#ff3838' : '#7a1919');
  } else if (e.type === 'carrier') {
    // Classic bright supply helicopter/drone that drops powerups
    const body = flash ? '#ffffff' : '#ff8c24';
    const dark = flash ? '#ffe8cc' : '#9c4308';
    r(ctx, -13, -6, 26, 12, dark);
    r(ctx, -12, -5, 24, 10, body);
    r(ctx, -6, -3, 12, 6, '#fff4d4');
    r(ctx, -2, -2, 4, 4, '#d92b2b');
    const rw = (tick % 4 < 2) ? 28 : 16;
    r(ctx, -rw / 2, -10, rw, 2, '#ffffff');
    r(ctx, -1, -9, 2, 3, '#c8d4de');
  } else if (e.type === 'boss_goose') {
    // Iconic Silkworm "GOOSE MK-II" Heavy Assault Gunship
    const body = flash ? '#ffffff' : '#4f6278';
    const dark = flash ? '#dce8f5' : '#263240';
    const hi = flash ? '#ffffff' : '#859db8';
    const trim = flash ? '#ffffff' : '#d64538';

    // Heavy armored fuselage
    r(ctx, -40, -14, 80, 28, dark);
    r(ctx, -37, -12, 74, 23, body);
    r(ctx, -34, -12, 64, 5, hi);
    r(ctx, -26, 4, 52, 5, trim);

    // Armored nose cockpit
    r(ctx, -46, -6, 14, 14, dark);
    r(ctx, -44, -4, 12, 9, '#ffbb33');
    r(ctx, -42, -3, 6, 3, '#fff6bd');

    // Dual mega-rotors
    const rw = (tick % 4 < 2) ? 46 : 26;
    r(ctx, -20, -21, 4, 7, '#a5b5c4');
    r(ctx, 18, -21, 4, 7, '#a5b5c4');
    r(ctx, -20 - rw / 2, -23, rw, 3, '#f0f7ff');
    r(ctx, 20 - rw / 2, -23, rw, 3, '#f0f7ff');

    // Missile pods & belly gatling
    r(ctx, -24, 12, 16, 7, '#34414f');
    r(ctx, -26, 14, 6, 3, '#ff5938');
    r(ctx, 6, 12, 18, 7, '#34414f');
    r(ctx, 2, 14, 8, 3, '#dce6f0');

    // Glowing rear thrusters
    const fl = 6 + (tick % 6);
    r(ctx, 40, -6, fl, 5, '#ff8e2b');
    r(ctx, 40, 2, fl - 1, 5, '#ff8e2b');
  } else if (e.type === 'boss_crawler') {
    // Stage 2 Boss: "IRON CRAWLER" Heavy Armored Land Dreadnought
    const body = flash ? '#ffffff' : '#6b5344';
    const dark = flash ? '#efe0d5' : '#33251d';
    const hi = flash ? '#ffffff' : '#a8846c';

    // Massive caterpillar treads
    r(ctx, -46, 6, 92, 13, '#171619');
    for (let wx = -40; wx <= 36; wx += 11) {
      r(ctx, wx + ((tick >> 2) % 3), 9, 7, 7, '#585c63');
      r(ctx, wx + 2 + ((tick >> 2) % 3), 11, 3, 3, '#9ba3ad');
    }
    // Lower & upper armored hull
    r(ctx, -44, -10, 88, 17, dark);
    r(ctx, -41, -8, 82, 13, body);
    r(ctx, -38, -8, 74, 4, hi);

    // Main turret & heavy siege cannon
    r(ctx, -20, -22, 42, 13, dark);
    r(ctx, -18, -20, 38, 10, body);
    r(ctx, -48, -17, 30, 5, '#d1dce6');
    r(ctx, -50, -18, 5, 7, '#ff5938');

    // Rear AA rocket turret
    r(ctx, 16, -28, 14, 8, '#46525e');
    r(ctx, 10, -30, 10, 3, '#ffae38');

    // Glowing core slit
    const pulse = (tick >> 3) % 2 === 0 ? '#ff3b3b' : '#ffaa3b';
    r(ctx, -32, -2, 14, 4, pulse);
  }

  ctx.restore();
}

function drawPowerup(ctx, p, tick) {
  ctx.save();
  ctx.translate(Math.round(p.x), Math.round(p.y + Math.sin(tick * 0.14 + p.x) * 2));

  const colors = {
    weapon: { bg: '#e65c19', hi: '#ffc966', label: 'P' },
    shield: { bg: '#1c8fd6', hi: '#8ceaff', label: 'S' },
    bomb: { bg: '#8a38e0', hi: '#dfc2ff', label: 'B' },
    life: { bg: '#26a65b', hi: '#a3ffca', label: '+' }
  };
  const c = colors[p.kind] || colors.weapon;

  // Pulsing glow border
  if ((tick >> 2) % 2 === 0) {
    r(ctx, -8, -8, 16, 16, '#ffffff');
  }
  r(ctx, -7, -7, 14, 14, c.bg);
  r(ctx, -6, -6, 12, 2, c.hi);
  r(ctx, -6, -6, 2, 12, c.hi);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(c.label, 0, 1);

  ctx.restore();
}

function renderVehiclePreviews() {
  const c1 = document.getElementById('preview-chopper');
  if (c1) {
    const ctx = c1.getContext('2d');
    ctx.clearRect(0, 0, c1.width, c1.height);
    drawChopper(ctx, 36, 23, 0, { tilt: 0.25 });
  }
  const c2 = document.getElementById('preview-jeep');
  if (c2) {
    const ctx = c2.getContext('2d');
    ctx.clearRect(0, 0, c2.width, c2.height);
    drawJeep(ctx, 36, 27, 0, { aimAngle: -0.45, onGround: true });
  }
}

window.Silkworm.Sprites = {
  STAGE_THEMES,
  drawBackground,
  drawChopper,
  drawJeep,
  drawEnemy,
  drawPowerup,
  renderVehiclePreviews
};

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const hud = document.getElementById('hud');
const startScreen = document.getElementById('start-screen');
const endScreen = document.getElementById('end-screen');
const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnEndMenu = document.getElementById('btn-end-menu');
const shopScreen = document.getElementById('shop-screen');
const btnShopStart = document.getElementById('btn-shop-start');
const btnShopEnd = document.getElementById('btn-shop-end');
const btnShopBack = document.getElementById('btn-shop-back');
const startMoneyEl = document.getElementById('start-money');
const shopMoneyEl = document.getElementById('shop-money');
const shipUpgradesEl = document.getElementById('ship-upgrades');
const weaponShopEl = document.getElementById('weapon-shop');
const stageButtonsEl = document.getElementById('stage-buttons');
const mobileControls = document.getElementById('mobile-controls');
const joystickZone = document.getElementById('joystick-zone');
const joystickKnob = document.getElementById('joystick-knob');
const btnMobileFire = document.getElementById('btn-mobile-fire');
const btnMobileReload = document.getElementById('btn-mobile-reload');
const btnMobileWeapon = document.getElementById('btn-mobile-weapon');

let isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
let joyDx = 0;
let joyDy = 0;
let mobileFiring = false;

window.addEventListener('touchstart', () => {
  isTouchDevice = true;
  if (state === 'playing') mobileControls.classList.remove('hidden');
}, { once: true });

const hudLevel = document.getElementById('hud-level');
const hpBar = document.getElementById('hp-bar');
const hpText = document.getElementById('hp-text');
const xpBar = document.getElementById('xp-bar');
const hudWave = document.getElementById('hud-wave');
const hudTimer = document.getElementById('hud-timer');
const hudKills = document.getElementById('hud-kills');
const hudScore = document.getElementById('hud-score');
const hudMoney = document.getElementById('hud-money');
const hudWeapon = document.getElementById('hud-weapon');
const hudAmmo = document.getElementById('hud-ammo');
const reloadIndicator = document.getElementById('reload-indicator');
const bossHud = document.getElementById('boss-hud');
const bossHpBar = document.getElementById('boss-hp-bar');

const endTag = document.getElementById('end-tag');
const endTitle = document.getElementById('end-title');
const endReason = document.getElementById('end-reason');
const endScore = document.getElementById('end-score');
const endKills = document.getElementById('end-kills');
const endLevel = document.getElementById('end-level');
const endBonus = document.getElementById('end-bonus');
const endBonusVal = document.getElementById('end-bonus-val');

// Weapon Definitions
const WEAPONS = [
  {
    name: 'Blaster Pulse',
    unlockLevel: 1,
    damage: 20,
    fireRate: 0.16,
    magSize: 50,
    reloadTime: 1.0,
    speed: 620,
    color: '#00e5ff',
    spread: 1,
  },
  {
    name: 'Twin Laser',
    unlockLevel: 2,
    damage: 18,
    fireRate: 0.18,
    magSize: 65,
    reloadTime: 1.15,
    speed: 660,
    color: '#38bdf8',
    spread: 2,
  },
  {
    name: 'Plasma Spread',
    unlockLevel: 3,
    damage: 16,
    fireRate: 0.25,
    magSize: 45,
    reloadTime: 1.3,
    speed: 580,
    color: '#f97316',
    spread: 3,
  },
  {
    name: 'Hyper Railgun',
    unlockLevel: 4,
    damage: 45,
    fireRate: 0.35,
    magSize: 30,
    reloadTime: 1.4,
    speed: 820,
    color: '#a855f7',
    spread: 1,
    pierce: true,
  },
  {
    name: 'Bazuca',
    unlockLevel: 1,
    buyCost: 250,
    damage: 85,
    fireRate: 0.65,
    magSize: 16,
    reloadTime: 1.6,
    speed: 440,
    color: '#fbbf24',
    spread: 1,
    explosiveRadius: 85,
  },
];

let selectedStage = 1;

function renderStageButtons() {
  stageButtonsEl.innerHTML = '';
  for (let s = 1; s <= 7; s++) {
    const btn = document.createElement('button');
    const unlocked = s <= (saveData.unlockedStage || 1);
    btn.className = `stage-btn ${s === selectedStage ? 'active' : ''}`;
    btn.textContent = unlocked ? s : `🔒`;
    btn.disabled = !unlocked;
    if (unlocked) {
      btn.addEventListener('click', () => {
        selectedStage = s;
        renderStageButtons();
      });
    }
    stageButtonsEl.appendChild(btn);
  }
}
let saveData = loadSaveData();
let shopReturnTo = 'start';

function loadSaveData() {
  try {
    localStorage.removeItem('fieryShotsSave');
    const raw = localStorage.getItem('fieryShotsSaveClean');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    money: 0,
    unlockedStage: 1,
    hpLevel: 1,
    speedLevel: 1,
    damageLevel: 1,
    ownedWeapons: ['Blaster Pulse', 'Twin Laser', 'Plasma Spread', 'Hyper Railgun'],
  };
}

function persistSave() {
  try {
    localStorage.setItem('fieryShotsSaveClean', JSON.stringify(saveData));
  } catch (_) {}
  startMoneyEl.textContent = saveData.money;
  shopMoneyEl.textContent = saveData.money;
}

// Game State
let state = 'start'; // start | playing | ended
let lastTime = 0;
let keys = {};
let mouse = { x: canvas.width / 2, y: canvas.height / 2, down: false };

let stars = [];
let bullets = [];
let enemyBullets = [];
let enemies = [];
let particles = [];
let drops = [];
let floatingTexts = [];

let player;
let boss = null;
let score = 0;
let kills = 0;
let wave = 1;
let waveSpawned = 0;
let spawnTimer = 0;
let timeLeft = 150; // 2m30s

function initStars() {
  stars = [];
  for (let i = 0; i < 95; i++) {
    stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 2 + 0.5,
      speed: Math.random() * 50 + 20,
      alpha: Math.random() * 0.7 + 0.3,
    });
  }
}

function resetGame() {
  const bonusHp = (saveData.hpLevel - 1) * 25;
  const bonusSpeed = (saveData.speedLevel - 1) * 22;
  player = {
    x: canvas.width / 2,
    y: canvas.height - 90,
    radius: 18,
    speed: 290 + bonusSpeed,
    hp: 100 + bonusHp,
    maxHp: 100 + bonusHp,
    level: 1,
    xp: 0,
    xpToNext: 60,
    weaponIndex: 0,
    ammo: WEAPONS.map((w) => w.magSize),
    reloading: false,
    reloadTimer: 0,
    fireCooldown: 0,
    invulnTimer: 0,
    angle: -Math.PI / 2,
  };

  bullets = [];
  enemyBullets = [];
  enemies = [];
  particles = [];
  drops = [];
  floatingTexts = [];
  boss = null;

  score = 0;
  kills = 0;
  wave = 1;
  waveSpawned = 0;
  spawnTimer = 0.6;
  timeLeft = 150;

  bossHud.classList.add('hidden');
  reloadIndicator.classList.add('hidden');
  updateHUD();
}

function startGame() {
  resetGame();
  state = 'playing';
  startScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  if (isTouchDevice) mobileControls.classList.remove('hidden');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame(victory, reason) {
  state = 'ended';
  hud.classList.add('hidden');
  endScreen.classList.remove('hidden');

  let bonus = 0;
  if (victory) {
    if (selectedStage >= (saveData.unlockedStage || 1) && selectedStage < 7) {
      saveData.unlockedStage = selectedStage + 1;
      persistSave();
      renderStageButtons();
    }
    if (timeLeft > 30) {
      bonus = Math.floor(timeLeft * 25);
      score += bonus;
    }
  }

  endTag.textContent = victory ? 'TERRA SALVA!' : 'GAME OVER';
  endTitle.textContent = victory ? 'VITÓRIA DE MARCOS!' : 'MISSÃO FALHOU';
  endReason.textContent = reason;
  endScore.textContent = score;
  endKills.textContent = kills;
  endLevel.textContent = player.level;

  if (bonus > 0) {
    endBonus.classList.remove('hidden');
    endBonusVal.textContent = `+${bonus}`;
  } else {
    endBonus.classList.add('hidden');
  }
}

// Input Listeners
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'r' && state === 'playing') {
    switchWeapon();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
  mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
});

canvas.addEventListener('mousedown', (e) => {
  if (state !== 'playing') return;
  if (e.button === 0) {
    mouse.down = true;
  } else if (e.button === 2) {
    startReload();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.down = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

btnStart.addEventListener('click', startGame);
btnRestart.addEventListener('click', startGame);
btnEndMenu.addEventListener('click', () => {
  endScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');
});
btnShopStart.addEventListener('click', () => openShop('start'));
btnShopEnd.addEventListener('click', () => openShop('end'));
btnShopBack.addEventListener('click', closeShop);

// Mobile Touch Event Listeners
let joyTouchId = null;
joystickZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  const t = e.changedTouches[0];
  joyTouchId = t.identifier;
  updateJoystick(t);
}, { passive: false });

joystickZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) updateJoystick(t);
  }
}, { passive: false });

joystickZone.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      joyDx = 0;
      joyDy = 0;
      joystickKnob.style.transform = 'translate(-50%, -50%)';
    }
  }
});

function updateJoystick(touch) {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width / 2 - 16;
  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyDx = dx / maxR;
  joyDy = dy / maxR;
  joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}

btnMobileFire.addEventListener('touchstart', (e) => { e.preventDefault(); mobileFiring = true; }, { passive: false });
btnMobileFire.addEventListener('touchend', () => { mobileFiring = false; });
btnMobileReload.addEventListener('touchstart', (e) => { e.preventDefault(); if (state === 'playing') startReload(); }, { passive: false });
btnMobileWeapon.addEventListener('touchstart', (e) => { e.preventDefault(); if (state === 'playing') switchWeapon(); }, { passive: false });

function openShop(from) {
  shopReturnTo = from;
  startScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  shopScreen.classList.remove('hidden');
  renderShop();
}

function closeShop() {
  shopScreen.classList.add('hidden');
  if (shopReturnTo === 'start') {
    startScreen.classList.remove('hidden');
  } else {
    endScreen.classList.remove('hidden');
  }
}

function renderShop() {
  persistSave();
  const shipItems = [
    {
      name: `Blindagem (Nível ${saveData.hpLevel})`,
      desc: '+25 HP Máximo por nível',
      cost: saveData.hpLevel * 80,
      action: () => { saveData.hpLevel++; },
    },
    {
      name: `Propulsores (Nível ${saveData.speedLevel})`,
      desc: '+22 Velocidade de voo',
      cost: saveData.speedLevel * 75,
      action: () => { saveData.speedLevel++; },
    },
    {
      name: `Poder de Fogo (Nível ${saveData.damageLevel})`,
      desc: '+15% Dano em todas as armas',
      cost: saveData.damageLevel * 100,
      action: () => { saveData.damageLevel++; },
    },
  ];

  shipUpgradesEl.innerHTML = '';
  shipItems.forEach((item) => {
    const div = document.createElement('div');
    div.className = 'shop-item';
    div.innerHTML = `
      <div class="shop-item-info">
        <strong>${item.name}</strong>
        <span>${item.desc}</span>
      </div>
      <button class="btn-buy" ${saveData.money < item.cost ? 'disabled' : ''}>
        $${item.cost}
      </button>
    `;
    div.querySelector('button').addEventListener('click', () => {
      if (saveData.money >= item.cost) {
        saveData.money -= item.cost;
        item.action();
        renderShop();
      }
    });
    shipUpgradesEl.appendChild(div);
  });

  weaponShopEl.innerHTML = '';
  WEAPONS.filter((w) => w.buyCost).forEach((w) => {
    const owned = saveData.ownedWeapons.includes(w.name);
    const div = document.createElement('div');
    div.className = 'shop-item';
    div.innerHTML = `
      <div class="shop-item-info">
        <strong>${w.name}</strong>
        <span>Dano ${w.damage} • Explosão em área</span>
      </div>
      <button class="btn-buy" ${owned || saveData.money < w.buyCost ? 'disabled' : ''}>
        ${owned ? 'COMPRADA' : `$${w.buyCost}`}
      </button>
    `;
    div.querySelector('button').addEventListener('click', () => {
      if (!owned && saveData.money >= w.buyCost) {
        saveData.money -= w.buyCost;
        saveData.ownedWeapons.push(w.name);
        renderShop();
      }
    });
    weaponShopEl.appendChild(div);
  });
}

// Weapon & Progression
function switchWeapon() {
  const unlocked = WEAPONS.map((w, i) =>
    player.level >= w.unlockLevel && saveData.ownedWeapons.includes(w.name) ? i : -1
  ).filter((i) => i !== -1);
  if (unlocked.length <= 1) return;
  const currentPos = unlocked.indexOf(player.weaponIndex);
  player.weaponIndex = unlocked[(currentPos + 1) % unlocked.length];
  player.reloading = false;
  reloadIndicator.classList.add('hidden');
  addFloatingText(player.x, player.y - 28, WEAPONS[player.weaponIndex].name, '#38bdf8');
  updateHUD();
}

function startReload() {
  const w = WEAPONS[player.weaponIndex];
  if (player.reloading || player.ammo[player.weaponIndex] === w.magSize) return;
  player.reloading = true;
  player.reloadTimer = w.reloadTime;
  reloadIndicator.classList.remove('hidden');
}

function fireWeapon() {
  const w = WEAPONS[player.weaponIndex];
  if (player.reloading || player.fireCooldown > 0) return;

  if (player.ammo[player.weaponIndex] <= 0) {
    startReload();
    return;
  }

  player.ammo[player.weaponIndex]--;
  player.fireCooldown = w.fireRate;

  const baseAngle = player.angle;
  if (w.spread === 1) {
    spawnPlayerBullet(player.x, player.y, baseAngle, w);
  } else if (w.spread === 2) {
    const perp = baseAngle + Math.PI / 2;
    const offset = 8;
    spawnPlayerBullet(player.x + Math.cos(perp) * offset, player.y + Math.sin(perp) * offset, baseAngle, w);
    spawnPlayerBullet(player.x - Math.cos(perp) * offset, player.y - Math.sin(perp) * offset, baseAngle, w);
  } else if (w.spread === 3) {
    [-0.16, 0, 0.16].forEach((delta) => {
      spawnPlayerBullet(player.x, player.y, baseAngle + delta, w);
    });
  }

  if (player.ammo[player.weaponIndex] === 0) {
    startReload();
  }
}

function spawnPlayerBullet(x, y, angle, weapon) {
  const dmgMult = 1 + (saveData.damageLevel - 1) * 0.15;
  bullets.push({
    x: x + Math.cos(angle) * 18,
    y: y + Math.sin(angle) * 18,
    vx: Math.cos(angle) * weapon.speed,
    vy: Math.sin(angle) * weapon.speed,
    damage: Math.round(weapon.damage * dmgMult),
    color: weapon.color,
    pierce: !!weapon.pierce,
    explosiveRadius: weapon.explosiveRadius || 0,
    radius: weapon.explosiveRadius ? 7 : weapon.pierce ? 6 : 4,
  });
}

function gainXP(amount) {
  player.xp += amount;
  while (player.xp >= player.xpToNext) {
    player.xp -= player.xpToNext;
    player.level++;
    player.xpToNext = Math.floor(player.xpToNext * 1.45);
    player.maxHp += 20;
    player.hp = Math.min(player.maxHp, player.hp + 30);

    addFloatingText(player.x, player.y - 36, `NÍVEL ${player.level}!`, '#fbbf24');
    const newlyUnlocked = WEAPONS.find((w) => w.unlockLevel === player.level);
    if (newlyUnlocked) {
      addFloatingText(player.x, player.y - 54, `NOVA ARMA: ${newlyUnlocked.name}`, '#00e5ff');
    }
  }
}

// Spawning
function spawnEnemy() {
  const mult = 1 + (selectedStage - 1) * 0.25;
  const types = [
    { type: 'scout', hp: Math.round((35 + wave * 6) * mult), speed: 125 + wave * 8 + selectedStage * 6, radius: 17, color: '#eab308', fireRate: 1.9, xp: 20, pts: 100 * selectedStage, money: 20 + selectedStage * 5 },
    { type: 'interceptor', hp: Math.round((50 + wave * 10) * mult), speed: 95 + wave * 6 + selectedStage * 5, radius: 21, color: '#dc2626', fireRate: 1.5, xp: 30, pts: 150 * selectedStage, money: 35 + selectedStage * 8 },
    { type: 'destroyer', hp: Math.round((75 + wave * 14) * mult), speed: 75 + wave * 5 + selectedStage * 4, radius: 24, color: '#9333ea', fireRate: 1.3, xp: 45, pts: 220 * selectedStage, money: 50 + selectedStage * 10 },
  ];
  const roll = Math.random();
  const t = roll < 0.5 ? types[0] : roll < 0.82 ? types[1] : types[2];
  enemies.push({
    type: t.type,
    x: 40 + Math.random() * (canvas.width - 80),
    y: -30,
    hp: t.hp,
    maxHp: t.hp,
    speed: t.speed,
    radius: t.radius,
    color: t.color,
    fireRate: t.fireRate,
    fireTimer: 0.8 + Math.random(),
    xp: t.xp,
    pts: t.pts,
    money: t.money,
    swayOffset: Math.random() * Math.PI * 2,
  });
}

function spawnBoss() {
  const bossHp = 1400 + (selectedStage - 1) * 550;
  boss = {
    x: canvas.width / 2,
    y: -90,
    targetY: 110,
    radius: 52,
    hp: bossHp,
    maxHp: bossHp,
    speed: 110 + selectedStage * 14,
    dir: 1,
    fireTimer: 1.0,
    fireRate: Math.max(0.38, 0.9 - (selectedStage - 1) * 0.08),
    bulletSpeed: 260 + (selectedStage - 1) * 28,
    bulletDamage: 14 + (selectedStage - 1) * 3,
    phaseTimer: 0,
  };
  bossHud.classList.remove('hidden');
  addFloatingText(canvas.width / 2, canvas.height / 2, 'ALERTA: CHEFE DETECTADO!', '#ef4444');
}

function spawnDrop(x, y, special = false) {
  drops.push({
    x,
    y,
    radius: special ? 14 : 10,
    type: special ? 'special' : Math.random() < 0.6 ? 'heal' : 'ammo',
    vy: 65,
  });
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = Math.random() * 140 + 40;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.4 + Math.random() * 0.3,
      maxLife: 0.7,
      color,
      size: Math.random() * 3 + 1.5,
    });
  }
}

function addFloatingText(x, y, text, color) {
  floatingTexts.push({ x, y, text, color, life: 1.1 });
}

// Update Loop
function update(dt) {
  // Timer
  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    endGame(false, 'O tempo acabou antes de Marcos derrotar a frota invasora!');
    return;
  }

  // Stars
  for (const s of stars) {
    s.y += s.speed * dt;
    if (s.y > canvas.height) {
      s.y = 0;
      s.x = Math.random() * canvas.width;
    }
  }

  // Player Movement (WASD + Mobile Joystick)
  let dx = joyDx;
  let dy = joyDy;
  if (keys['w']) dy -= 1;
  if (keys['s']) dy += 1;
  if (keys['a']) dx -= 1;
  if (keys['d']) dx += 1;
  if (dx !== 0 && dy !== 0 && joyDx === 0 && joyDy === 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }
  player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x + dx * player.speed * dt));
  player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y + dy * player.speed * dt));

  if (isTouchDevice) {
    // Auto-aim at nearest enemy or boss, or straight up
    let target = boss;
    let bestDist = boss ? Math.hypot(boss.x - player.x, boss.y - player.y) : Infinity;
    for (const e of enemies) {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }
    player.angle = target ? Math.atan2(target.y - player.y, target.x - player.x) : -Math.PI / 2;
  } else {
    player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  }

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.fireCooldown > 0) player.fireCooldown -= dt;

  // Reloading
  if (player.reloading) {
    player.reloadTimer -= dt;
    if (player.reloadTimer <= 0) {
      player.reloading = false;
      player.ammo[player.weaponIndex] = WEAPONS[player.weaponIndex].magSize;
      reloadIndicator.classList.add('hidden');
    }
  }

  if (mouse.down || mobileFiring) fireWeapon();

  // Wave & Boss Spawning (5 waves x 5 ships = 25 ships, then Boss)
  if (!boss && kills < 25) {
    const targetWave = Math.min(5, Math.floor(kills / 5) + 1);
    if (targetWave > wave) {
      wave = targetWave;
      addFloatingText(canvas.width / 2, 120, `ONDA ${wave} / 5`, '#00e5ff');
    }

    const totalSpawned = kills + enemies.length;
    if (totalSpawned < 25) {
      spawnTimer -= dt;
      if (spawnTimer <= 0 && enemies.length < 6) {
        spawnEnemy();
        spawnTimer = Math.max(0.55, 1.3 - wave * 0.14);
      }
    }
  } else if (!boss && kills >= 25 && enemies.length === 0) {
    spawnBoss();
  }

  // Player Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < -20 || b.x > canvas.width + 20 || b.y < -20 || b.y > canvas.height + 20) {
      bullets.splice(i, 1);
    }
  }

  // Enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.swayOffset += dt * 2.5;
    e.y += e.speed * dt;
    e.x += Math.sin(e.swayOffset) * 55 * dt;
    e.x = Math.max(e.radius, Math.min(canvas.width - e.radius, e.x));

    e.fireTimer -= dt;
    if (e.fireTimer <= 0 && e.y > 20) {
      e.fireTimer = e.fireRate;
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      enemyBullets.push({
        x: e.x,
        y: e.y + e.radius,
        vx: Math.cos(a) * 240,
        vy: Math.sin(a) * 240,
        radius: 5,
        damage: 12,
      });
    }

    // Bullet hits enemy
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius) {
        e.hp -= b.damage;
        spawnParticles(b.x, b.y, b.color, 4);
        if (b.explosiveRadius) {
          spawnParticles(b.x, b.y, '#fbbf24', 18);
          enemies.forEach((other) => {
            if (other !== e && Math.hypot(other.x - b.x, other.y - b.y) < b.explosiveRadius) {
              other.hp -= Math.round(b.damage * 0.7);
            }
          });
        }
        if (!b.pierce) bullets.splice(j, 1);
        if (e.hp <= 0) {
          score += e.pts;
          saveData.money += e.money;
          persistSave();
          kills++;
          gainXP(e.xp);
          spawnParticles(e.x, e.y, e.color, 14);
          if (Math.random() < 0.25) spawnDrop(e.x, e.y, false);
          enemies.splice(i, 1);
          break;
        }
      }
    }

    if (e && e.y > canvas.height + 35) {
      enemies.splice(i, 1);
    }
  }

  // Boss Update
  if (boss) {
    if (boss.y < boss.targetY) {
      boss.y += 90 * dt;
    } else {
      boss.x += boss.speed * boss.dir * dt;
      if (boss.x > canvas.width - boss.radius - 30 || boss.x < boss.radius + 30) {
        boss.dir *= -1;
      }

      boss.fireTimer -= dt;
      if (boss.fireTimer <= 0) {
        boss.fireTimer = boss.fireRate;
        const base = Math.atan2(player.y - boss.y, player.x - boss.x);
        const spreads = selectedStage >= 7
          ? [-0.45, -0.34, -0.22, -0.11, 0, 0.11, 0.22, 0.34, 0.45]
          : selectedStage >= 4
            ? [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36]
            : [-0.3, -0.15, 0, 0.15, 0.3];
        spreads.forEach((off) => {
          enemyBullets.push({
            x: boss.x,
            y: boss.y + 30,
            vx: Math.cos(base + off) * boss.bulletSpeed,
            vy: Math.sin(base + off) * boss.bulletSpeed,
            radius: 6,
            damage: boss.bulletDamage,
          });
        });
      }
    }

    // Bullets hit Boss
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (Math.hypot(b.x - boss.x, b.y - boss.y) < boss.radius + b.radius) {
        boss.hp -= b.damage;
        spawnParticles(b.x, b.y, '#fbbf24', 5);
        if (!b.pierce) bullets.splice(j, 1);
        if (boss.hp <= 0) {
          score += 1500;
          saveData.money += 300;
          persistSave();
          spawnParticles(boss.x, boss.y, '#ff6b35', 45);
          spawnDrop(boss.x, boss.y, true);
          boss = null;
          bossHud.classList.add('hidden');
          endGame(true, 'Marcos destruiu o Destruidor Xenos e salvou a Terra!');
          return;
        }
      }
    }
  }

  // Enemy Bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.x += eb.vx * dt;
    eb.y += eb.vy * dt;
    if (eb.x < -20 || eb.x > canvas.width + 20 || eb.y < -20 || eb.y > canvas.height + 20) {
      enemyBullets.splice(i, 1);
      continue;
    }
    if (player.invulnTimer <= 0 && Math.hypot(eb.x - player.x, eb.y - player.y) < player.radius + eb.radius) {
      player.hp -= eb.damage;
      player.invulnTimer = 0.35;
      spawnParticles(player.x, player.y, '#ef4444', 10);
      enemyBullets.splice(i, 1);
      if (player.hp <= 0) {
        player.hp = 0;
        endGame(false, 'A nave de Marcos sofreu muitos danos e foi destruída!');
        return;
      }
    }
  }

  // Drops
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.y += d.vy * dt;
    if (Math.hypot(d.x - player.x, d.y - player.y) < player.radius + d.radius) {
      if (d.type === 'heal') {
        player.hp = Math.min(player.maxHp, player.hp + 25);
        addFloatingText(player.x, player.y - 20, '+25 HP', '#22c55e');
      } else if (d.type === 'ammo') {
        player.ammo[player.weaponIndex] = WEAPONS[player.weaponIndex].magSize;
        addFloatingText(player.x, player.y - 20, 'MUNIÇÃO CHEIA', '#38bdf8');
      } else {
        score += 500;
        addFloatingText(player.x, player.y - 20, 'ITEM ESPECIAL +500', '#fbbf24');
      }
      drops.splice(i, 1);
    } else if (d.y > canvas.height + 20) {
      drops.splice(i, 1);
    }
  }

  // Particles & Floating Texts
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 32 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  updateHUD();
}

function updateHUD() {
  hudLevel.textContent = player.level;
  hpBar.style.width = `${(player.hp / player.maxHp) * 100}%`;
  hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;
  xpBar.style.width = `${(player.xp / player.xpToNext) * 100}%`;

  hudWave.textContent = wave;
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const secs = String(Math.floor(timeLeft % 60)).padStart(2, '0');
  hudTimer.textContent = `${mins}:${secs}`;
  hudKills.textContent = Math.min(25, kills);
  hudScore.textContent = score;
  hudMoney.textContent = saveData.money;

  const w = WEAPONS[player.weaponIndex];
  hudWeapon.textContent = w.name;
  hudAmmo.textContent = `${player.ammo[player.weaponIndex]} / ${w.magSize}`;

  if (boss) {
    bossHpBar.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  }
}

// Render Loop
function draw() {
  ctx.fillStyle = '#050814';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Stars
  for (const s of stars) {
    ctx.fillStyle = `rgba(200, 235, 255, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Drops
  for (const d of drops) {
    ctx.fillStyle = d.type === 'heal' ? '#22c55e' : d.type === 'ammo' ? '#38bdf8' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Bullets
  for (const b of bullets) {
    ctx.fillStyle = b.color;
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Enemy Bullets (Green-rimmed red plasma bolts)
  for (const eb of enemyBullets) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(eb.x, eb.y, eb.radius + 2, eb.radius + 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(eb.x, eb.y, eb.radius - 1, eb.radius + 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enemies (Alien-winged insectoid textures)
  for (const e of enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);

    // Animated wing flap
    const flap = Math.sin(performance.now() * 0.012 + e.swayOffset) * 3;

    if (e.type === 'scout') {
      // Detailed crimson alien dart with thruster & cockpit
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 8;
      const g = ctx.createLinearGradient(0, -e.radius, 0, e.radius);
      g.addColorStop(0, '#450a0a');
      g.addColorStop(0.5, '#b91c1c');
      g.addColorStop(1, '#f87171');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, e.radius + 6);
      ctx.lineTo(-e.radius * 0.95, -e.radius * 0.3);
      ctx.lineTo(-e.radius * 0.35, -e.radius * 0.95);
      ctx.lineTo(0, -e.radius * 0.5);
      ctx.lineTo(e.radius * 0.35, -e.radius * 0.95);
      ctx.lineTo(e.radius * 0.95, -e.radius * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Cockpit & wingtip glows
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 2, 3.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-e.radius * 0.85, -4, 3, 6);
      ctx.fillRect(e.radius * 0.85 - 3, -4, 3, 6);
    } else if (e.type === 'interceptor') {
      // Brushed-steel & neon-violet twin-blade fighter
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 10;
      const g = ctx.createLinearGradient(-e.radius, 0, e.radius, 0);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(0.5, '#475569');
      g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, e.radius + 3);
      ctx.lineTo(-e.radius * 1.15, -2 + flap * 0.4);
      ctx.lineTo(-e.radius * 0.55, -e.radius);
      ctx.lineTo(0, -e.radius * 0.45);
      ctx.lineTo(e.radius * 0.55, -e.radius);
      ctx.lineTo(e.radius * 1.15, -2 + flap * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Twin cannons & neon core
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-e.radius * 0.65, 0, 4, 12);
      ctx.fillRect(e.radius * 0.65 - 4, 0, 4, 12);
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.ellipse(0, 1, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Heavy emerald/titanium alien gunship with radial gradient
      ctx.shadowColor = '#10b981';
      ctx.shadowBlur = 12;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, e.radius);
      g.addColorStop(0, '#10b981');
      g.addColorStop(0.6, '#065f46');
      g.addColorStop(1, '#022c22');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const r = k % 2 === 0 ? e.radius : e.radius * 0.72;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Boss (Unique texture per stage 1..7)
  if (boss) {
    drawBoss(boss);
  }

  // Player Ship (Marcos - Metallic Silver/Grey Heavy Fighter with Cyan Aura)
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle + Math.PI / 2);

  // Twin blue plasma thrusters
  ctx.fillStyle = '#00e5ff';
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-13, player.radius * 0.75);
  ctx.lineTo(-9, player.radius + 14 + Math.random() * 5);
  ctx.lineTo(-5, player.radius * 0.75);
  ctx.moveTo(5, player.radius * 0.75);
  ctx.lineTo(9, player.radius + 14 + Math.random() * 5);
  ctx.lineTo(13, player.radius * 0.75);
  ctx.fill();

  // Dark mechanical side wings
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(-player.radius * 1.15, player.radius * 0.6);
  ctx.lineTo(-player.radius * 0.5, player.radius * 0.85);
  ctx.closePath();
  ctx.moveTo(8, -8);
  ctx.lineTo(player.radius * 1.15, player.radius * 0.6);
  ctx.lineTo(player.radius * 0.5, player.radius * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Metallic silver/grey central fuselage
  const hullGrad = ctx.createLinearGradient(-10, 0, 10, 0);
  hullGrad.addColorStop(0, '#64748b');
  hullGrad.addColorStop(0.5, '#e2e8f0');
  hullGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = player.invulnTimer > 0 ? '#ffffff' : hullGrad;
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-9, -player.radius - 4, 18, player.radius * 1.8, 6);
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Floating Texts
  ctx.font = 'bold 14px Segoe UI';
  ctx.textAlign = 'center';
  for (const ft of floatingTexts) {
    ctx.globalAlpha = Math.min(1, ft.life);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}

function drawBoss(b) {
  const palettes = [
    { hull: '#15803d', trim: '#facc15', core: '#4ade80' }, // Stage 1: Vespa Rainha
    { hull: '#b91c1c', trim: '#fb923c', core: '#fef08a' }, // Stage 2: Escaravelho
    { hull: '#6b21a8', trim: '#38bdf8', core: '#e879f9' }, // Stage 3: Aracnídeo
    { hull: '#b45309', trim: '#fde047', core: '#ffffff' }, // Stage 4: Leviatã Solar
    { hull: '#1e3a8a', trim: '#ec4899', core: '#22d3ee' }, // Stage 5: Espectro Abissal
    { hull: '#27272a', trim: '#ef4444', core: '#f97316' }, // Stage 6: Titã Vulcânico
    { hull: '#0f172a', trim: '#00e5ff', core: '#fbbf24' }, // Stage 7: Imperador Xenos
  ];
  const pal = palettes[(selectedStage - 1) % palettes.length];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = pal.hull;
  ctx.strokeStyle = pal.trim;
  ctx.lineWidth = 3;

  // Unique wings/legs per stage
  ctx.beginPath();
  ctx.moveTo(0, b.radius);
  ctx.lineTo(-b.radius * 1.25, -b.radius * 0.2);
  ctx.lineTo(-b.radius * 0.7, -b.radius);
  ctx.lineTo(b.radius * 0.7, -b.radius);
  ctx.lineTo(b.radius * 1.25, -b.radius * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side turrets
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-b.radius * 0.95, 0, 10, 22);
  ctx.fillRect(b.radius * 0.95 - 10, 0, 10, 22);

  // Glowing core
  ctx.fillStyle = pal.core;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function loop(now) {
  if (state !== 'playing') return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  initStars();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
persistSave();
renderStageButtons();

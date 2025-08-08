(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const livesEl = document.getElementById('lives');
  const overlay = document.getElementById('overlay');

  const W = canvas.width;
  const H = canvas.height;

  // GAME STATE
  let state = 'TITLE'; // TITLE, PLAY, GAMEOVER
  let keys = {};
  let score = 0;
  let lives = 2;
  let tick = 0;

  // Spawn: base values (top-down)
  let spawnBase = 120;     // starting spawn interval (frames)
  let spawnJitter = 40;    // randomness
  let minSpawnBase = 80;   // base floor
  let spawnTimer = 60;     // countdown
  let maxEnemies = 7;      // starting cap
  let currentCap = maxEnemies;

  // Bullet config (single shot)
  const bulletSpeed = 7.2;   // bullet speed
  const fireCooldown = 6;    // lower = faster fire rate

  // Load symbol image for planes
  const logo = new Image();
  let logoReady = false;
  logo.onload = () => { logoReady = true; };
  logo.src = 'symbol.png';

  let bullets = [];
  let enemies = [];

  const rnd = (a,b)=> (a + Math.random()*(b-a)) | 0;

  // PLAYER (mini cow)
  const player = {
    x: W/2,
    y: H - 36,
    w: 30,
    h: 24,
    speed: 3.0,
    cooldown: 0
  };

  function roundRect(ctx, x, y, w, h, r, fill, stroke) {
    if (w < 2 * r) r = w / 2;
    if (h < 2 * r) r = h / 2;
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
    if (fill) ctx.fill();
    if (stroke) ctx.stroke();
  }

  function drawMiniCow(x,y,scale=1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.translate(-15, -12); // anchor

    // Body
    ctx.fillStyle = '#fff7f0';
    roundRect(ctx, 0, 6, 30, 14, 6, true, false);
    // Spots
    ctx.fillStyle = '#6b4b3a';
    roundRect(ctx, 6, 8, 8, 6, 2, true, false);
    roundRect(ctx, 18, 12, 8, 6, 2, true, false);
    // Head
    ctx.fillStyle = '#fff7f0';
    roundRect(ctx, -6, 2, 14, 12, 5, true, false);
    // Muzzle
    ctx.fillStyle = '#ffd5e8';
    roundRect(ctx, -8, 8, 10, 8, 4, true, false);
    // Horns
    ctx.fillStyle = '#ffe6b0';
    roundRect(ctx, -4, 0, 4, 4, 2, true, false);
    roundRect(ctx, 6, 0, 4, 4, 2, true, false);
    // Ears
    ctx.fillStyle = '#fff7f0';
    roundRect(ctx, -8, 2, 4, 6, 2, true, false);
    roundRect(ctx, 8, 2, 4, 6, 2, true, false);
    // Eyes
    ctx.fillStyle = '#001122';
    ctx.fillRect(0,6,2,2);
    ctx.fillRect(4,6,2,2);
    // Legs
    ctx.fillStyle = '#fff7f0';
    roundRect(ctx, 6, 18, 4, 6, 2, true, false);
    roundRect(ctx, 18, 18, 4, 6, 2, true, false);
    // Tail
    ctx.fillStyle = '#fff7f0';
    roundRect(ctx, 28, 10, 4, 3, 1, true, false);

    ctx.restore();
  }

  function spawnEnemy() {
    if (enemies.length >= currentCap) return;
    // Smaller but faster planes
    const size = rnd(24, 34);
    const x = rnd(18, W-18);
    let speed = 1.6 + Math.min(2.2, score * 0.0025) + Math.min(2.4, (tick/60) * 0.025);
    const drift = (Math.random()*0.9 - 0.45); // slight horizontal drift
    enemies.push({
      x,
      y: -size,
      w: size,
      h: size,
      vy: speed,
      vx: drift,
      hp: 1,
      kind: 'plane',
      passed: false
    });
  }

  function drawPlane(e) {
    const w = e.w;
    const h = e.h * 0.95;
    ctx.save();
    ctx.translate(e.x, e.y);

    // Body (fuselage)
    ctx.fillStyle = '#7fb0ff';
    roundRect(ctx, -w*0.22, -h*0.5, w*0.44, h*1.0, w*0.16, true, false);

    // Nose
    ctx.beginPath();
    ctx.moveTo(-w*0.22, -h*0.5);
    ctx.quadraticCurveTo(0, -h*0.70, w*0.22, -h*0.5);
    ctx.lineTo(w*0.22, -h*0.5);
    ctx.closePath();
    ctx.fill();

    // Wings
    ctx.fillStyle = '#5f90dd';
    ctx.beginPath();
    ctx.moveTo(-w*0.50, -h*0.1);
    ctx.lineTo(0, -h*0.28);
    ctx.lineTo(w*0.50, -h*0.1);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Tail wings
    ctx.beginPath();
    ctx.moveTo(-w*0.28, h*0.28);
    ctx.lineTo(0, h*0.12);
    ctx.lineTo(w*0.28, h*0.28);
    ctx.lineTo(0, h*0.40);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    ctx.fillStyle = '#cfe3ff';
    roundRect(ctx, -w*0.12, -h*0.36, w*0.24, h*0.20, 4, true, false);

    // Symbol plate fixed pixel size
    const PLATE_PX = 20;
    const plateW = PLATE_PX;
    const plateH = PLATE_PX;
    const plateX = -plateW/2;
    const plateY = -h*0.02 - plateH/2;

    // Background
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(ctx, plateX, plateY, plateW, plateH, 5, true, false);
    ctx.strokeStyle = 'rgba(37,79,153,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (logoReady) ctx.drawImage(logo, plateX+2, plateY+2, plateW-4, plateH-4);
    else {
      ctx.fillStyle = '#254f99';
      ctx.font = `14px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('X', 0, plateY + plateH/2);
    }

    ctx.restore();
  }

  function drawEnemy(e) {
    if (e.kind === 'plane') drawPlane(e);
  }

  function fire() {
    if (player.cooldown > 0) return;
    bullets.push({ x: player.x, y: player.y-12, vy: -bulletSpeed });
    player.cooldown = fireCooldown;
  }

  function gameOverIfNeeded() {
    if (lives <= 0) {
      state = 'GAMEOVER';
      overlay.style.display = 'flex';
      overlay.innerHTML = `<h1>Game Over</h1>
        <p class="sub">Score: ${score}</p>
        <div class="controls">Press ENTER to restart</div>`;
    }
  }

  function reset() {
    score = 0; lives = 2; tick = 0;
    spawnTimer = 60;
    bullets = []; enemies = [];
    player.x = W/2; player.y = H-36;
    player.cooldown = 0;
    currentCap = maxEnemies;
    scoreEl.textContent = score;
    livesEl.textContent = lives;
  }

  window.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    if (state === 'TITLE') {
      if (e.key === 'Enter') {
        overlay.style.display = 'none';
        state = 'PLAY';
        reset();
      }
    } else if (state === 'GAMEOVER') {
      if (e.key === 'Enter') {
        overlay.style.display = 'none';
        state = 'PLAY';
        reset();
      }
    }

    if (e.key === ' ') { e.preventDefault(); }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
  });

  function update() {
    if (state !== 'PLAY') return;
    tick++;

    // Movement
    const left = keys['ArrowLeft'] || keys['a'] || keys['A'];
    const right = keys['ArrowRight'] || keys['d'] || keys['D'];
    const up = keys['ArrowUp'] || keys['w'] || keys['W'];
    const down = keys['ArrowDown'] || keys['s'] || keys['S'];

    if (left) player.x -= player.speed;
    if (right) player.x += player.speed;
    if (up) player.y -= player.speed;
    if (down) player.y += player.speed;

    player.x = Math.max(20, Math.min(W-20, player.x));
    player.y = Math.max(H*0.55, Math.min(H-14, player.y));

    if (keys[' '] || keys['Spacebar']) fire();
    if (player.cooldown > 0) player.cooldown--;

    // Time-based difficulty
    const seconds = tick / 60;
    currentCap = Math.min(20, 7 + Math.floor(seconds / 10));
    const dynBase = Math.max(18, Math.floor(spawnBase - seconds * 2.2));
    const dynMinBase = Math.max(14, Math.floor(minSpawnBase - seconds * 1.0));

    // Bullets
    bullets.forEach(b => { b.y += b.vy; });
    bullets = bullets.filter(b => b.y > -20);

    // Enemy spawn via timer (dynamic bases)
    if (--spawnTimer <= 0) {
      spawnEnemy();
      const base = Math.max(dynMinBase, dynBase - Math.floor(score/60));
      spawnTimer = Math.max(14, Math.floor(base + (Math.random()*2-1)*spawnJitter));
    }

    // Enemies move down
    enemies.forEach(e => { e.y += e.vy; e.x += e.vx || 0; });

    // Collisions bullet-enemy
    for (let i = enemies.length-1; i >= 0; i--) {
      const e = enemies[i];
      for (let j = bullets.length-1; j >= 0; j--) {
        const b = bullets[j];
        if (Math.abs(b.x - e.x) < (e.w/2) && Math.abs(b.y - e.y) < (e.h/2)) {
          enemies.splice(i,1);
          bullets.splice(j,1);
          score += 10;
          scoreEl.textContent = score;
          break;
        }
      }
    }

    // If an enemy passes the player (without hitting), lose a life
    for (let i = enemies.length-1; i >= 0; i--) {
      const e = enemies[i];
      if (!e.passed && (e.y - e.h/2) > (player.y + player.h/2)) {
        e.passed = true;
        lives--;
        livesEl.textContent = lives;
        enemies.splice(i,1);
        gameOverIfNeeded();
      }
    }

    // Remove offscreen enemies (safety)
    enemies = enemies.filter(e => e.y < H + 40);
  }

  function drawBackground() {
    // Soft vertical gradient + grid
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#06122a');
    g.addColorStop(1,'#081a3d');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,W,H);

    ctx.strokeStyle = 'rgba(120,170,255,0.10)';
    ctx.lineWidth = 1;
    const offset = tick % 20;
    for (let x=0; x<W; x+=20) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y=0; y<H; y+=20) {
      ctx.beginPath();
      ctx.moveTo(0, y + offset);
      ctx.lineTo(W, y + offset);
      ctx.stroke();
    }
  }

  function render() {
    drawBackground();

    // Player
    drawMiniCow(player.x, player.y, 1);

    // Bullets
    ctx.fillStyle = '#ffccf0';
    bullets.forEach(b => {
      ctx.fillRect(b.x-2, b.y-6, 4, 8);
    });

    // Enemies
    enemies.forEach(drawEnemy);
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  // Title overlay
  overlay.style.display = 'flex';

  loop();
})();
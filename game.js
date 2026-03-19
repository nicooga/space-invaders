// ─── Constants ───────────────────────────────────────────────────────────────

const W = 800;
const H = 600;

const COLS = 11;
const ROWS = 5;
const INV_W = 36;
const INV_H = 24;
const INV_PAD_X = 16;
const INV_PAD_Y = 20;
const INV_START_X = 60;
const INV_START_Y = 80;

const PLAYER_W = 40;
const PLAYER_H = 24;
const PLAYER_SPEED = 240; // px/s
const PLAYER_Y = H - 60;

const BULLET_W = 3;
const BULLET_H = 12;
const PLAYER_BULLET_SPEED = 500;
const ALIEN_BULLET_SPEED = 180;

const SHIELD_COUNT = 4;
const SHIELD_CELL = 4;      // px per cell
const SHIELD_COLS_G = 22;
const SHIELD_ROWS_G = 16;
const SHIELD_Y = H - 120;

const UFO_W = 48;
const UFO_H = 20;
const UFO_SPEED = 120;
const UFO_INTERVAL = 20000; // ms between spawns
const UFO_Y = 36;

const ROW_SCORES = [30, 20, 20, 10, 10]; // top → bottom

const COLORS = {
  player: '#00ff00',
  bullet: '#ffffff',
  alienBullet: '#ff4444',
  ufo: '#ff00ff',
  shield: '#00ff00',
  hud: '#ffffff',
  title: '#00ff00',
};

// ─── GameState ────────────────────────────────────────────────────────────────

const GameState = Object.freeze({ TITLE: 0, PLAYING: 1, GAME_OVER: 2, WIN: 3 });

// ─── Helpers ──────────────────────────────────────────────────────────────────

function overlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ─── Shield ───────────────────────────────────────────────────────────────────

class Shield {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.grid = [];
    // Arch shape: solid rectangle with top-centre cut out
    for (let r = 0; r < SHIELD_ROWS_G; r++) {
      this.grid[r] = [];
      for (let c = 0; c < SHIELD_COLS_G; c++) {
        // Carve arch opening in bottom-centre
        const archLeft = 7;
        const archRight = 14;
        const archTop = 10;
        const inArch = c >= archLeft && c <= archRight && r >= archTop;
        this.grid[r][c] = !inArch;
      }
    }
  }

  get w() { return SHIELD_COLS_G * SHIELD_CELL; }
  get h() { return SHIELD_ROWS_G * SHIELD_CELL; }

  // Returns true if bullet was absorbed
  checkHit(bx, by, bw, bh) {
    if (!overlap(bx, by, bw, bh, this.x, this.y, this.w, this.h)) return false;
    // Find which cells are hit
    let hit = false;
    for (let r = 0; r < SHIELD_ROWS_G; r++) {
      for (let c = 0; c < SHIELD_COLS_G; c++) {
        if (!this.grid[r][c]) continue;
        const cx = this.x + c * SHIELD_CELL;
        const cy = this.y + r * SHIELD_CELL;
        if (overlap(bx, by, bw, bh, cx, cy, SHIELD_CELL, SHIELD_CELL)) {
          this.grid[r][c] = false;
          // Erode neighbours for degradation feel
          const neighbours = [[r-1,c],[r+1,c],[r,c-1],[r,c+1]];
          for (const [nr, nc] of neighbours) {
            if (nr >= 0 && nr < SHIELD_ROWS_G && nc >= 0 && nc < SHIELD_COLS_G) {
              if (Math.random() < 0.35) this.grid[nr][nc] = false;
            }
          }
          hit = true;
        }
      }
    }
    return hit;
  }

  draw(ctx) {
    ctx.fillStyle = COLORS.shield;
    for (let r = 0; r < SHIELD_ROWS_G; r++) {
      for (let c = 0; c < SHIELD_COLS_G; c++) {
        if (this.grid[r][c]) {
          ctx.fillRect(
            this.x + c * SHIELD_CELL,
            this.y + r * SHIELD_CELL,
            SHIELD_CELL,
            SHIELD_CELL
          );
        }
      }
    }
  }
}

// ─── Player ───────────────────────────────────────────────────────────────────

class Player {
  constructor() {
    this.x = W / 2 - PLAYER_W / 2;
    this.y = PLAYER_Y;
    this.w = PLAYER_W;
    this.h = PLAYER_H;
    this.lives = 3;
    this.invincible = 0; // ms of invincibility after hit
  }

  draw(ctx) {
    if (this.invincible > 0 && Math.floor(this.invincible / 100) % 2 === 0) return;
    ctx.fillStyle = COLORS.player;
    // Body
    ctx.fillRect(this.x + 4, this.y + 8, this.w - 8, this.h - 8);
    // Cockpit bump
    ctx.fillRect(this.x + 14, this.y, 12, 10);
    // Left cannon nub
    ctx.fillRect(this.x, this.y + 10, 6, 6);
    // Right cannon nub
    ctx.fillRect(this.x + this.w - 6, this.y + 10, 6, 6);
  }
}

// ─── Invader ──────────────────────────────────────────────────────────────────

class Invader {
  constructor(col, row, type) {
    this.col = col;
    this.row = row;
    this.type = type; // 0=top(30pts), 1=mid(20pts), 2=bot(10pts)
    this.alive = true;
    this.frame = 0; // animation frame 0 or 1
    this.x = 0;
    this.y = 0;
  }

  get w() { return INV_W; }
  get h() { return INV_H; }

  draw(ctx) {
    if (!this.alive) return;
    ctx.fillStyle = this.type === 0 ? '#ff88ff' : this.type === 1 ? '#88ffff' : '#88ff88';
    const x = this.x;
    const y = this.y;
    const f = this.frame;

    if (this.type === 0) {
      // Top type — narrow crab
      ctx.fillRect(x+14, y,    8, 4);
      ctx.fillRect(x+10, y+4, 16, 8);
      ctx.fillRect(x+6,  y+8, 24, 4);
      if (f === 0) {
        ctx.fillRect(x+2,  y+4,  4, 8);
        ctx.fillRect(x+30, y+4,  4, 8);
      } else {
        ctx.fillRect(x+2,  y+8,  4, 8);
        ctx.fillRect(x+30, y+8,  4, 8);
      }
      // Eyes
      ctx.fillStyle = '#000';
      ctx.fillRect(x+11, y+5, 4, 4);
      ctx.fillRect(x+21, y+5, 4, 4);
    } else if (this.type === 1) {
      // Mid type — squid
      ctx.fillRect(x+10, y,    16, 4);
      ctx.fillRect(x+6,  y+4,  24, 8);
      ctx.fillRect(x+2,  y+8,  32, 4);
      if (f === 0) {
        ctx.fillRect(x+2,  y+12, 6, 4);
        ctx.fillRect(x+28, y+12, 6, 4);
      } else {
        ctx.fillRect(x+6,  y+12, 6, 4);
        ctx.fillRect(x+24, y+12, 6, 4);
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(x+10, y+5, 4, 4);
      ctx.fillRect(x+22, y+5, 4, 4);
    } else {
      // Bottom type — wide crab
      ctx.fillRect(x+4,  y,    28, 4);
      ctx.fillRect(x+2,  y+4,  32, 8);
      ctx.fillRect(x+6,  y+12, 24, 4);
      if (f === 0) {
        ctx.fillRect(x+2,  y+8,  6, 8);
        ctx.fillRect(x+28, y+8,  6, 8);
      } else {
        ctx.fillRect(x+4,  y+4,  6, 8);
        ctx.fillRect(x+26, y+4,  6, 8);
      }
      ctx.fillStyle = '#000';
      ctx.fillRect(x+10, y+5, 4, 4);
      ctx.fillRect(x+22, y+5, 4, 4);
    }
  }
}

// ─── Bullet ───────────────────────────────────────────────────────────────────

class Bullet {
  constructor(x, y, dy, fromPlayer) {
    this.x = x;
    this.y = y;
    this.w = BULLET_W;
    this.h = BULLET_H;
    this.dy = dy;
    this.fromPlayer = fromPlayer;
  }

  update(dt) {
    this.y += this.dy * dt;
  }

  isOffScreen() {
    return this.y + this.h < 0 || this.y > H;
  }

  draw(ctx) {
    ctx.fillStyle = this.fromPlayer ? COLORS.bullet : COLORS.alienBullet;
    if (this.fromPlayer) {
      ctx.fillRect(this.x, this.y, this.w, this.h);
    } else {
      // Zigzag shape for alien bullet
      ctx.fillRect(this.x,   this.y,    this.w, 4);
      ctx.fillRect(this.x-2, this.y+4,  this.w, 4);
      ctx.fillRect(this.x,   this.y+8,  this.w, 4);
    }
  }
}

// ─── UFO ──────────────────────────────────────────────────────────────────────

class UFO {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = UFO_Y;
    this.w = UFO_W;
    this.h = UFO_H;
    this.dir = 1;
    this.points = 0;
  }

  spawn() {
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.x = this.dir === 1 ? -UFO_W : W;
    this.points = [50, 100, 150, 200, 300][randInt(0, 4)];
    this.active = true;
  }

  update(dt) {
    if (!this.active) return;
    this.x += UFO_SPEED * this.dir * dt;
    if (this.x > W + UFO_W || this.x < -UFO_W * 2) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;
    ctx.fillStyle = COLORS.ufo;
    // Dome
    ctx.fillRect(this.x + 16, this.y,      16, 6);
    // Body
    ctx.fillRect(this.x + 6,  this.y + 6,  36, 8);
    // Base with bumps
    ctx.fillRect(this.x,      this.y + 14, 48, 6);
    // Windows
    ctx.fillStyle = '#ffaaff';
    ctx.fillRect(this.x + 10, this.y + 8, 6, 4);
    ctx.fillRect(this.x + 21, this.y + 8, 6, 4);
    ctx.fillRect(this.x + 32, this.y + 8, 6, 4);
  }
}

// ─── Game ─────────────────────────────────────────────────────────────────────

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.state = GameState.TITLE;
    this.keys = new Set();
    this.score = 0;
    this.hiScore = 0;

    this.player = null;
    this.invaders = [];
    this.bullets = [];
    this.shields = [];
    this.ufo = new UFO();

    this.invaderDir = 1;      // 1 = right, -1 = left
    this.invaderSpeed = 30;   // px/s horizontal
    this.invaderMoveTimer = 0;
    this.invaderMoveInterval = 800; // ms between steps
    this.invaderDropPending = false;
    this.invaderFrame = 0;

    this.alienShootTimer = 0;
    this.alienShootInterval = 1200; // ms

    this.ufoTimer = 0;

    this.lastTs = null;

    this._bindInput();
    this._loop(0);
  }

  // ── Init ──

  init() {
    this.player = new Player();
    this.invaders = [];
    this.bullets = [];

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const type = row === 0 ? 0 : row <= 2 ? 1 : 2;
        this.invaders.push(new Invader(col, row, type));
      }
    }

    this._placeInvaders();

    // Shields
    const totalW = SHIELD_COUNT * SHIELD_COLS_G * SHIELD_CELL;
    const gap = (W - totalW) / (SHIELD_COUNT + 1);
    this.shields = [];
    for (let i = 0; i < SHIELD_COUNT; i++) {
      this.shields.push(new Shield(gap + i * (gap + SHIELD_COLS_G * SHIELD_CELL), SHIELD_Y));
    }

    this.invaderDir = 1;
    this.invaderMoveInterval = 800;
    this.invaderMoveTimer = 0;
    this.invaderDropPending = false;
    this.invaderFrame = 0;

    this.alienShootTimer = 0;
    this.alienShootInterval = 1200;

    this.ufoTimer = 0;
    this.ufo.active = false;

    this.score = 0;
  }

  _placeInvaders() {
    for (const inv of this.invaders) {
      inv.x = INV_START_X + inv.col * (INV_W + INV_PAD_X);
      inv.y = INV_START_Y + inv.row * (INV_H + INV_PAD_Y);
    }
  }

  // ── Input ──

  _bindInput() {
    window.addEventListener('keydown', e => {
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.state === GameState.TITLE ||
            this.state === GameState.GAME_OVER ||
            this.state === GameState.WIN) {
          this.init();
          this.state = GameState.PLAYING;
        } else if (this.state === GameState.PLAYING) {
          this._playerShoot();
        }
      }
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
    });
  }

  _playerShoot() {
    const hasBullet = this.bullets.some(b => b.fromPlayer);
    if (hasBullet) return;
    const bx = this.player.x + this.player.w / 2 - BULLET_W / 2;
    const by = this.player.y;
    this.bullets.push(new Bullet(bx, by, -PLAYER_BULLET_SPEED, true));
  }

  // ── Update ──

  update(dt) {
    if (this.state !== GameState.PLAYING) return;

    const p = this.player;

    // Player movement
    if ((this.keys.has('ArrowLeft') || this.keys.has('KeyA')) && p.x > 0) {
      p.x -= PLAYER_SPEED * dt;
      if (p.x < 0) p.x = 0;
    }
    if ((this.keys.has('ArrowRight') || this.keys.has('KeyD')) && p.x + p.w < W) {
      p.x += PLAYER_SPEED * dt;
      if (p.x + p.w > W) p.x = W - p.w;
    }

    if (p.invincible > 0) p.invincible -= dt * 1000;

    // Invader step
    this.invaderMoveTimer += dt * 1000;
    if (this.invaderMoveTimer >= this.invaderMoveInterval) {
      this.invaderMoveTimer = 0;
      this._stepInvaders();
    }

    // Alien shooting
    this.alienShootTimer += dt * 1000;
    if (this.alienShootTimer >= this.alienShootInterval) {
      this.alienShootTimer = 0;
      this._alienShoot();
    }

    // Bullets
    for (const b of this.bullets) b.update(dt);
    this.bullets = this.bullets.filter(b => !b.isOffScreen());

    // UFO
    this.ufoTimer += dt * 1000;
    if (this.ufoTimer >= UFO_INTERVAL && !this.ufo.active) {
      this.ufoTimer = 0;
      this.ufo.spawn();
    }
    this.ufo.update(dt);

    // Collisions
    this._checkCollisions();

    // Win / lose
    const alive = this.invaders.filter(i => i.alive);
    if (alive.length === 0) {
      this.state = GameState.WIN;
      return;
    }

    // Invader reached bottom
    const lowestInvY = Math.max(...alive.map(i => i.y + i.h));
    if (lowestInvY >= PLAYER_Y) {
      this._loseLife(true);
    }
  }

  _stepInvaders() {
    const alive = this.invaders.filter(i => i.alive);
    if (alive.length === 0) return;

    // Toggle animation frame
    this.invaderFrame = 1 - this.invaderFrame;
    for (const inv of this.invaders) inv.frame = this.invaderFrame;

    const step = (INV_W + INV_PAD_X) * 0.5;

    if (this.invaderDropPending) {
      // Drop down
      for (const inv of this.invaders) {
        inv.y += INV_H * 0.6;
      }
      this.invaderDropPending = false;
      // Flip direction
      this.invaderDir *= -1;
    } else {
      // Move horizontally
      for (const inv of alive) {
        inv.x += step * this.invaderDir;
      }

      // Check wall collision
      const minX = Math.min(...alive.map(i => i.x));
      const maxX = Math.max(...alive.map(i => i.x + i.w));
      if (maxX >= W - 10 || minX <= 10) {
        this.invaderDropPending = true;
      }
    }
  }

  _alienShoot() {
    const alive = this.invaders.filter(i => i.alive);
    if (alive.length === 0) return;

    // Pick a random column among alive invaders, choose the bottom one in that column
    const cols = [...new Set(alive.map(i => i.col))];
    const col = cols[randInt(0, cols.length - 1)];
    const inCol = alive.filter(i => i.col === col);
    const shooter = inCol.reduce((a, b) => a.row > b.row ? a : b);

    const bx = shooter.x + shooter.w / 2 - BULLET_W / 2;
    const by = shooter.y + shooter.h;
    this.bullets.push(new Bullet(bx, by, ALIEN_BULLET_SPEED, false));
  }

  _checkCollisions() {
    const p = this.player;
    const toRemove = new Set();

    for (let bi = 0; bi < this.bullets.length; bi++) {
      const b = this.bullets[bi];

      // Player bullet vs invaders
      if (b.fromPlayer) {
        for (const inv of this.invaders) {
          if (!inv.alive) continue;
          if (overlap(b.x, b.y, b.w, b.h, inv.x, inv.y, inv.w, inv.h)) {
            inv.alive = false;
            toRemove.add(bi);
            this.score += ROW_SCORES[inv.row];
            if (this.score > this.hiScore) this.hiScore = this.score;
            // Speed up remaining invaders
            const remaining = this.invaders.filter(i => i.alive).length;
            this.invaderMoveInterval = Math.max(100, 800 - (55 - remaining) * 13);
            break;
          }
        }
      }

      // Player bullet vs UFO
      if (b.fromPlayer && this.ufo.active) {
        if (overlap(b.x, b.y, b.w, b.h, this.ufo.x, this.ufo.y, this.ufo.w, this.ufo.h)) {
          this.score += this.ufo.points;
          if (this.score > this.hiScore) this.hiScore = this.score;
          this.ufo.active = false;
          toRemove.add(bi);
        }
      }

      // Alien bullet vs player
      if (!b.fromPlayer && p.invincible <= 0) {
        if (overlap(b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h)) {
          toRemove.add(bi);
          this._loseLife(false);
        }
      }

      // All bullets vs shields
      for (const shield of this.shields) {
        if (shield.checkHit(b.x, b.y, b.w, b.h)) {
          toRemove.add(bi);
          break;
        }
      }
    }

    this.bullets = this.bullets.filter((_, i) => !toRemove.has(i));
  }

  _loseLife(instant) {
    this.player.lives--;
    if (this.player.lives <= 0) {
      this.state = GameState.GAME_OVER;
    } else {
      if (!instant) {
        this.player.invincible = 2000;
      }
      // Reset player position
      this.player.x = W / 2 - PLAYER_W / 2;
    }
  }

  // ── Render ──

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    if (this.state === GameState.TITLE) {
      this._renderTitle();
      return;
    }

    if (this.state === GameState.GAME_OVER) {
      this._renderHUD();
      this._renderOverlay('GAME OVER', '#ff4444');
      return;
    }

    if (this.state === GameState.WIN) {
      this._renderHUD();
      this._renderOverlay('YOU WIN!', '#00ff00');
      return;
    }

    // Playing
    this._renderHUD();

    for (const inv of this.invaders) inv.draw(ctx);
    for (const shield of this.shields) shield.draw(ctx);
    for (const b of this.bullets) b.draw(ctx);
    this.ufo.draw(ctx);
    this.player.draw(ctx);

    // Ground line
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(0, H - 40, W, 2);
  }

  _renderHUD() {
    const ctx = this.ctx;
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`SCORE: ${this.score}`, 20, 24);
    ctx.fillText(`HI-SCORE: ${this.hiScore}`, W / 2 - 60, 24);

    // Lives
    const livesLabel = 'LIVES: ';
    ctx.fillText(livesLabel, W - 160, 24);
    ctx.fillStyle = COLORS.player;
    for (let i = 0; i < this.player.lives; i++) {
      const lx = W - 60 + i * 22;
      const ly = 10;
      ctx.fillRect(lx + 4, ly + 8, 14, 8);
      ctx.fillRect(lx + 6, ly + 2, 8, 6);
    }
  }

  _renderTitle() {
    const ctx = this.ctx;
    ctx.fillStyle = '#00ff00';
    ctx.font = 'bold 56px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE INVADERS', W / 2, H / 2 - 80);

    ctx.fillStyle = '#ffffff';
    ctx.font = '20px monospace';
    ctx.fillText('SCORE TABLE', W / 2, H / 2 - 20);

    const rows = [
      { color: '#ff88ff', label: '= 30 POINTS' },
      { color: '#88ffff', label: '= 20 POINTS' },
      { color: '#88ff88', label: '= 10 POINTS' },
      { color: '#ff00ff', label: '= ??? POINTS' },
    ];
    rows.forEach((r, i) => {
      ctx.fillStyle = r.color;
      ctx.font = '18px monospace';
      ctx.fillText(`[*]  ${r.label}`, W / 2, H / 2 + 20 + i * 32);
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px monospace';
    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE TO START', W / 2, H / 2 + 180);

    ctx.textAlign = 'left';
  }

  _renderOverlay(text, color) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = color;
    ctx.font = 'bold 56px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(text, W / 2, H / 2 - 30);

    ctx.fillStyle = '#ffffff';
    ctx.font = '22px monospace';
    ctx.fillText(`SCORE: ${this.score}`, W / 2, H / 2 + 30);

    const blink = Math.floor(Date.now() / 500) % 2 === 0;
    if (blink) {
      ctx.font = '20px monospace';
      ctx.fillText('PRESS SPACE TO PLAY AGAIN', W / 2, H / 2 + 80);
    }
    ctx.textAlign = 'left';
  }

  // ── Loop ──

  _loop(ts) {
    if (this.lastTs === null) this.lastTs = ts;
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05); // cap at 50ms
    this.lastTs = ts;

    this.update(dt);
    this.render();

    requestAnimationFrame(t => this._loop(t));
  }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

const canvas = document.getElementById('gameCanvas');
const game = new Game(canvas);

# Space Invaders — GitHub Pages

## Context
Build a classic Space Invaders arcade game as a static web app deployable to GitHub Pages. No frameworks, no build step — just vanilla HTML5 Canvas + JavaScript. Three files total: `index.html`, `style.css`, `game.js`.

## Files
- `index.html` — entry point
- `style.css` — minimal styling
- `game.js` — all game logic

---

## Game Entities & Behavior

### Invaders
- 5 rows × 11 columns = 55 aliens (3 sprite types: top row, middle 2, bottom 2)
- Move right as a block → drop one step → move left → repeat
- Speed increases as aliens are killed
- Aliens shoot randomly downward

### Player
- Single ship at bottom; move with arrow keys or A/D
- Shoot with Space (one bullet at a time)
- 3 lives

### Shields
- 4 bunkers, pixel-art style (grid of cells)
- Degrade cell-by-cell when hit by player or alien bullets

### UFO (Mystery Ship)
- Crosses the top periodically
- Worth random bonus points (50–300)

### Scoring
- Bottom rows: 10 pts | Middle rows: 20 pts | Top row: 30 pts
- Score + hi-score displayed at top

### Game States
1. **Title screen** — press Space to start
2. **Playing** — main loop
3. **Game over / Win** — show result, press Space to restart

---

## Implementation Steps

### 1. `index.html`
- `<canvas id="gameCanvas">`, meta viewport, links to `style.css` and `game.js`

### 2. `style.css`
- `body`: `background: #000`, flexbox centering
- Canvas block display, monospace/pixel font

### 3. `game.js`

**Constants**
- `COLS=11`, `ROWS=5`, invader dimensions + padding
- `PLAYER_SPEED`, `BULLET_SPEED`, `ALIEN_BULLET_SPEED`
- Shield pixel grid dimensions (e.g. 22×16 cells)
- Score values per row type: `[30, 20, 20, 10, 10]`

**`GameState` enum**: `TITLE | PLAYING | GAME_OVER | WIN`

**Entity classes**
- `Player` — x, y, width, height, lives, shoot()
- `Invader` — x, y, type (0/1/2), alive, draw()
- `Bullet` — x, y, dy, owner (player/alien)
- `Shield` — x, y, grid (2D bool array), checkHit(bullet)
- `UFO` — x, y, active, points, move()

**`Game` class**
- `init()` — reset all state, place invaders/shields/player
- `update(dt)`:
  - Move player on held keys
  - Move invader block; flip direction + drop on wall hit
  - Fire alien bullets randomly (throttled)
  - Move all bullets; remove out-of-bounds
  - AABB collision: player bullets vs invaders, alien bullets vs player, all bullets vs shields, player bullets vs UFO
  - Check win (all invaders dead) / lose (lives=0 or invader reaches bottom)
  - UFO spawn timer
- `render()` — clear canvas, draw HUD, entities, shields, UFO, state screens
- `gameLoop(ts)` — `requestAnimationFrame`, compute `dt`, call update+render

**Input**
- `keydown`/`keyup` listeners → `keys` set
- Space fires player bullet (if none active); Space on title/gameover restarts

**Collision (AABB)**
```
overlap(a, b) = a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y
```

---

## Verification
1. Open `index.html` directly in a browser — title screen appears
2. Press Space → aliens march and shoot
3. Player can move left/right, shoot (one bullet at a time)
4. Bullets hit shields → cells degrade visibly
5. Alien bullet hits player → life lost; 0 lives → game over screen
6. Kill all 55 aliens → win screen
7. UFO crosses top periodically; shooting it awards bonus points
8. Hi-score persists across restarts within the session

---

## GitHub Pages Deployment
1. `git init && git add . && git commit -m "Initial commit"`
2. Push to GitHub repo named `space-invaders`
3. Settings → Pages → Source: `main` branch, root `/`
4. URL: `https://<user>.github.io/space-invaders/`

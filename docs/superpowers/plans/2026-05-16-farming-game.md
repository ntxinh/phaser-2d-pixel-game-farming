# Farming Game MVP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a playable top-down farming simulation MVP where the player tills, plants, waters, and harvests 3 crop types on an 8×6 grid, earning gold to fund more planting.

**Architecture:** Four Phaser 3 scenes (PreloadScene → MenuScene → GameScene → GameOverScene). GameScene owns four system classes (Player, FarmGrid, CropManager, Economy) and a HUD class. Pure logic in Economy and FarmGrid's `interactTile` function is TDD-tested with Vitest; Phaser-coupled classes are verified manually via browser.

**Tech Stack:** Phaser 3.88, TypeScript 5.x, Vite 5.x, Vitest 1.x. Font: Press Start 2P via Google Fonts CDN. No external tilemap assets — graphics drawn with Phaser.GameObjects.Graphics.

---

## File Map

| File | Responsibility |
|---|---|
| `src/main.ts` | Phaser.Game config, scene registry |
| `src/scenes/PreloadScene.ts` | Load `character.png`, wait for font, start MenuScene |
| `src/scenes/MenuScene.ts` | Title screen, ENTER to start |
| `src/scenes/GameScene.ts` | Orchestrate all systems, handle input |
| `src/scenes/GameOverScene.ts` | Stub game-over screen |
| `src/systems/Player.ts` | Arcade sprite, 4-dir movement, facing direction |
| `src/systems/FarmGrid.ts` | 8×6 tile grid, state machine, Graphics rendering |
| `src/systems/CropManager.ts` | Per-tile growth timers via Phaser.Time.TimerEvent |
| `src/systems/Economy.ts` | Gold balance, canAfford, plant cost, sell price |
| `src/ui/HUD.ts` | Gold/seed/hint text overlays |
| `src/ui/ShopOverlay.ts` | Modal seed-selection overlay (B key) |
| `src/data/crops.ts` | Crop config constants (type-safe) |
| `tests/data/crops.test.ts` | Verify crop data integrity |
| `tests/systems/Economy.test.ts` | Unit test Economy logic |
| `tests/systems/FarmGrid.test.ts` | Unit test `interactTile` pure function |
| `tests/systems/CropManager.test.ts` | Unit test CropManager with mocked scene |
| `index.html` | Google Fonts CDN, canvas container |
| `vite.config.ts` | Vite + Vitest config |
| `tsconfig.json` | TypeScript config |
| `package.json` | Dependencies and scripts |

---

## Task 1: Project Scaffold

**Files:**
- Create: `package.json`
- Create: `vite.config.ts`
- Create: `tsconfig.json`
- Create: `index.html`
- Create: `.gitignore`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "phaser-2d-pixel-game-farming",
  "version": "0.0.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "phaser": "^3.88.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vite": "^5.3.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 2: Create `vite.config.ts`**

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  test: {
    environment: 'node',
  },
});
```

- [ ] **Step 3: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "module": "ESNext",
    "lib": ["ES2020", "DOM"],
    "moduleResolution": "bundler",
    "strict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "outDir": "dist",
    "baseUrl": "."
  },
  "include": ["src", "tests"]
}
```

- [ ] **Step 4: Create `index.html`**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Pixel Farm</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap" rel="stylesheet" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000; display: flex; justify-content: center; align-items: center; height: 100vh; overflow: hidden; }
  </style>
</head>
<body>
  <script type="module" src="/src/main.ts"></script>
</body>
</html>
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules/
dist/
.superpowers/
```

- [ ] **Step 6: Install dependencies**

```bash
npm install
```

Expected: `node_modules/` created, `package-lock.json` generated. No errors.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vite.config.ts tsconfig.json index.html .gitignore
git commit -m "chore: scaffold Phaser 3 + TypeScript + Vite project"
```

---

## Task 2: Crop Data Module

**Files:**
- Create: `src/data/crops.ts`
- Create: `tests/data/crops.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/data/crops.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { CROPS, CROP_TYPES } from '../../src/data/crops';

describe('crops', () => {
  it('defines exactly 3 crop types', () => {
    expect(CROP_TYPES).toHaveLength(3);
    expect(CROP_TYPES).toContain('carrot');
    expect(CROP_TYPES).toContain('tomato');
    expect(CROP_TYPES).toContain('corn');
  });

  it('carrot costs 1g and sells for 3g in 6s', () => {
    expect(CROPS.carrot.cost).toBe(1);
    expect(CROPS.carrot.sellPrice).toBe(3);
    expect(CROPS.carrot.growTime).toBe(6000);
  });

  it('tomato costs 2g and sells for 5g in 10s', () => {
    expect(CROPS.tomato.cost).toBe(2);
    expect(CROPS.tomato.sellPrice).toBe(5);
    expect(CROPS.tomato.growTime).toBe(10000);
  });

  it('corn costs 3g and sells for 8g in 15s', () => {
    expect(CROPS.corn.cost).toBe(3);
    expect(CROPS.corn.sellPrice).toBe(8);
    expect(CROPS.corn.growTime).toBe(15000);
  });

  it('all crops have positive sell profit margin', () => {
    for (const key of CROP_TYPES) {
      expect(CROPS[key].sellPrice).toBeGreaterThan(CROPS[key].cost);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test
```

Expected: FAIL — "Cannot find module '../../src/data/crops'"

- [ ] **Step 3: Create `src/data/crops.ts`**

```ts
export type CropType = 'carrot' | 'tomato' | 'corn';

export interface CropConfig {
  type: CropType;
  name: string;
  cost: number;
  sellPrice: number;
  growTime: number;  // milliseconds
  color: number;     // Phaser hex for planted tile tint
}

export const CROPS: Record<CropType, CropConfig> = {
  carrot: { type: 'carrot', name: 'Carrot', cost: 1, sellPrice: 3, growTime: 6000,  color: 0xFFA07A },
  tomato: { type: 'tomato', name: 'Tomato', cost: 2, sellPrice: 5, growTime: 10000, color: 0xFF6347 },
  corn:   { type: 'corn',   name: 'Corn',   cost: 3, sellPrice: 8, growTime: 15000, color: 0xFFD700 },
};

export const CROP_TYPES: CropType[] = ['carrot', 'tomato', 'corn'];
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test
```

Expected: PASS — 5 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/data/crops.ts tests/data/crops.test.ts
git commit -m "feat: add crop config data module"
```

---

## Task 3: Economy System

**Files:**
- Create: `src/systems/Economy.ts`
- Create: `tests/systems/Economy.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/systems/Economy.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { Economy } from '../../src/systems/Economy';

describe('Economy', () => {
  it('starts with given initial gold', () => {
    const e = new Economy(10);
    expect(e.gold).toBe(10);
  });

  it('starts with no selected crop', () => {
    const e = new Economy(10);
    expect(e.selectedCrop).toBeNull();
  });

  it('selectCrop sets selectedCrop without costing gold', () => {
    const e = new Economy(10);
    e.selectCrop('carrot');
    expect(e.selectedCrop).toBe('carrot');
    expect(e.gold).toBe(10);
  });

  it('plant deducts crop cost from gold and returns true', () => {
    const e = new Economy(10);
    const ok = e.plant('carrot');  // costs 1g
    expect(ok).toBe(true);
    expect(e.gold).toBe(9);
  });

  it('plant returns false and does not deduct if insufficient gold', () => {
    const e = new Economy(0);
    const ok = e.plant('carrot');
    expect(ok).toBe(false);
    expect(e.gold).toBe(0);
  });

  it('canAfford returns true when gold >= cost', () => {
    const e = new Economy(3);
    expect(e.canAfford('carrot')).toBe(true);  // costs 1
    expect(e.canAfford('corn')).toBe(true);    // costs 3
  });

  it('canAfford returns false when gold < cost', () => {
    const e = new Economy(2);
    expect(e.canAfford('corn')).toBe(false);   // costs 3
  });

  it('sell adds sell price to gold', () => {
    const e = new Economy(0);
    e.sell('carrot');  // sells for 3g
    expect(e.gold).toBe(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test
```

Expected: FAIL — "Cannot find module '../../src/systems/Economy'"

- [ ] **Step 3: Create `src/systems/Economy.ts`**

```ts
import { CropType, CROPS } from '../data/crops';

export class Economy {
  private _gold: number;
  private _selectedCrop: CropType | null = null;

  constructor(initialGold = 10) {
    this._gold = initialGold;
  }

  get gold(): number { return this._gold; }
  get selectedCrop(): CropType | null { return this._selectedCrop; }

  canAfford(cropType: CropType): boolean {
    return this._gold >= CROPS[cropType].cost;
  }

  selectCrop(cropType: CropType): void {
    this._selectedCrop = cropType;
  }

  plant(cropType: CropType): boolean {
    if (!this.canAfford(cropType)) return false;
    this._gold -= CROPS[cropType].cost;
    return true;
  }

  sell(cropType: CropType): void {
    this._gold += CROPS[cropType].sellPrice;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test
```

Expected: PASS — 8 tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/systems/Economy.ts tests/systems/Economy.test.ts
git commit -m "feat: add Economy system with gold/plant/sell logic"
```

---

## Task 4: FarmGrid — Tile Logic + Phaser Rendering

**Files:**
- Create: `src/systems/FarmGrid.ts`
- Create: `tests/systems/FarmGrid.test.ts`

The `interactTile` pure function is exported separately from the Phaser-coupled `FarmGrid` class, enabling unit tests with no Phaser dependency.

- [ ] **Step 1: Write the failing test**

Create `tests/systems/FarmGrid.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { interactTile, TileState } from '../../src/systems/FarmGrid';

describe('interactTile', () => {
  it('empty → tilled regardless of selected seed', () => {
    const tile: TileState = { status: 'empty', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('tilled');
    expect(action).toBe('tilled');
  });

  it('tilled + selected seed → planted with that crop', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, 'carrot');
    expect(next.status).toBe('planted');
    expect(next.cropType).toBe('carrot');
    expect(action).toBe('planted');
  });

  it('tilled + no seed → no_seed, tile unchanged', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(action).toBe('no_seed');
    expect(next.status).toBe('tilled');
  });

  it('planted → watered, cropType preserved', () => {
    const tile: TileState = { status: 'planted', cropType: 'tomato' };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('watered');
    expect(next.cropType).toBe('tomato');
    expect(action).toBe('watered');
  });

  it('watered → no action (timer running)', () => {
    const tile: TileState = { status: 'watered', cropType: 'corn' };
    const { action } = interactTile(tile, null);
    expect(action).toBe('none');
  });

  it('ready → harvested, tile resets to empty, soldCropType returned', () => {
    const tile: TileState = { status: 'ready', cropType: 'corn' };
    const { tile: next, action, soldCropType } = interactTile(tile, null);
    expect(action).toBe('harvested');
    expect(soldCropType).toBe('corn');
    expect(next.status).toBe('empty');
    expect(next.cropType).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test
```

Expected: FAIL — "Cannot find module '../../src/systems/FarmGrid'"

- [ ] **Step 3: Create `src/systems/FarmGrid.ts`**

```ts
import Phaser from 'phaser';
import { CropType } from '../data/crops';

// ─── Pure tile logic (no Phaser dependency) ───────────────────────────────────

export type TileStatus = 'empty' | 'tilled' | 'planted' | 'watered' | 'ready';
export type TileAction = 'tilled' | 'planted' | 'watered' | 'harvested' | 'no_seed' | 'none';

export interface TileState {
  status: TileStatus;
  cropType: CropType | null;
}

export interface InteractResult {
  tile: TileState;
  action: TileAction;
  soldCropType?: CropType;
}

export function interactTile(tile: TileState, selectedCrop: CropType | null): InteractResult {
  switch (tile.status) {
    case 'empty':
      return { tile: { status: 'tilled', cropType: null }, action: 'tilled' };
    case 'tilled':
      if (!selectedCrop) return { tile, action: 'no_seed' };
      return { tile: { status: 'planted', cropType: selectedCrop }, action: 'planted' };
    case 'planted':
      return { tile: { ...tile, status: 'watered' }, action: 'watered' };
    case 'ready': {
      const soldCropType = tile.cropType!;
      return { tile: { status: 'empty', cropType: null }, action: 'harvested', soldCropType };
    }
    default:
      return { tile, action: 'none' };
  }
}

// ─── Grid constants ───────────────────────────────────────────────────────────

export const GRID_COLS = 8;
export const GRID_ROWS = 6;
export const TILE_SIZE = 48;
export const GRID_OFFSET_X = 128;
export const GRID_OFFSET_Y = 96;

// ─── Tile colors ──────────────────────────────────────────────────────────────

const TILE_COLORS: Record<TileStatus, number> = {
  empty:   0x7A5C2E,
  tilled:  0x5A3A1A,
  planted: 0x8B6914,
  watered: 0x3D2B0F,
  ready:   0x6B8E23,
};

// ─── FarmGrid class ───────────────────────────────────────────────────────────

export class FarmGrid {
  private tiles: TileState[][];
  private graphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.tiles = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, (): TileState => ({ status: 'empty', cropType: null }))
    );
    this.graphics = scene.add.graphics();
    this.redraw();
  }

  getTileAt(col: number, row: number): TileState | null {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return this.tiles[row][col];
  }

  setTileAt(col: number, row: number, tile: TileState): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    this.tiles[row][col] = tile;
    this.redraw();
  }

  worldToGrid(wx: number, wy: number): { col: number; row: number } | null {
    const col = Math.floor((wx - GRID_OFFSET_X) / TILE_SIZE);
    const row = Math.floor((wy - GRID_OFFSET_Y) / TILE_SIZE);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return { col, row };
  }

  getFacedTile(
    playerX: number,
    playerY: number,
    facing: 'up' | 'down' | 'left' | 'right'
  ): { col: number; row: number } | null {
    const offsets = {
      up:    [0, -TILE_SIZE],
      down:  [0,  TILE_SIZE],
      left:  [-TILE_SIZE, 0],
      right: [ TILE_SIZE, 0],
    };
    const [dx, dy] = offsets[facing];
    return this.worldToGrid(playerX + dx, playerY + dy);
  }

  private redraw(): void {
    this.graphics.clear();

    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const x = GRID_OFFSET_X + col * TILE_SIZE;
        const y = GRID_OFFSET_Y + row * TILE_SIZE;
        const tile = this.tiles[row][col];

        this.graphics.fillStyle(TILE_COLORS[tile.status]);
        this.graphics.fillRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);

        // Border
        this.graphics.lineStyle(1, 0x222222, 1);
        this.graphics.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        // Gold glow for ready tiles
        if (tile.status === 'ready') {
          this.graphics.lineStyle(2, 0xFFD700, 1);
          this.graphics.strokeRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
      }
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test
```

Expected: PASS — 6 tests pass (crops + economy + farmgrid).

- [ ] **Step 5: Commit**

```bash
git add src/systems/FarmGrid.ts tests/systems/FarmGrid.test.ts
git commit -m "feat: add FarmGrid tile state machine and Graphics rendering"
```

---

## Task 5: CropManager

**Files:**
- Create: `src/systems/CropManager.ts`
- Create: `tests/systems/CropManager.test.ts`

- [ ] **Step 1: Write the failing test**

Create `tests/systems/CropManager.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CropManager } from '../../src/systems/CropManager';

// Capture the timer callback so we can fire it manually in tests
let capturedCallback: (() => void) | null = null;
const mockTimer = { remove: vi.fn() };

const mockScene = {
  time: {
    addEvent: vi.fn().mockImplementation(({ callback }: { callback: () => void }) => {
      capturedCallback = callback;
      return mockTimer;
    }),
  },
} as unknown as Phaser.Scene;

describe('CropManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedCallback = null;
  });

  it('reports tile as growing after startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(2, 3, 'carrot');
    expect(mgr.isGrowing(2, 3)).toBe(true);
  });

  it('reports tile not growing before startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('calls onReady with correct col/row when timer fires', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady);
    mgr.startTimer(1, 4, 'tomato');
    capturedCallback!();
    expect(onReady).toHaveBeenCalledWith(1, 4);
  });

  it('tile no longer growing after timer fires', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'corn');
    capturedCallback!();
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('cancelTimer removes timer and tile no longer growing', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(1, 1, 'carrot');
    mgr.cancelTimer(1, 1);
    expect(mgr.isGrowing(1, 1)).toBe(false);
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
  });

  it('startTimer on already-growing tile cancels old timer first', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'carrot');
    mgr.startTimer(0, 0, 'tomato');
    // remove called once for the first timer
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
    expect(mgr.isGrowing(0, 0)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test
```

Expected: FAIL — "Cannot find module '../../src/systems/CropManager'"

- [ ] **Step 3: Create `src/systems/CropManager.ts`**

```ts
import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

export type CropReadyCallback = (col: number, row: number) => void;

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent> = new Map();
  private onReady: CropReadyCallback;

  constructor(scene: Phaser.Scene, onReady: CropReadyCallback) {
    this.scene = scene;
    this.onReady = onReady;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: CROPS[cropType].growTime,
      callback: () => {
        this.timers.delete(k);
        this.onReady(col, row);
      },
    });
    this.timers.set(k, timer);
  }

  cancelTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const timer = this.timers.get(k);
    if (timer) {
      timer.remove();
      this.timers.delete(k);
    }
  }

  isGrowing(col: number, row: number): boolean {
    return this.timers.has(this.key(col, row));
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test
```

Expected: PASS — all tests pass (crops + economy + farmgrid + cropmanager).

- [ ] **Step 5: Commit**

```bash
git add src/systems/CropManager.ts tests/systems/CropManager.test.ts
git commit -m "feat: add CropManager with per-tile growth timers"
```

---

## Task 6: Player

**Files:**
- Create: `src/systems/Player.ts`

No unit tests — class is tightly coupled to Phaser physics/input. Verified manually in Task 10.

- [ ] **Step 1: Create `src/systems/Player.ts`**

```ts
import Phaser from 'phaser';

export type Facing = 'up' | 'down' | 'left' | 'right';

const SPEED = 80;
const COLS = 7;  // columns in character.png spritesheet

export class Player {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private _facing: Facing = 'down';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.sprite = scene.physics.add.sprite(x, y, 'character');
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setDepth(5);

    this.cursors = scene.input.keyboard!.createCursorKeys();
    const kb = scene.input.keyboard!;
    this.wasd = {
      up:    kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down:  kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left:  kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    this.createAnims(scene);
    this.sprite.play('idle-down');
  }

  get facing(): Facing { return this._facing; }
  get x(): number { return this.sprite.x; }
  get y(): number { return this.sprite.y; }

  private createAnims(scene: Phaser.Scene): void {
    // character.png rows (0-indexed). User spec rows are 1-indexed:
    // row 1=idle-down, row 2=walk-down, row 3=idle-up, row 4=walk-up,
    // row 5=idle-right, row 6=walk-right, row 7=idle-left, row 8=walk-left
    const defs: Array<[string, number, number, number, number]> = [
      // [key, sheetRow, firstFrame, lastFrame, repeat]
      ['idle-down',  0, 0, 3, -1],
      ['walk-down',  1, 0, 6, -1],
      ['idle-up',    2, 0, 3, -1],
      ['walk-up',    3, 0, 6, -1],
      ['idle-right', 4, 0, 3, -1],
      ['walk-right', 5, 0, 6, -1],
      ['idle-left',  6, 0, 3, -1],
      ['walk-left',  7, 0, 6, -1],
    ];

    for (const [key, sheetRow, start, end, repeat] of defs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers('character', {
          start: sheetRow * COLS + start,
          end:   sheetRow * COLS + end,
        }),
        frameRate: 8,
        repeat,
      });
    }
  }

  update(): void {
    const up    = this.cursors.up.isDown    || this.wasd.up.isDown;
    const down  = this.cursors.down.isDown  || this.wasd.down.isDown;
    const left  = this.cursors.left.isDown  || this.wasd.left.isDown;
    const right = this.cursors.right.isDown || this.wasd.right.isDown;

    let vx = 0;
    let vy = 0;
    if (left)  vx = -SPEED;
    if (right) vx =  SPEED;
    if (up)    vy = -SPEED;
    if (down)  vy =  SPEED;

    this.sprite.setVelocity(vx, vy);

    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) >= Math.abs(vy)) {
        this._facing = vx > 0 ? 'right' : 'left';
        this.sprite.play(vx > 0 ? 'walk-right' : 'walk-left', true);
      } else {
        this._facing = vy > 0 ? 'down' : 'up';
        this.sprite.play(vy > 0 ? 'walk-down' : 'walk-up', true);
      }
    } else {
      const idleMap: Record<Facing, string> = {
        down: 'idle-down', up: 'idle-up', left: 'idle-left', right: 'idle-right',
      };
      this.sprite.play(idleMap[this._facing], true);
    }
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/systems/Player.ts
git commit -m "feat: add Player with 4-dir movement and animations"
```

---

## Task 7: HUD and ShopOverlay

**Files:**
- Create: `src/ui/HUD.ts`
- Create: `src/ui/ShopOverlay.ts`

- [ ] **Step 1: Create `src/ui/HUD.ts`**

```ts
import Phaser from 'phaser';
import { CropType } from '../data/crops';

const FONT = { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffffff' };

export class HUD {
  private goldText: Phaser.GameObjects.Text;
  private seedText: Phaser.GameObjects.Text;
  private hintText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const W = scene.scale.width;
    const H = scene.scale.height;

    this.goldText = scene.add
      .text(12, 12, 'Gold: 10g', FONT)
      .setScrollFactor(0)
      .setDepth(10);

    this.seedText = scene.add
      .text(W - 12, 12, 'Seed: None', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.hintText = scene.add
      .text(W / 2, H - 28, '', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    // Static shop hint
    scene.add
      .text(W - 12, H - 28, '[B] Shop', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
  }

  updateGold(gold: number): void {
    this.goldText.setText(`Gold: ${gold}g`);
  }

  updateSeed(cropType: CropType | null): void {
    this.seedText.setText(`Seed: ${cropType ?? 'None'}`);
  }

  updateHint(hint: string): void {
    this.hintText.setText(hint);
  }
}
```

- [ ] **Step 2: Create `src/ui/ShopOverlay.ts`**

```ts
import Phaser from 'phaser';
import { CROPS, CROP_TYPES, CropType } from '../data/crops';
import { Economy } from '../systems/Economy';

const FONT    = { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffffff' };
const FONT_SM = { fontFamily: "'Press Start 2P'", fontSize: '8px',  color: '#aaaaaa' };
const FONT_TI = { fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffd700' };

export class ShopOverlay {
  private container: Phaser.GameObjects.Container;
  private selectedIndex = 0;
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private goldText: Phaser.GameObjects.Text;
  private keyUp: Phaser.Input.Keyboard.Key;
  private keyDown: Phaser.Input.Keyboard.Key;
  private keyEnter: Phaser.Input.Keyboard.Key;
  private keyEsc: Phaser.Input.Keyboard.Key;
  private economy: Economy;
  private onClose: () => void;

  constructor(scene: Phaser.Scene, economy: Economy, onClose: () => void) {
    this.economy = economy;
    this.onClose = onClose;

    const kb = scene.input.keyboard!;
    this.keyUp    = kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP);
    this.keyDown  = kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
    this.keyEnter = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.keyEsc   = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);

    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(20);
    const W = scene.scale.width;
    const H = scene.scale.height;
    const OX = (W - 320) / 2;
    const OY = (H - 280) / 2;

    // Background panel
    const bg = scene.add.graphics();
    bg.fillStyle(0x000000, 0.85);
    bg.fillRect(OX, OY, 320, 280);
    bg.lineStyle(2, 0xffd700, 1);
    bg.strokeRect(OX, OY, 320, 280);
    this.container.add(bg);

    // Title
    this.container.add(
      scene.add.text(W / 2, OY + 20, 'SEED SHOP', FONT_TI).setOrigin(0.5, 0)
    );

    // Gold display
    this.goldText = scene.add.text(W / 2, OY + 46, `Gold: ${economy.gold}g`, FONT).setOrigin(0.5, 0);
    this.container.add(this.goldText);

    // Crop rows
    CROP_TYPES.forEach((cropType, i) => {
      const crop = CROPS[cropType];
      const y = OY + 88 + i * 52;
      const t = scene.add.text(
        OX + 20, y,
        `${crop.name}\nCost:${crop.cost}g  Sell:${crop.sellPrice}g  ${crop.growTime / 1000}s`,
        FONT_SM
      );
      this.itemTexts.push(t);
      this.container.add(t);
    });

    // Footer
    this.container.add(
      scene.add.text(W / 2, OY + 248, '[ENTER] Select  [ESC] Close', FONT_SM).setOrigin(0.5, 0)
    );

    this.refreshHighlight();
  }

  private refreshHighlight(): void {
    this.itemTexts.forEach((t, i) => {
      t.setColor(i === this.selectedIndex ? '#ffd700' : '#ffffff');
    });
    this.goldText.setText(`Gold: ${this.economy.gold}g`);
  }

  update(): void {
    if (Phaser.Input.Keyboard.JustDown(this.keyUp)) {
      this.selectedIndex = (this.selectedIndex - 1 + CROP_TYPES.length) % CROP_TYPES.length;
      this.refreshHighlight();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyDown)) {
      this.selectedIndex = (this.selectedIndex + 1) % CROP_TYPES.length;
      this.refreshHighlight();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyEnter)) {
      this.economy.selectCrop(CROP_TYPES[this.selectedIndex]);
      this.destroy();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      this.destroy();
    }
  }

  private destroy(): void {
    this.container.destroy();
    this.onClose();
  }
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/ui/HUD.ts src/ui/ShopOverlay.ts
git commit -m "feat: add HUD overlays and seed shop modal"
```

---

## Task 8: Scenes (Preload, Menu, GameOver)

**Files:**
- Create: `src/scenes/PreloadScene.ts`
- Create: `src/scenes/MenuScene.ts`
- Create: `src/scenes/GameOverScene.ts`

- [ ] **Step 1: Create `src/scenes/PreloadScene.ts`**

```ts
import Phaser from 'phaser';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('PreloadScene'); }

  preload(): void {
    const { width, height } = this.scale;

    // Progress bar
    const box = this.add.graphics();
    box.fillStyle(0x222222);
    box.fillRect(width / 2 - 160, height / 2 - 25, 320, 50);

    const bar = this.add.graphics();
    this.load.on('progress', (value: number) => {
      bar.clear();
      bar.fillStyle(0x4ade80);
      bar.fillRect(width / 2 - 155, height / 2 - 20, 310 * value, 40);
    });

    this.load.spritesheet('character', 'assets/character.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
  }

  create(): void {
    // Wait for Google Fonts CSS font to fully load before showing text-heavy scenes
    document.fonts.ready.then(() => {
      this.scene.start('MenuScene');
    });
  }
}
```

- [ ] **Step 2: Create `src/scenes/MenuScene.ts`**

```ts
import Phaser from 'phaser';

const FONT_LG = { fontFamily: "'Press Start 2P'", fontSize: '28px', color: '#ffd700' };
const FONT_MD = { fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffffff' };
const FONT_SM = { fontFamily: "'Press Start 2P'", fontSize: '8px',  color: '#888888' };

export class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);

    this.add.text(width / 2, height / 2 - 80, 'PIXEL FARM', FONT_LG).setOrigin(0.5);
    this.add.text(width / 2, height / 2 + 10, 'Press ENTER to Start', FONT_MD).setOrigin(0.5);

    const controls = this.add.text(
      width / 2, height / 2 + 60,
      'WASD/Arrows: Move   E: Interact   B: Shop',
      FONT_SM
    ).setOrigin(0.5);
    this.tweens.add({ targets: controls, alpha: 0, duration: 700, yoyo: true, repeat: -1 });

    this.input.keyboard!.once('keydown-ENTER', () => {
      this.scene.start('GameScene');
    });
  }
}
```

- [ ] **Step 3: Create `src/scenes/GameOverScene.ts`**

```ts
import Phaser from 'phaser';

export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOverScene'); }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(width / 2, height / 2, width, height, 0x1a0000);
    this.add.text(width / 2, height / 2 - 40, 'GAME OVER', {
      fontFamily: "'Press Start 2P'", fontSize: '28px', color: '#ff4444',
    }).setOrigin(0.5);
    this.add.text(width / 2, height / 2 + 20, 'Press ENTER to return', {
      fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffffff',
    }).setOrigin(0.5);

    this.input.keyboard!.once('keydown-ENTER', () => {
      this.scene.start('MenuScene');
    });
  }
}
```

- [ ] **Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add src/scenes/PreloadScene.ts src/scenes/MenuScene.ts src/scenes/GameOverScene.ts
git commit -m "feat: add PreloadScene, MenuScene, GameOverScene"
```

---

## Task 9: GameScene

**Files:**
- Create: `src/scenes/GameScene.ts`

GameScene wires all systems together. Interaction logic lives here, not in individual systems, because the interaction crosses multiple system boundaries (FarmGrid → Economy → CropManager → HUD).

- [ ] **Step 1: Create `src/scenes/GameScene.ts`**

```ts
import Phaser from 'phaser';
import { Player } from '../systems/Player';
import {
  FarmGrid,
  interactTile,
  GRID_OFFSET_X,
  GRID_OFFSET_Y,
  TILE_SIZE,
  GRID_COLS,
} from '../systems/FarmGrid';
import { CropManager } from '../systems/CropManager';
import { Economy } from '../systems/Economy';
import { HUD } from '../ui/HUD';
import { ShopOverlay } from '../ui/ShopOverlay';

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private farmGrid!: FarmGrid;
  private cropManager!: CropManager;
  private economy!: Economy;
  private hud!: HUD;
  private shop: ShopOverlay | null = null;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyB!: Phaser.Input.Keyboard.Key;
  private keyG!: Phaser.Input.Keyboard.Key;

  constructor() { super('GameScene'); }

  create(): void {
    const { width, height } = this.scale;

    // Background
    this.add.rectangle(width / 2, height / 2, width, height, 0x2d5a1b);

    this.economy = new Economy(10);

    this.farmGrid = new FarmGrid(this);

    this.cropManager = new CropManager(this, (col, row) => {
      const tile = this.farmGrid.getTileAt(col, row);
      if (tile) {
        this.farmGrid.setTileAt(col, row, { ...tile, status: 'ready' });
        this.updateHint();
      }
    });

    // Player starts above the center of the farm
    const playerStartX = GRID_OFFSET_X + (GRID_COLS * TILE_SIZE) / 2;
    const playerStartY = GRID_OFFSET_Y - TILE_SIZE;
    this.player = new Player(this, playerStartX, playerStartY);

    this.hud = new HUD(this);
    this.hud.updateGold(this.economy.gold);
    this.hud.updateSeed(this.economy.selectedCrop);

    const kb = this.input.keyboard!;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyB = kb.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    // G key: dev shortcut to GameOverScene
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);

    this.physics.world.setBounds(0, 0, width, height);
  }

  update(): void {
    // If shop is open, delegate input to it exclusively
    if (this.shop) {
      this.shop.update();
      return;
    }

    this.player.update();
    this.updateHint();

    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.handleInteract();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyB)) {
      this.openShop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyG)) {
      this.scene.start('GameOverScene');
    }
  }

  private handleInteract(): void {
    const pos = this.farmGrid.getFacedTile(this.player.x, this.player.y, this.player.facing);
    if (!pos) return;

    const tile = this.farmGrid.getTileAt(pos.col, pos.row);
    if (!tile) return;

    // Capture once — TypeScript cannot narrow getter results across two accesses
    const selectedCrop = this.economy.selectedCrop;

    // Pre-flight: check affordability before mutating tile state
    if (tile.status === 'tilled' && selectedCrop && !this.economy.canAfford(selectedCrop)) {
      this.hud.updateHint("Can't afford seed!");
      return;
    }

    const { tile: next, action, soldCropType } = interactTile(tile, selectedCrop);
    this.farmGrid.setTileAt(pos.col, pos.row, next);

    if (action === 'planted' && next.cropType) {
      this.economy.plant(next.cropType);
      this.hud.updateGold(this.economy.gold);
    }

    if (action === 'watered' && next.cropType) {
      this.cropManager.startTimer(pos.col, pos.row, next.cropType);
    }

    if (action === 'harvested' && soldCropType) {
      this.economy.sell(soldCropType);
      this.hud.updateGold(this.economy.gold);
    }

    if (action === 'no_seed') {
      this.hud.updateHint('No seed — press B to shop');
    }
  }

  private updateHint(): void {
    const pos = this.farmGrid.getFacedTile(this.player.x, this.player.y, this.player.facing);
    if (!pos) { this.hud.updateHint(''); return; }

    const tile = this.farmGrid.getTileAt(pos.col, pos.row);
    if (!tile) { this.hud.updateHint(''); return; }

    const hints: Partial<Record<string, string>> = {
      empty:   '[E] Till',
      tilled:  '[E] Plant',
      planted: '[E] Water',
      watered: 'Growing...',
      ready:   '[E] Harvest',
    };
    this.hud.updateHint(hints[tile.status] ?? '');
  }

  private openShop(): void {
    this.shop = new ShopOverlay(this, this.economy, () => {
      this.shop = null;
      this.hud.updateGold(this.economy.gold);
      this.hud.updateSeed(this.economy.selectedCrop);
    });
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: add GameScene wiring all systems"
```

---

## Task 10: main.ts + Integration Verify

**Files:**
- Create: `src/main.ts`

- [ ] **Step 1: Create `src/main.ts`**

```ts
import Phaser from 'phaser';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';

new Phaser.Game({
  type: Phaser.AUTO,
  width: 640,
  height: 480,
  backgroundColor: '#1a1a2e',
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scene: [PreloadScene, MenuScene, GameScene, GameOverScene],
});
```

- [ ] **Step 2: Run all tests one final time**

```bash
npm test
```

Expected: all tests pass.

- [ ] **Step 3: Start dev server**

```bash
npm run dev
```

Expected: Vite starts, URL printed (typically `http://localhost:5173`). Open in browser.

- [ ] **Step 4: Manual integration checklist**

Verify in browser:

- [ ] Title screen shows "PIXEL FARM" in pixel font with blinking controls hint
- [ ] ENTER starts GameScene — green background, 8×6 grid of brown tiles visible
- [ ] Character appears above grid, walks with WASD/Arrows, correct walk animations
- [ ] Walking toward grid and pressing E changes tile: empty → tilled (darker brown)
- [ ] E on tilled tile with no seed shows "No seed — press B to shop" hint
- [ ] B opens shop overlay — 3 crops listed, arrow keys navigate, gold display visible
- [ ] ENTER in shop selects crop, overlay closes, HUD seed updates
- [ ] E on tilled tile with seed: tile changes to planted (tan), gold deducted
- [ ] E on planted tile: tile turns dark (watered), "Growing..." shown
- [ ] After crop's grow time, tile glows gold (ready state)
- [ ] E on ready tile: harvests, gold increases, tile resets to empty
- [ ] G key navigates to GameOverScene — red screen, ENTER returns to MenuScene

- [ ] **Step 5: If animations look wrong (character shows wrong frames)**

Open `src/systems/Player.ts` and adjust the `defs` array. The issue is likely that the actual sprite rows differ from assumed. Use browser DevTools to inspect: add `console.log` in `createAnims` and check which row indices produce correct visuals. The spritesheet has 7 columns × 17 rows; adjust `sheetRow` values in the `defs` array to match actual positions.

- [ ] **Step 6: Commit**

```bash
git add src/main.ts
git commit -m "feat: add main.ts Phaser.Game config — MVP complete"
```

---

## Spec Coverage Check

| Spec requirement | Task |
|---|---|
| PreloadScene with progress bar | Task 8 |
| MenuScene with "Press ENTER to Start" | Task 8 |
| GameScene with Player, FarmGrid, CropManager, Economy, HUD | Tasks 4–9 |
| GameOverScene stub (G key dev trigger) | Task 8 |
| 4-directional player movement (WASD/Arrows) | Task 6 |
| Player animations (idle/walk × 4 dirs) | Task 6 |
| E key interact → till/plant/water/harvest | Task 9 |
| 8×6 farm grid | Task 4 |
| 5 tile states with distinct colors | Task 4 |
| 3 crops with cost/sell/growTime | Task 2 |
| Real-time crop growth timers (Phaser.Time.TimerEvent) | Task 5 |
| Timer only starts after watering | Task 9 |
| Economy: gold balance, plant cost, sell earn | Task 3 |
| HUD: gold, selected seed, context hint | Task 7 |
| B key seed shop with Up/Down/Enter/Esc | Task 7 |
| Google Fonts Press Start 2P loaded before scenes | Task 8 |
| Gold starts at 10g | Task 3 + 9 |
| "No seed" hint when planting with no selection | Task 9 |

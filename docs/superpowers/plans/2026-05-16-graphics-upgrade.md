# Graphics Upgrade: Real Sprites & Action Animations

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace all placeholder Graphics rectangles with real tileset sprites, add crop growth sprites, player action animations (watering/till/harvest), and decorative roaming animals — no gameplay changes.

**Architecture:** FarmGrid swaps its single Graphics object for an Image sprite pool (48 tile Images + 48 crop Images). Player gains `playAction(animKey, onComplete)` that locks movement, plays the action animation, then fires the callback. GameScene wires the animation to fire before applying tile state changes. Animals.ts manages 5 wandering NPC sprites using a simple idle/walk state machine updated each frame.

**Tech Stack:** Phaser 3.88, TypeScript 5.x. New spritesheets: `tileset_grass.png`, `tileset_tiled_watered.png`, `spring-crops.png`, `baby-chicken-sheet.png`, `chicken-sheet.png`, `cow-sheet.png` (all 16×16 frames).

---

## Files Modified / Created

| File | Change |
|------|--------|
| `src/data/crops.ts` | Rename carrot→radish, tomato→potato, corn→strawberry; add `spriteRow` field |
| `src/scenes/PreloadScene.ts` | Load 6 new spritesheets |
| `src/systems/FarmGrid.ts` | Replace Graphics with Image sprite pool; add crop sprite pool |
| `src/systems/Player.ts` | Add action animation defs; add `isAnimating` + `playAction()` |
| `src/systems/Animals.ts` | **Create** — decorative wandering animal NPCs |
| `src/scenes/GameScene.ts` | Grass TileSprite background; wire action anims; add Animals; scatter decorations |
| `tests/data/crops.test.ts` | Update all crop type references |
| `tests/systems/Economy.test.ts` | Update all crop type references |
| `tests/systems/FarmGrid.test.ts` | Update all crop type references |
| `tests/systems/CropManager.test.ts` | Update all crop type references |

---

## Tileset Frame Reference

> All frame indices are best-estimate values. Verify visually in browser on first run and adjust constants at the top of each file if wrong.

### tileset_tiled_watered.png (192×128 → 12 cols × 8 rows = 96 frames at 16×16)
- Rows 0–3: orange/tan tilled soil variants
- Rows 4–7: dark red-brown watered soil variants
- **TILLED_FRAME = 17** (row 1, col 5 — interior tilled tile, no border)
- **WATERED_FRAME = 77** (row 6, col 5 — interior watered tile, no border)

### tileset_grass.png (192×256 → 12 cols × 16 rows = 192 frames at 16×16)
- Rows 0–7: green grass tiles
- Rows 8–11: yellow path tiles
- Rows 12–15: decorations (trees, stumps, flowers, mushrooms)
- **GRASS_BG_FRAME = 5** (row 0, col 5 — interior grass tile)

### spring-crops.png (128×64 → 8 cols × 4 rows = 32 frames at 16×16)
- Row 0 (frames 0–7): Radish — cols 0–3 = stages seed/sprout/mid/full
- Row 1 (frames 8–15): Potato — cols 0–3 = stages
- Row 2 (frames 16–23): Strawberry — cols 0–3 = stages
- Row 3: unused in MVP
- **Frame formula: `spriteRow * 8 + growthStage`**
  - `growthStage` for planted=0, watered=1, ready=3

### character.png action rows (7 cols per row, 1-indexed per asset spec)
- Row 10 (0-idx 9):  watering-up    → frames 63–69
- Row 11 (0-idx 10): watering-down  → frames 70–76
- Row 12 (0-idx 11): watering-right → frames 77–83
- Row 13 (0-idx 12): watering-left  → frames 84–90
- Row 14 (0-idx 13): action-down    → frames 91–97
- Row 15 (0-idx 14): action-right   → frames 98–104
- Row 16 (0-idx 15): action-left    → frames 105–111
- Row 17 (0-idx 16): action-up      → frames 112–118

---

## Task 1: Rename Crop Types → radish/potato/strawberry

**Files:**
- Modify: `src/data/crops.ts`
- Modify: `tests/data/crops.test.ts`
- Modify: `tests/systems/Economy.test.ts`
- Modify: `tests/systems/FarmGrid.test.ts`
- Modify: `tests/systems/CropManager.test.ts`

- [ ] **Step 1: Update `src/data/crops.ts`**

Replace the entire file:

```ts
export type CropType = 'radish' | 'potato' | 'strawberry';

export interface CropConfig {
  type: CropType;
  name: string;
  cost: number;
  sellPrice: number;
  growTime: number;
  spriteRow: number;  // row in spring-crops.png (0=radish, 1=potato, 2=strawberry)
}

export const CROPS: Record<CropType, CropConfig> = {
  radish:     { type: 'radish',     name: 'Radish',     cost: 1, sellPrice: 3, growTime: 6000,  spriteRow: 0 },
  potato:     { type: 'potato',     name: 'Potato',     cost: 2, sellPrice: 5, growTime: 10000, spriteRow: 1 },
  strawberry: { type: 'strawberry', name: 'Strawberry', cost: 3, sellPrice: 8, growTime: 15000, spriteRow: 2 },
};

export const CROP_TYPES: CropType[] = ['radish', 'potato', 'strawberry'];
```

- [ ] **Step 2: Update `tests/data/crops.test.ts`**

Replace the entire file:

```ts
import { describe, it, expect } from 'vitest';
import { CROPS, CROP_TYPES } from '../../src/data/crops';

describe('crops', () => {
  it('defines exactly 3 crop types', () => {
    expect(CROP_TYPES).toHaveLength(3);
    expect(CROP_TYPES).toContain('radish');
    expect(CROP_TYPES).toContain('potato');
    expect(CROP_TYPES).toContain('strawberry');
  });

  it('radish costs 1g and sells for 3g in 6s', () => {
    expect(CROPS.radish.cost).toBe(1);
    expect(CROPS.radish.sellPrice).toBe(3);
    expect(CROPS.radish.growTime).toBe(6000);
    expect(CROPS.radish.spriteRow).toBe(0);
  });

  it('potato costs 2g and sells for 5g in 10s', () => {
    expect(CROPS.potato.cost).toBe(2);
    expect(CROPS.potato.sellPrice).toBe(5);
    expect(CROPS.potato.growTime).toBe(10000);
    expect(CROPS.potato.spriteRow).toBe(1);
  });

  it('strawberry costs 3g and sells for 8g in 15s', () => {
    expect(CROPS.strawberry.cost).toBe(3);
    expect(CROPS.strawberry.sellPrice).toBe(8);
    expect(CROPS.strawberry.growTime).toBe(15000);
    expect(CROPS.strawberry.spriteRow).toBe(2);
  });

  it('all crops have positive sell profit margin', () => {
    for (const key of CROP_TYPES) {
      expect(CROPS[key].sellPrice).toBeGreaterThan(CROPS[key].cost);
    }
  });
});
```

- [ ] **Step 3: Update `tests/systems/Economy.test.ts`**

Replace `'carrot'` → `'radish'`, `'tomato'` → `'potato'`, `'corn'` → `'strawberry'` throughout. Replace the entire file:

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
    e.selectCrop('radish');
    expect(e.selectedCrop).toBe('radish');
    expect(e.gold).toBe(10);
  });

  it('plant deducts crop cost from gold and returns true', () => {
    const e = new Economy(10);
    const ok = e.plant('radish');  // costs 1g
    expect(ok).toBe(true);
    expect(e.gold).toBe(9);
  });

  it('plant returns false and does not deduct if insufficient gold', () => {
    const e = new Economy(0);
    const ok = e.plant('radish');
    expect(ok).toBe(false);
    expect(e.gold).toBe(0);
  });

  it('canAfford returns true when gold >= cost', () => {
    const e = new Economy(3);
    expect(e.canAfford('radish')).toBe(true);      // costs 1
    expect(e.canAfford('strawberry')).toBe(true);  // costs 3
  });

  it('canAfford returns false when gold < cost', () => {
    const e = new Economy(2);
    expect(e.canAfford('strawberry')).toBe(false);  // costs 3
  });

  it('sell adds sell price to gold', () => {
    const e = new Economy(0);
    e.sell('radish');  // sells for 3g
    expect(e.gold).toBe(3);
  });
});
```

- [ ] **Step 4: Update `tests/systems/FarmGrid.test.ts`**

Replace `'carrot'` → `'radish'`, `'tomato'` → `'potato'`, `'corn'` → `'strawberry'`. Replace the entire file:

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
    const { tile: next, action } = interactTile(tile, 'radish');
    expect(next.status).toBe('planted');
    expect(next.cropType).toBe('radish');
    expect(action).toBe('planted');
  });

  it('tilled + no seed → no_seed, tile unchanged', () => {
    const tile: TileState = { status: 'tilled', cropType: null };
    const { tile: next, action } = interactTile(tile, null);
    expect(action).toBe('no_seed');
    expect(next.status).toBe('tilled');
  });

  it('planted → watered, cropType preserved', () => {
    const tile: TileState = { status: 'planted', cropType: 'potato' };
    const { tile: next, action } = interactTile(tile, null);
    expect(next.status).toBe('watered');
    expect(next.cropType).toBe('potato');
    expect(action).toBe('watered');
  });

  it('watered → no action (timer running)', () => {
    const tile: TileState = { status: 'watered', cropType: 'strawberry' };
    const { action } = interactTile(tile, null);
    expect(action).toBe('none');
  });

  it('ready → harvested, tile resets to empty, soldCropType returned', () => {
    const tile: TileState = { status: 'ready', cropType: 'strawberry' };
    const { tile: next, action, soldCropType } = interactTile(tile, null);
    expect(action).toBe('harvested');
    expect(soldCropType).toBe('strawberry');
    expect(next.status).toBe('empty');
    expect(next.cropType).toBeNull();
  });
});
```

- [ ] **Step 5: Update `tests/systems/CropManager.test.ts`**

Replace `'carrot'` → `'radish'`, `'tomato'` → `'potato'`, `'corn'` → `'strawberry'`. Replace the entire file:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CropManager } from '../../src/systems/CropManager';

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
    mgr.startTimer(2, 3, 'radish');
    expect(mgr.isGrowing(2, 3)).toBe(true);
  });

  it('reports tile not growing before startTimer', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('calls onReady with correct col/row when timer fires', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady);
    mgr.startTimer(1, 4, 'potato');
    capturedCallback!();
    expect(onReady).toHaveBeenCalledWith(1, 4);
  });

  it('tile no longer growing after timer fires', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'strawberry');
    capturedCallback!();
    expect(mgr.isGrowing(0, 0)).toBe(false);
  });

  it('cancelTimer removes timer and tile no longer growing', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(1, 1, 'radish');
    mgr.cancelTimer(1, 1);
    expect(mgr.isGrowing(1, 1)).toBe(false);
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
  });

  it('startTimer on already-growing tile cancels old timer first', () => {
    const mgr = new CropManager(mockScene, vi.fn());
    mgr.startTimer(0, 0, 'radish');
    mgr.startTimer(0, 0, 'potato');
    expect(mockTimer.remove).toHaveBeenCalledTimes(1);
    expect(mgr.isGrowing(0, 0)).toBe(true);
  });
});
```

- [ ] **Step 6: Run tests — confirm 25 pass**

```bash
npm test
```

Expected: `Tests  25 passed (25)`

- [ ] **Step 7: Commit**

```bash
git add src/data/crops.ts tests/data/crops.test.ts tests/systems/Economy.test.ts tests/systems/FarmGrid.test.ts tests/systems/CropManager.test.ts
git commit -m "refactor: rename crops to radish/potato/strawberry with spriteRow"
```

---

## Task 2: Load New Assets in PreloadScene

**Files:**
- Modify: `src/scenes/PreloadScene.ts`

- [ ] **Step 1: Update PreloadScene.ts — add 6 spritesheet loads**

Replace the `preload()` method body with:

```ts
preload(): void {
  const { width, height } = this.scale;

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
    frameWidth: 32, frameHeight: 32,
  });
  this.load.spritesheet('tileset_grass', 'assets/Tilesets/tileset_grass.png', {
    frameWidth: 16, frameHeight: 16,
  });
  this.load.spritesheet('tileset_tiled_watered', 'assets/Tilesets/tileset_tiled_watered.png', {
    frameWidth: 16, frameHeight: 16,
  });
  this.load.spritesheet('spring-crops', 'assets/Crops/spring-crops.png', {
    frameWidth: 16, frameHeight: 16,
  });
  this.load.spritesheet('baby-chicken', 'assets/Animals/baby-chicken-sheet.png', {
    frameWidth: 16, frameHeight: 16,
  });
  this.load.spritesheet('chicken', 'assets/Animals/chicken-sheet.png', {
    frameWidth: 16, frameHeight: 16,
  });
  this.load.spritesheet('cow', 'assets/Animals/cow-sheet.png', {
    frameWidth: 16, frameHeight: 16,
  });
}
```

- [ ] **Step 2: Run tests — confirm still 25 pass**

```bash
npm test
```

- [ ] **Step 3: Commit**

```bash
git add src/scenes/PreloadScene.ts
git commit -m "feat: load tileset, crop, and animal spritesheets in PreloadScene"
```

---

## Task 3: Upgrade FarmGrid to Sprite-Based Rendering

**Files:**
- Modify: `src/systems/FarmGrid.ts`

Replace the entire file. The pure logic (interactTile, types, constants) is unchanged. Only the class rendering changes from Graphics to Image sprite pools.

- [ ] **Step 1: Write the full updated FarmGrid.ts**

```ts
import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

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

// ─── Tileset frame indices (verify visually in browser, adjust if wrong) ──────

const GRASS_FRAME = 5;    // tileset_grass row 0, col 5 — interior grass
const TILLED_FRAME = 17;  // tileset_tiled_watered row 1, col 5 — interior tilled
const WATERED_FRAME = 77; // tileset_tiled_watered row 6, col 5 — interior watered

// Growth stage columns in spring-crops.png
const STAGE_PLANTED = 0;  // seed
const STAGE_WATERED = 1;  // sprout
const STAGE_READY   = 3;  // full grown

// ─── FarmGrid class ───────────────────────────────────────────────────────────

export class FarmGrid {
  private tiles: TileState[][];
  private tileImages: Phaser.GameObjects.Image[][];
  private cropImages: Phaser.GameObjects.Image[][];

  constructor(scene: Phaser.Scene) {
    this.tiles = Array.from({ length: GRID_ROWS }, () =>
      Array.from({ length: GRID_COLS }, (): TileState => ({ status: 'empty', cropType: null }))
    );

    // Tile background sprites
    this.tileImages = Array.from({ length: GRID_ROWS }, (_, row) =>
      Array.from({ length: GRID_COLS }, (_, col) => {
        const x = GRID_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
        const y = GRID_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
        return scene.add.image(x, y, 'tileset_grass', GRASS_FRAME)
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setDepth(1);
      })
    );

    // Crop overlay sprites (hidden by default)
    this.cropImages = Array.from({ length: GRID_ROWS }, (_, row) =>
      Array.from({ length: GRID_COLS }, (_, col) => {
        const x = GRID_OFFSET_X + col * TILE_SIZE + TILE_SIZE / 2;
        const y = GRID_OFFSET_Y + row * TILE_SIZE + TILE_SIZE / 2;
        return scene.add.image(x, y, 'spring-crops', 0)
          .setDisplaySize(TILE_SIZE, TILE_SIZE)
          .setDepth(2)
          .setVisible(false);
      })
    );
  }

  getTileAt(col: number, row: number): TileState | null {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return this.tiles[row][col];
  }

  setTileAt(col: number, row: number, tile: TileState): void {
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return;
    this.tiles[row][col] = tile;
    this.updateTileSprites(col, row, tile);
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

  private updateTileSprites(col: number, row: number, tile: TileState): void {
    const tileImg = this.tileImages[row][col];
    const cropImg = this.cropImages[row][col];

    // Background tile texture
    if (tile.status === 'empty') {
      tileImg.setTexture('tileset_grass', GRASS_FRAME);
    } else {
      const frame = (tile.status === 'watered' || tile.status === 'ready')
        ? WATERED_FRAME
        : TILLED_FRAME;
      tileImg.setTexture('tileset_tiled_watered', frame);
    }

    // Crop sprite
    const hasCrop = tile.cropType !== null
      && tile.status !== 'empty'
      && tile.status !== 'tilled';

    if (hasCrop && tile.cropType) {
      const spriteRow = CROPS[tile.cropType].spriteRow;
      const stage = tile.status === 'ready'
        ? STAGE_READY
        : tile.status === 'watered'
          ? STAGE_WATERED
          : STAGE_PLANTED;
      cropImg
        .setFrame(spriteRow * 8 + stage)
        .setVisible(true)
        .setTint(tile.status === 'ready' ? 0xFFFFAA : 0xFFFFFF);
    } else {
      cropImg.setVisible(false).clearTint();
    }
  }
}
```

- [ ] **Step 2: Run tests — confirm still 25 pass**

```bash
npm test
```

The pure `interactTile` function is unchanged, so all 6 FarmGrid tests pass. The class rendering changed but is not unit-tested.

- [ ] **Step 3: Start dev server and verify farm tiles render correctly**

```bash
npm run dev
```

Open `http://localhost:5173`. Start a game. Expected:
- Farm grid shows green grass tiles (all empty)
- Press E on a tile: turns to orange-brown soil (tilled)
- Buy a seed (B), plant (E on tilled): crop seed sprite appears on soil
- Water (E on planted): tile darkens, sprout sprite appears
- Wait for crop ready: gold-tinted full crop sprite

If tile frames look wrong (wrong tile showing), adjust `GRASS_FRAME`, `TILLED_FRAME`, `WATERED_FRAME` constants at the top of `FarmGrid.ts` until they look right.

If crop sprite frames look wrong (wrong crop or growth stage), adjust `STAGE_PLANTED/WATERED/READY` and the formula `spriteRow * 8 + stage`.

- [ ] **Step 4: Commit**

```bash
git add src/systems/FarmGrid.ts
git commit -m "feat: replace FarmGrid Graphics with sprite tiles and crop sprites"
```

---

## Task 4: Add Action Animations to Player

**Files:**
- Modify: `src/systems/Player.ts`

The Player gains 8 new animation definitions (watering-up/down/left/right, action-up/down/left/right) plus `isAnimating` state and a `playAction()` method. During an action animation, `update()` does nothing so movement is locked.

- [ ] **Step 1: Update Player.ts**

Replace the entire file:

```ts
import Phaser from 'phaser';

export type Facing = 'up' | 'down' | 'left' | 'right';

const SPEED = 80;
const COLS = 7;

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
  private _isAnimating = false;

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
  get isAnimating(): boolean { return this._isAnimating; }

  playAction(animKey: string, onComplete: () => void): void {
    this._isAnimating = true;
    this.sprite.setVelocity(0, 0);
    this.sprite
      .play(animKey, true)
      .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        this._isAnimating = false;
        onComplete();
        this.sprite.play(`idle-${this._facing}`, true);
      });
  }

  private createAnims(scene: Phaser.Scene): void {
    // character.png rows (0-indexed). 1-indexed per asset spec:
    // rows 1–8: idle + walk (4 dirs). rows 10–17: watering + action (4 dirs each).
    const defs: Array<[string, number, number, number, number]> = [
      // Movement animations
      ['idle-down',  0, 0, 3, -1],
      ['walk-down',  1, 0, 6, -1],
      ['idle-up',    2, 0, 3, -1],
      ['walk-up',    3, 0, 6, -1],
      ['idle-right', 4, 0, 3, -1],
      ['walk-right', 5, 0, 6, -1],
      ['idle-left',  6, 0, 3, -1],
      ['walk-left',  7, 0, 6, -1],
      // Watering animations (row 10=up,11=down,12=right,13=left → 0-idx 9,10,11,12)
      ['water-up',    9,  0, 6, 0],
      ['water-down',  10, 0, 6, 0],
      ['water-right', 11, 0, 6, 0],
      ['water-left',  12, 0, 6, 0],
      // Action animations — till, plant, harvest (row 14=down,15=right,16=left,17=up → 0-idx 13,14,15,16)
      ['action-down',  13, 0, 6, 0],
      ['action-right', 14, 0, 6, 0],
      ['action-left',  15, 0, 6, 0],
      ['action-up',    16, 0, 6, 0],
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
    if (this._isAnimating) return;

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

- [ ] **Step 2: Run tests — confirm still 25 pass**

```bash
npm test
```

- [ ] **Step 3: Commit**

```bash
git add src/systems/Player.ts
git commit -m "feat: add watering and action animations to Player with animation lock"
```

---

## Task 5: Create Animals System

**Files:**
- Create: `src/systems/Animals.ts`

Decorative wandering NPCs. No gameplay interaction. Each animal alternates between idle (stand still) and walking (move in a random direction). Animals bounce off their designated area boundaries.

Animal placement areas (stay outside farm grid: x=[128,512], y=[96,384]):
- Left zone: x=[20,120], y=[80,460]
- Right zone: x=[520,620], y=[80,460]
- Below zone: x=[140,500], y=[390,460]

- [ ] **Step 1: Create `src/systems/Animals.ts`**

```ts
import Phaser from 'phaser';

interface AnimalData {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  stateTimer: number;
  state: 'idle' | 'walking';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const ANIMAL_SPEED = 30;

const ANIMAL_DEFS: Array<{
  key: string; x: number; y: number;
  minX: number; maxX: number; minY: number; maxY: number;
}> = [
  { key: 'baby-chicken', x: 70,  y: 200, minX: 20,  maxX: 120, minY: 80,  maxY: 380 },
  { key: 'baby-chicken', x: 580, y: 300, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
  { key: 'chicken',      x: 60,  y: 350, minX: 20,  maxX: 120, minY: 80,  maxY: 380 },
  { key: 'chicken',      x: 590, y: 150, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
  { key: 'cow',          x: 575, y: 240, minX: 520, maxX: 630, minY: 80,  maxY: 380 },
];

export class Animals {
  private animals: AnimalData[] = [];

  constructor(scene: Phaser.Scene) {
    this.createAnims(scene);

    for (const def of ANIMAL_DEFS) {
      const sprite = scene.add.sprite(def.x, def.y, def.key, 0)
        .setDisplaySize(48, 48)
        .setDepth(4);

      sprite.play(`${def.key}-idle`, true);

      this.animals.push({
        sprite,
        vx: 0, vy: 0,
        stateTimer: Phaser.Math.Between(1000, 3000),
        state: 'idle',
        minX: def.minX, maxX: def.maxX,
        minY: def.minY, maxY: def.maxY,
      });
    }
  }

  update(delta: number): void {
    for (const animal of this.animals) {
      animal.stateTimer -= delta;

      if (animal.state === 'walking') {
        animal.sprite.x += animal.vx * delta / 1000;
        animal.sprite.y += animal.vy * delta / 1000;

        // Bounce off area bounds
        if (animal.sprite.x < animal.minX || animal.sprite.x > animal.maxX) {
          animal.vx *= -1;
          animal.sprite.x = Phaser.Math.Clamp(animal.sprite.x, animal.minX, animal.maxX);
        }
        if (animal.sprite.y < animal.minY || animal.sprite.y > animal.maxY) {
          animal.vy *= -1;
          animal.sprite.y = Phaser.Math.Clamp(animal.sprite.y, animal.minY, animal.maxY);
        }
      }

      if (animal.stateTimer <= 0) {
        if (animal.state === 'idle') {
          // Switch to walking in a random direction
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          animal.vx = Math.cos(angle) * ANIMAL_SPEED;
          animal.vy = Math.sin(angle) * ANIMAL_SPEED;
          animal.state = 'walking';
          animal.stateTimer = Phaser.Math.Between(1000, 2500);
          animal.sprite.play(`${animal.sprite.texture.key}-walk`, true);
        } else {
          // Switch to idle
          animal.vx = 0;
          animal.vy = 0;
          animal.state = 'idle';
          animal.stateTimer = Phaser.Math.Between(500, 2000);
          animal.sprite.play(`${animal.sprite.texture.key}-idle`, true);
        }
      }
    }
  }

  private createAnims(scene: Phaser.Scene): void {
    // All animals: 16×16 spritesheet
    // baby-chicken: 64×96  → 4 cols × 6 rows. Row 0: idle (frames 0–3), Row 2: walk (frames 8–11)
    // chicken:      64×160 → 4 cols × 10 rows. Row 0: idle (frames 0–3), Row 2: walk (frames 8–11)
    // cow:          128×288 → 8 cols × 18 rows. Row 0: idle (frames 0–3), Row 1: walk (frames 8–11)
    // Verify these frame ranges in browser. If wrong, adjust start/end below.
    const defs: Array<[string, string, number, number]> = [
      ['baby-chicken-idle', 'baby-chicken', 0,  3],
      ['baby-chicken-walk', 'baby-chicken', 8,  11],
      ['chicken-idle',      'chicken',      0,  3],
      ['chicken-walk',      'chicken',      8,  11],
      ['cow-idle',          'cow',          0,  3],
      ['cow-walk',          'cow',          8,  11],
    ];

    for (const [key, texture, start, end] of defs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers(texture, { start, end }),
        frameRate: 6,
        repeat: -1,
      });
    }
  }
}
```

- [ ] **Step 2: Run tests — confirm still 25 pass**

```bash
npm test
```

- [ ] **Step 3: Commit**

```bash
git add src/systems/Animals.ts
git commit -m "feat: add decorative wandering Animals system"
```

---

## Task 6: Wire Everything in GameScene

**Files:**
- Modify: `src/scenes/GameScene.ts`

Changes:
1. Replace solid rectangle background with grass TileSprite
2. Add decoration sprites (trees, flowers, mushrooms from tileset_grass)
3. Instantiate Animals and call `animals.update()` in `update()`
4. Refactor `handleInteract()` to play action animation before applying tile change
5. Block E key during animation (`!this.player.isAnimating`)

- [ ] **Step 1: Update GameScene.ts**

Replace the entire file:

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
import { Animals } from '../systems/Animals';
import { HUD } from '../ui/HUD';
import { ShopOverlay } from '../ui/ShopOverlay';
import { CropType } from '../data/crops';

// Grass background frame from tileset_grass.png (verify visually, adjust if wrong)
const GRASS_BG_FRAME = 5;

// Decoration sprite frames from tileset_grass.png rows 12–15
// Adjust these if the wrong sprites appear in the browser
const DECO_FRAMES = [144, 145, 146, 157, 158, 168, 169, 180, 181, 183];

const DECO_POSITIONS = [
  { x: 55,  y: 50  },
  { x: 90,  y: 190 },
  { x: 50,  y: 360 },
  { x: 555, y: 70  },
  { x: 590, y: 420 },
  { x: 180, y: 35  },
  { x: 350, y: 440 },
  { x: 480, y: 50  },
];

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private farmGrid!: FarmGrid;
  private cropManager!: CropManager;
  private economy!: Economy;
  private animals!: Animals;
  private hud!: HUD;
  private shop: ShopOverlay | null = null;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyB!: Phaser.Input.Keyboard.Key;
  private keyG!: Phaser.Input.Keyboard.Key;

  constructor() { super('GameScene'); }

  create(): void {
    const { width, height } = this.scale;

    // Grass TileSprite background — tiles a 16×16 frame across the canvas at 3× scale (48px per tile)
    this.add.tileSprite(0, 0, width, height, 'tileset_grass', GRASS_BG_FRAME)
      .setOrigin(0, 0)
      .setTileScale(3, 3)
      .setDepth(0);

    // Scatter decoration sprites in grass area (outside farm bounds)
    DECO_POSITIONS.forEach((pos, i) => {
      const frame = DECO_FRAMES[i % DECO_FRAMES.length];
      this.add.image(pos.x, pos.y, 'tileset_grass', frame)
        .setDisplaySize(48, 48)
        .setDepth(3);
    });

    this.economy = new Economy(10);
    this.farmGrid = new FarmGrid(this);

    this.cropManager = new CropManager(this, (col, row) => {
      const tile = this.farmGrid.getTileAt(col, row);
      if (tile) {
        this.farmGrid.setTileAt(col, row, { ...tile, status: 'ready' });
        this.updateHint();
      }
    });

    const playerStartX = GRID_OFFSET_X + (GRID_COLS * TILE_SIZE) / 2;
    const playerStartY = GRID_OFFSET_Y - TILE_SIZE;
    this.player = new Player(this, playerStartX, playerStartY);

    this.animals = new Animals(this);

    this.hud = new HUD(this);
    this.hud.updateGold(this.economy.gold);
    this.hud.updateSeed(this.economy.selectedCrop);

    const kb = this.input.keyboard!;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyB = kb.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);

    this.physics.world.setBounds(0, 0, width, height);
  }

  update(_time: number, delta: number): void {
    if (this.shop) {
      this.shop.update();
      return;
    }

    this.player.update();
    this.animals.update(delta);
    this.updateHint();

    // Block interaction while player action animation is playing
    if (Phaser.Input.Keyboard.JustDown(this.keyE) && !this.player.isAnimating) {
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

    const selectedCrop = this.economy.selectedCrop;

    // Immediate no-ops (no animation)
    if (tile.status === 'watered') return;
    if (tile.status === 'tilled' && !selectedCrop) {
      this.hud.updateHint('No seed — press B to shop');
      return;
    }
    if (tile.status === 'tilled' && selectedCrop && !this.economy.canAfford(selectedCrop)) {
      this.hud.updateHint("Can't afford seed!");
      return;
    }

    // Watering uses water-{facing} animation; all other actions use action-{facing}
    const animKey = tile.status === 'planted'
      ? `water-${this.player.facing}`
      : `action-${this.player.facing}`;

    this.player.playAction(animKey, () => {
      this.applyInteract(pos.col, pos.row, selectedCrop);
    });
  }

  private applyInteract(col: number, row: number, selectedCrop: CropType | null): void {
    const tile = this.farmGrid.getTileAt(col, row);
    if (!tile) return;

    const { tile: next, action, soldCropType } = interactTile(tile, selectedCrop);
    this.farmGrid.setTileAt(col, row, next);

    if (action === 'planted' && next.cropType) {
      this.economy.plant(next.cropType);
      this.hud.updateGold(this.economy.gold);
    }
    if (action === 'watered' && next.cropType) {
      this.cropManager.startTimer(col, row, next.cropType);
    }
    if (action === 'harvested' && soldCropType) {
      this.economy.sell(soldCropType);
      this.hud.updateGold(this.economy.gold);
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

- [ ] **Step 2: Run tests — confirm still 25 pass**

```bash
npm test
```

- [ ] **Step 3: Start dev server and verify integration**

```bash
npm run dev
```

Open `http://localhost:5173`. Verify the golden path:

- [ ] Title screen renders → press ENTER → GameScene loads
- [ ] Grass tile background visible (not solid rectangle). If wrong tile shows, adjust `GRASS_BG_FRAME` constant
- [ ] 8 decoration sprites scattered in grass area. If wrong sprites show, adjust `DECO_FRAMES` array
- [ ] Farm grid visible with green grass tiles (empty state)
- [ ] Player moves WASD/arrows
- [ ] Press E facing a tile: action animation plays, THEN tile becomes tilled (orange soil)
- [ ] Buy seed (B → shop → arrow keys → ENTER), then E on tilled: plant action plays, seed sprite appears
- [ ] E on planted tile: watering animation plays, tile darkens, sprout appears
- [ ] After grow time: tile shows ready (gold-tint crop sprite)
- [ ] E on ready: harvest action plays, tile resets to grass, gold increases in HUD
- [ ] Animals wander in left/right zones. If idle/walk frames look wrong, adjust `start`/`end` in `Animals.createAnims()`
- [ ] G key → GameOverScene → ENTER → MenuScene

- [ ] **Step 4: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: wire action animations, grass background, animals, decorations in GameScene"
```

---

## Post-Plan Notes

**Frame index tuning** is expected and normal — all `FRAME_X` constants are estimates from visual inspection. Adjust them after seeing the game in browser. Changes are isolated to constant declarations at the top of each file.

**Animal animation frames** (`start`/`end` in `Animals.createAnims()`) may need adjustment if the spritesheets use a different row layout. The current estimates (idle: frames 0–3, walk: frames 8–11) are for 4-column sheets with one animation per row.

**Out of scope for this patch:**
- Autotiling (edge/corner variants for soil tiles)
- Crop harvest particle effects
- Animal interactions (petting with row 9 of character.png)
- Path tiles around farm border

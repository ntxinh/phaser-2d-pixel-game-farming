# Persistence, Crop Wilt, and Animal Petting — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add save/load persistence (auto + manual), crop wilt on neglect, and animal petting with daily egg/milk rewards.

**Architecture:** Each feature extends its natural home system (`Economy`, `FarmGrid`, `CropManager`, `Animals`, `HUD`) plus a new pure `SaveManager` class. `GameScene` wires callbacks and coordinates save/restore; `MenuScene` gains a Continue button. All pure logic is TDD-tested; Phaser-dependent UI is manually verified in browser.

**Tech Stack:** Phaser 3.88, TypeScript, Vite, Vitest (node environment — no Phaser in tests)

---

## File Map

| File | Change |
|---|---|
| `src/systems/Economy.ts` | Add `addGold(n)`, `restore(gold, selectedCrop)` |
| `src/systems/FarmGrid.ts` | Add `'wilted'` to `TileStatus`; wilt visual in `updateTileSprites`; `interactTile` wilt case |
| `src/systems/TimeManager.ts` | Make `elapsed` public; add `restore()` method |
| `src/systems/CropManager.ts` | Add `onWilt` callback; wilt timer methods; `restoreTimer`; `restoreWiltTimer`; `getWiltEntries`; export `WiltEntry`; import `DAY_DURATION_MS` from TimeManager |
| `src/systems/TimeManager.ts` | Export `DAY_DURATION_MS` constant |
| `src/systems/SaveManager.ts` | **New** — pure class, injectable storage, JSON + localStorage |
| `src/systems/Animals.ts` | Export `findNearestAnimal` pure helper; add pet cooldowns, `getAnimalAt`, `pet`, `getAnimalSprite`, `getPetCooldowns`, `resetPetCooldowns`, `restorePetCooldowns` |
| `src/ui/HUD.ts` | Store `scene` ref; add `showReward(x, y, label)`, `showSaved()` |
| `src/systems/AudioManager.ts` | Add `playPet()` |
| `src/scenes/PreloadScene.ts` | Load `sfx-pet.ogg` |
| `src/scenes/MenuScene.ts` | Check `SaveManager.load()` on create; show Continue + New Game buttons |
| `src/scenes/GameScene.ts` | `onWilt` callback; wilt timer on plant; day-changed wilt scan + pet reset + auto-save; E-key pet priority; S-key manual save; `restoreFromSave()`; `buildSaveData()`; `Economy.restore()`; `TimeManager.restore()` |
| `tests/systems/Economy.test.ts` | Add `addGold` + `restore` tests |
| `tests/systems/FarmGrid.test.ts` | Add `interactTile` wilted case test |
| `tests/systems/CropManager.test.ts` | Add wilt timer + restore tests |
| `tests/systems/SaveManager.test.ts` | **New** — full round-trip test with mock storage |
| `tests/systems/Animals.test.ts` | **New** — `findNearestAnimal` unit tests |

---

## Task 1: Economy — addGold and restore

**Files:**
- Modify: `src/systems/Economy.ts`
- Test: `tests/systems/Economy.test.ts`

- [ ] **Step 1: Write failing tests**

Add to `tests/systems/Economy.test.ts`:

```typescript
it('addGold increases gold by given amount', () => {
  const e = new Economy(10);
  e.addGold(5);
  expect(e.gold).toBe(15);
});

it('addGold with 0 leaves gold unchanged', () => {
  const e = new Economy(10);
  e.addGold(0);
  expect(e.gold).toBe(10);
});

it('restore sets gold and selectedCrop directly', () => {
  const e = new Economy(0);
  e.restore(42, 'radish');
  expect(e.gold).toBe(42);
  expect(e.selectedCrop).toBe('radish');
});

it('restore with null selectedCrop clears it', () => {
  const e = new Economy(10);
  e.selectCrop('potato');
  e.restore(5, null);
  expect(e.selectedCrop).toBeNull();
  expect(e.gold).toBe(5);
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/systems/Economy.test.ts
```

Expected: FAIL — `addGold is not a function` and `restore is not a function`

- [ ] **Step 3: Implement addGold and restore in Economy**

Add these two methods to `src/systems/Economy.ts`, after `setSellMultiplier`:

```typescript
addGold(n: number): void {
  this._gold += n;
}

restore(gold: number, selectedCrop: CropType | null): void {
  this._gold = gold;
  this._selectedCrop = selectedCrop;
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run tests/systems/Economy.test.ts
```

Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/Economy.ts tests/systems/Economy.test.ts
git commit -m "feat: add Economy.addGold and Economy.restore for pet rewards and save/load"
```

---

## Task 2: FarmGrid — wilted tile state

**Files:**
- Modify: `src/systems/FarmGrid.ts`
- Test: `tests/systems/FarmGrid.test.ts`

- [ ] **Step 1: Write failing test**

Add to `tests/systems/FarmGrid.test.ts`:

```typescript
it('wilted → tilled when interacted, cropType cleared', () => {
  const tile: TileState = { status: 'wilted', cropType: 'radish' };
  const { tile: next, action } = interactTile(tile, null);
  expect(next.status).toBe('tilled');
  expect(next.cropType).toBeNull();
  expect(action).toBe('tilled');
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
npx vitest run tests/systems/FarmGrid.test.ts
```

Expected: FAIL — TypeScript error: `'wilted'` not assignable to `TileStatus`

- [ ] **Step 3: Add 'wilted' to TileStatus and update interactTile**

In `src/systems/FarmGrid.ts`, change line:

```typescript
export type TileStatus = 'empty' | 'tilled' | 'planted' | 'watered' | 'ready';
```

to:

```typescript
export type TileStatus = 'empty' | 'tilled' | 'planted' | 'watered' | 'ready' | 'wilted';
```

In `interactTile`, add a case before `default`:

```typescript
case 'wilted':
  return { tile: { status: 'tilled', cropType: null }, action: 'tilled' };
```

- [ ] **Step 4: Run test to confirm it passes**

```bash
npx vitest run tests/systems/FarmGrid.test.ts
```

Expected: all PASS

- [ ] **Step 5: Add wilted visual handling to updateTileSprites**

In `src/systems/FarmGrid.ts`, replace the entire `private updateTileSprites` method with:

```typescript
private updateTileSprites(col: number, row: number, tile: TileState): void {
  const tileImg = this.tileImages[row][col];
  const cropImg = this.cropImages[row][col];

  if (tile.status === 'wilted') {
    tileImg.setTexture('tileset_tiled_watered', TILLED_FRAME);
    if (tile.cropType) {
      const cfg = CROPS[tile.cropType];
      cropImg
        .setFrame(cfg.spriteRow * SHEET_COLS + STAGE_PLANTED)
        .setVisible(true)
        .setTint(0x666666);
    } else {
      cropImg.setVisible(false).clearTint();
    }
    return;
  }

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
    const cfg = CROPS[tile.cropType];
    const stage = tile.status === 'ready'
      ? cfg.readyStage
      : tile.status === 'watered'
        ? cfg.startStage
        : STAGE_PLANTED;
    cropImg
      .setFrame(cfg.spriteRow * SHEET_COLS + stage)
      .setVisible(true)
      .setTint(tile.status === 'ready' ? 0xFFFFAA : 0xFFFFFF);
  } else {
    cropImg.setVisible(false).clearTint();
  }
}
```

- [ ] **Step 6: Run full test suite**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 7: Commit**

```bash
git add src/systems/FarmGrid.ts tests/systems/FarmGrid.test.ts
git commit -m "feat: add wilted tile state to FarmGrid with grey-tinted crop visual"
```

---

## Task 3: TimeManager — expose elapsed and add restore

**Files:**
- Modify: `src/systems/TimeManager.ts`
- Test: `tests/systems/TimeManager.test.ts`

- [ ] **Step 1: Export DAY_DURATION_MS and expose elapsed; add restore()**

In `src/systems/TimeManager.ts`:

1. Change `const DAY_DURATION_MS = 300_000;` to `export const DAY_DURATION_MS = 300_000;`

2. Change `private elapsed = 0;` to `elapsed = 0;` (make public)

3. Add `restore()` method after the `update()` method:

```typescript
restore(state: { day: number; season: Season; phase: DayPhase; elapsed: number; totalDays: number }): void {
  this.day = state.day;
  this.season = state.season;
  this.phase = state.phase;
  this.elapsed = state.elapsed;
  this.totalDays = state.totalDays;
}
```

- [ ] **Step 2: Run tests to confirm nothing broke**

```bash
npx vitest run tests/systems/TimeManager.test.ts
```

Expected: all PASS (no tests call `elapsed` directly so nothing breaks)

- [ ] **Step 3: Commit**

```bash
git add src/systems/TimeManager.ts
git commit -m "feat: export DAY_DURATION_MS, expose elapsed, add TimeManager.restore for save/load"
```

---

## Task 4: CropManager — wilt timers and restore methods

**Files:**
- Modify: `src/systems/CropManager.ts`
- Test: `tests/systems/CropManager.test.ts`

- [ ] **Step 1: Write failing tests**

Add to `tests/systems/CropManager.test.ts` (keep all existing tests, add these new ones):

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CropManager } from '../../src/systems/CropManager';

// NOTE: existing mockScene and events[] setup already present at top of file.
// The new tests below assume onWilt is passed as 4th constructor arg.

describe('CropManager wilt timers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    events = [];
  });

  it('startWiltTimer registers a timer with DAY_DURATION_MS delay', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(1, 2);
    const wiltEvt = events.find(e => e.delay === 300_000);
    expect(wiltEvt).toBeDefined();
  });

  it('startWiltTimer callback calls onWilt with col and row', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.startWiltTimer(1, 2);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    wiltEvt.callback();
    expect(onWilt).toHaveBeenCalledWith(1, 2);
  });

  it('cancelWiltTimer removes the timer and prevents onWilt', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.startWiltTimer(0, 0);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    mgr.cancelWiltTimer(0, 0);
    expect(wiltEvt.timer.remove).toHaveBeenCalled();
  });

  it('startTimer cancels existing wilt timer for that tile', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(0, 0);
    const wiltEvt = events.find(e => e.delay === 300_000)!;
    mgr.startTimer(0, 0, 'radish');
    expect(wiltEvt.timer.remove).toHaveBeenCalled();
  });

  it('getWiltEntries returns entry for each wilt timer', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), vi.fn());
    mgr.startWiltTimer(1, 2);
    mgr.startWiltTimer(3, 4);
    const entries = mgr.getWiltEntries();
    expect(entries).toHaveLength(2);
    expect(entries.map(e => `${e.col},${e.row}`)).toContain('1,2');
    expect(entries.map(e => `${e.col},${e.row}`)).toContain('3,4');
  });

  it('restoreTimer makes tile grow and fires onReady after remaining ms', () => {
    const onReady = vi.fn();
    const mgr = new CropManager(mockScene, onReady, vi.fn(), vi.fn());
    mgr.restoreTimer(2, 3, 'radish', 3000);
    expect(mgr.isGrowing(2, 3)).toBe(true);
    // radish totalIntervals=2 → events[0] intermediate, events[1] final
    const finalEvt = events[events.length - 1];
    expect(finalEvt.delay).toBe(3000);
    finalEvt.callback();
    expect(onReady).toHaveBeenCalledWith(2, 3);
  });

  it('restoreWiltTimer fires onWilt after remaining ms', () => {
    const onWilt = vi.fn();
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn(), onWilt);
    mgr.restoreWiltTimer(1, 1, 50000);
    const wiltEvt = events.find(e => e.delay === 50000)!;
    expect(wiltEvt).toBeDefined();
    wiltEvt.callback();
    expect(onWilt).toHaveBeenCalledWith(1, 1);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/systems/CropManager.test.ts
```

Expected: FAIL — `onWilt is not a function`, methods not defined

- [ ] **Step 3: Implement wilt timer support in CropManager**

Replace `src/systems/CropManager.ts` with:

```typescript
import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';
import { DAY_DURATION_MS } from './TimeManager';

export type CropReadyCallback = (col: number, row: number) => void;
export type CropStageCallback = (col: number, row: number, stage: number) => void;
export type CropWiltCallback = (col: number, row: number) => void;

export interface GrowingEntry {
  col: number;
  row: number;
  cropType: CropType;
  remaining: number;
}

export interface WiltEntry {
  col: number;
  row: number;
  remaining: number;
}

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent[]> = new Map();
  private cropTypes: Map<string, CropType> = new Map();
  private wiltTimers: Map<string, Phaser.Time.TimerEvent> = new Map();
  private onReady: CropReadyCallback;
  private onStageUpdate: CropStageCallback;
  private onWilt: CropWiltCallback;
  private growthMultiplier = 1;

  constructor(
    scene: Phaser.Scene,
    onReady: CropReadyCallback,
    onStageUpdate: CropStageCallback,
    onWilt: CropWiltCallback = () => {},
  ) {
    this.scene = scene;
    this.onReady = onReady;
    this.onStageUpdate = onStageUpdate;
    this.onWilt = onWilt;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  setGrowthMultiplier(n: number): void {
    this.growthMultiplier = n;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
    this.cancelWiltTimer(col, row);
    const k = this.key(col, row);
    const { startStage, readyStage, growTime } = CROPS[cropType];
    const scaledGrowTime = growTime * this.growthMultiplier;
    const totalIntervals = readyStage - startStage;
    const intervalDelay = scaledGrowTime / totalIntervals;
    const events: Phaser.Time.TimerEvent[] = [];

    for (let i = 1; i < totalIntervals; i++) {
      const stage = startStage + i;
      events.push(this.scene.time.addEvent({
        delay: intervalDelay * i,
        callback: () => { this.onStageUpdate(col, row, stage); },
      }));
    }

    events.push(this.scene.time.addEvent({
      delay: scaledGrowTime,
      callback: () => {
        this.timers.delete(k);
        this.cropTypes.delete(k);
        this.onReady(col, row);
      },
    }));

    this.timers.set(k, events);
    this.cropTypes.set(k, cropType);
  }

  restoreTimer(col: number, row: number, cropType: CropType, remaining: number): void {
    this.cancelTimer(col, row);
    const k = this.key(col, row);
    const { startStage, readyStage } = CROPS[cropType];
    const totalIntervals = readyStage - startStage;
    const intervalDelay = remaining / totalIntervals;
    const events: Phaser.Time.TimerEvent[] = [];

    for (let i = 1; i < totalIntervals; i++) {
      const stage = startStage + i;
      events.push(this.scene.time.addEvent({
        delay: intervalDelay * i,
        callback: () => { this.onStageUpdate(col, row, stage); },
      }));
    }

    events.push(this.scene.time.addEvent({
      delay: remaining,
      callback: () => {
        this.timers.delete(k);
        this.cropTypes.delete(k);
        this.onReady(col, row);
      },
    }));

    this.timers.set(k, events);
    this.cropTypes.set(k, cropType);
  }

  startWiltTimer(col: number, row: number): void {
    this.cancelWiltTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: DAY_DURATION_MS,
      callback: () => {
        this.wiltTimers.delete(k);
        this.onWilt(col, row);
      },
    });
    this.wiltTimers.set(k, timer);
  }

  restoreWiltTimer(col: number, row: number, remaining: number): void {
    this.cancelWiltTimer(col, row);
    const k = this.key(col, row);
    const timer = this.scene.time.addEvent({
      delay: remaining,
      callback: () => {
        this.wiltTimers.delete(k);
        this.onWilt(col, row);
      },
    });
    this.wiltTimers.set(k, timer);
  }

  cancelTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const events = this.timers.get(k);
    if (events) {
      events.forEach(e => e.remove());
      this.timers.delete(k);
      this.cropTypes.delete(k);
    }
  }

  cancelWiltTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const timer = this.wiltTimers.get(k);
    if (timer) {
      timer.remove();
      this.wiltTimers.delete(k);
    }
  }

  isGrowing(col: number, row: number): boolean {
    return this.timers.has(this.key(col, row));
  }

  getGrowingEntries(): GrowingEntry[] {
    return Array.from(this.timers.entries()).map(([k, evts]) => {
      const [col, row] = k.split(',').map(Number);
      return {
        col,
        row,
        cropType: this.cropTypes.get(k)!,
        remaining: evts[evts.length - 1].getRemaining(),
      };
    });
  }

  getWiltEntries(): WiltEntry[] {
    return Array.from(this.wiltTimers.entries()).map(([k, timer]) => {
      const [col, row] = k.split(',').map(Number);
      return { col, row, remaining: timer.getRemaining() };
    });
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run tests/systems/CropManager.test.ts
```

Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/CropManager.ts src/systems/TimeManager.ts tests/systems/CropManager.test.ts
git commit -m "feat: add CropManager wilt timers, restoreTimer, restoreWiltTimer for wilt + save/load"
```

---

## Task 5: SaveManager — pure save/load class

**Files:**
- Create: `src/systems/SaveManager.ts`
- Create: `tests/systems/SaveManager.test.ts`

- [ ] **Step 1: Write tests first**

Create `tests/systems/SaveManager.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { SaveManager, SaveData } from '../../src/systems/SaveManager';

function makeStorage() {
  const store: Record<string, string> = {};
  return {
    getItem:    (k: string) => store[k] ?? null,
    setItem:    (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  };
}

function makeSaveData(): SaveData {
  return {
    version: 1,
    economy: { gold: 42, selectedCrop: 'radish' },
    grid: [[{ status: 'tilled', cropType: null }, { status: 'wilted', cropType: 'potato' }]],
    crops: [{ col: 1, row: 2, cropType: 'potato', remaining: 3000 }],
    wiltEntries: [{ col: 0, row: 1, remaining: 15000 }],
    time: { day: 3, season: 'summer', phase: 'night', elapsed: 120000, totalDays: 10 },
    animalCooldowns: [true, false, true, false, false],
  };
}

describe('SaveManager', () => {
  let storage: ReturnType<typeof makeStorage>;
  let mgr: SaveManager;

  beforeEach(() => {
    storage = makeStorage();
    mgr = new SaveManager(storage);
  });

  it('load returns null when nothing saved', () => {
    expect(mgr.load()).toBeNull();
  });

  it('save then load returns equivalent data', () => {
    const data = makeSaveData();
    mgr.save(data);
    expect(mgr.load()).toEqual(data);
  });

  it('clear makes load return null', () => {
    mgr.save(makeSaveData());
    mgr.clear();
    expect(mgr.load()).toBeNull();
  });

  it('load returns null when stored JSON is malformed', () => {
    storage.setItem('farming-save-v1', 'not-valid-json{{{');
    expect(mgr.load()).toBeNull();
  });

  it('load returns null when version field does not equal 1', () => {
    storage.setItem('farming-save-v1', JSON.stringify({ version: 2, other: 'data' }));
    expect(mgr.load()).toBeNull();
  });

  it('multiple saves overwrite, load returns latest', () => {
    const first = makeSaveData();
    const second = { ...makeSaveData(), economy: { gold: 999, selectedCrop: null } } as SaveData;
    mgr.save(first);
    mgr.save(second);
    expect(mgr.load()?.economy.gold).toBe(999);
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/systems/SaveManager.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Create SaveManager**

Create `src/systems/SaveManager.ts`:

```typescript
import { TileState } from './FarmGrid';
import { GrowingEntry, WiltEntry } from './CropManager';
import { CropType } from '../data/crops';
import { Season, DayPhase } from './TimeManager';

export interface SaveData {
  version: 1;
  economy: { gold: number; selectedCrop: CropType | null };
  grid: TileState[][];
  crops: GrowingEntry[];
  wiltEntries: WiltEntry[];
  time: { day: number; season: Season; phase: DayPhase; elapsed: number; totalDays: number };
  animalCooldowns: boolean[];
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const SAVE_KEY = 'farming-save-v1';

export class SaveManager {
  constructor(private storage: StorageLike = localStorage) {}

  save(data: SaveData): void {
    this.storage.setItem(SAVE_KEY, JSON.stringify(data));
  }

  load(): SaveData | null {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as SaveData;
      if (data.version !== 1) return null;
      return data;
    } catch {
      return null;
    }
  }

  clear(): void {
    this.storage.removeItem(SAVE_KEY);
  }
}
```

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run tests/systems/SaveManager.test.ts
```

Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/SaveManager.ts tests/systems/SaveManager.test.ts
git commit -m "feat: add SaveManager with injectable storage for save/load persistence"
```

---

## Task 6: Animals — petting system

**Files:**
- Modify: `src/systems/Animals.ts`
- Create: `tests/systems/Animals.test.ts`

- [ ] **Step 1: Write failing tests for pure findNearestAnimal helper**

Create `tests/systems/Animals.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { findNearestAnimal } from '../../src/systems/Animals';

const positions = [
  { x: 100, y: 100 },  // index 0
  { x: 200, y: 200 },  // index 1
  { x: 110, y: 100 },  // index 2 — 10px from player at (100,100)
];

describe('findNearestAnimal', () => {
  it('returns index of nearest animal within radius', () => {
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(0);
  });

  it('returns null when no animal within radius', () => {
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 0, 0, cooldowns, 60)).toBeNull();
  });

  it('skips animals on cooldown', () => {
    // animal 0 is closest (0px) but on cooldown; animal 2 is next (10px)
    const cooldowns = [true, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(2);
  });

  it('returns null when all nearby animals on cooldown', () => {
    const cooldowns = [true, false, true];
    // animal 0 (cooldown), animal 2 (cooldown) are within radius; animal 1 is at dist ~141
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBeNull();
  });

  it('returns the closer of two in-range animals', () => {
    // both animals 0 (dist 0) and 2 (dist 10) within radius=60; returns 0
    const cooldowns = [false, false, false];
    expect(findNearestAnimal(positions, 100, 100, cooldowns, 60)).toBe(0);
  });

  it('returns null with empty positions array', () => {
    expect(findNearestAnimal([], 100, 100, [], 60)).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to confirm they fail**

```bash
npx vitest run tests/systems/Animals.test.ts
```

Expected: FAIL — `findNearestAnimal is not exported`

- [ ] **Step 3: Implement findNearestAnimal and pet system in Animals**

Replace `src/systems/Animals.ts` with:

```typescript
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

export interface AnimalReward {
  gold: number;
  label: string;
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

const ANIMAL_REWARDS: Record<string, AnimalReward> = {
  'chicken':      { gold: 2, label: '+\u{1F95A} +2g' },
  'baby-chicken': { gold: 1, label: '+\u{1F95A} +1g' },
  'cow':          { gold: 3, label: '+\u{1F95B} +3g' },
};

export function findNearestAnimal(
  positions: { x: number; y: number }[],
  px: number,
  py: number,
  cooldowns: boolean[],
  radius: number,
): number | null {
  let bestIdx: number | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < positions.length; i++) {
    if (cooldowns[i]) continue;
    const dx = positions[i].x - px;
    const dy = positions[i].y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist <= radius && dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export class Animals {
  private animals: AnimalData[] = [];
  private sleeping = false;
  private petCooldowns: boolean[] = [];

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
        stateTimer: Phaser.Math.Between(500, 2000),
        state: 'idle',
        minX: def.minX, maxX: def.maxX,
        minY: def.minY, maxY: def.maxY,
      });
    }

    this.petCooldowns = new Array(ANIMAL_DEFS.length).fill(false);
  }

  getAnimalAt(px: number, py: number, radius = 60): number | null {
    const positions = this.animals.map(a => ({ x: a.sprite.x, y: a.sprite.y }));
    return findNearestAnimal(positions, px, py, this.petCooldowns, radius);
  }

  pet(index: number): AnimalReward {
    this.petCooldowns[index] = true;
    const sprite = this.animals[index].sprite;
    const key = sprite.texture.key;
    sprite.setTint(0xffffff);
    sprite.scene.time.delayedCall(200, () => sprite.clearTint());
    return ANIMAL_REWARDS[key] ?? { gold: 1, label: '+1g' };
  }

  getAnimalSprite(index: number): Phaser.GameObjects.Sprite {
    return this.animals[index].sprite;
  }

  getPetCooldowns(): boolean[] {
    return [...this.petCooldowns];
  }

  resetPetCooldowns(): void {
    this.petCooldowns.fill(false);
  }

  restorePetCooldowns(cooldowns: boolean[]): void {
    this.petCooldowns = [...cooldowns];
  }

  setSleeping(sleeping: boolean): void {
    this.sleeping = sleeping;
    if (sleeping) {
      for (const animal of this.animals) {
        animal.state = 'idle';
        animal.vx = 0;
        animal.vy = 0;
        animal.sprite.play(`${animal.sprite.texture.key}-idle`, true);
      }
    }
  }

  update(delta: number): void {
    if (this.sleeping) return;

    for (const animal of this.animals) {
      animal.stateTimer -= delta;

      if (animal.state === 'walking') {
        animal.sprite.x += animal.vx * delta / 1000;
        animal.sprite.y += animal.vy * delta / 1000;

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
          const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
          animal.vx = Math.cos(angle) * ANIMAL_SPEED;
          animal.vy = Math.sin(angle) * ANIMAL_SPEED;
          animal.state = 'walking';
          animal.stateTimer = Phaser.Math.Between(1000, 2500);
          animal.sprite.play(`${animal.sprite.texture.key}-walk`, true);
        } else {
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
    const defs: Array<[string, string, number, number]> = [
      ['baby-chicken-idle', 'baby-chicken', 0, 3],
      ['baby-chicken-walk', 'baby-chicken', 4, 7],
      ['chicken-idle',      'chicken',      0, 3],
      ['chicken-walk',      'chicken',      4, 7],
      ['cow-idle',          'cow',          0, 3],
      ['cow-walk',          'cow',          4, 7],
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

- [ ] **Step 4: Run tests to confirm they pass**

```bash
npx vitest run tests/systems/Animals.test.ts
```

Expected: all PASS

- [ ] **Step 5: Run full suite to confirm nothing broke**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 6: Commit**

```bash
git add src/systems/Animals.ts tests/systems/Animals.test.ts
git commit -m "feat: add Animals petting system with findNearestAnimal, pet cooldowns, and daily reward"
```

---

## Task 7: HUD — showReward and showSaved

**Files:**
- Modify: `src/ui/HUD.ts`

No unit tests — Phaser-dependent; verify in browser in Task 11.

- [ ] **Step 1: Store scene reference and add showReward + showSaved**

In `src/ui/HUD.ts`:

1. Add `private scene: Phaser.Scene;` field to the class.

2. In the constructor, add `this.scene = scene;` as the first line.

3. Add these two methods at the end of the class:

```typescript
showReward(x: number, y: number, label: string): void {
  const text = this.scene.add
    .text(x, y - 20, label, { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffd700' })
    .setOrigin(0.5, 1)
    .setDepth(30);
  this.scene.tweens.add({
    targets: text,
    y: y - 60,
    alpha: 0,
    duration: 800,
    onComplete: () => text.destroy(),
  });
}

showSaved(): void {
  const cx = this.scene.scale.width / 2;
  const cy = this.scene.scale.height / 2 - 40;
  const text = this.scene.add
    .text(cx, cy, 'SAVED', { fontFamily: "'Press Start 2P'", fontSize: '14px', color: '#00ff88' })
    .setOrigin(0.5)
    .setDepth(30);
  this.scene.tweens.add({
    targets: text,
    alpha: 0,
    duration: 1000,
    delay: 500,
    onComplete: () => text.destroy(),
  });
}
```

- [ ] **Step 2: Run full suite to confirm build still passes**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 3: Commit**

```bash
git add src/ui/HUD.ts
git commit -m "feat: add HUD.showReward floating text and HUD.showSaved flash for pet/save feedback"
```

---

## Task 8: AudioManager + PreloadScene — pet SFX

**Files:**
- Modify: `src/systems/AudioManager.ts`
- Modify: `src/scenes/PreloadScene.ts`

- [ ] **Step 1: Add playPet() to AudioManager**

In `src/systems/AudioManager.ts`, add after `playSeasonChange`:

```typescript
playPet(): void { this.scene.sound.play('sfx-pet'); }
```

- [ ] **Step 2: Load sfx-pet in PreloadScene**

In `src/scenes/PreloadScene.ts`, add after the last `this.load.audio` call in the SFX section:

```typescript
this.load.audio('sfx-pet', 'assets/audio/sfx-pet.ogg');
```

- [ ] **Step 3: Create placeholder audio file**

```bash
cp assets/audio/sfx-till.ogg assets/audio/sfx-pet.ogg
```

(Placeholder — replace with real pet sound later.)

- [ ] **Step 4: Run full suite**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/AudioManager.ts src/scenes/PreloadScene.ts assets/audio/sfx-pet.ogg
git commit -m "feat: add sfx-pet placeholder audio and AudioManager.playPet"
```

---

## Task 9: MenuScene — Continue button

**Files:**
- Modify: `src/scenes/MenuScene.ts`

- [ ] **Step 1: Wire SaveManager into MenuScene**

Replace the content of `src/scenes/MenuScene.ts` with:

```typescript
import Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';
import { SaveManager } from '../systems/SaveManager';

const FONT_LG = { fontFamily: "'Press Start 2P'", fontSize: '28px', color: '#ffd700' };
const FONT_MD = { fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffffff' };
const FONT_SM = { fontFamily: "'Press Start 2P'", fontSize: '8px',  color: '#888888' };

export class MenuScene extends Phaser.Scene {
  private audioManager!: AudioManager;

  constructor() { super('MenuScene'); }

  create(): void {
    const { width, height } = this.scale;
    const saveManager = new SaveManager();
    const hasSave = saveManager.load() !== null;

    this.add.rectangle(width / 2, height / 2, width, height, 0x1a1a2e);
    this.add.text(width / 2, height / 2 - 80, 'PIXEL FARM', FONT_LG).setOrigin(0.5);

    if (hasSave) {
      const continueBtn = this.add
        .text(width / 2, height / 2 + 10, 'CONTINUE', FONT_MD)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      continueBtn.on('pointerover', () => continueBtn.setColor('#ffd700'));
      continueBtn.on('pointerout',  () => continueBtn.setColor('#ffffff'));
      continueBtn.on('pointerdown', () => this.scene.start('GameScene'));

      const newGameBtn = this.add
        .text(width / 2, height / 2 + 50, 'NEW GAME', FONT_MD)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      newGameBtn.on('pointerover', () => newGameBtn.setColor('#ffd700'));
      newGameBtn.on('pointerout',  () => newGameBtn.setColor('#ffffff'));
      newGameBtn.on('pointerdown', () => {
        saveManager.clear();
        this.scene.start('GameScene');
      });
    } else {
      this.add.text(width / 2, height / 2 + 10, 'Press ENTER to Start', FONT_MD).setOrigin(0.5);
      this.input.keyboard!.once('keydown-ENTER', () => {
        this.scene.start('GameScene');
      });
    }

    const controls = this.add.text(
      width / 2, height / 2 + 100,
      'WASD/Arrows: Move   E: Interact   B: Shop',
      FONT_SM,
    ).setOrigin(0.5);
    this.tweens.add({ targets: controls, alpha: 0, duration: 700, yoyo: true, repeat: -1 });

    this.audioManager = new AudioManager(this);
    this.audioManager.playMenu();
    this.events.once('shutdown', () => this.audioManager.stop());
  }
}
```

- [ ] **Step 2: Run full suite**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 3: Commit**

```bash
git add src/scenes/MenuScene.ts
git commit -m "feat: add Continue button to MenuScene when save data exists"
```

---

## Task 10: GameScene — wilt wiring

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add GRID_ROWS to FarmGrid import**

In `src/scenes/GameScene.ts`, update the FarmGrid import to include `GRID_ROWS`:

```typescript
import {
  FarmGrid,
  interactTile,
  GRID_OFFSET_X,
  GRID_OFFSET_Y,
  TILE_SIZE,
  GRID_COLS,
  GRID_ROWS,
} from '../systems/FarmGrid';
```

- [ ] **Step 2: Add onWilt callback to CropManager constructor**

In `GameScene.create()`, update the `CropManager` instantiation to add a fourth argument:

```typescript
this.cropManager = new CropManager(
  this,
  (col, row) => {
    const tile = this.farmGrid.getTileAt(col, row);
    if (tile) {
      this.farmGrid.setTileAt(col, row, { ...tile, status: 'ready' });
      this.audioManager.playCropReady();
      this.updateHint();
    }
  },
  (col, row, stage) => {
    this.farmGrid.setCropStageAt(col, row, stage);
  },
  (col, row) => {
    const tile = this.farmGrid.getTileAt(col, row);
    if (tile) {
      this.farmGrid.setTileAt(col, row, { status: 'wilted', cropType: tile.cropType });
      this.updateHint();
    }
  },
);
```

- [ ] **Step 3: Start wilt timer on plant in applyInteract**

In `GameScene.applyInteract()`, update the `'planted'` block:

```typescript
if (action === 'planted' && next.cropType) {
  this.economy.plant(next.cropType);
  this.cropManager.startWiltTimer(col, row);
  this.hud.updateGold(this.economy.gold);
}
```

- [ ] **Step 4: Add 'wilted' hint to updateHint**

In `GameScene.updateHint()`, update the hints object:

```typescript
const hints: Partial<Record<string, string>> = {
  empty:   '[E] Till',
  tilled:  this.timeManager.season === 'winter' ? "Can't plant in winter" : '[E] Plant',
  planted: '[E] Water',
  watered: 'Growing...',
  ready:   '[E] Harvest',
  wilted:  '[E] Clear',
};
```

- [ ] **Step 5: Build to check TypeScript**

```bash
npm run build
```

Expected: no errors

- [ ] **Step 6: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: wire crop wilt into GameScene — onWilt callback, startWiltTimer on plant, wilted hint"
```

---

## Task 11: GameScene — petting, save/load

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Add SaveManager field and keyS**

In `GameScene`, add to the class fields (near the other `key` fields):

```typescript
private saveManager = new SaveManager();
private keyS!: Phaser.Input.Keyboard.Key;
```

Add to imports at top of file:

```typescript
import { SaveManager, SaveData } from '../systems/SaveManager';
```

- [ ] **Step 2: Register keyS in create()**

In `GameScene.create()`, after the existing keyboard setup:

```typescript
this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
```

- [ ] **Step 3: Add buildSaveData private method**

Add this private method to `GameScene`:

```typescript
private buildSaveData(): SaveData {
  return {
    version: 1,
    economy: { gold: this.economy.gold, selectedCrop: this.economy.selectedCrop },
    grid: Array.from({ length: GRID_ROWS }, (_, row) =>
      Array.from({ length: GRID_COLS }, (_, col) => this.farmGrid.getTileAt(col, row)!),
    ),
    crops: this.cropManager.getGrowingEntries(),
    wiltEntries: this.cropManager.getWiltEntries(),
    time: {
      day: this.timeManager.day,
      season: this.timeManager.season,
      phase: this.timeManager.phase,
      elapsed: this.timeManager.elapsed,
      totalDays: this.timeManager.totalDays,
    },
    animalCooldowns: this.animals.getPetCooldowns(),
  };
}
```

- [ ] **Step 4: Add restoreFromSave private method**

Add this private method to `GameScene`:

```typescript
private restoreFromSave(saved: SaveData): void {
  this.economy.restore(saved.economy.gold, saved.economy.selectedCrop);

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      this.farmGrid.setTileAt(col, row, saved.grid[row][col]);
    }
  }

  for (const entry of saved.crops) {
    this.cropManager.restoreTimer(entry.col, entry.row, entry.cropType, entry.remaining);
  }
  for (const entry of saved.wiltEntries) {
    this.cropManager.restoreWiltTimer(entry.col, entry.row, entry.remaining);
  }

  this.timeManager.restore(saved.time);
  this.animals.restorePetCooldowns(saved.animalCooldowns);

  this.hud.updateGold(this.economy.gold);
  this.hud.updateSeed(this.economy.selectedCrop);
  this.hud.updateTime(this.timeManager.day, this.timeManager.season, this.timeManager.phase);
  this.nightOverlay.setAlpha(this.timeManager.phase === 'night' ? 0.45 : 0);
  this.applySeasonModifiers(this.timeManager.season);
}
```

- [ ] **Step 5: Call restoreFromSave at end of create()**

At the very end of `GameScene.create()`, after `this.physics.world.setBounds(...)`:

```typescript
const saved = this.saveManager.load();
if (saved) {
  this.restoreFromSave(saved);
}
```

- [ ] **Step 6: Expand the day-changed listener in registerTimeEvents**

In `GameScene.registerTimeEvents()`, replace the existing `day-changed` listener body (from Task 10) with the full version that adds wilt scan, pet cooldown reset, and auto-save. The listener is registered once — this step replaces its callback body, not adds a second one:

```typescript
this.events.on('day-changed', ({ day, season }: { day: number; season: Season }) => {
  this.hud.updateTime(day, season, this.timeManager.phase);
  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const tile = this.farmGrid.getTileAt(col, row);
      if (tile?.status === 'ready') {
        this.farmGrid.setTileAt(col, row, { status: 'wilted', cropType: tile.cropType });
      }
    }
  }
  this.animals.resetPetCooldowns();
  this.saveManager.save(this.buildSaveData());
});
```

**Important:** `registerTimeEvents` uses `this.events.on` which registers listeners (not replaces them). Do not call `this.events.on('day-changed', ...)` a second time — edit the existing callback body in place.

- [ ] **Step 7: Add S-key manual save in update()**

In `GameScene.update()`, after the `keyG` check:

```typescript
if (Phaser.Input.Keyboard.JustDown(this.keyS)) {
  this.saveManager.save(this.buildSaveData());
  this.hud.showSaved();
}
```

- [ ] **Step 8: Add pet priority to E-key handler in update()**

Replace the E-key block in `GameScene.update()`:

```typescript
if (Phaser.Input.Keyboard.JustDown(this.keyE) && !this.player.isAnimating) {
  const animalIdx = this.animals.getAnimalAt(this.player.x, this.player.y);
  if (animalIdx !== null) {
    const reward = this.animals.pet(animalIdx);
    this.economy.addGold(reward.gold);
    this.hud.updateGold(this.economy.gold);
    const sprite = this.animals.getAnimalSprite(animalIdx);
    this.hud.showReward(sprite.x, sprite.y, reward.label);
    this.audioManager.playPet();
  } else {
    this.handleInteract();
  }
}
```

- [ ] **Step 9: Build to check TypeScript**

```bash
npm run build
```

Expected: no errors

- [ ] **Step 10: Run full test suite**

```bash
npm test
```

Expected: all PASS

- [ ] **Step 11: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: wire GameScene save/load restore, S-key manual save, E-key pet priority, day-end auto-save"
```

---

## Task 12: Browser verification

No code changes — manual testing checklist.

- [ ] **Start dev server**

```bash
npm run dev
```

Open browser at the local URL shown (typically `http://localhost:5173`).

- [ ] **Test crop wilt (planted-not-watered)**
  1. Till and plant a tile
  2. Wait ~5 minutes (1 in-game day) without watering
  3. Verify tile turns grey/dead (wilted visual)
  4. Walk to tile, press E — verify it re-tills

- [ ] **Test crop wilt (ready-not-harvested)**
  1. Till, plant, water a tile — wait for it to reach ready (yellow glow)
  2. Wait for next day to tick
  3. Verify the ready tile becomes wilted at day change

- [ ] **Test petting chicken**
  1. Walk near a chicken (left or right side of screen)
  2. Press E — verify: white flash on chicken, floating "+🥚 +2g" text, gold increases by 2
  3. Press E again immediately — verify: no second reward (on cooldown)
  4. Wait for next day — verify pet cooldown resets, can pet again

- [ ] **Test petting baby chicken**
  1. Walk near a baby chicken
  2. Press E — verify: +1g reward, floating text

- [ ] **Test petting cow**
  1. Walk near the cow (right side)
  2. Press E — verify: +3g reward, "+🥛 +3g" floating text

- [ ] **Test save/load**
  1. Play for a bit, earn some gold, plant some crops
  2. Press S — verify "SAVED" text flashes on screen
  3. Refresh the page
  4. Verify MenuScene shows "CONTINUE" and "NEW GAME" buttons
  5. Click Continue — verify gold, crops, and day/season are restored correctly

- [ ] **Test New Game clears save**
  1. From MenuScene with save, click New Game
  2. Verify game starts fresh (10 gold, no crops, Spring Day 1)
  3. Refresh — verify MenuScene shows only "Press ENTER to Start"

- [ ] **Test S-key conflicts with player movement**
  — S is used for move-down. In Phaser, `JustDown` fires once per press so save only triggers on initial keydown, not while held. Verify: holding S to walk down does NOT spam "SAVED" text.

  If S conflicts unacceptably, change the manual save key to `F5` or `P` in `GameScene.create()`:
  ```typescript
  this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.P);
  ```
  and update `buildSaveData` reference accordingly.

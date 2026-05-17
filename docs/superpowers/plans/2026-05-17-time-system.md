# Time System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a real-time day/night cycle and four-season system that affects crop growth speed, sell prices, plant availability, and animal behavior.

**Architecture:** Pure `TimeManager` class accumulates delta ms and returns `TimeEvent[]` on each `update(delta)` call — no Phaser dependency, fully unit-testable. `GameScene` dispatches those events on its own Phaser EventEmitter; other systems react to those events without coupling to `TimeManager`. Visual effects (night overlay, season tint) live in `GameScene`.

**Tech Stack:** Phaser 3.88, TypeScript, Vitest (tests/systems/TimeManager.test.ts)

---

## File Map

| Action | File | Responsibility |
|---|---|---|
| Create | `src/systems/TimeManager.ts` | Pure time state: day, season, phase, elapsed → TimeEvent[] |
| Create | `tests/systems/TimeManager.test.ts` | Unit tests for all time transitions |
| Modify | `src/systems/Economy.ts` | Add `setSellMultiplier(n)`, apply in `sell()` |
| Modify | `tests/systems/Economy.test.ts` | Tests for sell multiplier |
| Modify | `src/systems/CropManager.ts` | Add `setGrowthMultiplier(n)`, apply in `startTimer()` |
| Modify | `tests/systems/CropManager.test.ts` | Capture delay in mock; test growth multiplier |
| Modify | `src/systems/Animals.ts` | Add `sleeping` flag + `setSleeping(bool)` |
| Modify | `src/ui/HUD.ts` | Add `timeText`, `updateTime(day, season, phase)` |
| Modify | `src/scenes/GameScene.ts` | Wire TimeManager, night overlay, season tints, event listeners |

---

## Task 1: TimeManager — pure time logic

**Files:**
- Create: `src/systems/TimeManager.ts`
- Create: `tests/systems/TimeManager.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `tests/systems/TimeManager.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { TimeManager } from '../../src/systems/TimeManager';

describe('TimeManager', () => {
  it('starts at day 1, spring, day-phase, totalDays 1', () => {
    const tm = new TimeManager();
    expect(tm.day).toBe(1);
    expect(tm.season).toBe('spring');
    expect(tm.phase).toBe('day');
    expect(tm.totalDays).toBe(1);
  });

  it('emits no events before any threshold is crossed', () => {
    const tm = new TimeManager();
    const events = tm.update(1000);
    expect(events).toHaveLength(0);
  });

  it('emits phase-changed:night when elapsed reaches 60% of 300_000ms', () => {
    const tm = new TimeManager();
    tm.update(179_999); // just under 60% — no event yet
    const events = tm.update(1); // 180_000ms total crosses threshold
    const phaseEvt = events.find(e => e.type === 'phase-changed');
    expect(phaseEvt).toBeDefined();
    expect((phaseEvt as any).phase).toBe('night');
    expect(tm.phase).toBe('night');
  });

  it('does not emit phase-changed:night again when already at night', () => {
    const tm = new TimeManager();
    tm.update(180_000); // → night
    const events = tm.update(1000);
    expect(events.filter(e => e.type === 'phase-changed')).toHaveLength(0);
  });

  it('emits phase-changed:day and day-changed on full day rollover', () => {
    const tm = new TimeManager();
    tm.update(180_000); // → night
    const events = tm.update(120_000); // 300_000ms total → day rollover
    const phaseEvt = events.find(e => e.type === 'phase-changed');
    const dayEvt = events.find(e => e.type === 'day-changed');
    expect((phaseEvt as any).phase).toBe('day');
    expect((dayEvt as any).day).toBe(2);
    expect((dayEvt as any).season).toBe('spring');
    expect((dayEvt as any).totalDays).toBe(2);
    expect(tm.day).toBe(2);
    expect(tm.totalDays).toBe(2);
    expect(tm.phase).toBe('day');
  });

  it('emits phase-changed before day-changed on rollover', () => {
    const tm = new TimeManager();
    tm.update(180_000);
    const events = tm.update(120_000);
    const phaseIdx = events.findIndex(e => e.type === 'phase-changed');
    const dayIdx = events.findIndex(e => e.type === 'day-changed');
    expect(phaseIdx).toBeGreaterThanOrEqual(0);
    expect(dayIdx).toBeGreaterThanOrEqual(0);
    expect(phaseIdx).toBeLessThan(dayIdx);
  });

  it('emits season-changed:summer after 7 complete days', () => {
    const tm = new TimeManager();
    for (let i = 0; i < 6; i++) {
      tm.update(180_000); // → night
      tm.update(120_000); // → day rollover (days 2–7)
    }
    tm.update(180_000); // → night of day 7
    const events = tm.update(120_000); // day 7 → 8 triggers season change
    const seasonEvt = events.find(e => e.type === 'season-changed');
    expect(seasonEvt).toBeDefined();
    expect((seasonEvt as any).season).toBe('summer');
    expect(tm.season).toBe('summer');
    expect(tm.day).toBe(1);
  });

  it('emits season-changed before day-changed on season rollover', () => {
    const tm = new TimeManager();
    for (let i = 0; i < 6; i++) {
      tm.update(180_000);
      tm.update(120_000);
    }
    tm.update(180_000);
    const events = tm.update(120_000);
    const seasonIdx = events.findIndex(e => e.type === 'season-changed');
    const dayIdx = events.findIndex(e => e.type === 'day-changed');
    expect(seasonIdx).toBeGreaterThanOrEqual(0);
    expect(seasonIdx).toBeLessThan(dayIdx);
  });

  it('cycles through all 4 seasons', () => {
    const tm = new TimeManager();
    const advanceDay = () => { tm.update(180_000); tm.update(120_000); };
    for (let i = 0; i < 7 * 4; i++) advanceDay(); // 28 days = 4 seasons
    expect(tm.season).toBe('spring');
    expect(tm.totalDays).toBe(29);
  });
});
```

- [ ] **Step 2: Run tests — verify they fail**

```bash
npx vitest run tests/systems/TimeManager.test.ts
```

Expected: error "Cannot find module '../../src/systems/TimeManager'"

- [ ] **Step 3: Implement TimeManager**

Create `src/systems/TimeManager.ts`:

```typescript
export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export type DayPhase = 'day' | 'night';

export type TimeEvent =
  | { type: 'day-changed';    day: number; season: Season; totalDays: number }
  | { type: 'phase-changed';  phase: DayPhase }
  | { type: 'season-changed'; season: Season };

const DAY_DURATION_MS = 300_000;
const NIGHT_START_RATIO = 0.6;
const DAYS_PER_SEASON = 7;
const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];

export class TimeManager {
  day = 1;
  season: Season = 'spring';
  phase: DayPhase = 'day';
  totalDays = 1;
  private elapsed = 0;

  update(delta: number): TimeEvent[] {
    const events: TimeEvent[] = [];
    this.elapsed += delta;

    if (this.phase === 'day' && this.elapsed >= DAY_DURATION_MS * NIGHT_START_RATIO) {
      this.phase = 'night';
      events.push({ type: 'phase-changed', phase: 'night' });
    }

    if (this.elapsed >= DAY_DURATION_MS) {
      this.elapsed -= DAY_DURATION_MS;
      this.phase = 'day';
      events.push({ type: 'phase-changed', phase: 'day' });

      this.day += 1;
      this.totalDays += 1;

      if (this.day > DAYS_PER_SEASON) {
        this.day = 1;
        const idx = (SEASONS.indexOf(this.season) + 1) % SEASONS.length;
        this.season = SEASONS[idx];
        events.push({ type: 'season-changed', season: this.season });
      }

      events.push({ type: 'day-changed', day: this.day, season: this.season, totalDays: this.totalDays });
    }

    return events;
  }
}
```

- [ ] **Step 4: Run tests — verify they pass**

```bash
npx vitest run tests/systems/TimeManager.test.ts
```

Expected: all 9 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/TimeManager.ts tests/systems/TimeManager.test.ts
git commit -m "feat: add TimeManager pure time system with season and day/night cycle"
```

---

## Task 2: Economy sell multiplier

**Files:**
- Modify: `src/systems/Economy.ts`
- Modify: `tests/systems/Economy.test.ts`

- [ ] **Step 1: Write the failing tests**

Append to `tests/systems/Economy.test.ts`:

```typescript
  it('setSellMultiplier(1.25) multiplies gold earned on sell (rounded)', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.sell('radish');  // base: 3g × 1.25 = 3.75 → Math.round → 4g
    expect(e.gold).toBe(4);
  });

  it('setSellMultiplier(1.25) applies to all crop types', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.sell('potato');  // base: 5g × 1.25 = 6.25 → 6g
    expect(e.gold).toBe(6);
  });

  it('setSellMultiplier(1) restores default sell price', () => {
    const e = new Economy(0);
    e.setSellMultiplier(1.25);
    e.setSellMultiplier(1);
    e.sell('radish');  // base: 3g
    expect(e.gold).toBe(3);
  });
```

(Place these inside the existing `describe('Economy', ...)` block, before the closing `})`.)

- [ ] **Step 2: Run tests — verify new ones fail**

```bash
npx vitest run tests/systems/Economy.test.ts
```

Expected: 3 new tests FAIL with "e.setSellMultiplier is not a function"

- [ ] **Step 3: Implement setSellMultiplier in Economy**

Replace `src/systems/Economy.ts` with:

```typescript
import { CropType, CROPS } from '../data/crops';

export class Economy {
  private _gold: number;
  private _selectedCrop: CropType | null = null;
  private _sellMultiplier = 1;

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
    this._gold += Math.round(CROPS[cropType].sellPrice * this._sellMultiplier);
  }

  setSellMultiplier(n: number): void {
    this._sellMultiplier = n;
  }
}
```

- [ ] **Step 4: Run tests — verify all pass**

```bash
npx vitest run tests/systems/Economy.test.ts
```

Expected: all 11 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/Economy.ts tests/systems/Economy.test.ts
git commit -m "feat: add Economy.setSellMultiplier for season-based sell price scaling"
```

---

## Task 3: CropManager growth multiplier

**Files:**
- Modify: `src/systems/CropManager.ts`
- Modify: `tests/systems/CropManager.test.ts`

- [ ] **Step 1: Update the mock to capture delay, then add failing tests**

In `tests/systems/CropManager.test.ts`, update the `CapturedEvent` interface and `addEvent` mock implementation to also capture `delay`. Then append two new tests. The file should look like this (showing only the changed/added sections):

```typescript
// Change the CapturedEvent interface (line 5–8):
interface CapturedEvent {
  delay: number;
  callback: () => void;
  timer: { remove: ReturnType<typeof vi.fn>; getRemaining: ReturnType<typeof vi.fn> };
}

// Change the addEvent mock implementation (line 13–16) to also capture delay:
addEvent: vi.fn().mockImplementation(({ delay, callback }: { delay: number; callback: () => void }) => {
  const timer = { remove: vi.fn(), getRemaining: vi.fn().mockReturnValue(5000) };
  events.push({ delay, callback, timer });
  return timer;
}),
```

Then append inside the `describe('CropManager', ...)` block before the closing `})`:

```typescript
  it('setGrowthMultiplier(0.75) scales timer delays for new timers', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.setGrowthMultiplier(0.75);
    mgr.startTimer(0, 0, 'radish');
    // radish: growTime=6000, totalIntervals=2, scaledGrowTime=4500
    // events[0]: intermediate delay = 4500/2 * 1 = 2250
    // events[1]: final delay = 4500
    expect(events[0].delay).toBeCloseTo(2250);
    expect(events[1].delay).toBeCloseTo(4500);
  });

  it('setGrowthMultiplier(1) preserves default delays', () => {
    const mgr = new CropManager(mockScene, vi.fn(), vi.fn());
    mgr.setGrowthMultiplier(1);
    mgr.startTimer(0, 0, 'radish');
    // radish: growTime=6000, totalIntervals=2
    // events[0]: 3000, events[1]: 6000
    expect(events[0].delay).toBeCloseTo(3000);
    expect(events[1].delay).toBeCloseTo(6000);
  });
```

- [ ] **Step 2: Run tests — verify new ones fail**

```bash
npx vitest run tests/systems/CropManager.test.ts
```

Expected: 2 new tests FAIL with "mgr.setGrowthMultiplier is not a function"

- [ ] **Step 3: Implement setGrowthMultiplier in CropManager**

Replace `src/systems/CropManager.ts` with:

```typescript
import Phaser from 'phaser';
import { CropType, CROPS } from '../data/crops';

export type CropReadyCallback = (col: number, row: number) => void;
export type CropStageCallback = (col: number, row: number, stage: number) => void;

export interface GrowingEntry {
  col: number;
  row: number;
  cropType: CropType;
  remaining: number;
}

export class CropManager {
  private scene: Phaser.Scene;
  private timers: Map<string, Phaser.Time.TimerEvent[]> = new Map();
  private cropTypes: Map<string, CropType> = new Map();
  private onReady: CropReadyCallback;
  private onStageUpdate: CropStageCallback;
  private growthMultiplier = 1;

  constructor(scene: Phaser.Scene, onReady: CropReadyCallback, onStageUpdate: CropStageCallback) {
    this.scene = scene;
    this.onReady = onReady;
    this.onStageUpdate = onStageUpdate;
  }

  private key(col: number, row: number): string {
    return `${col},${row}`;
  }

  setGrowthMultiplier(n: number): void {
    this.growthMultiplier = n;
  }

  startTimer(col: number, row: number, cropType: CropType): void {
    this.cancelTimer(col, row);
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

  cancelTimer(col: number, row: number): void {
    const k = this.key(col, row);
    const events = this.timers.get(k);
    if (events) {
      events.forEach(e => e.remove());
      this.timers.delete(k);
      this.cropTypes.delete(k);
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
}
```

- [ ] **Step 4: Run all tests — verify they pass**

```bash
npx vitest run tests/systems/CropManager.test.ts
```

Expected: all 11 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/systems/CropManager.ts tests/systems/CropManager.test.ts
git commit -m "feat: add CropManager.setGrowthMultiplier for season-based growth scaling"
```

---

## Task 4: Animals sleeping state

**Files:**
- Modify: `src/systems/Animals.ts`

No unit test — Animals requires Phaser; verify visually in Task 6.

- [ ] **Step 1: Add `sleeping` flag and `setSleeping` method to Animals**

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
  private sleeping = false;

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

- [ ] **Step 2: Run full test suite — ensure nothing broken**

```bash
npm test
```

Expected: all existing tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/systems/Animals.ts
git commit -m "feat: add Animals.setSleeping to freeze movement during night"
```

---

## Task 5: HUD time display

**Files:**
- Modify: `src/ui/HUD.ts`

- [ ] **Step 1: Add `timeText` field and `updateTime` method to HUD**

Replace `src/ui/HUD.ts` with:

```typescript
import Phaser from 'phaser';
import { CropType } from '../data/crops';
import { Season, DayPhase } from '../systems/TimeManager';

const FONT = { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffffff' };

export class HUD {
  private goldText: Phaser.GameObjects.Text;
  private seedText: Phaser.GameObjects.Text;
  private hintText: Phaser.GameObjects.Text;
  private timeText: Phaser.GameObjects.Text;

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

    this.timeText = scene.add
      .text(W / 2, 12, 'SPRING DAY 1 [DAY]', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.hintText = scene.add
      .text(W / 2, H - 28, '', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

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

  updateTime(day: number, season: Season, phase: DayPhase): void {
    this.timeText.setText(`${season.toUpperCase()} DAY ${day} [${phase.toUpperCase()}]`);
  }
}
```

- [ ] **Step 2: Run full test suite — ensure nothing broken**

```bash
npm test
```

Expected: all tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/ui/HUD.ts
git commit -m "feat: add HUD.updateTime for day/season/phase display"
```

---

## Task 6: GameScene wiring

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Replace GameScene.ts with full wired version**

Replace `src/scenes/GameScene.ts` with:

```typescript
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
import { TimeManager, Season, DayPhase } from '../systems/TimeManager';
import { HUD } from '../ui/HUD';
import { TimerHUD } from '../ui/TimerHUD';
import { ShopOverlay } from '../ui/ShopOverlay';
import { CropType } from '../data/crops';

const GRASS_BG_FRAME = 5;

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

const SEASON_TINTS: Record<Season, number> = {
  spring: 0xffffff,
  summer: 0xffeecc,
  fall:   0xffcc88,
  winter: 0xccddff,
};

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private farmGrid!: FarmGrid;
  private cropManager!: CropManager;
  private economy!: Economy;
  private animals!: Animals;
  private timeManager!: TimeManager;
  private grassBg!: Phaser.GameObjects.TileSprite;
  private decoImages: Phaser.GameObjects.Image[] = [];
  private nightOverlay!: Phaser.GameObjects.Rectangle;
  private hud!: HUD;
  private timerHUD!: TimerHUD;
  private shop: ShopOverlay | null = null;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyB!: Phaser.Input.Keyboard.Key;
  private keyG!: Phaser.Input.Keyboard.Key;

  constructor() { super('GameScene'); }

  create(): void {
    const { width, height } = this.scale;

    this.grassBg = this.add.tileSprite(0, 0, width, height, 'tileset_grass', GRASS_BG_FRAME)
      .setOrigin(0, 0)
      .setTileScale(3, 3)
      .setDepth(0);

    this.decoImages = [];
    DECO_POSITIONS.forEach((pos, i) => {
      const frame = DECO_FRAMES[i % DECO_FRAMES.length];
      const img = this.add.image(pos.x, pos.y, 'tileset_grass', frame)
        .setDisplaySize(48, 48)
        .setDepth(3);
      this.decoImages.push(img);
    });

    this.economy = new Economy(10);
    this.farmGrid = new FarmGrid(this);

    this.cropManager = new CropManager(
      this,
      (col, row) => {
        const tile = this.farmGrid.getTileAt(col, row);
        if (tile) {
          this.farmGrid.setTileAt(col, row, { ...tile, status: 'ready' });
          this.updateHint();
        }
      },
      (col, row, stage) => {
        this.farmGrid.setCropStageAt(col, row, stage);
      },
    );

    const playerStartX = GRID_OFFSET_X + (GRID_COLS * TILE_SIZE) / 2;
    const playerStartY = GRID_OFFSET_Y - TILE_SIZE;
    this.player = new Player(this, playerStartX, playerStartY);

    this.animals = new Animals(this);

    this.timeManager = new TimeManager();

    this.nightOverlay = this.add.rectangle(0, 0, width, height, 0x000000)
      .setOrigin(0, 0)
      .setAlpha(0)
      .setDepth(20);

    this.hud = new HUD(this);
    this.hud.updateGold(this.economy.gold);
    this.hud.updateSeed(this.economy.selectedCrop);
    this.timerHUD = new TimerHUD(this);

    this.registerTimeEvents();
    this.applySeasonModifiers(this.timeManager.season);
    this.hud.updateTime(this.timeManager.day, this.timeManager.season, this.timeManager.phase);

    const kb = this.input.keyboard!;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyB = kb.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);

    this.physics.world.setBounds(0, 0, width, height);
  }

  update(_time: number, delta: number): void {
    this.timerHUD.update(this.cropManager.getGrowingEntries());

    const timeEvents = this.timeManager.update(delta);
    timeEvents.forEach(e => this.events.emit(e.type, e));

    if (this.shop) {
      this.shop.update();
      return;
    }

    this.player.update();
    this.animals.update(delta);
    this.updateHint();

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

  private registerTimeEvents(): void {
    this.events.on('phase-changed', ({ phase }: { phase: DayPhase }) => {
      this.nightOverlay.setAlpha(phase === 'night' ? 0.45 : 0);
      this.animals.setSleeping(phase === 'night');
      this.hud.updateTime(this.timeManager.day, this.timeManager.season, phase);
    });

    this.events.on('season-changed', ({ season }: { season: Season }) => {
      this.applySeasonModifiers(season);
    });

    this.events.on('day-changed', ({ day, season }: { day: number; season: Season }) => {
      this.hud.updateTime(day, season, this.timeManager.phase);
    });
  }

  private applySeasonModifiers(season: Season): void {
    this.cropManager.setGrowthMultiplier(season === 'summer' ? 0.75 : 1);
    this.economy.setSellMultiplier(season === 'spring' ? 1.25 : 1);
    const tint = SEASON_TINTS[season];
    this.grassBg.setTint(tint);
    this.decoImages.forEach(img => img.setTint(tint));
  }

  private handleInteract(): void {
    const pos = this.farmGrid.getFacedTile(this.player.x, this.player.y, this.player.facing);
    if (!pos) return;

    const tile = this.farmGrid.getTileAt(pos.col, pos.row);
    if (!tile) return;

    const selectedCrop = this.economy.selectedCrop;

    if (tile.status === 'watered') return;
    if (tile.status === 'tilled' && !selectedCrop) {
      this.hud.updateHint('No seed — press B to shop');
      return;
    }
    if (tile.status === 'tilled' && selectedCrop && !this.economy.canAfford(selectedCrop)) {
      this.hud.updateHint("Can't afford seed!");
      return;
    }
    if (tile.status === 'tilled' && selectedCrop && this.timeManager.season === 'winter') {
      this.hud.updateHint("Can't plant in winter");
      return;
    }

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
      tilled:  this.timeManager.season === 'winter' ? "Can't plant in winter" : '[E] Plant',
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

- [ ] **Step 2: Run full test suite**

```bash
npm test
```

Expected: all tests PASS

- [ ] **Step 3: Build to catch type errors**

```bash
npm run build
```

Expected: clean build, no TypeScript errors

- [ ] **Step 4: Start dev server and verify visually**

```bash
npm run dev
```

Open in browser. Verify:
- Top-center HUD shows "SPRING DAY 1 [DAY]"
- After ~3 minutes real time (60% of 5min day), screen gets dark overlay → HUD shows "[NIGHT]", animals freeze in idle
- After ~5 minutes, overlay lifts → "[DAY]", animals resume wandering, HUD shows "SPRING DAY 2 [DAY]"
- After 35 minutes (7 days), season changes to SUMMER → background tint warms to yellow
- Tilling in winter shows "Can't plant in winter" hint; plant action blocked

For faster testing, temporarily set `DAY_DURATION_MS = 10_000` in TimeManager.ts (10 seconds per day), verify all transitions, then revert.

- [ ] **Step 5: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: wire TimeManager into GameScene — day/night overlay, season tints, gameplay modifiers"
```

---

## Self-Review Notes

- **Spec coverage:** All sections covered — TimeManager architecture ✓, gameplay modifiers ✓, visuals ✓, HUD changes ✓, testing ✓
- **Winter hint in updateHint:** `updateHint()` now shows "Can't plant in winter" when facing a tilled tile in winter — matches the block in `handleInteract()`
- **Spring modifier applied at start:** `applySeasonModifiers` called in `create()` after systems are ready, so spring sell bonus is active from game start
- **Type consistency:** `Season` and `DayPhase` imported from `TimeManager.ts` in both `HUD.ts` and `GameScene.ts` — consistent throughout

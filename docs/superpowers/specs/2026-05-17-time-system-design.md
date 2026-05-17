# Time System (Day/Night + Seasons) — Design Spec
_Date: 2026-05-17_

## Overview

Add a day/night cycle and four-season system to GameScene. Time advances in real-time (5 min = 1 in-game day, 7 days per season). Time affects gameplay: crop growth speed, sell prices, plant availability, and animal behavior.

---

## Architecture

### New file: `src/systems/TimeManager.ts`

Pure state class — no Phaser import required, fully unit-testable.

```typescript
type Season = 'spring' | 'summer' | 'fall' | 'winter';
type DayPhase = 'day' | 'night';

const DAY_DURATION_MS = 300_000;   // 5 real minutes
const NIGHT_START_RATIO = 0.6;     // day = first 60%, night = last 40%
const DAYS_PER_SEASON = 7;
const SEASONS: Season[] = ['spring', 'summer', 'fall', 'winter'];
```

**State:** `{ day: number, season: Season, phase: DayPhase, elapsed: number, totalDays: number }`

**Event emission:** `update(delta)` returns a `TimeEvent[]` array (plain objects). GameScene inspects the array and fires events on its own Phaser EventEmitter. TimeManager stays Phaser-free.

```typescript
type TimeEvent =
  | { type: 'day-changed';    day: number; season: Season; totalDays: number }
  | { type: 'phase-changed';  phase: DayPhase }
  | { type: 'season-changed'; season: Season };
```

**GameScene integration:**
- `create()`: instantiate TimeManager, register Phaser event listeners on `this.events`, create night overlay rectangle
- `update(time, delta)`: `const evts = this.timeManager.update(delta); evts.forEach(e => this.events.emit(e.type, e));`

Systems react to GameScene's Phaser events only — no direct coupling to TimeManager internals.

---

## Gameplay Modifiers

| Trigger | System | Effect |
|---|---|---|
| season = `summer` | CropManager | grow time ×0.75 (25% faster) |
| season = `spring` | Economy | sell price ×1.25 (+25%) |
| season = `winter` | GameScene | block `plant` action; HUD hint "Can't plant in winter" |
| season = `fall` | — | no modifier (default rates) |
| phase = `night` | Animals | `sleeping = true` — stop wandering, freeze idle pose |

Modifiers reset and re-apply on each `season-changed` event.

### New methods added to existing systems

- `CropManager.setGrowthMultiplier(n: number)` — scales duration of new timers only (in-progress timers unaffected)
- `Economy.setSellMultiplier(n: number)` — multiplies gold earned on harvest
- `Animals.setSleeping(bool)` — halts movement update loop, holds idle frame

Winter plant-block is enforced in `GameScene.handleInteract()` before `applyInteract()` — no FarmGrid change needed.

---

## Visuals

### Day/Night Overlay

Full-screen `Phaser.GameObjects.Rectangle` (640×480), black fill, depth set above all game sprites. Instant alpha switch on `phase-changed` (no tween — hard cut fits pixel aesthetic):

- `day` → alpha `0` (invisible)
- `night` → alpha `0.45` (dark veil)

### Season Tints

Applied via `setTint()` on all grass background tiles on `season-changed`:

| Season | Tint |
|---|---|
| spring | `0xffffff` (none) |
| summer | `0xffeecc` (warm yellow) |
| fall | `0xffcc88` (orange) |
| winter | `0xccddff` (cool blue) |

---

## HUD Changes

New top-center text: `"SPRING DAY 3"` + `"[DAY]"` / `"[NIGHT]"` indicator.

New method: `HUD.updateTime(day: number, season: Season, phase: DayPhase)`
Called from `season-changed` and `phase-changed` listeners in GameScene.

---

## Testing

- Unit-test `TimeManager` in `tests/systems/TimeManager.test.ts`
  - Verify phase transitions at correct elapsed ratios
  - Verify season advances after 7 days
  - Verify event emission order on day rollover
- No Phaser import needed — TimeManager is pure logic

---

## Out of Scope

- Animated dawn/dusk transitions (gradual alpha tween)
- Season-specific weather particles (rain, snow)
- Player energy system tied to day/night
- Save/load of time state (separate persistence spec)

# Audio System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add looping background music (menu/day/night) and 10 SFX for farm actions, shop, and time events.

**Architecture:** New `AudioManager` class wraps Phaser's global `scene.sound` API. Music switches with a 1-second volume tween. SFX are fire-and-forget. `PreloadScene` loads all assets. `MenuScene` and `GameScene` each own an `AudioManager` instance and call `stop()` on shutdown.

**Tech Stack:** Phaser 3.88 (`scene.sound`, `scene.tweens`), TypeScript, OGG + MP3 audio assets (CC0)

---

## File Map

| Action | File | Change |
|---|---|---|
| Create | `src/systems/AudioManager.ts` | New class wrapping Phaser sound |
| Create | `assets/audio/` | 13 audio files (sourced manually) |
| Modify | `src/scenes/PreloadScene.ts` | Load 13 audio keys |
| Modify | `src/scenes/MenuScene.ts` | AudioManager + playMenu + shutdown |
| Modify | `src/ui/ShopOverlay.ts` | Add optional `onBuy` callback |
| Modify | `src/scenes/GameScene.ts` | AudioManager + all SFX/music wiring |

---

## Task 1: Source CC0 audio assets

**Files:**
- Create directory: `assets/audio/`

No code — manual asset sourcing step.

- [ ] **Step 1: Create the audio directory**

```bash
mkdir -p assets/audio
```

- [ ] **Step 2: Source music tracks (3 files × 2 formats = 6 files)**

Search [opengameart.org](https://opengameart.org) with these terms:
- `"chiptune farm loop CC0"` — for day + menu themes (upbeat pixel, major key, 2–3 min loops)
- `"ambient night loop CC0 ogg"` — for night theme (quieter, slower, minor key)

Download OGG + MP3 pairs. Rename exactly:
```
assets/audio/music-menu.ogg    assets/audio/music-menu.mp3
assets/audio/music-day.ogg     assets/audio/music-day.mp3
assets/audio/music-night.ogg   assets/audio/music-night.mp3
```

Requirements: each file must loop cleanly (no click at loop point), 128–192kbps, under 5MB each.

- [ ] **Step 3: Source SFX (10 files)**

Search [freesound.org](https://freesound.org) (filter: CC0) or opengameart.org for these sounds. Download as OGG only. Rename exactly:

| Filename | Sound description |
|---|---|
| `sfx-till.ogg` | Short thud/scrape — digging soil |
| `sfx-plant.ogg` | Soft pat or rustle — placing seed |
| `sfx-water.ogg` | Watering can pour — ~1 second |
| `sfx-harvest.ogg` | Quick pop or chime — picking crop |
| `sfx-shop-open.ogg` | Door open / wood creak |
| `sfx-shop-close.ogg` | Door close / short thud |
| `sfx-buy.ogg` | Coin clink or register ding |
| `sfx-crop-ready.ogg` | Bright ding or bell — 1–2 notes |
| `sfx-day-night.ogg` | Short whoosh or shimmer transition |
| `sfx-season-change.ogg` | Brief fanfare / ascending chime |

All SFX should be under 100KB and under 2 seconds.

- [ ] **Step 4: Verify all 13 files are present**

```bash
ls assets/audio/
```

Expected output (13 files):
```
music-day.mp3   music-day.ogg   music-menu.mp3  music-menu.ogg
music-night.mp3 music-night.ogg sfx-buy.ogg     sfx-crop-ready.ogg
sfx-day-night.ogg sfx-harvest.ogg sfx-plant.ogg sfx-season-change.ogg
sfx-shop-close.ogg sfx-shop-open.ogg sfx-till.ogg sfx-water.ogg
```

- [ ] **Step 5: Commit**

```bash
git add assets/audio/
git commit -m "assets: add CC0 audio files for music and SFX"
```

---

## Task 2: AudioManager class

**Files:**
- Create: `src/systems/AudioManager.ts`

No unit tests — Phaser-dependent. Verify via dev server in Task 6.

- [ ] **Step 1: Create `src/systems/AudioManager.ts`**

```typescript
import Phaser from 'phaser';

export class AudioManager {
  private scene: Phaser.Scene;
  private currentMusic: Phaser.Sound.BaseSound | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private switchMusic(key: string): void {
    const old = this.currentMusic;
    if (old) {
      this.scene.tweens.add({
        targets: old as any,
        volume: 0,
        duration: 1000,
        onComplete: () => old.stop(),
      });
    }
    const track = this.scene.sound.add(key, { loop: true, volume: 0 });
    track.play();
    this.scene.tweens.add({
      targets: track as any,
      volume: 1,
      duration: 1000,
    });
    this.currentMusic = track;
  }

  playMenu(): void  { this.switchMusic('music-menu'); }
  playDay(): void   { this.switchMusic('music-day'); }
  playNight(): void { this.switchMusic('music-night'); }

  playTill(): void    { this.scene.sound.play('sfx-till'); }
  playPlant(): void   { this.scene.sound.play('sfx-plant'); }
  playWater(): void   { this.scene.sound.play('sfx-water'); }
  playHarvest(): void { this.scene.sound.play('sfx-harvest'); }

  playShopOpen(): void  { this.scene.sound.play('sfx-shop-open'); }
  playShopClose(): void { this.scene.sound.play('sfx-shop-close'); }
  playBuy(): void       { this.scene.sound.play('sfx-buy'); }

  playCropReady(): void          { this.scene.sound.play('sfx-crop-ready'); }
  playDayNightTransition(): void { this.scene.sound.play('sfx-day-night'); }
  playSeasonChange(): void       { this.scene.sound.play('sfx-season-change'); }

  stop(): void {
    if (this.currentMusic) {
      this.currentMusic.stop();
      this.currentMusic = null;
    }
  }
}
```

- [ ] **Step 2: Run tests to verify no regressions**

```bash
npm test
```

Expected: 42 tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/systems/AudioManager.ts
git commit -m "feat: add AudioManager class for music and SFX"
```

---

## Task 3: PreloadScene audio loading

**Files:**
- Modify: `src/scenes/PreloadScene.ts`

- [ ] **Step 1: Add audio loading to `preload()` in PreloadScene.ts**

Add this block at the end of the `preload()` method, after the existing `this.load.spritesheet('cow', ...)` call:

```typescript
    // Music (OGG preferred, MP3 fallback for Safari)
    this.load.audio('music-menu',  ['assets/audio/music-menu.ogg',  'assets/audio/music-menu.mp3']);
    this.load.audio('music-day',   ['assets/audio/music-day.ogg',   'assets/audio/music-day.mp3']);
    this.load.audio('music-night', ['assets/audio/music-night.ogg', 'assets/audio/music-night.mp3']);

    // SFX
    this.load.audio('sfx-till',          'assets/audio/sfx-till.ogg');
    this.load.audio('sfx-plant',         'assets/audio/sfx-plant.ogg');
    this.load.audio('sfx-water',         'assets/audio/sfx-water.ogg');
    this.load.audio('sfx-harvest',       'assets/audio/sfx-harvest.ogg');
    this.load.audio('sfx-shop-open',     'assets/audio/sfx-shop-open.ogg');
    this.load.audio('sfx-shop-close',    'assets/audio/sfx-shop-close.ogg');
    this.load.audio('sfx-buy',           'assets/audio/sfx-buy.ogg');
    this.load.audio('sfx-crop-ready',    'assets/audio/sfx-crop-ready.ogg');
    this.load.audio('sfx-day-night',     'assets/audio/sfx-day-night.ogg');
    this.load.audio('sfx-season-change', 'assets/audio/sfx-season-change.ogg');
```

- [ ] **Step 2: Run tests**

```bash
npm test
```

Expected: 42 tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/scenes/PreloadScene.ts
git commit -m "feat: load audio assets in PreloadScene"
```

---

## Task 4: ShopOverlay onBuy callback

**Files:**
- Modify: `src/ui/ShopOverlay.ts`

- [ ] **Step 1: Add `onBuy` field and parameter to ShopOverlay**

In `src/ui/ShopOverlay.ts`, make these 3 changes:

**Change 1** — add field after `private onClose: () => void;` (line 19):
```typescript
  private onBuy?: () => void;
```

**Change 2** — update constructor signature (line 21):
```typescript
  constructor(scene: Phaser.Scene, economy: Economy, onClose: () => void, onBuy?: () => void) {
```

**Change 3** — assign in constructor body after `this.onClose = onClose;` (line 23):
```typescript
    this.onBuy = onBuy;
```

**Change 4** — call `onBuy` in `update()` when ENTER is pressed (the existing block at line 94–97):
```typescript
    if (Phaser.Input.Keyboard.JustDown(this.keyEnter)) {
      this.economy.selectCrop(CROP_TYPES[this.selectedIndex]);
      this.onBuy?.();
      this.destroy();
    }
```

- [ ] **Step 2: Run tests**

```bash
npm test
```

Expected: 42 tests PASS (ShopOverlay has no unit tests; existing tests unaffected)

- [ ] **Step 3: Commit**

```bash
git add src/ui/ShopOverlay.ts
git commit -m "feat: add optional onBuy callback to ShopOverlay"
```

---

## Task 5: MenuScene audio

**Files:**
- Modify: `src/scenes/MenuScene.ts`

- [ ] **Step 1: Update MenuScene.ts**

Replace `src/scenes/MenuScene.ts` with:

```typescript
import Phaser from 'phaser';
import { AudioManager } from '../systems/AudioManager';

const FONT_LG = { fontFamily: "'Press Start 2P'", fontSize: '28px', color: '#ffd700' };
const FONT_MD = { fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffffff' };
const FONT_SM = { fontFamily: "'Press Start 2P'", fontSize: '8px',  color: '#888888' };

export class MenuScene extends Phaser.Scene {
  private audioManager!: AudioManager;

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

    this.audioManager = new AudioManager(this);
    this.audioManager.playMenu();

    this.events.once('shutdown', () => this.audioManager.stop());

    this.input.keyboard!.once('keydown-ENTER', () => {
      this.scene.start('GameScene');
    });
  }
}
```

- [ ] **Step 2: Run tests**

```bash
npm test
```

Expected: 42 tests PASS

- [ ] **Step 3: Commit**

```bash
git add src/scenes/MenuScene.ts
git commit -m "feat: add AudioManager to MenuScene with menu music"
```

---

## Task 6: GameScene audio wiring

**Files:**
- Modify: `src/scenes/GameScene.ts`

- [ ] **Step 1: Replace `src/scenes/GameScene.ts` with the fully wired version**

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
import { AudioManager } from '../systems/AudioManager';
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
  private audioManager!: AudioManager;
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
          this.audioManager.playCropReady();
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
    this.audioManager = new AudioManager(this);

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

    this.audioManager.playDay();
    this.events.once('shutdown', () => this.audioManager.stop());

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
      this.audioManager.playDayNightTransition();
      if (phase === 'night') {
        this.audioManager.playNight();
      } else {
        this.audioManager.playDay();
      }
    });

    this.events.on('season-changed', ({ season }: { season: Season }) => {
      this.applySeasonModifiers(season);
      this.audioManager.playSeasonChange();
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

    // Fire SFX at animation start
    if (tile.status === 'empty')   this.audioManager.playTill();
    if (tile.status === 'tilled')  this.audioManager.playPlant();
    if (tile.status === 'planted') this.audioManager.playWater();
    if (tile.status === 'ready')   this.audioManager.playHarvest();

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
    this.audioManager.playShopOpen();
    this.shop = new ShopOverlay(
      this,
      this.economy,
      () => {
        this.shop = null;
        this.audioManager.playShopClose();
        this.hud.updateGold(this.economy.gold);
        this.hud.updateSeed(this.economy.selectedCrop);
      },
      () => this.audioManager.playBuy(),
    );
  }
}
```

- [ ] **Step 2: Run tests**

```bash
npm test
```

Expected: 42 tests PASS

- [ ] **Step 3: Build to catch type errors**

```bash
npm run build
```

Expected: no errors in `src/` (pre-existing node_modules type noise is acceptable)

- [ ] **Step 4: Start dev server and verify audio visually**

```bash
npm run dev
```

Open browser. Verify checklist:
- [ ] Menu music plays on MenuScene (loop, no click)
- [ ] Day music starts when GameScene loads
- [ ] Till/plant/water/harvest SFX fire on E key interaction
- [ ] Shop open SFX on B key; close SFX on ESC; buy SFX on ENTER in shop
- [ ] Crop ready ding fires when grow timer completes
- [ ] Night music crossfades in after ~3 min (or temporarily set `DAY_DURATION_MS = 10_000` in TimeManager.ts to test faster)
- [ ] Day/night transition SFX fires on phase change
- [ ] Season change SFX fires on season boundary
- [ ] Menu music stops when transitioning to GameScene (no music overlap)

For faster time testing: temporarily change `DAY_DURATION_MS = 10_000` in `src/systems/TimeManager.ts`, verify all audio transitions, then **revert**.

- [ ] **Step 5: Commit**

```bash
git add src/scenes/GameScene.ts
git commit -m "feat: wire AudioManager into GameScene with all SFX and music transitions"
```

---

## Self-Review

**Spec coverage:**
- ✅ AudioManager class with switchMusic crossfade
- ✅ 3 music tracks: playMenu, playDay, playNight
- ✅ 10 SFX: till, plant, water, harvest, shop-open, shop-close, buy, crop-ready, day-night, season-change
- ✅ PreloadScene loads all 13 keys
- ✅ MenuScene: playMenu + shutdown
- ✅ GameScene: playDay + all SFX wiring + shutdown
- ✅ ShopOverlay onBuy callback
- ✅ SFX fire at animation start (handleInteract, before playAction)
- ✅ playCropReady fires from onReady callback
- ✅ stop() called via shutdown event on both scenes

**Type consistency:** `AudioManager` referenced as same import path in both MenuScene and GameScene (`../systems/AudioManager`). `stop()` signature consistent. `onBuy?: () => void` optional in ShopOverlay, matching GameScene call site.

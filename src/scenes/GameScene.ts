import Phaser from 'phaser';
import { Player } from '../systems/Player';
import {
  FarmGrid,
  interactTile,
  GRID_OFFSET_X,
  GRID_OFFSET_Y,
  TILE_SIZE,
  GRID_COLS,
  GRID_ROWS,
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
import { SaveManager, SaveData } from '../systems/SaveManager';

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
  private saveManager = new SaveManager();
  private keyS!: Phaser.Input.Keyboard.Key;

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
      (col, row) => {
        const tile = this.farmGrid.getTileAt(col, row);
        if (tile) {
          this.farmGrid.setTileAt(col, row, { status: 'wilted', cropType: tile.cropType });
          this.updateHint();
        }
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
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);

    this.physics.world.setBounds(0, 0, width, height);

    const saved = this.saveManager.load();
    if (saved) {
      this.restoreFromSave(saved);
    }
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
    if (Phaser.Input.Keyboard.JustDown(this.keyB)) {
      this.openShop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyG)) {
      this.scene.start('GameOverScene');
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyS)) {
      this.saveManager.save(this.buildSaveData());
      this.hud.showSaved();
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
      this.cropManager.startWiltTimer(col, row);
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
      wilted:  '[E] Clear',
    };
    this.hud.updateHint(hints[tile.status] ?? '');
  }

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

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
import { TimerHUD } from '../ui/TimerHUD';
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
  private timerHUD!: TimerHUD;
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

    this.hud = new HUD(this);
    this.hud.updateGold(this.economy.gold);
    this.hud.updateSeed(this.economy.selectedCrop);
    this.timerHUD = new TimerHUD(this);

    const kb = this.input.keyboard!;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.keyB = kb.addKey(Phaser.Input.Keyboard.KeyCodes.B);
    this.keyG = kb.addKey(Phaser.Input.Keyboard.KeyCodes.G);

    this.physics.world.setBounds(0, 0, width, height);
  }

  update(_time: number, delta: number): void {
    this.timerHUD.update(this.cropManager.getGrowingEntries());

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

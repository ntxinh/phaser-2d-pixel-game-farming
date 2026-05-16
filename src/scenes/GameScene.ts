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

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
  private onBuy?: () => void;

  constructor(scene: Phaser.Scene, economy: Economy, onClose: () => void, onBuy?: () => void) {
    this.economy = economy;
    this.onClose = onClose;
    this.onBuy = onBuy;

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
      const icon = scene.add.image(OX + 295, y + 12, 'spring-crops', crop.itemFrame)
        .setDisplaySize(28, 28);
      this.container.add(icon);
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
      this.onBuy?.();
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

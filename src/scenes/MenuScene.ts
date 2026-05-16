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

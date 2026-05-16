import Phaser from 'phaser';

export class GameOverScene extends Phaser.Scene {
  constructor() { super('GameOverScene'); }

  create(): void {
    const { width, height } = this.scale;

    this.add.rectangle(width / 2, height / 2, width, height, 0x1a0000);
    this.add.text(width / 2, height / 2 - 40, 'GAME OVER', {
      fontFamily: "'Press Start 2P'", fontSize: '28px', color: '#ff4444',
    }).setOrigin(0.5);
    this.add.text(width / 2, height / 2 + 20, 'Press ENTER to return', {
      fontFamily: "'Press Start 2P'", fontSize: '12px', color: '#ffffff',
    }).setOrigin(0.5);

    this.input.keyboard!.once('keydown-ENTER', () => {
      this.scene.start('MenuScene');
    });
  }
}

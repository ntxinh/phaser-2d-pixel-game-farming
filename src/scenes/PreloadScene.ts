import Phaser from 'phaser';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('PreloadScene'); }

  preload(): void {
    const { width, height } = this.scale;

    // Progress bar
    const box = this.add.graphics();
    box.fillStyle(0x222222);
    box.fillRect(width / 2 - 160, height / 2 - 25, 320, 50);

    const bar = this.add.graphics();
    this.load.on('progress', (value: number) => {
      bar.clear();
      bar.fillStyle(0x4ade80);
      bar.fillRect(width / 2 - 155, height / 2 - 20, 310 * value, 40);
    });

    this.load.spritesheet('character', 'assets/character.png', {
      frameWidth: 32,
      frameHeight: 32,
    });
  }

  create(): void {
    // Wait for Google Fonts CSS font to fully load before showing text-heavy scenes
    document.fonts.ready.then(() => {
      this.scene.start('MenuScene');
    });
  }
}

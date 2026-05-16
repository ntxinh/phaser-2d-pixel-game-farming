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

    this.load.spritesheet('tileset_grass', 'assets/Tilesets/tileset_grass.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    this.load.spritesheet('tileset_tiled_watered', 'assets/Tilesets/tileset_tiled_watered.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    this.load.spritesheet('spring-crops', 'assets/Crops/spring-crops.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    this.load.spritesheet('baby-chicken', 'assets/Animals/baby-chicken-sheet.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    this.load.spritesheet('chicken', 'assets/Animals/chicken-sheet.png', {
      frameWidth: 16,
      frameHeight: 16,
    });

    this.load.spritesheet('cow', 'assets/Animals/cow-sheet.png', {
      frameWidth: 16,
      frameHeight: 16,
    });
  }

  create(): void {
    // Wait for Google Fonts CSS font to fully load before showing text-heavy scenes
    document.fonts.ready.then(() => {
      this.scene.start('MenuScene');
    });
  }
}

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
      frameWidth: 32,
      frameHeight: 32,
    });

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
    this.load.audio('sfx-pet', 'assets/audio/sfx-pet.ogg');
  }

  create(): void {
    // Wait for Google Fonts CSS font to fully load before showing text-heavy scenes
    document.fonts.ready.then(() => {
      this.scene.start('MenuScene');
    });
  }
}

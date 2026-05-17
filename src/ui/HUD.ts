import Phaser from 'phaser';
import { CropType } from '../data/crops';
import { Season, DayPhase } from '../systems/TimeManager';

const FONT = { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffffff' };

export class HUD {
  private scene: Phaser.Scene;
  private goldText: Phaser.GameObjects.Text;
  private seedText: Phaser.GameObjects.Text;
  private hintText: Phaser.GameObjects.Text;
  private timeText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const W = scene.scale.width;
    const H = scene.scale.height;

    this.goldText = scene.add
      .text(12, 12, 'Gold: 10g', FONT)
      .setScrollFactor(0)
      .setDepth(10);

    this.seedText = scene.add
      .text(W - 12, 12, 'Seed: None', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.timeText = scene.add
      .text(W / 2, 12, 'SPRING DAY 1 [DAY]', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.hintText = scene.add
      .text(W / 2, H - 28, '', { ...FONT, align: 'center' })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(10);

    scene.add
      .text(W - 12, H - 28, '[B] Shop', { ...FONT, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
  }

  updateGold(gold: number): void {
    this.goldText.setText(`Gold: ${gold}g`);
  }

  updateSeed(cropType: CropType | null): void {
    this.seedText.setText(`Seed: ${cropType ?? 'None'}`);
  }

  updateHint(hint: string): void {
    this.hintText.setText(hint);
  }

  updateTime(day: number, season: Season, phase: DayPhase): void {
    this.timeText.setText(`${season.toUpperCase()} DAY ${day} [${phase.toUpperCase()}]`);
  }

  showReward(x: number, y: number, label: string): void {
    const text = this.scene.add
      .text(x, y - 20, label, { fontFamily: "'Press Start 2P'", fontSize: '10px', color: '#ffd700' })
      .setOrigin(0.5, 1)
      .setDepth(30);
    this.scene.tweens.add({
      targets: text,
      y: y - 60,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    });
  }

  showSaved(): void {
    const cx = this.scene.scale.width / 2;
    const cy = this.scene.scale.height / 2 - 40;
    const text = this.scene.add
      .text(cx, cy, 'SAVED', { fontFamily: "'Press Start 2P'", fontSize: '14px', color: '#00ff88' })
      .setOrigin(0.5)
      .setDepth(30);
    this.scene.tweens.add({
      targets: text,
      alpha: 0,
      duration: 1000,
      delay: 500,
      onComplete: () => text.destroy(),
    });
  }
}

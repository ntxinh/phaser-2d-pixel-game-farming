import Phaser from 'phaser';
import { GrowingEntry } from '../systems/CropManager';

const FONT_LABEL = { fontFamily: "'Press Start 2P'", fontSize: '9px', color: '#aaffaa' };
const FONT_ENTRY = { fontFamily: "'Press Start 2P'", fontSize: '8px', color: '#ffff88' };

export class TimerHUD {
  private labelText: Phaser.GameObjects.Text;
  private entriesText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const W = scene.scale.width;

    this.labelText = scene.add
      .text(W - 12, 36, '', FONT_LABEL)
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);

    this.entriesText = scene.add
      .text(W - 12, 52, '', { ...FONT_ENTRY, align: 'right' })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
  }

  update(entries: GrowingEntry[]): void {
    if (entries.length === 0) {
      this.labelText.setText('');
      this.entriesText.setText('');
      return;
    }

    this.labelText.setText('Growing:');

    const lines = entries.map(e => {
      const secs = Math.ceil(e.remaining / 1000);
      const name = e.cropType.charAt(0).toUpperCase() + e.cropType.slice(1);
      return `${name}(${e.col},${e.row}) ${secs}s`;
    });
    this.entriesText.setText(lines);
  }
}

import Phaser from 'phaser';

export type Facing = 'up' | 'down' | 'left' | 'right';

const SPEED = 80;
const COLS = 7;  // columns in character.png spritesheet

export class Player {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  private cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
  };
  private _facing: Facing = 'down';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.sprite = scene.physics.add.sprite(x, y, 'character');
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setDepth(5);

    this.cursors = scene.input.keyboard!.createCursorKeys();
    const kb = scene.input.keyboard!;
    this.wasd = {
      up:    kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      down:  kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      left:  kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };

    this.createAnims(scene);
    this.sprite.play('idle-down');
  }

  get facing(): Facing { return this._facing; }
  get x(): number { return this.sprite.x; }
  get y(): number { return this.sprite.y; }

  private createAnims(scene: Phaser.Scene): void {
    // character.png rows (0-indexed). User spec rows are 1-indexed:
    // row 1=idle-down, row 2=walk-down, row 3=idle-up, row 4=walk-up,
    // row 5=idle-right, row 6=walk-right, row 7=idle-left, row 8=walk-left
    const defs: Array<[string, number, number, number, number]> = [
      // [key, sheetRow, firstFrame, lastFrame, repeat]
      ['idle-down',  0, 0, 3, -1],
      ['walk-down',  1, 0, 6, -1],
      ['idle-up',    2, 0, 3, -1],
      ['walk-up',    3, 0, 6, -1],
      ['idle-right', 4, 0, 3, -1],
      ['walk-right', 5, 0, 6, -1],
      ['idle-left',  6, 0, 3, -1],
      ['walk-left',  7, 0, 6, -1],
    ];

    for (const [key, sheetRow, start, end, repeat] of defs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers('character', {
          start: sheetRow * COLS + start,
          end:   sheetRow * COLS + end,
        }),
        frameRate: 8,
        repeat,
      });
    }
  }

  update(): void {
    const up    = this.cursors.up.isDown    || this.wasd.up.isDown;
    const down  = this.cursors.down.isDown  || this.wasd.down.isDown;
    const left  = this.cursors.left.isDown  || this.wasd.left.isDown;
    const right = this.cursors.right.isDown || this.wasd.right.isDown;

    let vx = 0;
    let vy = 0;
    if (left)  vx = -SPEED;
    if (right) vx =  SPEED;
    if (up)    vy = -SPEED;
    if (down)  vy =  SPEED;

    this.sprite.setVelocity(vx, vy);

    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) >= Math.abs(vy)) {
        this._facing = vx > 0 ? 'right' : 'left';
        this.sprite.play(vx > 0 ? 'walk-right' : 'walk-left', true);
      } else {
        this._facing = vy > 0 ? 'down' : 'up';
        this.sprite.play(vy > 0 ? 'walk-down' : 'walk-up', true);
      }
    } else {
      const idleMap: Record<Facing, string> = {
        down: 'idle-down', up: 'idle-up', left: 'idle-left', right: 'idle-right',
      };
      this.sprite.play(idleMap[this._facing], true);
    }
  }
}

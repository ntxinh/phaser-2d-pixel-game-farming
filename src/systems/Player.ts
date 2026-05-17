import Phaser from 'phaser';

export type Facing = 'up' | 'down' | 'left' | 'right';

const SPEED = 80;
const COLS = 7;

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
  private _isAnimating = false;
  private _currentAnim = '';

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.sprite = scene.physics.add.sprite(x, y, 'character');
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setDepth(5);
    this.sprite.setScale(2);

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
  get isAnimating(): boolean { return this._isAnimating; }

  playAction(animKey: string, onComplete: () => void): void {
    this._isAnimating = true;
    this.sprite.setVelocity(0, 0);
    this._currentAnim = animKey;
    this.sprite
      .play(animKey, true)
      .once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        this._isAnimating = false;
        onComplete();
        const idleKey = `idle-${this._facing}`;
        this._currentAnim = idleKey;
        this.sprite.play(idleKey, true);
      });
  }

  private createAnims(scene: Phaser.Scene): void {
    // character.png rows (0-indexed). 1-indexed per asset spec:
    // rows 1–8: idle + walk (4 dirs). rows 10–17: watering + action (4 dirs each).
    const defs: Array<[string, number, number, number, number, number]> = [
      // Movement: idle=2 frames, walk=6 frames (rows 1-8, 0-indexed 0-7)
      ['idle-down',  0, 0, 1, -1, 3],
      ['walk-down',  1, 0, 5, -1, 8],
      ['idle-up',    2, 0, 1, -1, 3],
      ['walk-up',    3, 0, 5, -1, 8],
      ['idle-right', 4, 0, 1, -1, 3],
      ['walk-right', 5, 0, 5, -1, 8],
      ['idle-left',  6, 0, 1, -1, 3],
      ['walk-left',  7, 0, 5, -1, 8],
      // Watering: 5 frames each (rows 10-13, 0-indexed 9-12)
      ['water-up',    9,  0, 4, 0, 8],
      ['water-down',  10, 0, 4, 0, 8],
      ['water-right', 11, 0, 4, 0, 8],
      ['water-left',  12, 0, 4, 0, 8],
      // Action (till/plant/harvest): rows 14-17 (0-indexed 13-16); row 16=action-up has 6 frames
      ['action-down',  13, 0, 6, 0, 8],
      ['action-right', 14, 0, 6, 0, 8],
      ['action-left',  15, 0, 6, 0, 8],
      ['action-up',    16, 0, 5, 0, 8],
    ];

    for (const [key, sheetRow, start, end, repeat, frameRate] of defs) {
      if (scene.anims.exists(key)) continue;
      scene.anims.create({
        key,
        frames: scene.anims.generateFrameNumbers('character', {
          start: sheetRow * COLS + start,
          end:   sheetRow * COLS + end,
        }),
        frameRate,
        repeat,
      });
    }
  }

  update(): void {
    if (this._isAnimating) return;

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

    let animKey: string;
    if (vx !== 0 || vy !== 0) {
      if (Math.abs(vx) >= Math.abs(vy)) {
        this._facing = vx > 0 ? 'right' : 'left';
        animKey = vx > 0 ? 'walk-right' : 'walk-left';
      } else {
        this._facing = vy > 0 ? 'down' : 'up';
        animKey = vy > 0 ? 'walk-down' : 'walk-up';
      }
    } else {
      const idleMap: Record<Facing, string> = {
        down: 'idle-down', up: 'idle-up', left: 'idle-left', right: 'idle-right',
      };
      animKey = idleMap[this._facing];
    }
    if (animKey !== this._currentAnim) {
      this._currentAnim = animKey;
      this.sprite.play(animKey, true);
    }
  }
}

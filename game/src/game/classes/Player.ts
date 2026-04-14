import * as Phaser from 'phaser';
import { Direction, PapiConfig } from '../constants/index';

type Keys = {
    up:    Phaser.Input.Keyboard.Key;
    down:  Phaser.Input.Keyboard.Key;
    left:  Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    z:     Phaser.Input.Keyboard.Key;
    q:     Phaser.Input.Keyboard.Key;
    s:     Phaser.Input.Keyboard.Key;
    d:     Phaser.Input.Keyboard.Key;
};

export class Player
{
    readonly sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    private keys: Keys;
    private facing: Direction = Direction.Down;

    constructor (scene: Phaser.Scene, x?: number, y?: number)
    {
        this.sprite = scene.physics.add.sprite(
            x ?? scene.scale.width  / 2,
            y ?? scene.scale.height / 2,
            PapiConfig.texture,
            `idle_${Direction.Down}_0`
        );
        this.sprite.setScale(PapiConfig.scale);
        this.sprite.setDepth(10);
        this.sprite.setCollideWorldBounds(true);
        this.sprite.play(`papi-idle-${Direction.Down}`);

        const kb = scene.input.keyboard!;
        const K  = Phaser.Input.Keyboard.KeyCodes;

        this.keys = {
            up:    kb.addKey(K.UP),
            down:  kb.addKey(K.DOWN),
            left:  kb.addKey(K.LEFT),
            right: kb.addKey(K.RIGHT),
            z:     kb.addKey(K.Z),
            q:     kb.addKey(K.Q),
            s:     kb.addKey(K.S),
            d:     kb.addKey(K.D),
        };
    }

    private frozen = false;

    freeze (): void
    {
        this.frozen = true;
        this.sprite.setVelocity(0, 0);
        this.sprite.play(`papi-idle-${this.facing}`);
    }

    unfreeze (): void
    {
        this.frozen = false;
    }

    update (): void
    {
        if (this.frozen) return;
        const { up, down, left, right, z, q, s, d } = this.keys;

        const goLeft  = left.isDown  || q.isDown;
        const goRight = right.isDown || d.isDown;
        const goUp    = up.isDown    || z.isDown;
        const goDown  = down.isDown  || s.isDown;

        const vx = goRight ? PapiConfig.speed : goLeft ? -PapiConfig.speed : 0;
        const vy = goDown  ? PapiConfig.speed : goUp   ? -PapiConfig.speed : 0;

        this.sprite.setVelocity(vx, vy);

        if      (goRight) this.facing = Direction.Right;
        else if (goLeft)  this.facing = Direction.Left;
        else if (goDown)  this.facing = Direction.Down;
        else if (goUp)    this.facing = Direction.Up;

        const moving  = vx !== 0 || vy !== 0;
        const animKey = `papi-${moving ? 'run' : 'idle'}-${this.facing}`;

        if (this.sprite.anims.currentAnim?.key !== animKey) {
            this.sprite.play(animKey);
        }
    }
}

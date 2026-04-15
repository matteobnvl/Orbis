import * as Phaser from 'phaser';
import { Enemy } from './Enemy';
import { FRAMES_PER_DIR, IDLE_ROW, RUN_ROW, DIRS, rowFrames } from '../utils/skeletonAnimations';

// ── Constantes du squelette ──────────────────────────────────────────────────
const HP         = 60;
const SPEED      = 50;
const DAMAGE     = 8;
const ATTACK_CD  = 1000; // ms entre deux attaques au contact

const SCALE      = 1.5;

// ─────────────────────────────────────────────────────────────────────────────

export class Skeleton extends Enemy
{
    constructor (scene: Phaser.Scene, x: number, y: number)
    {
        super(scene, x, y, 'skeleton', HP, SPEED, DAMAGE, ATTACK_CD);
        this.sprite.setScale(SCALE);

        // Hitbox centrée sur le bas du sprite (moitié inférieure)
        // → assez large pour bloquer sur les murs/échelles, pas trop grande pour le contact joueur
        this.sprite.body.setSize(12, 18);
        this.sprite.body.setOffset(2, 14);

        this.registerAnimations(scene);
        this.sprite.play('skeleton-idle-down');
    }

    // ─── Animation directionnelle ────────────────────────────────────────────

    override update (playerX: number, playerY: number): void
    {
        if (!this.isAlive) return;
        super.update(playerX, playerY);

        const vx = this.sprite.body.velocity.x;
        const vy = this.sprite.body.velocity.y;
        const moving = Math.abs(vx) > 2 || Math.abs(vy) > 2;

        let dir: string;
        if (Math.abs(vx) >= Math.abs(vy)) {
            dir = vx >= 0 ? 'right' : 'left';
        } else {
            dir = vy >= 0 ? 'down' : 'up';
        }

        const animKey = `skeleton-${moving ? 'run' : 'idle'}-${dir}`;
        if (this.sprite.anims.currentAnim?.key !== animKey) {
            this.sprite.play(animKey, true);
        }
    }

    // ─── Enregistrement des animations ───────────────────────────────────────

    private registerAnimations (scene: Phaser.Scene): void
    {
        for (const { key, col } of DIRS) {
            const idleKey = `skeleton-idle-${key}`;
            const runKey  = `skeleton-run-${key}`;

            if (!scene.anims.exists(idleKey)) {
                scene.anims.create({
                    key:       idleKey,
                    frames:    scene.anims.generateFrameNumbers('skeleton', rowFrames(IDLE_ROW, col, FRAMES_PER_DIR)),
                    frameRate: 6,
                    repeat:    -1,
                });
            }
            if (!scene.anims.exists(runKey)) {
                scene.anims.create({
                    key:       runKey,
                    frames:    scene.anims.generateFrameNumbers('skeleton', rowFrames(RUN_ROW, col, FRAMES_PER_DIR)),
                    frameRate: 8,
                    repeat:    -1,
                });
            }
        }
    }
}

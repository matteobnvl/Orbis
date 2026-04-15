import * as Phaser from 'phaser';
import { Enemy } from './Enemy';

// ── Constantes du boss ───────────────────────────────────────────────────────
const BOSS_HP        = 250;
const BOSS_SPEED     = 28;
const BOSS_DAMAGE    = 25;
const BOSS_ATTACK_CD = 1500;
const BOSS_SCALE     = 3.0;   // plus grand que les squelettes (scale 1.5)

const DASH_CD        = 12000; // ms entre deux opportunités de dash
const DASH_DURATION  = 250;   // ms de durée du dash
const DASH_SPEED     = 140;   // px/s pendant le dash

// Même layout spritesheet que Skeleton (16×32, 24 cols × 3 rows)
const COLS           = 24;
const FRAMES_PER_DIR = 6;

function rowFrames (row: number, colStart: number, count: number) {
    const base = row * COLS + colStart;
    return { start: base, end: base + count - 1 };
}

const IDLE_ROW = 1;
const RUN_ROW  = 2;
const DIRS: Array<{ key: string; col: number }> = [
    { key: 'right', col: 0  },
    { key: 'up',    col: 6  },
    { key: 'left',  col: 12 },
    { key: 'down',  col: 18 },
];

// ─────────────────────────────────────────────────────────────────────────────

export class SkeletonBoss extends Enemy
{
    private onSpawnMinion:    (x: number, y: number) => void;
    private passedThresholds  = new Set<number>();

    private isDashing  = false;
    private nextDashTs: number;

    constructor (
        scene:          Phaser.Scene,
        x:              number,
        y:              number,
        onSpawnMinion:  (x: number, y: number) => void,
    ) {
        super(scene, x, y, 'skeleton', BOSS_HP, BOSS_SPEED, BOSS_DAMAGE, BOSS_ATTACK_CD);
        this.onSpawnMinion  = onSpawnMinion;
        this.nextDashTs     = scene.time.now + 3000; // premier dash 3 s après spawn

        this.aggroRange   = 150;
        this.patrolRadius = 80;

        this.sprite.setScale(BOSS_SCALE);

        // Hitbox centrée sur le bas du sprite
        this.sprite.body.setSize(12, 18);
        this.sprite.body.setOffset(2, 14);

        this.registerAnimations(scene);
        this.sprite.play('skeleton-idle-down');

        // Spawn 2 squelettes dès l'apparition
        this.spawnMinionsAround(2);
    }

    // ─── Dégâts + seuils de spawn ────────────────────────────────────────────

    override takeDamage (amount: number): boolean
    {
        const died = super.takeDamage(amount);
        if (!died) this.checkSpawnThresholds();
        return died;
    }

    // ─── Update ──────────────────────────────────────────────────────────────

    override update (playerX: number, playerY: number): void
    {
        if (!this.isAlive) return;

        const now = this.scene.time.now;

        // Dash uniquement quand aggro et cooldown écoulé
        if (!this.isDashing && this.isAggro && now >= this.nextDashTs) {
            this.startDash(playerX, playerY, now);
        }

        if (this.isDashing) {
            // Pendant le dash : on ne réécrase pas la vélocité, juste depth
            this.sprite.setDepth(this.sprite.y);
        } else {
            super.update(playerX, playerY);
        }

        // Animation directionnelle
        this.updateDirectionAnim();
    }

    // ─── Privé ───────────────────────────────────────────────────────────────

    private startDash (playerX: number, playerY: number, now: number): void
    {
        this.isDashing  = true;
        this.nextDashTs = now + DASH_CD;

        const angle = Phaser.Math.Angle.Between(
            this.sprite.x, this.sprite.y, playerX, playerY,
        );
        this.sprite.body.setVelocity(
            Math.cos(angle) * DASH_SPEED,
            Math.sin(angle) * DASH_SPEED,
        );
        this.sprite.setTint(0xff6600); // orange pendant le dash

        this.scene.time.delayedCall(DASH_DURATION, () => {
            if (this.sprite.active) {
                this.sprite.clearTint();
                this.isDashing = false;
            }
        });
    }

    private checkSpawnThresholds (): void
    {
        const pct = this.hp / this.maxHp;
        for (const threshold of [0.75, 0.50, 0.25]) {
            if (pct <= threshold && !this.passedThresholds.has(threshold)) {
                this.passedThresholds.add(threshold);
                this.spawnMinionsAround(2);
                // Déclenche un dash immédiat à 50% de vie
                if (threshold === 0.50) {
                    this.nextDashTs = 0;
                }
            }
        }
    }

    private spawnMinionsAround (count: number): void
    {
        for (let i = 0; i < count; i++) {
            const angle = (i / Math.max(count, 1)) * Math.PI * 2 + Math.random() * 0.8;
            const dist  = 55 + Math.random() * 35;
            this.onSpawnMinion(
                this.sprite.x + Math.cos(angle) * dist,
                this.sprite.y + Math.sin(angle) * dist,
            );
        }
    }

    private updateDirectionAnim (): void
    {
        const vx = this.sprite.body.velocity.x;
        const vy = this.sprite.body.velocity.y;
        const moving = Math.abs(vx) > 2 || Math.abs(vy) > 2;

        const dir = Math.abs(vx) >= Math.abs(vy)
            ? (vx >= 0 ? 'right' : 'left')
            : (vy >= 0 ? 'down'  : 'up');

        const animKey = `skeleton-${moving ? 'run' : 'idle'}-${dir}`;
        if (this.sprite.anims.currentAnim?.key !== animKey) {
            this.sprite.play(animKey, true);
        }
    }

    private registerAnimations (scene: Phaser.Scene): void
    {
        for (const { key, col } of DIRS) {
            if (!scene.anims.exists(`skeleton-idle-${key}`)) {
                scene.anims.create({
                    key:       `skeleton-idle-${key}`,
                    frames:    scene.anims.generateFrameNumbers('skeleton', rowFrames(IDLE_ROW, col, FRAMES_PER_DIR)),
                    frameRate: 6,
                    repeat:    -1,
                });
            }
            if (!scene.anims.exists(`skeleton-run-${key}`)) {
                scene.anims.create({
                    key:       `skeleton-run-${key}`,
                    frames:    scene.anims.generateFrameNumbers('skeleton', rowFrames(RUN_ROW, col, FRAMES_PER_DIR)),
                    frameRate: 8,
                    repeat:    -1,
                });
            }
        }
    }
}

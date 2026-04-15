import * as Phaser from 'phaser';

const HP_BAR_W = 18;
const HP_BAR_H = 3;

/**
 * Classe de base pour tous les ennemis.
 * Gère : déplacement vers le joueur, HP, barre de vie, cooldown d'attaque,
 * zone d'aggro et déplacement aléatoire hors aggro.
 */
export abstract class Enemy
{
    readonly sprite:     Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
    protected scene:     Phaser.Scene;
    protected hp:        number;
    protected maxHp:     number;
    protected speed:     number;

    readonly damage:     number;      // dégâts par attaque au contact
    readonly attackCdMs: number;      // cooldown entre deux attaques (ms)
    private  attackTs    = 0;         // timestamp du prochain coup autorisé
    private  hitInvincible = false;   // iframes après un coup reçu

    // ── Aggro / patrouille ──────────────────────────────────────────────────
    protected aggroRange   = 120;     // distance d'activation (px monde)
    protected patrolRadius = 100;     // rayon de déambulation hors aggro
    protected patrolCenter = { x: 0, y: 0 };
    protected isAggro      = false;

    // Layer de collision utilisé pour le test de ligne de vue
    losBlocker: Phaser.Tilemaps.TilemapLayer | null = null;

    // Callback optionnel déclenché juste avant la destruction du sprite
    onDeathCallback: (() => void) | null = null;

    private wanderTarget:    Phaser.Math.Vector2 | null = null;
    private wanderIdleUntil = 0;

    private hpBg: Phaser.GameObjects.Graphics;
    private hpFg: Phaser.GameObjects.Graphics;

    constructor (
        scene:      Phaser.Scene,
        x:          number,
        y:          number,
        textureKey: string,
        hp:         number,
        speed:      number,
        damage:     number,
        attackCdMs: number,
    ) {
        this.scene      = scene;
        this.hp         = hp;
        this.maxHp      = hp;
        this.speed      = speed;
        this.damage     = damage;
        this.attackCdMs = attackCdMs;

        this.patrolCenter = { x, y };

        this.sprite = scene.physics.add.sprite(x, y, textureKey);
        this.sprite.setCollideWorldBounds(true);

        this.hpBg = scene.add.graphics();
        this.hpFg = scene.add.graphics();
        this.redrawBar();
    }

    // ─── Accesseurs ────────────────────────────────────────────────────────────

    get isAlive (): boolean
    {
        return this.sprite.active && this.hp > 0;
    }

    // ─── Combat ────────────────────────────────────────────────────────────────

    /**
     * Inflige des dégâts à l'ennemi.
     * @returns true si l'ennemi vient de mourir.
     */
    takeDamage (amount: number): boolean
    {
        if (!this.isAlive || this.hitInvincible) return false;

        this.hp = Math.max(0, this.hp - amount);

        // Flash blanc + iframes 150 ms pour éviter les multi-hits de groupe
        this.hitInvincible = true;
        this.sprite.setTint(0xffffff);
        this.scene.time.delayedCall(150, () => {
            if (this.sprite.active) {
                this.sprite.clearTint();
                this.hitInvincible = false;
            }
        });

        this.redrawBar();
        if (this.hp <= 0) { this.onDeath(); return true; }
        return false;
    }

    /**
     * Tente une attaque.
     * @returns true si le cooldown était écoulé (attaque consommée).
     */
    tryAttack (now: number): boolean
    {
        if (now < this.attackTs) return false;
        this.attackTs = now + this.attackCdMs;
        this.scene.sound.play('son_mobs');
        return true;
    }

    // ─── Update ────────────────────────────────────────────────────────────────

    update (playerX: number, playerY: number): void
    {
        if (!this.isAlive) return;

        const dist = Phaser.Math.Distance.Between(
            this.sprite.x, this.sprite.y, playerX, playerY,
        );

        // Aggro : nécessite ligne de vue + portée ; de-aggro si trop loin
        if (dist < this.aggroRange && this.hasLineOfSight(playerX, playerY)) {
            this.isAggro = true;
        } else if (dist > this.aggroRange * 1.5) {
            this.isAggro = false;
        }

        if (this.isAggro) {
            const angle = Phaser.Math.Angle.Between(
                this.sprite.x, this.sprite.y, playerX, playerY,
            );
            this.sprite.body.setVelocity(
                Math.cos(angle) * this.speed,
                Math.sin(angle) * this.speed,
            );
        } else {
            this.updateWander();
        }

        this.sprite.setDepth(this.sprite.y);
        this.redrawBar();
    }

    /**
     * Vérifie qu'aucun tile de collision ne bloque le segment ennemi→joueur.
     * Échantillonne 12 points régulièrement espacés sur la ligne.
     */
    private hasLineOfSight (playerX: number, playerY: number): boolean
    {
        if (!this.losBlocker) return true;
        const steps = 12;
        const dx = (playerX - this.sprite.x) / steps;
        const dy = (playerY - this.sprite.y) / steps;
        for (let i = 1; i < steps; i++) {
            const tile = this.losBlocker.getTileAtWorldXY(
                this.sprite.x + dx * i,
                this.sprite.y + dy * i,
            );
            if (tile && tile.collides) return false;
        }
        return true;
    }

    /** Déambulation aléatoire dans la zone de patrouille. */
    private updateWander (): void
    {
        const now = this.scene.time.now;

        // Pause entre deux déplacements
        if (now < this.wanderIdleUntil) {
            this.sprite.body.setVelocity(0, 0);
            return;
        }

        // Cible atteinte ou pas de cible → en choisir une nouvelle après une pause
        const arrived = this.wanderTarget !== null
            && Phaser.Math.Distance.Between(
                this.sprite.x, this.sprite.y,
                this.wanderTarget.x, this.wanderTarget.y,
            ) < 12;

        if (!this.wanderTarget || arrived) {
            const angle  = Math.random() * Math.PI * 2;
            const radius = Math.random() * this.patrolRadius;
            this.wanderTarget = new Phaser.Math.Vector2(
                this.patrolCenter.x + Math.cos(angle) * radius,
                this.patrolCenter.y + Math.sin(angle) * radius,
            );
            // Pause de 0.8 – 2.3 s avant de bouger
            this.wanderIdleUntil = now + 800 + Math.random() * 1500;
            this.sprite.body.setVelocity(0, 0);
            return;
        }

        // Se diriger vers la cible à vitesse réduite
        const angle = Phaser.Math.Angle.Between(
            this.sprite.x, this.sprite.y,
            this.wanderTarget.x, this.wanderTarget.y,
        );
        this.sprite.body.setVelocity(
            Math.cos(angle) * this.speed * 0.4,
            Math.sin(angle) * this.speed * 0.4,
        );
    }

    // ─── Nettoyage ─────────────────────────────────────────────────────────────

    destroy (): void
    {
        this.hpBg.destroy();
        this.hpFg.destroy();
        if (this.sprite.active) this.sprite.destroy();
    }

    // ─── Privé ─────────────────────────────────────────────────────────────────

    protected onDeath (): void
    {
        this.sprite.setTint(0xff3333);
        this.sprite.body.setVelocity(0, 0);
        this.scene.time.delayedCall(300, () => {
            this.onDeathCallback?.();
            this.destroy();
        });
    }

    private redrawBar (): void
    {
        if (!this.sprite.active) return;
        const cx  = this.sprite.x;
        const cy  = this.sprite.y - this.sprite.displayHeight / 2 - 4;
        const x   = cx - HP_BAR_W / 2;
        const pct = this.hp / this.maxHp;

        this.hpBg.setDepth(this.sprite.depth + 1);
        this.hpFg.setDepth(this.sprite.depth + 2);

        this.hpBg.clear();
        this.hpBg.fillStyle(0x000000, 0.6);
        this.hpBg.fillRect(x - 1, cy - 1, HP_BAR_W + 2, HP_BAR_H + 2);

        this.hpFg.clear();
        this.hpFg.fillStyle(pct > 0.5 ? 0xee2222 : pct > 0.25 ? 0xff8800 : 0xff2200, 1);
        this.hpFg.fillRect(x, cy, HP_BAR_W * pct, HP_BAR_H);
    }
}

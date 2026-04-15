import * as Phaser      from 'phaser';
import { PapiConfig }   from '../constants/index';

// ─── Constantes ────────────────────────────────────────────────────────────────

const ERRANT_HP       = 3;
const ERRANT_SPEED    = 45;   // px/s
const KNOCK_FORCE     = 200;  // px/s initial après un coup
const KNOCKBACK_MS    = 450;  // durée pendant laquelle l'IA est suspendue
const FLASH_MS        = 160;

// ─── Classe ────────────────────────────────────────────────────────────────────

/**
 * Esprit de la Déchirure — ennemi du Monde Chaotique (Chapitre 2).
 * Se déplace lentement vers le joueur ; 3 PV ; meurt avec un knockback.
 */
export class Errant
{
    readonly sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;

    private hp              = ERRANT_HP;
    private knockbackUntil  = 0;
    private readonly scene: Phaser.Scene;

    constructor (scene: Phaser.Scene, x: number, y: number)
    {
        this.scene  = scene;
        this.sprite = scene.physics.add.sprite(x, y, PapiConfig.texture, 'idle_down_0');
        this.sprite.setScale(PapiConfig.scale);
        this.sprite.setTint(0xaa00ff);

        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(12, 8);
        body.setOffset(2, 18);
        body.setAllowGravity(false);

        this.sprite.play('papi-idle-down');
    }

    // ─── Mise à jour ──────────────────────────────────────────────────────────

    update (playerX: number, playerY: number): void
    {
        if (!this.sprite.active) return;

        // Depth mis à jour en permanence (même pendant le knockback)
        // +2000 pour rester au-dessus de l'overlay RT (depth 5) sur la map circulaire centrée en (0,0)
        this.sprite.setDepth(this.sprite.y + 2000);

        if (this.scene.time.now < this.knockbackUntil) return;

        const dx   = playerX - this.sprite.x;
        const dy   = playerY - this.sprite.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 12) {
            this.sprite.setVelocity(
                (dx / dist) * ERRANT_SPEED,
                (dy / dist) * ERRANT_SPEED,
            );
        } else {
            this.sprite.setVelocity(0, 0);
        }
    }

    // ─── Réception d'un coup ──────────────────────────────────────────────────

    /**
     * Applique un knockback et retire 1 PV.
     * @param knockDirX  composante X normalisée du vecteur de knockback
     * @param knockDirY  composante Y normalisée du vecteur de knockback
     * @returns          true si l'Errant vient de mourir
     */
    hit (knockDirX: number, knockDirY: number, knockMult = 1): boolean
    {
        this.knockbackUntil = this.scene.time.now + KNOCKBACK_MS;

        (this.sprite.body as Phaser.Physics.Arcade.Body)
            .setVelocity(knockDirX * KNOCK_FORCE * knockMult, knockDirY * KNOCK_FORCE * knockMult);

        // Flash blanc → retour violet selon PV restants
        this.sprite.setTint(0xffffff);
        this.scene.time.delayedCall(FLASH_MS, () => {
            if (!this.sprite.active) return;
            // Teinte de plus en plus claire à mesure que les PV baissent
            const tints = [0xaa00ff, 0xcc44ff, 0xff99ff];
            this.sprite.setTint(tints[Math.max(0, this.hp - 2)] ?? 0xff99ff);
        });

        this.hp--;

        if (this.hp <= 0) {
            this.sprite.setActive(false).setVisible(false);
            this.sprite.destroy();
            return true;
        }
        return false;
    }

    // ─── Accesseur ───────────────────────────────────────────────────────────

    get isDead (): boolean { return !this.sprite.active; }
}

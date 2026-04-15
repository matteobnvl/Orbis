import * as Phaser   from 'phaser';
import type { Player } from '../classes/Player';

/**
 * Gère le portail corrompu qui apparaît sur la map principale
 * après le rituel raté : spawn, animation, détection du joueur,
 * et transition vers ChaosWorld.
 */
export class CorruptedPortalManager
{
    private gfx:      Phaser.GameObjects.Graphics | null = null;
    private anchor:   Phaser.GameObjects.Image    | null = null;
    private activeAt  = 0;

    constructor (
        private scene:     Phaser.Scene,
        private getPlayer: () => Player,
        private zoneGlows: Phaser.GameObjects.Graphics[],
    ) {}

    // ── API publique ───────────────────────────────────────────────────────────

    /** Position monde du portail, ou null s'il n'existe pas encore. */
    get position (): { x: number; y: number } | null
    {
        return this.anchor ? { x: this.anchor.x, y: this.anchor.y } : null;
    }

    /**
     * Fait apparaître le portail en (x, y).
     * @param fromCinematic  Si true, ajoute un délai de 2,5 s avant que le portail soit interactif.
     */
    spawn (x: number, y: number, fromCinematic = false): void
    {
        this.scene.sound.play('son_ouverture_portail');

        // ── Halo au sol (violet pulsant) ──────────────────────────────────────
        const halo = this.scene.add.graphics().setDepth(9998);
        halo.fillStyle(0x9900ff, 0.18);
        halo.fillCircle(0, 0, 55);
        halo.setPosition(x, y + 10);
        this.scene.tweens.add({
            targets:  halo,
            scaleX:   1.15, scaleY: 1.15,
            alpha:    { from: 0.5, to: 1 },
            duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        this.zoneGlows.push(halo);

        // ── Portail dessiné en code ────────────────────────────────────────────
        const R   = 32;
        this.gfx  = this.scene.add.graphics().setDepth(9999).setPosition(x, y);
        const gfx = this.gfx;

        const drawPortal = () => {
            gfx.clear();
            for (const { r, a } of [
                { r: R * 1.6, a: 0.12 },
                { r: R * 1.2, a: 0.22 },
                { r: R,       a: 0.35 },
            ]) {
                gfx.fillStyle(0x9900ff, a);
                gfx.fillCircle(0, 0, r);
            }
            gfx.fillStyle(0x0d0018, 0.96);  gfx.fillCircle(0, 0, R * 0.62);
            gfx.lineStyle(3, 0xcc00ff, 1);  gfx.strokeCircle(0, 0, R);
            gfx.lineStyle(1.5, 0xff44ff, 0.75); gfx.strokeCircle(0, 0, R * 0.72);
            for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2;
                gfx.lineStyle(1, 0xee00ff, 0.5);
                gfx.lineBetween(0, 0, Math.cos(angle) * R * 0.65, Math.sin(angle) * R * 0.65);
            }
        };
        drawPortal();

        // Ancre invisible utilisée comme centre de collision
        this.anchor = this.scene.add.image(x, y, '__DEFAULT').setAlpha(0).setDepth(9999);

        // ── Animation : rotation + pulsation via timer ─────────────────────────
        let angle = 0;
        this.scene.time.addEvent({
            delay: 16, loop: true,
            callback: () => {
                if (!gfx.active) return;
                angle = (angle + 1.8) % 360;
                gfx.setPosition(
                    x + Math.cos(Phaser.Math.DegToRad(angle * 0.4)) * 0.5,
                    y + Math.sin(Phaser.Math.DegToRad(angle * 0.4)) * 0.5,
                );
                drawPortal();
                const s = 1 + Math.sin(Phaser.Math.DegToRad(angle * 3)) * 0.06;
                gfx.setScale(s);
            },
        });

        // Flash + secousse de spawn
        this.scene.cameras.main.flash(400, 100, 0, 100);
        this.scene.cameras.main.shake(600, 0.018);

        this.activeAt = fromCinematic ? this.scene.time.now + 2500 : 0;
    }

    /**
     * À appeler dans update(). Vérifie si le joueur entre dans le portail
     * et déclenche la transition vers ChaosWorld.
     */
    check (playerX: number, playerY: number, currentMapId: string): void
    {
        if (!this.anchor || currentMapId !== 'principale') return;
        if (this.scene.time.now < this.activeAt)          return;

        const dist = Phaser.Math.Distance.Between(playerX, playerY, this.anchor.x, this.anchor.y);
        if (dist >= 28) return;

        // Empêche tout re-trigger pendant la transition
        this.anchor = null;
        this.getPlayer().freeze();

        const cam = this.scene.cameras.main;
        cam.shake(300, 0.04);
        cam.flash(180, 140, 0, 180);
        this.scene.time.delayedCall(200, () => cam.flash(120, 255, 255, 255));
        this.scene.time.delayedCall(340, () => cam.flash(180, 0, 0, 0));
        this.scene.time.delayedCall(620, () => {
            this.scene.scene.start('ChaosWorld', { fromPortal: true });
        });
    }

    /** Nettoie les objets Phaser créés par ce manager. */
    destroy (): void
    {
        this.gfx?.destroy();    this.gfx    = null;
        this.anchor?.destroy(); this.anchor = null;
    }
}

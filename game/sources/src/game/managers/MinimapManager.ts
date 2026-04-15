import * as Phaser from 'phaser';
import { Player } from '../classes/Player';

/**
 * Provides the quest-marker world position for the current map/quest state.
 * Implemented by Game.ts via a closure over its zone references.
 */
export type QuestMarkerProvider = () => { x: number; y: number } | null;

/**
 * Manages the minimap camera, player dot, and quest-marker overlay.
 *
 * Extracted from Game.ts — all logic is identical; only the home has changed.
 */
export class MinimapManager
{
    private scene:       Phaser.Scene;
    private miniCam:     Phaser.Cameras.Scene2D.Camera        | null = null;
    private miniDot:     Phaser.GameObjects.Rectangle          | null = null;
    private miniMarker:  Phaser.GameObjects.Graphics           | null = null;
    private miniFrame:   Phaser.GameObjects.Graphics           | null = null;
    private miniOverlay: Phaser.GameObjects.RenderTexture      | null = null;

    constructor (scene: Phaser.Scene) {
        this.scene = scene;
    }

    // ─── Public API ───────────────────────────────────────────────────────────

    setup (player: Player, mapW: number, mapH: number, originX = 0, originY = 0): void
    {
        this.destroy();

        const R  = 90;                  // rayon du cercle en pixels écran
        const M  = 20;                  // marge depuis le coin bas-gauche
        const S  = R * 2;               // taille du viewport carré
        const H  = this.scene.scale.height;

        // ── Caméra minimap (bas-gauche) ───────────────────────────────────────
        this.miniCam = this.scene.cameras.add(M, H - M - S, S, S);
        this.miniCam.setZoom(0.3);
        this.miniCam.setBounds(originX, originY, mapW, mapH);
        this.miniCam.setBackgroundColor(0x080c18);
        this.miniCam.startFollow(player.sprite, true);

        // ── Masque circulaire via Filter (Phaser 4 WebGL) ─────────────────────
        const maskKey = '__minimap_circle_mask__';
        if (this.scene.textures.exists(maskKey)) this.scene.textures.remove(maskKey);
        const canvas  = document.createElement('canvas');
        canvas.width  = S;
        canvas.height = S;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, S, S);
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(R, R, R, 0, Math.PI * 2);
        ctx.fill();
        this.scene.textures.addCanvas(maskKey, canvas);
        this.miniCam.filters.internal.addMask(maskKey);

        // ── Cacher le sprite joueur, remplacé par un point ────────────────────
        this.miniCam.ignore(player.sprite);
        this.miniCam.ignore(player.projectiles);
        for (const bar of player.hpObjects) this.miniCam.ignore(bar);

        // Point joueur en espace monde (suivi dans update)
        this.miniDot = this.scene.add
            .rectangle(player.sprite.x, player.sprite.y, 14, 14, 0xff4444)
            .setDepth(99999);
        this.scene.cameras.main.ignore(this.miniDot);

        // Marqueur de quête : croix dorée, visible miniCam uniquement
        const ARM = 22; const THK = 5;
        this.miniMarker = this.scene.add.graphics().setDepth(99998).setVisible(false);
        // Contour sombre pour la lisibilité
        this.miniMarker.fillStyle(0x000000, 0.7);
        this.miniMarker.fillRect(-(ARM + 3), -(THK + 3), (ARM + 3) * 2, (THK + 3) * 2);
        this.miniMarker.fillRect(-(THK + 3), -(ARM + 3), (THK + 3) * 2, (ARM + 3) * 2);
        // Croix dorée
        this.miniMarker.fillStyle(0xffdd00, 1);
        this.miniMarker.fillRect(-ARM, -THK, ARM * 2, THK * 2);
        this.miniMarker.fillRect(-THK, -ARM, THK * 2, ARM * 2);
        this.scene.cameras.main.ignore(this.miniMarker);
    }

    update (player: Player, getMarkerPos: QuestMarkerProvider): void
    {
        if (this.miniDot) {
            this.miniDot.setPosition(player.sprite.x, player.sprite.y);
        }

        if (this.miniMarker) {
            const target = getMarkerPos();
            if (!target) {
                this.miniMarker.setVisible(false);
            } else {
                // Rayon visible en pixels monde (rayon écran ÷ zoom, avec marge de 10%)
                const R_WORLD = (90 / 0.3) * 0.88; // ≈ 264 px monde
                const px = player.sprite.x;
                const py = player.sprite.y;
                const dx = target.x - px;
                const dy = target.y - py;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 1) {
                    this.miniMarker.setVisible(false);
                } else if (dist <= R_WORLD) {
                    // Cible dans le cercle visible → position exacte
                    this.miniMarker.setPosition(target.x, target.y).setVisible(true);
                } else {
                    // Cible hors cercle → on la ramène au bord dans la bonne direction
                    this.miniMarker.setPosition(
                        px + (dx / dist) * R_WORLD,
                        py + (dy / dist) * R_WORLD,
                    ).setVisible(true);
                }
            }
        }
    }

    destroy (): void
    {
        if (this.miniCam)     { this.scene.cameras.remove(this.miniCam); this.miniCam     = null; }
        if (this.miniFrame)   { this.miniFrame.destroy();                this.miniFrame   = null; }
        if (this.miniDot)     { this.miniDot.destroy();                  this.miniDot     = null; }
        if (this.miniMarker)  { this.miniMarker.destroy();               this.miniMarker  = null; }
        if (this.miniOverlay) { this.miniOverlay.destroy();              this.miniOverlay = null; }
        if (this.scene.textures.exists('__minimap_circle_mask__')) {
            this.scene.textures.remove('__minimap_circle_mask__');
        }
    }
}

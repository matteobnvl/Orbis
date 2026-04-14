import * as Phaser from 'phaser';
import { Biome, BIOMES }   from '../constants/biomes';
import { ChunkManager }    from './ChunkManager';

export interface MapConfig {
    radius?: number;
    biome?:  Biome;
    seed?:   number;
}

export class MapGenerator
{
    readonly walls:  Phaser.Physics.Arcade.StaticGroup;
    readonly cx:     number = 0;
    readonly cy:     number = 0;
    readonly radius: number;
    readonly biome:  Biome;
    readonly seed:   number;

    private baseGraphics: Phaser.GameObjects.Graphics[];
    private chunks:       ChunkManager;

    // ── Overlay circulaire ─────────────────────────────────────────────────────
    // Un RenderTexture screen-space rempli de la couleur void dont on efface le
    // cercle chaque frame → tout ce qui dépasse le cercle est masqué.
    private overlayRT:  Phaser.GameObjects.RenderTexture | null = null;
    private eraseG:     Phaser.GameObjects.Graphics;
    private lastSr     = -1; // radius en pixels écran (recalculé si zoom change)

    constructor (
        private readonly scene: Phaser.Scene,
        { radius = 2400, biome = Biome.Nature, seed = 0 }: MapConfig = {}
    ) {
        this.baseGraphics = [];
        this.radius = radius;
        this.biome  = biome;
        this.seed   = seed;
        this.walls  = scene.physics.add.staticGroup();

        this.eraseG = scene.add.graphics();
        this.eraseG.setVisible(false);
        this.eraseG.setDepth(-1000);

        this.drawGround();
        this.buildBoundary();

        this.chunks = new ChunkManager(scene, seed, biome, radius, this.walls);
        this.chunks.update(0, 0);
    }

    /** À appeler dans Game.update() avec la position du joueur. */
    update (playerX: number, playerY: number): void {
        this.chunks.update(playerX, playerY);
        this.updateOverlay();
    }

    applyBounds (): void
    {
        const pad  = this.radius * 1.2;
        const x    = this.cx - pad;
        const y    = this.cy - pad;
        const size = pad * 2;

        this.scene.physics.world.setBounds(x, y, size, size);

        const cam = this.scene.cameras.main;
        cam.setBounds(x, y, size, size);
        cam.setBackgroundColor(BIOMES[this.biome].background);

        // Crée le RenderTexture overlay à la taille de l'écran
        this.rebuildOverlay(cam.width, cam.height);
    }

    destroy (): void
    {
        this.overlayRT?.destroy();
        this.overlayRT = null;
        this.eraseG.destroy();
        this.chunks.destroy();
        this.baseGraphics.forEach(g => g.destroy());
        this.baseGraphics = [];
        this.walls.clear(true, true);
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────

    private rebuildOverlay (w: number, h: number): void
    {
        this.overlayRT?.destroy();
        this.overlayRT = this.scene.add.renderTexture(0, 0, w, h);
        this.overlayRT.setScrollFactor(0);
        this.overlayRT.setDepth(5); // au-dessus des tiles(1,2), sous le joueur(10)
        this.lastSr = -1;           // force le redraw de eraseG
    }

    private updateOverlay (): void
    {
        if (!this.overlayRT) return;

        const cam      = this.scene.cameras.main;
        const bgColor  = BIOMES[this.biome].background;
        const zoom     = cam.zoom;

        // Recrée le RT si la fenêtre a été redimensionnée
        if (cam.width !== this.overlayRT.width || cam.height !== this.overlayRT.height) {
            this.rebuildOverlay(cam.width, cam.height);
        }

        // Centre du cercle (monde 0,0) en coordonnées écran
        const sx = (this.cx - cam.scrollX) * zoom;
        const sy = (this.cy - cam.scrollY) * zoom;
        const sr = Math.round(this.radius * zoom);

        // Redessine le cercle d'effacement seulement si le rayon écran a changé
        if (sr !== this.lastSr) {
            this.eraseG.clear();
            this.eraseG.fillStyle(0xffffff, 1);
            // Cercle centré en (sr, sr) → sera placé à (sx-sr, sy-sr) → centre à (sx, sy)
            this.eraseG.fillCircle(sr, sr, sr);
            this.lastSr = sr;
        }

        // Remplit l'overlay de la couleur void puis efface le cercle
        (this.overlayRT as any).fill(bgColor, 1);
        this.overlayRT.erase(this.eraseG, sx - sr, sy - sr);
    }

    private addBaseGraphics (): Phaser.GameObjects.Graphics
    {
        const g = this.scene.add.graphics();
        g.setDepth(0);
        this.baseGraphics.push(g);
        return g;
    }

    private drawGround (): void
    {
        const { cx, cy, radius } = this;
        const cfg = BIOMES[this.biome];
        const g   = this.addBaseGraphics();

        g.fillStyle(cfg.background);
        g.fillRect(cx - radius * 3, cy - radius * 3, radius * 6, radius * 6);

        g.fillStyle(cfg.ground);
        g.fillCircle(cx, cy, radius);

        g.lineStyle(48, cfg.border, 1);
        g.strokeCircle(cx, cy, radius - 24);
    }

    private buildBoundary (): void
    {
        const { cx, cy, radius } = this;

        const layers = [
            { r: radius,      segments: 480 },
            { r: radius - 20, segments: 480 },
        ];

        for (const { r, segments } of layers) {
            const arcLen = (2 * Math.PI * r) / segments;
            const size   = Math.ceil(arcLen) + 16;

            for (let i = 0; i < segments; i++) {
                const angle = ((i + 0.5) / segments) * Math.PI * 2;
                const x     = cx + Math.cos(angle) * r;
                const y     = cy + Math.sin(angle) * r;
                this.addStaticBody(x, y, size, size);
            }
        }
    }

    private addStaticBody (x: number, y: number, w: number, h: number): void
    {
        const body = this.walls.create(x, y, 'pixel') as Phaser.Physics.Arcade.Sprite;
        body.setAlpha(0);
        (body.body as Phaser.Physics.Arcade.StaticBody).setSize(w, h);
        body.refreshBody();
    }
}

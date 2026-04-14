import * as Phaser from 'phaser';
import { Biome, BIOMES } from '../constants/biomes';

export interface MapConfig {
    radius?:       number;
    numObstacles?: number;
    biome?:        Biome;
}

export class MapGenerator
{
    readonly walls:  Phaser.Physics.Arcade.StaticGroup;
    readonly cx:     number = 0;
    readonly cy:     number = 0;
    readonly radius: number;
    readonly biome:  Biome;

    private graphics: Phaser.GameObjects.Graphics[];

    constructor (
        private readonly scene: Phaser.Scene,
        { radius = 800, numObstacles = 18, biome = Biome.Nature }: MapConfig = {}
    ) {
        this.graphics = [];
        this.radius = radius;
        this.biome  = biome;
        this.walls  = scene.physics.add.staticGroup();

        this.drawGround();
        this.buildBoundary();
        this.buildObstacles(numObstacles);
    }

    applyBounds (): void
    {
        const pad  = this.radius * 1.2;
        const x    = this.cx - pad;
        const y    = this.cy - pad;
        const size = pad * 2;

        this.scene.physics.world.setBounds(x, y, size, size);
        this.scene.cameras.main.setBounds(x, y, size, size);
    }

    /** Supprime tous les graphiques et corps physiques de cette map */
    destroy (): void
    {
        this.graphics.forEach(g => g.destroy());
        this.graphics = [];
        this.walls.clear(true, true);
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────

    private addGraphics (): Phaser.GameObjects.Graphics
    {
        const g = this.scene.add.graphics();
        g.setDepth(0);
        this.graphics.push(g);
        return g;
    }

    private drawGround (): void
    {
        const { cx, cy, radius } = this;
        const cfg = BIOMES[this.biome];
        const g   = this.addGraphics();

        g.fillStyle(cfg.background);
        g.fillRect(cx - radius * 2, cy - radius * 2, radius * 4, radius * 4);

        g.fillStyle(cfg.ground);
        g.fillCircle(cx, cy, radius);

        g.lineStyle(32, cfg.border, 1);
        g.strokeCircle(cx, cy, radius - 16);
    }

    private buildBoundary (): void
    {
        const { cx, cy, radius } = this;

        // Deux couronnes de segments décalées pour éviter tout gap en diagonale.
        // Couronne extérieure : bloque la sortie ; couronne intérieure : colmate les coins.
        const layers = [
            { r: radius,      segments: 160 },
            { r: radius - 20, segments: 160 },
        ];

        for (const { r, segments } of layers) {
            const arcLen  = (2 * Math.PI * r) / segments;
            const size    = Math.ceil(arcLen) + 16; // chevauchement généreux

            for (let i = 0; i < segments; i++) {
                const angle  = ((i + 0.5) / segments) * Math.PI * 2; // décalé d'un demi-pas
                const x      = cx + Math.cos(angle) * r;
                const y      = cy + Math.sin(angle) * r;
                this.addStaticBody(x, y, size, size);
            }
        }
    }

    private buildObstacles (count: number): void
    {
        const { cx, cy, radius } = this;
        const cfg = BIOMES[this.biome];
        const g   = this.addGraphics();

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist  = 100 + Math.random() * (radius - 200);
            const x     = cx + Math.cos(angle) * dist;
            const y     = cy + Math.sin(angle) * dist;

            const w = 32 + Math.floor(Math.random() * 48);
            const h = 24 + Math.floor(Math.random() * 32);

            const color = cfg.obstacles[Math.floor(Math.random() * cfg.obstacles.length)];
            g.fillStyle(color);
            g.fillRect(x - w / 2, y - h / 2, w, h);
            g.lineStyle(2, 0x888888, 0.3);
            g.strokeRect(x - w / 2, y - h / 2, w, h);

            this.addStaticBody(x, y, w, h);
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

import * as Phaser from 'phaser';
import { ChunkGenerator, CHUNK_SIZE, GeneratedChunk } from './ChunkGenerator';
import { Biome } from '../constants/biomes';

interface ChunkEntry {
    data:   GeneratedChunk;
    bodies: Phaser.Physics.Arcade.Sprite[];
}

export class ChunkManager {

    private readonly chunks    = new Map<string, ChunkEntry>();
    private readonly generator: ChunkGenerator;

    private lastPcx = Infinity;
    private lastPcy = Infinity;

    constructor(
        private readonly scene:          Phaser.Scene,
        seed:                            number,
        biome:                           Biome,
        radius:                          number,
        private readonly walls:          Phaser.Physics.Arcade.StaticGroup,
        private readonly renderDistance: number = 5,
    ) {
        this.generator = new ChunkGenerator(seed, biome, radius);
    }

    update(playerX: number, playerY: number): void {
        const pcx = Math.floor(playerX / CHUNK_SIZE);
        const pcy = Math.floor(playerY / CHUNK_SIZE);

        if (pcx === this.lastPcx && pcy === this.lastPcy) return;
        this.lastPcx = pcx;
        this.lastPcy = pcy;

        const needed = new Set<string>();

        for (let dx = -this.renderDistance; dx <= this.renderDistance; dx++) {
            for (let dy = -this.renderDistance; dy <= this.renderDistance; dy++) {
                const key = chunkKey(pcx + dx, pcy + dy);
                needed.add(key);
                this.ensureChunk(pcx + dx, pcy + dy);
            }
        }

        for (const [key, entry] of this.chunks) {
            const visible = needed.has(key);
            entry.data.sprites.forEach(s => s.setVisible(visible));
            entry.bodies.forEach(b => {
                b.setActive(visible).setVisible(false);
                if (b.body) {
                    (b.body as Phaser.Physics.Arcade.StaticBody).enable = visible;
                }
            });
        }
    }

    destroy(): void {
        this.chunks.forEach(entry => {
            entry.data.sprites.forEach(s => s.destroy());
            entry.bodies.forEach(b => b.destroy());
        });
        this.chunks.clear();
        this.lastPcx = Infinity;
        this.lastPcy = Infinity;
    }

    private ensureChunk(cx: number, cy: number): void {
        const key = chunkKey(cx, cy);
        if (this.chunks.has(key)) return;

        const data   = this.generator.generate(cx, cy, this.scene);
        const bodies: Phaser.Physics.Arcade.Sprite[] = [];

        for (const obs of data.obstacles) {
            const sprite = this.walls.create(obs.x, obs.y, 'pixel') as Phaser.Physics.Arcade.Sprite;
            sprite.setAlpha(0);
            (sprite.body as Phaser.Physics.Arcade.StaticBody).setSize(obs.w, obs.h);
            sprite.refreshBody();
            bodies.push(sprite);
        }

        this.chunks.set(key, { data, bodies });
    }
}

function chunkKey(cx: number, cy: number): string {
    return `${cx},${cy}`;
}

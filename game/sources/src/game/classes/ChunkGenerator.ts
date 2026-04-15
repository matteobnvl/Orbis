import * as Phaser from 'phaser';
import { Biome }        from '../constants/biomes';
import { valueNoise }   from '../utils/noise';

export const TILE_SIZE   = 32;
export const CHUNK_TILES = 8;
export const CHUNK_SIZE  = TILE_SIZE * CHUNK_TILES; // 256 px

export interface ObstacleRect {
    x: number; y: number;
    w: number; h: number;
}

export interface GeneratedChunk {
    sprites:   Phaser.GameObjects.Image[];
    obstacles: ObstacleRect[];
}

// ── Config tiles de sol par biome ────────────────────────────────────────────

const GROUND_TILES: Record<Biome, string[]> = {
    [Biome.Nature]: ['tile_grass', 'tile_grass', 'tile_grass_v1'],
    [Biome.Ice]:    ['tile_dirt', 'tile_dirt', 'tile_dirt_v1', 'tile_dirt_v2'],
    [Biome.Water]:  ['tile_water', 'tile_water', 'tile_water_v1', 'tile_water_v2', 'tile_water_v3', 'tile_water_v4'],
    [Biome.Fire]:   ['tile_dirt', 'tile_dirt', 'tile_dirt_v1', 'tile_dirt_v2', 'tile_dirt_v3'],
    [Biome.Chaos]:  ['tile_dirt', 'tile_dirt_v1', 'tile_dirt_v2', 'tile_dirt_v3'],
};

/** Teinte appliquée aux tiles de sol (0xffffff = pas de teinte). */
const GROUND_TINT: Record<Biome, number> = {
    [Biome.Nature]: 0xffffff,
    [Biome.Ice]:    0xc0d8ff, // bleu glacé
    [Biome.Water]:  0xffffff,
    [Biome.Fire]:   0xff9966, // ocre chaud
    [Biome.Chaos]:  0x6600aa, // violet sombre
};

// ── Config décors par biome ──────────────────────────────────────────────────

interface DecorationDef {
    key:        string;
    w:          number; // display width
    h:          number; // display height
    hasPhysics: boolean;
    pw?:        number; // physics body width  (défaut: w * 0.6)
    ph?:        number; // physics body height (défaut: h * 0.4)
    originY?:   number; // ancre verticale (défaut: 0.5, mettre 1 pour les arbres)
    tint?:      number;
}

const DECORATIONS: Record<Biome, DecorationDef[]> = {
    [Biome.Nature]: [
        { key: 'rock_1',          w: 48,  h: 40,  hasPhysics: true  },
        { key: 'rock_2',          w: 52,  h: 44,  hasPhysics: true  },
        { key: 'rock_3',          w: 44,  h: 36,  hasPhysics: true  },
        { key: 'tree_green_big',  w: 80,  h: 96,  hasPhysics: true,  pw: 24, ph: 16, originY: 1 },
        { key: 'tree_brown_big',  w: 80,  h: 96,  hasPhysics: true,  pw: 24, ph: 16, originY: 1 },
        { key: 'flower_1',        w: 28,  h: 28,  hasPhysics: false },
        { key: 'flower_2',        w: 28,  h: 28,  hasPhysics: false },
        { key: 'flower_3',        w: 28,  h: 28,  hasPhysics: false },
        { key: 'bush_1',          w: 40,  h: 36,  hasPhysics: false },
        { key: 'bush_2',          w: 40,  h: 36,  hasPhysics: false },
    ],
    [Biome.Ice]: [
        { key: 'rock_1',    w: 52,  h: 44,  hasPhysics: true,  tint: 0xd0e8ff },
        { key: 'rock_6',    w: 56,  h: 48,  hasPhysics: true,  tint: 0xd0e8ff },
        { key: 'rock_7',    w: 52,  h: 44,  hasPhysics: true,  tint: 0xd0e8ff },
        { key: 'rock_9',    w: 48,  h: 40,  hasPhysics: true,  tint: 0xd0e8ff },
        { key: 'stick_2',   w: 36,  h: 48,  hasPhysics: false, tint: 0xc8d0e0 },
        { key: 'stick_3',   w: 40,  h: 52,  hasPhysics: false, tint: 0xc8d0e0 },
        { key: 'stick_4',   w: 36,  h: 44,  hasPhysics: false, tint: 0xc8d0e0 },
        { key: 'stick_12',  w: 48,  h: 56,  hasPhysics: false, tint: 0xc8d0e0 },
    ],
    [Biome.Water]: [
        { key: 'rock_1',   w: 44,  h: 36,  hasPhysics: true  },
        { key: 'rock_2',   w: 48,  h: 40,  hasPhysics: true  },
        { key: 'rock_9',   w: 44,  h: 36,  hasPhysics: true  },
        { key: 'bush_1',   w: 40,  h: 36,  hasPhysics: false, tint: 0xa8d0e0 },
        { key: 'bush_3',   w: 40,  h: 36,  hasPhysics: false, tint: 0xa8d0e0 },
        { key: 'flower_4', w: 28,  h: 28,  hasPhysics: false, tint: 0xb0e0ff },
        { key: 'flower_5', w: 28,  h: 28,  hasPhysics: false, tint: 0xb0e0ff },
    ],
    [Biome.Fire]: [
        { key: 'rock_1',        w: 52,  h: 44,  hasPhysics: true,  tint: 0xff9944 },
        { key: 'rock_6',        w: 56,  h: 48,  hasPhysics: true,  tint: 0xff8833 },
        { key: 'rock_7',        w: 52,  h: 44,  hasPhysics: true,  tint: 0xff9944 },
        { key: 'stick_5',       w: 36,  h: 48,  hasPhysics: false, tint: 0xcc5522 },
        { key: 'stick_7',       w: 40,  h: 52,  hasPhysics: false, tint: 0xcc5522 },
        { key: 'stick_9',       w: 36,  h: 44,  hasPhysics: false, tint: 0xcc5522 },
        { key: 'stick_10',      w: 44,  h: 56,  hasPhysics: false, tint: 0xaa4411 },
        { key: 'tree_trunk_big',w: 48,  h: 64,  hasPhysics: true,  pw: 20, ph: 16, tint: 0xcc4400, originY: 1 },
    ],
    [Biome.Chaos]: [
        { key: 'rock_1',   w: 52,  h: 44,  hasPhysics: true,  tint: 0x6600cc },
        { key: 'rock_2',   w: 48,  h: 40,  hasPhysics: true,  tint: 0x440088 },
        { key: 'rock_6',   w: 56,  h: 48,  hasPhysics: true,  tint: 0x8800ff },
        { key: 'rock_9',   w: 48,  h: 40,  hasPhysics: true,  tint: 0x550099 },
        { key: 'stick_2',  w: 36,  h: 48,  hasPhysics: false, tint: 0x9922cc },
        { key: 'stick_4',  w: 36,  h: 44,  hasPhysics: false, tint: 0x7711aa },
        { key: 'stick_12', w: 48,  h: 56,  hasPhysics: false, tint: 0xaa33dd },
    ],
};

/**
 * Génère le contenu d'un chunk à partir d'une seed :
 * - Sprites de sol (tiles) pour chaque tuile dans le cercle
 * - Sprites de décors (rochers, arbres, fleurs) selon le biome
 */
export class ChunkGenerator {

    constructor(
        private readonly seed:   number,
        private readonly biome:  Biome,
        private readonly radius: number = 800,
    ) {}

    generate(cx: number, cy: number, scene: Phaser.Scene): GeneratedChunk {
        const sprites:   Phaser.GameObjects.Image[] = [];
        const obstacles: ObstacleRect[]             = [];

        const originX = cx * CHUNK_SIZE;
        const originY = cy * CHUNK_SIZE;

        const groundKeys = GROUND_TILES[this.biome];
        const groundTint = GROUND_TINT[this.biome];
        const decors     = DECORATIONS[this.biome];

        // ── Tiles de sol ─────────────────────────────────────────────────────────
        for (let ty = 0; ty < CHUNK_TILES; ty++) {
            for (let tx = 0; tx < CHUNK_TILES; tx++) {
                const wx  = originX + tx * TILE_SIZE;
                const wy  = originY + ty * TILE_SIZE;
                const tcx = wx + TILE_SIZE / 2;
                const tcy = wy + TILE_SIZE / 2;

                const marginedRadius = this.radius - TILE_SIZE;
                if (tcx * tcx + tcy * tcy > marginedRadius * marginedRadius) continue;

                // Choisit la variante via noise
                const n   = valueNoise(tcx, tcy, TILE_SIZE, this.seed);
                const key = groundKeys[Math.floor(n * groundKeys.length)];

                const spr = scene.add.image(tcx, tcy, key);
                spr.setDisplaySize(TILE_SIZE, TILE_SIZE);
                spr.setDepth(1);
                if (groundTint !== 0xffffff) spr.setTint(groundTint);
                sprites.push(spr);
            }
        }

        // ── Décors ───────────────────────────────────────────────────────────────
        const DECOR_STEP = 96; // candidat toutes les 96 px
        const steps      = Math.ceil(CHUNK_SIZE / DECOR_STEP);

        for (let gy = 0; gy < steps; gy++) {
            for (let gx = 0; gx < steps; gx++) {
                const wx     = originX + gx * DECOR_STEP + DECOR_STEP / 2;
                const wy     = originY + gy * DECOR_STEP + DECOR_STEP / 2;
                const distSq = wx * wx + wy * wy;

                if (distSq > (this.radius - 80) * (this.radius - 80)) continue;
                if (distSq < 140 * 140) continue; // zone libre autour du centre

                // Filtre de densité (canal principal)
                const density = valueNoise(wx, wy, 96, this.seed + 9999);
                if (density < 0.72) continue;

                // Choix du décor
                const pick  = valueNoise(wx, wy, 48, this.seed + 3333);
                const def   = decors[Math.floor(pick * decors.length)];

                const originY_val = def.originY ?? 0.5;
                const spr = scene.add.image(wx, wy, def.key);
                spr.setDisplaySize(def.w, def.h);
                spr.setOrigin(0.5, originY_val);
                spr.setDepth(2);
                if (def.tint) spr.setTint(def.tint);
                sprites.push(spr);

                if (def.hasPhysics) {
                    obstacles.push({
                        x: wx,
                        y: wy - (originY_val === 1 ? def.h * 0.5 : 0),
                        w: def.pw ?? Math.floor(def.w * 0.6),
                        h: def.ph ?? Math.floor(def.h * 0.4),
                    });
                }
            }
        }

        return { sprites, obstacles };
    }
}

export enum Biome {
    Nature = 'nature',
    Ice    = 'ice',
    Water  = 'water',
    Fire   = 'fire',
    Chaos  = 'chaos',
}

export interface BiomeConfig {
    label:       string;
    background:  number;
    ground:      number;
    border:      number;
    obstacles:   number[];
    portalColor: number;
}

export const BIOMES: Record<Biome, BiomeConfig> = {
    [Biome.Nature]: {
        label:       'Nature',
        background:  0x0a0e1a,
        ground:      0x2d5a27,
        border:      0x1a3d15,
        obstacles:   [0x5a4a3a, 0x4a3a2a, 0x6a5a4a, 0x3a3a3a, 0x4a4a5a],
        portalColor: 0x6ea8fe,
    },
    [Biome.Ice]: {
        label:       'Glace',
        background:  0x08101e,
        ground:      0x6a9ab8,
        border:      0x3a6a88,
        obstacles:   [0xa8c8e0, 0x88aac8, 0xc8d8e8, 0x587890, 0x90b8d0],
        portalColor: 0xa0d8ff,
    },
    [Biome.Water]: {
        label:       'Eau',
        background:  0x020810,
        ground:      0x1a4a6a,
        border:      0x0a2a48,
        obstacles:   [0x0a3a58, 0x1a5878, 0x0a2a48, 0x2a688a, 0x0a4868],
        portalColor: 0x00c8e8,
    },
    [Biome.Fire]: {
        label:       'Feu',
        background:  0x1a0500,
        ground:      0x7a2800,
        border:      0x4a1500,
        obstacles:   [0x9a3800, 0x6a2400, 0x4a1500, 0xaa4800, 0x7a3200],
        portalColor: 0xff6600,
    },
    [Biome.Chaos]: {
        label:       'Chaos',
        background:  0x050008,
        ground:      0x130020,
        border:      0x3a0060,
        obstacles:   [0x220044, 0x330055, 0x110033, 0x440066, 0x2a004a],
        portalColor: 0x9900ff,
    },
};

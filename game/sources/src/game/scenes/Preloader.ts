import { Scene } from 'phaser';
import { PapiConfig } from '../constants/index';

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    preload (): void
    {
        this.load.setPath('assets');
        this.load.image(PapiConfig.texture, PapiConfig.path);
        this.load.image('marie', 'characters/Marie.png');
        this.load.image('druid', 'characters/Druid.png');

        // ── Portail corrompu (rituel raté) ───────────────────────────────────────
        this.load.image('portail',         'element/portal/portail.png');
        this.load.image('portail_opening', 'element/portal/portail_opening.png');

        // ── Ennemis ──────────────────────────────────────────────────────────────
        this.load.spritesheet('skeleton', 'enemys/skeleton.png', {
            frameWidth:  16,
            frameHeight: 32,
        });

        // ── Tiles de sol ─────────────────────────────────────────────────────────
        this.load.image('tile_grass',    'map/grass/grass.png');
        this.load.image('tile_grass_v1', 'map/grass/grass_v1.png');
        this.load.image('tile_dirt',     'map/dirt/dirt.png');
        this.load.image('tile_dirt_v1',  'map/dirt/dirt_v1.png');
        this.load.image('tile_dirt_v2',  'map/dirt/dirt_v2.png');
        this.load.image('tile_dirt_v3',  'map/dirt/dirt_v3.png');
        this.load.image('tile_water',    'map/water/water.png');
        this.load.image('tile_water_v1', 'map/water/water_v1.png');
        this.load.image('tile_water_v2', 'map/water/water_v2.png');
        this.load.image('tile_water_v3', 'map/water/water_v3.png');
        this.load.image('tile_water_v4', 'map/water/water_v4.png');

        // ── Rochers ──────────────────────────────────────────────────────────────
        this.load.image('rock_1', 'element/rock/Stone_1.png');
        this.load.image('rock_2', 'element/rock/Stone_2.png');
        this.load.image('rock_3', 'element/rock/Stone_3.png');
        this.load.image('rock_6', 'element/rock/Stone_6.png');
        this.load.image('rock_7', 'element/rock/Stone_7.png');
        this.load.image('rock_9', 'element/rock/Stone_9.png');

        // ── Arbres ───────────────────────────────────────────────────────────────
        this.load.image('tree_green_big',   'element/tree/Tree_Oak_Green_Big.png');
        this.load.image('tree_brown_big',   'element/tree/Tree_Oak_Brown_Big.png');
        this.load.image('tree_green_huge',  'element/tree/Tree_Oak_Green_Huge.png');
        this.load.image('tree_brown_huge',  'element/tree/Tree_Oak_Brown_Huge.png');
        this.load.image('tree_trunk_big',   'element/tree/Tree_Trunk_Oak_Big.png');
        this.load.image('tree_trunk_huge',  'element/tree/Tree_Trunk_Oak_Huge.png');

        // ── Fleurs & Buissons ─────────────────────────────────────────────────────
        this.load.image('flower_1', 'element/flower/Flowers_1.png');
        this.load.image('flower_2', 'element/flower/Flowers_2.png');
        this.load.image('flower_3', 'element/flower/Flowers_3.png');
        this.load.image('flower_4', 'element/flower/Flowers_4.png');
        this.load.image('flower_5', 'element/flower/Flowers_5.png');
        this.load.image('bush_1',   'element/flower/Bush_1.png');
        this.load.image('bush_2',   'element/flower/Bush_2.png');
        this.load.image('bush_3',   'element/flower/Bush_3.png');
        this.load.image('bush_4',   'element/flower/Bush_4.png');
        this.load.image('bush_5',   'element/flower/Bush_5.png');

        // ── Branches mortes ──────────────────────────────────────────────────────
        this.load.image('stick_2',  'element/stick/Tree_Dead_Stick_2.png');
        this.load.image('stick_3',  'element/stick/Tree_Dead_Stick_3.png');
        this.load.image('stick_4',  'element/stick/Tree_Dead_Stick_4.png');
        this.load.image('stick_5',  'element/stick/Tree_Dead_Stick_5.png');
        this.load.image('stick_7',  'element/stick/Tree_Dead_Stick_7.png');
        this.load.image('stick_9',  'element/stick/Tree_Dead_Stick_9.png');
        this.load.image('stick_10', 'element/stick/Tree_Dead_Stick_10.png');
        this.load.image('stick_12', 'element/stick/Tree_Dead_Stick_12.png');

        // ── Map Tiled (map principale) ─────────────────────────────────────────────────────
        // Phaser charge le TMX + les TSX du même dossier automatiquement.
        // Les 4 PNG doivent être copiés dans game/public/assets/map-principale/
        // et les chemins dans les .tsx doivent pointer vers ces fichiers locaux.
        this.load.tilemapTiledJSON('map-principale',    'maps/map-principale/map.json');
        this.load.tilemapTiledJSON('map-chemin-druid',  'maps/map-chemin-druid/chemin_druid.json');
        this.load.tilemapTiledJSON('map-druid',         'maps/map-druid/druid.json');
        this.load.tilemapTiledJSON('map-grotte',        'maps/map-grotte/grotte.json');
        this.load.image('ts_modern',   'maps/tilesset/Modern_Exteriors_Complete_Tileset.png');
        this.load.image('ts_terrain',  'maps/tilesset/1_Terrains_and_Fences_16x16.png');
        this.load.image('ts_camping',  'maps/tilesset/11_Camping_16x16.png');
        this.load.image('ts_ferme',    'maps/tilesset/0_Complete_Tileset_16x16.png');
        this.load.image('ts_museum3',  'maps/tilesset/Museum_room_3_layer_2.png');
        this.load.image('ts_museum1',  'maps/tilesset/Museum_room_1_layer_2.png');

        // ── Sons ─────────────────────────────────────────────────────────────────
        this.load.audio('son_attaque_touche_b',      'sounds/son_attaque_touche_b.m4a');
        this.load.audio('son_attaque_touche_espace', 'sounds/son_attaque_touche_espace.m4a');
        this.load.audio('son_degat_joueur',          'sounds/son_degat_joueur.mp3');
        this.load.audio('son_marche',                'sounds/son_marche.m4a');
        this.load.audio('son_ouverture_portail',     'sounds/son_ouverture_portail.mp3');
        this.load.audio('son_recup_item',            'sounds/son_recup_item.mp3');
        this.load.audio('son_tp',                    'sounds/son_tp.m4a');
        this.load.audio('son_mobs',                  'sounds/son_mobs.mp3');
        this.load.audio('son_voix_joueur',           'sounds/son_voix_joueur.m4a');
        this.load.audio('son_voix_fille',            'sounds/son_voix_fille.m4a');
        this.load.audio('son_voix_druid',            'sounds/son_voix_druid.m4a');
    }

    create (): void
    {
        this.createPixelTexture();
        this.createMagicCircleTexture();
        this.createCrystalTexture();
        this.registerFrames();
        this.registerAnimations();
        this.scene.start('Game');
    }

    /** Texture 1×1 blanche utilisée comme base pour les corps physiques statiques */
    private createPixelTexture (): void
    {
        const g = this.make.graphics();
        g.fillStyle(0xffffff);
        g.fillRect(0, 0, 1, 1);
        g.setVisible(false);
        g.generateTexture('pixel', 1, 1);
        g.destroy();
    }

    /** Texture du cercle de puissance (projectile magique). */
    private createMagicCircleTexture (): void
    {
        const S = 24; // taille de la texture (px)
        const C = S / 2;
        const g = this.make.graphics();

        // Halo diffus
        g.fillStyle(0x6688ff, 0.18);
        g.fillCircle(C, C, C - 1);

        // Anneau extérieur
        g.lineStyle(1.5, 0xaabbff, 0.9);
        g.strokeCircle(C, C, C - 2);

        // Anneau intérieur
        g.lineStyle(1, 0x88aaff, 0.7);
        g.strokeCircle(C, C, C - 6);

        // 4 petits losanges cardinaux sur l'anneau extérieur
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const rx = C + Math.cos(a) * (C - 2);
            const ry = C + Math.sin(a) * (C - 2);
            g.fillStyle(0xccddff, 0.9);
            g.fillRect(rx - 1, ry - 1, 2, 2);
        }

        // Point central
        g.fillStyle(0xffffff, 0.8);
        g.fillCircle(C, C, 1.5);

        g.setVisible(false);
        g.generateTexture('magic-circle', S, S);
        g.destroy();
    }

    /** Texture du cristal (drop ennemi — diamant cyan). */
    private createCrystalTexture (): void
    {
        const S = 14;
        const C = S / 2;
        const g = this.make.graphics();

        // Corps du diamant
        g.fillStyle(0x22aaff, 0.9);
        g.fillTriangle(C, 1, S - 1, C, C, S - 1);
        g.fillTriangle(C, 1, 1,     C, C, S - 1);

        // Reflet
        g.fillStyle(0xaaeeff, 0.6);
        g.fillTriangle(C, 2, S - 3, C - 1, C + 1, C - 2);

        // Contour
        g.lineStyle(1, 0x66ccff, 1);
        g.strokeTriangle(C, 1, S - 1, C, C, S - 1);
        g.strokeTriangle(C, 1, 1,     C, C, S - 1);

        g.setVisible(false);
        g.generateTexture('crystal', S, S);
        g.destroy();
    }

    private registerFrames (): void
    {
        const { frameWidth: fw, frameHeight: fh, idleY, runY, framesPerDir, dirs } = PapiConfig;

        // Papi
        this.registerCharacterFrames(PapiConfig.texture, fw, fh, idleY, runY, framesPerDir, dirs);

        // Druide — même format
        // Marie & Druid — même format de spritesheet (896×640, 16×26 par frame)
        this.registerCharacterFrames('marie', fw, fh, idleY, runY, framesPerDir, dirs);
        this.registerCharacterFrames('druid', fw, fh, idleY, runY, framesPerDir, dirs);
    }

    private registerCharacterFrames (
        textureKey:   string,
        fw:           number,
        fh:           number,
        idleY:        number,
        runY:         number,
        framesPerDir: number,
        dirs:         ReadonlyArray<{ key: string; start: number }>,
    ): void
    {
        const tex = this.textures.get(textureKey);
        for (const { key, start } of dirs) {
            for (let i = 0; i < framesPerDir; i++) {
                const x = (start + i) * fw;
                tex.add(`idle_${key}_${i}`, 0, x, idleY, fw, fh);
                tex.add(`run_${key}_${i}`,  0, x, runY,  fw, fh);
            }
        }
    }

    private registerAnimations (): void
    {
        const { texture, framesPerDir, dirs } = PapiConfig;

        for (const { key } of dirs) {
            const frames = (anim: string) =>
                Array.from({ length: framesPerDir }, (_, i) => ({
                    key: texture,
                    frame: `${anim}_${key}_${i}`,
                }));

            this.anims.create({ key: `papi-idle-${key}`,  frames: frames('idle'), frameRate: 6,  repeat: -1 });
            this.anims.create({ key: `papi-run-${key}`,   frames: frames('run'),  frameRate: 10, repeat: -1 });

            const druidFrames = (anim: string) =>
                Array.from({ length: framesPerDir }, (_, i) => ({
                    key: 'druid',
                    frame: `${anim}_${key}_${i}`,
                }));
            this.anims.create({ key: `druid-idle-${key}`, frames: druidFrames('idle'), frameRate: 6, repeat: -1 });
        }
    }
}

import { Scene }                    from 'phaser';
import * as Phaser                  from 'phaser';
import { EventBus }                 from '../EventBus';
import { Player }                   from '../classes/Player';
import { MapGenerator }             from '../classes/MapGenerator';
import { Biome }                    from '../constants/biomes';
import { gameConfig }               from '../gameConfig';
import { DRUIDE_ANGRY_CINEMATIC }   from '../cinematics/druide-angry';
import type { CinematicConfig }     from '../cinematics/types';
import {INTRO_CINEMATIC} from "../cinematics/intro.ts";

// Taille de la map Tiled : 100×100 tiles de 16px
const MAP_W = 100 * 16;
const MAP_H = 100 * 16;

// Noms des tilesets tels qu'ils apparaissent dans Tiled (attribut name= des tsx)
const TILESETS: Array<{ tiledName: string; textureKey: string }> = [
    { tiledName: 'Modern_Exteriors_Complete_Tileset', textureKey: 'ts_modern'  },
    { tiledName: 'Terrain',                           textureKey: 'ts_terrain' },
    { tiledName: '11_Camping_16x16',                  textureKey: 'ts_camping' },
    { tiledName: 'ferme',                             textureKey: 'ts_ferme'   },
];

export class Game extends Scene
{
    private player!:      Player;
    private genMap:       MapGenerator | null = null;

    // Layers Tiled — conservés pour pouvoir les détruire si on bascule vers une map générée
    private tiledLayers:  (Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer)[] = [];
    private tiledMap:     Phaser.Tilemaps.Tilemap | null = null;

    constructor () { super('Game'); }

    create (): void
    {
        this.buildTiledMap();

        // ── Cinématique d'introduction ────────────────────────────────────────
        this.player.freeze();
        this.listenCinematicEvents();
        this.scene.launch('CinematicScene', INTRO_CINEMATIC);

        EventBus.on('biome-select', this.onBiomeSelect, this);
        EventBus.emit('current-scene-ready', this);
    }

    update (): void
    {
        this.player.update();
    }

    // ─── Cinématique ──────────────────────────────────────────────────────────

    /**
     * Décide quelle cinématique lancer lors d'une interaction avec le Druide.
     *
     * Conditions (priorité décroissante) :
     *   1. Le joueur a le livre  → TODO cinématique "avec le livre" (à implémenter)
     *   2. Sinon                 → cinématique "Druide grognon"
     *
     * Appelée depuis une zone de déclenchement NPC (overlap, EventBus, etc.)
     * quand le Druide sera placé sur la map.
     */
    checkQuestProgress (): void
    {
        const hasBook = gameConfig.flags['quest_book_found'] === true
                     || gameConfig.inventory.includes('sacred_book');

        if (hasBook) {
            // TODO : cinématique "Le Druide reçoit le livre"
            // this.launchCinematic(DRUIDE_WITH_BOOK_CINEMATIC);
        } else {
            this.launchCinematic(DRUIDE_ANGRY_CINEMATIC);
        }
    }

    /**
     * Méthode générique : gèle le joueur, branche les events, lance la cinématique.
     * Utiliser à la place d'un appel direct à `scene.launch`.
     */
    private launchCinematic (config: CinematicConfig): void
    {
        this.player.freeze();
        this.listenCinematicEvents();
        this.scene.launch('CinematicScene', config);
    }

    /** Branche les événements émis par CinematicScene vers cette scène. */
    private listenCinematicEvents (): void
    {
        // Portail visible sur la vraie map (à implémenter quand l'asset sera prêt)
        this.events.once('cinematic:portal', () => {
            // TODO : faire apparaître le portail Phaser sur la map réelle ici
        });

        // Aspiration : faire disparaître le sprite "Marie" de la map si présent
        this.events.once('cinematic:absorb', () => {
            // TODO : tween d'aspiration sur le sprite Marie de la map
        });

        // Tremblement de la caméra principale (visible derrière l'overlay)
        this.events.once('cinematic:shake', () => {
            this.cameras.main.shake(520, 0.014);
        });

        // Fin de cinématique : rend le contrôle au joueur + notifie Vue
        this.events.once('cinematic:end', () => {
            this.player.unfreeze();
            EventBus.emit('cinematic:end');   // ← relai vers le QuestHUD Vue
        });
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────
    // ─── Map Tiled ───────────────────────────────────────────────────────────────

    private buildTiledMap (): void
    {
        this.destroyCurrentMap();

        const map      = this.make.tilemap({ key: 'map1' });
        this.tiledMap  = map;

        // Enregistrement des tilesets
        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        // Couches du sol et décorations (sous le joueur)
        const layerOrder: Array<{ name: string; depth: number }> = [
            { name: 'Base',          depth: 0  },
            { name: 'Herbe',         depth: 1  },
            { name: 'props1',        depth: 2  },
            { name: 'props2',        depth: 3  },
            { name: 'arbre_couche_1',depth: 5  },
            { name: 'arbre_couche_2',depth: 8  },
            // arbre_couche_3 & 4 passent AU-DESSUS du joueur (depth > 10)
            { name: 'arbre_couche_3',depth: 12 },
            { name: 'arbre_couche_4',depth: 14 },
        ];

        for (const { name, depth } of layerOrder) {
            const layer = map.createLayer(name, tilesets, 0, 0);
            if (!layer) continue;
            layer.setDepth(depth);
            this.tiledLayers.push(layer);
        }

        // Bounds caméra + physique
        this.physics.world.setBounds(0, 0, MAP_W, MAP_H);
        this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);

        // Spawn joueur au centre si première création, sinon réutiliser
        const spawnX = MAP_W / 2;
        const spawnY = MAP_H / 2;

        if (!this.player) {
            this.player = new Player(this, spawnX, spawnY);
            this.cameras.main.setZoom(2.5);
            this.cameras.main.startFollow(this.player.sprite, true, 0.08, 0.08);
        } else {
            this.player.sprite.setPosition(spawnX, spawnY);
        }

    }

    // ─── Map générée (biome sélectionné via portail) ─────────────────────────────

    private buildGeneratedMap (biome: Biome): void
    {
        this.destroyCurrentMap();

        this.genMap = new MapGenerator(this, {
            radius: 2400,
            biome,
            seed: gameConfig.seed,
        });
        this.genMap.applyBounds();

        this.player.sprite.setPosition(this.genMap.cx, this.genMap.cy);
        this.physics.add.collider(this.player.sprite, this.genMap.walls);

    }

    // ─── Événements ──────────────────────────────────────────────────────────────

    private onBiomeSelect (biome: Biome): void
    {
        this.buildGeneratedMap(biome);
    }

    // ─── Nettoyage ────────────────────────────────────────────────────────────────

    private destroyCurrentMap (): void
    {
        // Tiled map
        this.tiledLayers.forEach(l => l.destroy());
        this.tiledLayers = [];
        if (this.tiledMap) {
            this.tiledMap.destroy();
            this.tiledMap = null;
        }
        // Generated map
        if (this.genMap) {
            this.genMap.destroy();
            this.genMap = null;
        }
    }
}

import { Scene }                    from 'phaser';
import * as Phaser                  from 'phaser';
import { EventBus }                 from '../EventBus';
import { Player }                   from '../classes/Player';
import { MapGenerator }             from '../classes/MapGenerator';
import { Biome }                    from '../constants/biomes';
import { gameConfig }               from '../gameConfig';
import { DRUIDE_CINEMATIC }         from '../cinematics/druide';
import { DRUIDE_ANGRY_CINEMATIC }   from '../cinematics/druide-angry';
import { DRUIDE_SUCCESS_CINEMATIC } from '../cinematics/druide-success';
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

// Taille de la map chemin-druid : 20×40 tiles
const DRUID_W = 20 * 16;
const DRUID_H = 40 * 16;

export class Game extends Scene
{
    private player!:      Player;
    private genMap:       MapGenerator | null = null;
    private currentMapId: 'principale' | 'chemin-druid' | 'druide' = 'principale';

    private tiledLayers:  (Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer)[] = [];
    private tiledMap:     Phaser.Tilemaps.Tilemap | null = null;

    // Zones de transition
    private druidZone:         Phaser.GameObjects.Zone | null = null;
    private returnVillageZone: Phaser.GameObjects.Zone | null = null;
    private druidExitZone:     Phaser.GameObjects.Zone | null = null;
    private returnCheminZone:  Phaser.GameObjects.Zone | null = null;
    // Halos visuels des zones
    private zoneGlows:         Phaser.GameObjects.Graphics[] = [];
    // Cooldown anti-double-tp (ms)
    private lastSwitch = 0;
    private readonly SWITCH_CD = 600;
    // NPC Druide
    private druidNPC:          Phaser.GameObjects.Sprite | null = null;
    private druidNPCTimer:     Phaser.Time.TimerEvent  | null = null;
    private druidFrameIdx      = 0;
    private druidNearPlayer        = false;
    private druidCinematicPlayed   = false;

    constructor () { super('Game'); }

    create (): void
    {
        const questId = gameConfig.currentQuestId;

        // La map principale est toujours construite en premier :
        // c'est elle qui instancie le joueur et branche la caméra.
        this.buildTiledMap();

        if (!questId) {
            // ── Nouvelle partie : cinématique d'introduction ──────────────────
            this.player.freeze();
            this.listenCinematicEvents();
            this.scene.launch('CinematicScene', INTRO_CINEMATIC);

        } else if (questId === 'find_sacred_book') {
            // ── Quête 2 : le joueur a déjà vu le druide ──────────────────────
            // On rebascule directement sur la map du druide, cinématique déjà vue.
            this.buildDruideMap();
            this.druidCinematicPlayed = true;

        }
        // Tous les autres questId (seek_eldran, monument_ritual…) :
        // map principale, pas de cinématique — le joueur reprend là où il était.

        EventBus.on('biome-select', this.onBiomeSelect, this);
        EventBus.emit('current-scene-ready', this);
    }

    update (): void
    {
        this.player.update();
        this.checkDruidZone();
        this.checkReturnVillageZone();
        this.checkDruidExitZone();
        this.checkReturnCheminZone();
        this.checkDruidNPCProximity();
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
    private checkQuestProgress (): void
    {
        const questId = gameConfig.currentQuestId;
        const hasBook = gameConfig.flags['quest_book_found'] === true
                     || gameConfig.inventory.includes('sacred_book');

        if (questId !== 'find_sacred_book') {
            // Quête 1 : première visite → cinématique d'introduction du Druide
            this.launchCinematic(DRUIDE_CINEMATIC);
        } else if (hasBook) {
            // Quête 2 avec le livre → cinématique succès
            this.launchCinematic(DRUIDE_SUCCESS_CINEMATIC);
        } else {
            // Quête 2 sans le livre → cinématique colère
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
        EventBus.emit('cinematic:start');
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
        this.currentMapId = 'principale';

        const map      = this.make.tilemap({ key: 'map-principale' });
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
            this.cameras.main.startFollow(this.player.sprite, true, 0.08, 0.08);
        } else {
            this.player.sprite.setPosition(spawnX, spawnY);
        }
        this.cameras.main.setZoom(2.5);

        // Zone d'interaction vers le chemin du druide (~200px à droite du spawn)
        // Ajuste spawnX + 200 selon ta map
        this.spawnDruidZone(spawnX + 200, spawnY);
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

    // ─── Zone druide ─────────────────────────────────────────────────────────────

    /**
     * Dessine un bandeau d'ombre en haut ou en bas d'une map
     * pour indiquer visuellement une zone de transition.
     * @param mapW   largeur totale de la map en pixels
     * @param mapH   hauteur totale de la map en pixels
     * @param edge   'top' | 'bottom'
     */
    private addEdgeShadow (mapW: number, mapH: number, edge: 'top' | 'bottom'): void
    {
        const h   = 48;   // hauteur du bandeau en world-px
        const y   = edge === 'top' ? 0 : mapH - h;
        const g   = this.add.graphics();
        g.setDepth(49);

        // Gradient noir : opaque côté bord, transparent côté intérieur
        if (edge === 'top') {
            g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0);
        } else {
            g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.75, 0.75);
        }
        g.fillRect(0, y, mapW, h);
        this.zoneGlows.push(g);
    }

    /** Dessine un halo pulsant à (x, y) pour signaler une zone de téléportation. */
    private addZoneGlow (x: number, y: number): void
    {
        const g = this.add.graphics();
        g.setDepth(50);
        g.fillStyle(0xff2222, 1);
        g.fillCircle(x, y, 20);
        g.lineStyle(2, 0xff8888, 1);
        g.strokeCircle(x, y, 20);
        this.tweens.add({
            targets:  g,
            alpha:    { from: 0.5, to: 1 },
            duration: 700,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
        this.zoneGlows.push(g);
    }

    private spawnDruidZone (x: number, y: number): void
    {
        if (this.druidZone) this.druidZone.destroy();
        this.druidZone = this.add.zone(x, y, 32, 32);
        this.physics.add.existing(this.druidZone);
        this.addZoneGlow(x, y);
    }

    private checkDruidZone (): void
    {
        if (!this.druidZone || this.currentMapId !== 'principale') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.druidZone.x,     this.druidZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.buildCheminDruidMap(); }
    }

    // ─── Map chemin druide ───────────────────────────────────────────────────────

    private buildCheminDruidMap (fromDruid = false): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'chemin-druid';

        const map     = this.make.tilemap({ key: 'map-chemin-druid' });
        this.tiledMap = map;

        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        const layers: Array<{ name: string; depth: number }> = [
            { name: 'Base',   depth: 0 },
            { name: 'Props1', depth: 2 },
            { name: 'Props2', depth: 3 },
            { name: 'Props3', depth: 4 },
        ];

        for (const { name, depth } of layers) {
            const layer = map.createLayer(name, tilesets, 0, 0);
            if (!layer) continue;
            layer.setDepth(depth);
            this.tiledLayers.push(layer);
        }

        this.physics.world.setBounds(0, 0, DRUID_W, DRUID_H);
        this.cameras.main.setBounds(0, 0, DRUID_W, DRUID_H);
        this.cameras.main.setZoom(this.scale.width / DRUID_W);

        // Spawn : en bas si on revient du druide, en haut sinon
        this.player.sprite.setPosition(
            DRUID_W / 2,
            fromDruid ? DRUID_H - 190 : 90,
        );

        // Ombres de bord
        this.addEdgeShadow(DRUID_W, DRUID_H, 'top');
        this.addEdgeShadow(DRUID_W, DRUID_H, 'bottom');

        // Zone retour village (haut)
        this.returnVillageZone = this.add.zone(DRUID_W / 2, 24, 80, 48);
        this.physics.add.existing(this.returnVillageZone);
        this.addZoneGlow(DRUID_W / 2, 24);

        // Zone vers le druide (bas)
        this.druidExitZone = this.add.zone(DRUID_W / 2, DRUID_H - 24, 80, 48);
        this.physics.add.existing(this.druidExitZone);
        this.addZoneGlow(DRUID_W / 2, DRUID_H - 24);
    }

    // ─── chemin-druid → principale ───────────────────────────────────────────────

    private checkReturnVillageZone (): void
    {
        if (!this.returnVillageZone || this.currentMapId !== 'chemin-druid') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.returnVillageZone.x, this.returnVillageZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.buildTiledMap(); }
    }

    // ─── chemin-druid → druide ───────────────────────────────────────────────────

    private checkDruidExitZone (): void
    {
        if (!this.druidExitZone || this.currentMapId !== 'chemin-druid') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.druidExitZone.x, this.druidExitZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.buildDruideMap(); }
    }

    // ─── Map druide ───────────────────────────────────────────────────────────────

    private buildDruideMap (): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'druide';

        const map     = this.make.tilemap({ key: 'map-druid' });
        this.tiledMap = map;

        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        const layers: Array<{ name: string; depth: number }> = [
            { name: 'Base',   depth: 0 },
            { name: 'Props1', depth: 2 },
            { name: 'Props2', depth: 3 },
            { name: 'Props3', depth: 4 },
        ];

        for (const { name, depth } of layers) {
            const layer = map.createLayer(name, tilesets, 0, 0);
            if (!layer) continue;
            layer.setDepth(depth);
            this.tiledLayers.push(layer);
        }

        const mapW = map.widthInPixels;
        const mapH = map.heightInPixels;
        this.physics.world.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setZoom(this.scale.width / mapW);

        // Spawn en haut au milieu, un peu sous l'ombre
        this.player.sprite.setPosition(mapW / 2, 90);

        // Ombre de bord (haut uniquement)
        this.addEdgeShadow(mapW, mapH, 'top');

        // Druide NPC — bas gauche, un peu d'espace du bord
        this.druidNPC = this.add.sprite(130, mapH - 100, 'druid');
        this.druidNPC.setDepth(9);
        this.druidNPC.setFrame('idle_down_0');
        this.druidFrameIdx  = 0;
        this.druidNearPlayer = false;
        this.druidNPCTimer  = this.time.addEvent({
            delay:    1000 / 6,   // 6 fps
            loop:     true,
            callback: () => {
                if (!this.druidNPC || !this.druidNearPlayer) return;
                this.druidFrameIdx = (this.druidFrameIdx + 1) % 6;
                this.druidNPC.setFrame(`idle_down_${this.druidFrameIdx}`);
            },
        });

        this.druidCinematicPlayed = false;

        // Zone retour chemin-druid (haut)
        this.returnCheminZone = this.add.zone(mapW / 2, 24, 80, 48);
        this.physics.add.existing(this.returnCheminZone);
        this.addZoneGlow(mapW / 2, 24);
    }

    // ─── NPC Druide : animation de proximité ─────────────────────────────────────

    private checkDruidNPCProximity (): void
    {
        if (!this.druidNPC || this.currentMapId !== 'druide') return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.druidNPC.x,       this.druidNPC.y,
        );
        this.druidNearPlayer = dist < 80;

        if (!this.druidNearPlayer) {
            this.druidNPC.setFrame('idle_down_0');
            this.druidFrameIdx = 0;
            return;
        }

        // Déclenche la cinématique une seule fois quand le joueur est très proche
        if (!this.druidCinematicPlayed && dist < 40) {
            this.druidCinematicPlayed = true;
            this.checkQuestProgress();
        }
    }

    // ─── druide → chemin-druid ────────────────────────────────────────────────────

    private checkReturnCheminZone (): void
    {
        if (!this.returnCheminZone || this.currentMapId !== 'druide') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.returnCheminZone.x, this.returnCheminZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.buildCheminDruidMap(true); }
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
        // Zones d'interaction
        for (const key of ['druidZone', 'druidExitZone', 'returnVillageZone', 'returnCheminZone'] as const) {
            if (this[key]) { this[key]!.destroy(); this[key] = null; }
        }
        // Halos
        this.zoneGlows.forEach(g => g.destroy());
        this.zoneGlows = [];
        // NPC Druide
        if (this.druidNPCTimer) { this.druidNPCTimer.destroy(); this.druidNPCTimer = null; }
        if (this.druidNPC)      { this.druidNPC.destroy();      this.druidNPC      = null; }
        this.druidNearPlayer      = false;
        this.druidCinematicPlayed = false;
    }
}

import { Scene }       from 'phaser';
import * as Phaser      from 'phaser';
import { EventBus }     from '../EventBus';
import { Player }       from '../classes/Player';
import { MapGenerator } from '../classes/MapGenerator';
import { Biome }        from '../constants/biomes';
import { gameConfig }   from '../gameConfig';
import { MinimapManager }       from '../managers/MinimapManager';
import { EnemyManager }         from '../managers/EnemyManager';
import { CinematicController }       from '../managers/CinematicController';
import { CorruptedPortalManager }    from '../managers/CorruptedPortalManager';
import { buildYSortLayer, addEdgeShadow, loadMapTilesets, createTiledLayers } from '../utils/tiledMapUtils';

/** Extrait {x, y} d'un game-object pour le marqueur minimap. */
const xy = (o: { x: number; y: number }) => ({ x: o.x, y: o.y });

// Taille de la map Tiled : 60×60 tiles de 16px
const MAP_W = 60 * 16;
const MAP_H = 60 * 16;

// Noms des tilesets tels qu'ils apparaissent dans Tiled (attribut name= des tsx)
const TILESETS: Array<{ tiledName: string; textureKey: string }> = [
    { tiledName: 'Modern_Exteriors_Complete_Tileset', textureKey: 'ts_modern'   },
    { tiledName: 'Terrain',                           textureKey: 'ts_terrain'  },
    { tiledName: '11_Camping_16x16',                  textureKey: 'ts_camping'  },
    { tiledName: 'ferme',                             textureKey: 'ts_ferme'    },
    { tiledName: 'Museum_room_3_layer_2',             textureKey: 'ts_museum3'  },
    { tiledName: 'Museum_room_1_layer_2',             textureKey: 'ts_museum1'  },
];

// Taille de la map chemin-druid : 20×40 tiles
const DRUID_W = 20 * 16;
const DRUID_H = 40 * 16;

export class Game extends Scene
{
    private player!:      Player;
    private genMap:       MapGenerator | null = null;
    private currentMapId: 'principale' | 'chemin-druid' | 'druide' | 'grotte' = 'principale';

    private tiledLayers:  (Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer)[] = [];
    private ysortSprites: Phaser.GameObjects.Image[] = [];
    private tiledMap:     Phaser.Tilemaps.Tilemap | null = null;

    // Zones de transition
    private druidZone:         Phaser.GameObjects.Zone | null = null;
    private returnVillageZone: Phaser.GameObjects.Zone | null = null;
    private druidExitZone:     Phaser.GameObjects.Zone | null = null;
    private returnCheminZone:  Phaser.GameObjects.Zone | null = null;
    private grotteZone:        Phaser.GameObjects.Zone | null = null;
    private returnGrotteZone:  Phaser.GameObjects.Zone | null = null;
    // Monument central (rituel — quête monument_ritual)
    private monumentZone:      Phaser.GameObjects.Zone | null = null;
    // Portail corrompu persistant (après le rituel raté)
    private portalMgr!:          CorruptedPortalManager;
    private pendingCorruptPortal = false;
    // Halos visuels des zones
    private zoneGlows:         Phaser.GameObjects.Graphics[] = [];
    // Cooldown anti-double-tp (ms)
    private lastSwitch = 0;
    private readonly SWITCH_CD = 600;
    // Collider physique de la map active
    private mapCollider:    Phaser.Physics.Arcade.Collider | null = null;
    // Layer de collision actif (partagé avec les ennemis)
    private collisionLayer: Phaser.Tilemaps.TilemapLayer   | null = null;

    // NPC Druide
    private druidNPC:          Phaser.GameObjects.Sprite | null = null;
    private druidNPCTimer:     Phaser.Time.TimerEvent  | null = null;
    private druidFrameIdx      = 0;
    private druidNearPlayer        = false;
    private druidCinematicPlayed   = false;

    // Minimap
    private minimap!:    MinimapManager;

    // Ennemis actifs
    private enemyMgr!: EnemyManager;

    // Cinématiques
    private cinematicCtrl!: CinematicController;

    // Livre sacré (grotte)
    private bookSprite:   Phaser.GameObjects.Graphics | null = null;
    private bookPickedUp = false;

    constructor () { super('Game'); }

    create (): void
    {
        this.minimap   = new MinimapManager(this);
        this.enemyMgr  = new EnemyManager(this);
        this.portalMgr = new CorruptedPortalManager(this, () => this.player, this.zoneGlows);

        const questId = gameConfig.currentQuestId;

        // Chapitre 2 : reprendre directement sur le monde chaotique (sans cinématique)
        if (questId === 'collect_crystals') {
            this.scene.start('ChaosWorld');
            return;
        }

        // buildTiledMap() crée this.player — il faut l'appeler avant cinematicCtrl
        this.buildTiledMap();

        this.cinematicCtrl = new CinematicController(this, () => this.player, {
            onEnd: () => {
                if (this.pendingCorruptPortal) {
                    this.pendingCorruptPortal = false;
                    this.portalMgr.spawn(this.PORTAL_X, this.PORTAL_Y, true);
                }
            },
            onCorruptPortal: () => { this.pendingCorruptPortal = true; },
        });

        if (!questId) {
            // Nouvelle partie : écran titre chapitre 1 puis cinématique
            this.player.freeze();
            this.cinematicCtrl.showChapterTitle();
        }

        EventBus.on('biome-select', this.onBiomeSelect, this);
        EventBus.on('game:restart', () => {
            this.player.heal(this.player.maximumHp);
            this.buildTiledMap();
        }, this);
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
        this.checkGrotteZone();
        this.checkReturnGrotteZone();
        this.checkMonumentZone();
        this.portalMgr.check(this.player.sprite.x, this.player.sprite.y, this.currentMapId);
        this.updateEnemies();
        this.checkBookPickup();
        // Minimap : point joueur + marqueur de quête
        this.minimap.update(this.player, () => this.getQuestMarkerPosition());
    }

    // ─── Ennemis ──────────────────────────────────────────────────────────────

    private updateEnemies (): void
    {
        this.enemyMgr.update(this.player.sprite.x, this.player.sprite.y);
    }

    private spawnGrotteEnemies (): void
    {
        this.enemyMgr.spawnGrotteEnemies(
            this.player.sprite,
            this.player.projectiles,
            this.collisionLayer,
            (damage) => this.player.takeDamage(damage),
            (x, y)   => this.spawnBook(x, y),
        );
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────
    // ─── Map Tiled ───────────────────────────────────────────────────────────────

    private buildTiledMap (from: 'start' | 'grotte' | 'chemin' = 'start'): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'principale';

        const map      = this.make.tilemap({ key: 'map-principale' });
        this.tiledMap  = map;

        const tilesets = loadMapTilesets(map, TILESETS);
        createTiledLayers(this, map, tilesets, [
            { name: 'Base',       depth: 0 },
            { name: 'base arbre', depth: 2 },
        ], this.tiledLayers);

        // Y-sort : 'arbre' → sprites individuels avec depth = pied de la tuile
        buildYSortLayer(this, map, tilesets, 'arbre', TILESETS, this.ysortSprites);

        // 'arbre fin' (cimes / bordures hautes) : toujours AU-DESSUS du joueur
        const arbreFin = map.createLayer('arbre fin', tilesets, 0, 0);
        if (arbreFin) {
            arbreFin.setDepth(10000);
            this.tiledLayers.push(arbreFin);
        }

        // 'pont' : toujours EN-DESSOUS du joueur (depth 3, entre Base et base arbre)
        const pontLayer = map.createLayer('pont', tilesets, 0, 0);
        if (pontLayer) {
            pontLayer.setDepth(3);
            this.tiledLayers.push(pontLayer);
        }

        // Bounds caméra + physique
        this.physics.world.setBounds(0, 0, MAP_W, MAP_H);
        this.cameras.main.setBounds(0, 0, MAP_W, MAP_H);

        const spawnX = MAP_W / 2;
        const spawnY = MAP_H / 2;

        // Coordonnées de l'entrée grotte (identiques à la zone créée plus bas)
        const grotteX = spawnX - 270;
        const grotteY = 25;

        // Zone druide : 300px à droite, 250px en bas du spawn
        const druidZoneX = spawnX + 300;
        const druidZoneY = spawnY + 480;

        if (!this.player) {
            this.player = new Player(this, spawnX, spawnY);
            this.cameras.main.startFollow(this.player.sprite, true, 0.08, 0.08);
        } else {
            const px = from === 'grotte' ? grotteX
                     : from === 'chemin' ? druidZoneX
                     : spawnX;
            const py = from === 'grotte' ? grotteY + 50
                     : from === 'chemin' ? druidZoneY - 50
                     : spawnY;
            this.player.sprite.setPosition(px, py);
        }
        this.cameras.main.setZoom(2.5);

        this.setupCollisionLayer(map, tilesets);

        this.spawnDruidZone(druidZoneX, druidZoneY);
        this.grotteZone = this.add.zone(grotteX, grotteY, 32, 32);
        this.physics.add.existing(this.grotteZone);
        const grotteQId = gameConfig.currentQuestId;
        if (grotteQId && grotteQId !== 'seek_eldran') {
        }

        // Zone monument : quête monument_ritual → interaction déclenche le rituel
        const questId = gameConfig.currentQuestId;
        if (questId === 'monument_ritual') {
            this.spawnMonumentZone();
        }
        // Portail corrompu déjà ouvert (partie reprise après le rituel raté)
        if (questId === 'enter_chaos_portal') {
            this.portalMgr.spawn(this.PORTAL_X, this.PORTAL_Y);
        }

        this.minimap.setup(this.player, MAP_W, MAP_H);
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

    private spawnDruidZone (x: number, y: number): void
    {
        if (this.druidZone) this.druidZone.destroy();
        this.druidZone = this.add.zone(x, y, 32, 32);
        this.physics.add.existing(this.druidZone);
    }

    private checkDruidZone (): void
    {
        if (!this.druidZone || this.currentMapId !== 'principale') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.druidZone.x,     this.druidZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildCheminDruidMap(); }
    }

    // ─── Map chemin druide ───────────────────────────────────────────────────────

    private buildCheminDruidMap (fromDruid = false): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'chemin-druid';

        const map     = this.make.tilemap({ key: 'map-chemin-druid' });
        this.tiledMap = map;

        const tilesets = loadMapTilesets(map, TILESETS);
        createTiledLayers(this, map, tilesets, [
            { name: 'Base',   depth: 0 },
            { name: 'Props1', depth: 2 },
            { name: 'Props2', depth: 3 },
            { name: 'Props3', depth: 4 },
        ], this.tiledLayers);

        this.setupCollisionLayer(map, tilesets);

        this.physics.world.setBounds(0, 0, DRUID_W, DRUID_H);
        this.cameras.main.setBounds(0, 0, DRUID_W, DRUID_H);
        this.cameras.main.setZoom(this.scale.width / DRUID_W);

        // Spawn : en bas si on revient du druide, en haut sinon
        this.player.sprite.setPosition(
            DRUID_W / 2,
            fromDruid ? DRUID_H - 190 : 90,
        );

        // Ombres de bord
        addEdgeShadow(this, DRUID_W, DRUID_H, 'top',    this.zoneGlows);
        addEdgeShadow(this, DRUID_W, DRUID_H, 'bottom', this.zoneGlows);

        // Zone retour village (haut)
        this.returnVillageZone = this.add.zone(DRUID_W / 2, 24, 80, 48);
        this.physics.add.existing(this.returnVillageZone);

        // Zone vers le druide (bas)
        this.druidExitZone = this.add.zone(DRUID_W / 2, DRUID_H - 24, 80, 48);
        this.physics.add.existing(this.druidExitZone);

        this.minimap.setup(this.player, DRUID_W, DRUID_H);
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
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildTiledMap('chemin'); }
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
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildDruideMap(); }
    }

    // ─── Map druide ───────────────────────────────────────────────────────────────

    private buildDruideMap (): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'druide';

        const map     = this.make.tilemap({ key: 'map-druid' });
        this.tiledMap = map;

        const tilesets = loadMapTilesets(map, TILESETS);
        createTiledLayers(this, map, tilesets, [
            { name: 'Base',   depth: 0 },
            { name: 'Props1', depth: 2 },
            { name: 'props2', depth: 3 },  // minuscule dans le JSON druid
            { name: 'Props3', depth: 4 },
        ], this.tiledLayers);

        this.setupCollisionLayer(map, tilesets);

        const mapW = map.widthInPixels;
        const mapH = map.heightInPixels;
        this.physics.world.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setZoom(this.scale.width / mapW);

        // Spawn en haut au milieu, un peu sous l'ombre
        this.player.sprite.setPosition(mapW / 2, 90);

        // Ombre de bord (haut uniquement)
        addEdgeShadow(this, mapW, mapH, 'top', this.zoneGlows);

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

        this.minimap.setup(this.player, mapW, mapH);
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
            this.cinematicCtrl.launchDruidCinematic();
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
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildCheminDruidMap(true); }
    }

    // ─── Événements ──────────────────────────────────────────────────────────────

    private onBiomeSelect (biome: Biome): void
    {
        this.buildGeneratedMap(biome);
    }

    // ─── principale → grotte ─────────────────────────────────────────────────────

    private checkGrotteZone (): void
    {
        if (!this.grotteZone || this.currentMapId !== 'principale') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        // Bloqué en quête 1 (avant d'avoir parlé au druide)
        const qId = gameConfig.currentQuestId;
        if (!qId || qId === 'seek_eldran') return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.grotteZone.x,    this.grotteZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildGrotteMap(); }
    }

    private buildGrotteMap (): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'grotte';

        const map     = this.make.tilemap({ key: 'map-grotte' });
        this.tiledMap = map;

        const tilesets = loadMapTilesets(map, TILESETS);
        createTiledLayers(this, map, tilesets, [
            { name: 'Base',   depth: 0 },
            { name: 'Chemin', depth: 2 },
            { name: 'Props1', depth: 4 },
            { name: 'Props2', depth: 6 },
        ], this.tiledLayers);

        const mapW = map.widthInPixels;
        const mapH = map.heightInPixels;
        this.physics.world.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setBounds(0, 0, mapW, mapH);
        this.cameras.main.setZoom(2.5);

        // Spawn en bas de la grotte (entrée)
        this.player.sprite.setPosition(mapW / 2, mapH - 48);

        this.setupCollisionLayer(map, tilesets);

        const grotteQuestId = gameConfig.currentQuestId;
        
        const bossKilled = gameConfig.flags['grotte_boss_killed'] === true;
        const bookFound  = gameConfig.flags['quest_book_found'] === true
                        || gameConfig.inventory.includes('sacred_book');

        // Boss uniquement pendant la quête du livre et s'il n'a pas encore été tué
        if (grotteQuestId === 'find_sacred_book' && !bossKilled) {
            this.spawnGrotteEnemies();
        }

        // Livre sacré : visible seulement après la mort du boss et avant récupération
        if (grotteQuestId === 'find_sacred_book' && bossKilled && !bookFound) {
            this.spawnBook(248, 63);
        }

        // Zone de retour vers la map principale (bas de la grotte)
        this.returnGrotteZone = this.add.zone(mapW / 2, mapH - 16, 64, 32);
        this.physics.add.existing(this.returnGrotteZone);

        this.minimap.setup(this.player, mapW, mapH);
    }

    // ─── grotte → principale ──────────────────────────────────────────────────────

    private checkReturnGrotteZone (): void
    {
        if (!this.returnGrotteZone || this.currentMapId !== 'grotte') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x,       this.player.sprite.y,
            this.returnGrotteZone.x,    this.returnGrotteZone.y,
        );
        if (dist < 24) { this.lastSwitch = this.time.now; this.sound.play('son_tp'); this.buildTiledMap('grotte'); }
    }

    // ─── Collisions ───────────────────────────────────────────────────────────────

    /**
     * Crée le layer 'Collision', active la physique sur toutes les tuiles non-vides,
     * le rend invisible, et branche le collider arcade avec le joueur.
     */
    private setupCollisionLayer (map: Phaser.Tilemaps.Tilemap, tilesets: Phaser.Tilemaps.Tileset[]): void
    {
        const col = map.createLayer('Collision', tilesets, 0, 0);
        if (!col) return;

        col.setVisible(false);
        col.setCollisionByExclusion([-1]);
        this.collisionLayer = col as Phaser.Tilemaps.TilemapLayer;
        this.mapCollider = this.physics.add.collider(this.player.sprite, col);
        this.tiledLayers.push(col);
    }

    // ─── Monument central ─────────────────────────────────────────────────────────

    /**
     * Coordonnées fixes du monument sur la map principale.
     * Situé au centre de la map, légèrement au nord du spawn.
     */
    private get MONUMENT_X () { return 480; }
    private get MONUMENT_Y () { return 443; }
    private get PORTAL_X   () { return 480; }
    private get PORTAL_Y   () { return 420; }

    /** Affiche la zone d'interaction du monument (quête monument_ritual). */
    private spawnMonumentZone (): void
    {
        const { MONUMENT_X: mx, MONUMENT_Y: my } = this;
        this.monumentZone = this.add.zone(mx, my, 48, 48);
        this.physics.add.existing(this.monumentZone);
    }

    /**
     * Vérifie si le joueur est proche du monument.
     * Si oui, consomme la zone et lance la cinématique du rituel.
     */
    private checkMonumentZone (): void
    {
        if (!this.monumentZone || this.currentMapId !== 'principale') return;
        if (this.time.now - this.lastSwitch < this.SWITCH_CD) return;

        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            this.monumentZone.x,  this.monumentZone.y,
        );
        if (dist < 30) {
            this.lastSwitch = this.time.now;
            this.monumentZone.destroy();
            this.monumentZone = null;
            this.cinematicCtrl.launchRituelCinematic();
        }
    }

    // ─── Livre sacré ──────────────────────────────────────────────────────────────

    private spawnBook (x: number, y: number): void
    {
        const g = this.add.graphics();
        g.setDepth(9999);
        g.setPosition(x, y);

        // Grand halo doré pour attirer l'œil
        g.fillStyle(0xffe066, 0.25);
        g.fillCircle(0, 0, 28);
        g.lineStyle(2, 0xffe066, 0.8);
        g.strokeCircle(0, 0, 28);

        // Corps du livre (parchemin)
        g.fillStyle(0xd4a94a, 1);
        g.fillRect(-8, -10, 16, 20);
        g.lineStyle(1.5, 0x7a5a10, 1);
        g.strokeRect(-8, -10, 16, 20);
        // Tranche
        g.lineStyle(1.5, 0x7a5a10, 0.7);
        g.lineBetween(-5, -10, -5, 10);
        // Lignes de texte
        g.lineStyle(1, 0x5a3a08, 0.5);
        g.lineBetween(-2, -4, 6, -4);
        g.lineBetween(-2, 0,   6, 0);
        g.lineBetween(-2, 4,   6, 4);

        // Flottement (bob haut/bas)
        this.tweens.add({
            targets: g, y: y - 6,
            duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        // Pulsation lumineuse
        this.tweens.add({
            targets: g, alpha: { from: 0.65, to: 1 },
            duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        this.bookSprite = g;
    }

    private checkBookPickup (): void
    {
        if (!this.bookSprite || this.bookPickedUp || this.currentMapId !== 'grotte') return;
        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y, 248, 63,
        );
        if (dist >= 36) return;

        this.bookPickedUp = true;
        this.bookSprite.destroy();
        this.bookSprite = null;
        this.sound.play('son_recup_item');

        // Faire disparaître immédiatement tous les ennemis restants
        this.enemyMgr.clear();

        if (!gameConfig.inventory.includes('sacred_book')) {
            gameConfig.inventory.push('sacred_book');
        }
        EventBus.emit('item-pickup', 'sacred_book');

        this.cinematicCtrl.launchBookCinematic();
    }

    // ─── Marqueur de quête (minimap) ─────────────────────────────────────────────

    /**
     * Retourne la position monde du prochain objectif de quête à afficher
     * sur la minimap, ou null si aucun marqueur n'est nécessaire.
     *
     * Logique multi-map : si la cible finale est sur une autre map,
     * on guide le joueur vers la zone de sortie pertinente.
     */
    private getQuestMarkerPosition (): { x: number; y: number } | null
    {
        const q   = gameConfig.currentQuestId;
        const map = this.currentMapId;

        switch (q) {

            // ── Trouver le druide (chemin principale → chemin-druid → druide) ──
            case 'seek_eldran':
                if (map === 'principale'   && this.druidZone)        return xy(this.druidZone);
                if (map === 'chemin-druid' && this.druidExitZone)    return xy(this.druidExitZone);
                if (map === 'druide'       && this.druidNPC)         return xy(this.druidNPC);
                return null;

            // ── Trouver le livre sacré dans la grotte ─────────────────────────
            case 'find_sacred_book':
                if (map === 'principale'   && this.grotteZone)         return xy(this.grotteZone);
                if (map === 'chemin-druid' && this.returnVillageZone)  return xy(this.returnVillageZone);
                if (map === 'druide'       && this.returnCheminZone)   return xy(this.returnCheminZone);
                return null;

            // ── Retourner voir le druide avec le livre ────────────────────────
            case 'return_to_druid':
                if (map === 'principale'   && this.druidZone)        return xy(this.druidZone);
                if (map === 'chemin-druid' && this.druidExitZone)    return xy(this.druidExitZone);
                if (map === 'druide'       && this.druidNPC)         return xy(this.druidNPC);
                if (map === 'grotte'       && this.returnGrotteZone) return xy(this.returnGrotteZone);
                return null;

            // ── Effectuer le rituel au monument ──────────────────────────────
            case 'monument_ritual':
                if (map === 'principale'   && this.monumentZone)       return xy(this.monumentZone);
                if (map === 'chemin-druid' && this.returnVillageZone)  return xy(this.returnVillageZone);
                if (map === 'druide'       && this.returnCheminZone)   return xy(this.returnCheminZone);
                if (map === 'grotte'       && this.returnGrotteZone)   return xy(this.returnGrotteZone);
                return null;

            // ── Entrer dans le portail corrompu ───────────────────────────────
            case 'enter_chaos_portal':
                if (map === 'principale')
                    return this.portalMgr.position
                        ?? { x: this.PORTAL_X, y: this.PORTAL_Y };
                if (map === 'chemin-druid' && this.returnVillageZone)  return xy(this.returnVillageZone);
                if (map === 'druide'       && this.returnCheminZone)   return xy(this.returnCheminZone);
                if (map === 'grotte'       && this.returnGrotteZone)   return xy(this.returnGrotteZone);
                return null;
        }

        return null;
    }

    // ─── Nettoyage ────────────────────────────────────────────────────────────────

    private destroyCurrentMap (): void
    {
        this.minimap.destroy();
        // Collider de map (doit être détruit avant les layers)
        if (this.mapCollider) { this.mapCollider.destroy(); this.mapCollider = null; }
        this.collisionLayer = null;
        // Sprites Y-sort individuels (arbre layer)
        this.ysortSprites.forEach(s => s.destroy());
        this.ysortSprites = [];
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
        // Portail corrompu
        this.portalMgr.destroy();
        for (const key of ['druidZone', 'druidExitZone', 'returnVillageZone', 'returnCheminZone', 'grotteZone', 'returnGrotteZone', 'monumentZone'] as const) {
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
        // Ennemis
        this.enemyMgr.clear();
        // Livre sacré
        if (this.bookSprite) { this.bookSprite.destroy(); this.bookSprite = null; }
        this.bookPickedUp = false;
    }
}

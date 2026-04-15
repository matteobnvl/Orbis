import { Scene }                    from 'phaser';
import * as Phaser                  from 'phaser';
import { EventBus }                 from '../EventBus';
import { Player }                   from '../classes/Player';
import { MapGenerator }             from '../classes/MapGenerator';
import { Skeleton }                 from '../classes/Skeleton';
import { SkeletonBoss }             from '../classes/SkeletonBoss';
import type { Enemy }               from '../classes/Enemy';
import { Biome }                    from '../constants/biomes';
import { gameConfig }               from '../gameConfig';
import { DRUIDE_CINEMATIC }         from '../cinematics/druide';
import { DRUIDE_ANGRY_CINEMATIC }   from '../cinematics/druide-angry';
import { DRUIDE_SUCCESS_CINEMATIC } from '../cinematics/druide-success';
import type { CinematicConfig }     from '../cinematics/types';
import { INTRO_CINEMATIC }   from '../cinematics/intro.ts';
import { RITUEL_CINEMATIC }  from '../cinematics/rituel.ts';
import { BOOK_CINEMATIC } from '../cinematics/book';

const PROJECTILE_DAMAGE = 20; // dégâts d'un cercle de puissance sur un ennemi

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
    private corruptedPortal:       Phaser.GameObjects.Image | null = null;
    private pendingCorruptPortal   = false;
    private corruptedPortalActiveAt = 0; // timestamp à partir duquel le portail est interactif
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
    private miniCam:     Phaser.Cameras.Scene2D.Camera        | null = null;
    private miniDot:     Phaser.GameObjects.Rectangle          | null = null;
    private miniMarker:  Phaser.GameObjects.Graphics           | null = null;
    private miniFrame:   Phaser.GameObjects.Graphics           | null = null;
    private miniOverlay: Phaser.GameObjects.RenderTexture      | null = null;

    // Ennemis actifs
    private enemies:        Enemy[]                          = [];
    private enemyColliders: Phaser.Physics.Arcade.Collider[] = [];

    // Livre sacré (grotte)
    private bookSprite:   Phaser.GameObjects.Graphics | null = null;
    private bookPickedUp = false;

    constructor () { super('Game'); }

    create (): void
    {
        const questId = gameConfig.currentQuestId;

        // Chapitre 2 : reprendre directement sur le monde chaotique (sans cinématique)
        if (questId === 'collect_crystals') {
            this.scene.start('ChaosWorld');
            return;
        }

        // La map principale est toujours construite en premier :
        // c'est elle qui instancie le joueur et branche la caméra.
        this.buildTiledMap();

        if (!questId) {
            // ── Nouvelle partie : écran titre chapitre 1 puis cinématique ─────
            this.player.freeze();
            this.showChapterTitle();
        }
        // Tous les autres questId : map principale, le joueur reprend où il était.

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
        this.checkCorruptedPortal();
        this.updateEnemies();
        this.checkBookPickup();
        // Minimap : point joueur + marqueur de quête
        if (this.miniDot) {
            this.miniDot.setPosition(this.player.sprite.x, this.player.sprite.y);
        }
        if (this.miniMarker) {
            const target = this.getQuestMarkerPosition();
            if (!target) {
                this.miniMarker.setVisible(false);
            } else {
                // Rayon visible en pixels monde (rayon écran ÷ zoom, avec marge de 10%)
                const R_WORLD = (90 / 0.3) * 0.88; // ≈ 264 px monde
                const px = this.player.sprite.x;
                const py = this.player.sprite.y;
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

    // ─── Ennemis ──────────────────────────────────────────────────────────────

    private updateEnemies (): void
    {
        const px = this.player.sprite.x;
        const py = this.player.sprite.y;
        for (const enemy of this.enemies) {
            if (enemy.isAlive) enemy.update(px, py);
        }
    }

    /** Ajoute un ennemi dans la scène avec ses deux overlaps (projectile + contact). */
    private spawnEnemy (enemy: Enemy): void
    {
        const c1 = this.physics.add.overlap(
            this.player.projectiles,
            enemy.sprite,
            (a, b) => {
                const isAProj = this.player.projectiles.contains(a as Phaser.GameObjects.GameObject);
                const proj    = (isAProj ? a : b) as Phaser.Physics.Arcade.Image;
                if (!proj.active || !enemy.isAlive) return;
                proj.destroy();
                enemy.takeDamage(PROJECTILE_DAMAGE);
            },
            undefined,
            this,
        );

        const c2 = this.physics.add.overlap(
            this.player.sprite,
            enemy.sprite,
            () => {
                if (enemy.isAlive && enemy.tryAttack(this.time.now)) {
                    this.player.takeDamage(enemy.damage);
                }
            },
            undefined,
            this,
        );

        // Collisions avec le layer physique + ligne de vue
        if (this.collisionLayer) {
            const c3 = this.physics.add.collider(enemy.sprite, this.collisionLayer);
            this.enemyColliders.push(c3);
            enemy.losBlocker = this.collisionLayer;
        }

        this.enemies.push(enemy);
        this.enemyColliders.push(c1, c2);
    }

    private spawnGrotteEnemies (): void
    {
        const boss = new SkeletonBoss(this, 243, 438, (x, y) => {
            this.spawnEnemy(new Skeleton(this, x, y));
        });
        boss.onDeathCallback = () => {
            gameConfig.flags['grotte_boss_killed'] = true;
            const bookFound = gameConfig.flags['quest_book_found'] === true
                           || gameConfig.inventory.includes('sacred_book');
            if (!bookFound) this.spawnBook(248, 63);
        };
        this.spawnEnemy(boss);
    }

    // ─── Cinématique ──────────────────────────────────────────────────────────

    /**
     * Décide quelle cinématique lancer lors d'une interaction avec le Druide.
     *
     * Conditions (priorité décroissante) :
     *   1. Quête find_sacred_book ou return_to_druid + livre en inventaire
     *      → DRUIDE_SUCCESS_CINEMATIC (pose ready_for_monument + quête monument_ritual)
     *   2. Quête find_sacred_book ou return_to_druid sans livre
     *      → DRUIDE_ANGRY_CINEMATIC
     *   3. Sinon (début de partie / quête seek_eldran)
     *      → DRUIDE_CINEMATIC (introduction, donne la quête find_sacred_book)
     *
     * Appelée par checkDruidNPCProximity() quand le joueur s'approche du NPC.
     */
    private checkQuestProgress (): void
    {
        const questId = gameConfig.currentQuestId;
        const hasBook = gameConfig.flags['quest_book_found'] === true
                     || gameConfig.inventory.includes('sacred_book');

        if (questId === 'find_sacred_book' || questId === 'return_to_druid') {
            // Quête 2 : chercher / rapporter le livre
            if (hasBook) {
                this.launchCinematic(DRUIDE_SUCCESS_CINEMATIC);
            } else {
                this.launchCinematic(DRUIDE_ANGRY_CINEMATIC);
            }
        } else {
            // Quête 1 ou début de partie → cinématique d'introduction du Druide
            this.launchCinematic(DRUIDE_CINEMATIC);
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

    // ─── Overlay titre chapitre 1 ─────────────────────────────────────────────

    private showChapterTitle (): void
    {
        const { width: W, height: H } = this.scale;

        const bg = this.add
            .rectangle(W / 2, H / 2, W, H, 0x000000, 0.92)
            .setScrollFactor(0).setDepth(9000);

        const line1 = this.add
            .text(W / 2, H / 2 - 28, 'CHAPITRE 1', {
                fontSize: '28px', color: '#ffcc44',
                fontStyle: 'bold', stroke: '#000000', strokeThickness: 4,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line2 = this.add
            .text(W / 2, H / 2 + 14, 'LE DÉPART', {
                fontSize: '18px', color: '#ffe588',
                stroke: '#000000', strokeThickness: 3,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        this.tweens.add({
            targets: [line1, line2], alpha: 1, duration: 700, ease: 'Power2',
            onComplete: () => {
                this.time.delayedCall(1800, () => {
                    this.tweens.add({
                        targets:  [bg, line1, line2],
                        alpha:    0,
                        duration: 500,
                        onComplete: () => {
                            bg.destroy(); line1.destroy(); line2.destroy();
                            this.listenCinematicEvents();
                            this.scene.launch('CinematicScene', INTRO_CINEMATIC);
                        },
                    });
                });
            },
        });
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

        // Portail corrompu : prépare le spawn in-game pour après la cinématique
        this.events.once('cinematic:corrupt_portal', () => {
            this.pendingCorruptPortal = true;
        });

        // Fin de cinématique : rend le contrôle au joueur + notifie Vue
        this.events.once('cinematic:end', () => {
            this.player.unfreeze();
            EventBus.emit('cinematic:end');   // ← relai vers le QuestHUD Vue

            // Si le rituel vient de se terminer, faire apparaître le portail corrompu
            if (this.pendingCorruptPortal) {
                this.pendingCorruptPortal = false;
                this.spawnCorruptedPortal(true);
            }
        });
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────
    // ─── Map Tiled ───────────────────────────────────────────────────────────────

    private buildTiledMap (from: 'start' | 'grotte' | 'chemin' = 'start'): void
    {
        this.destroyCurrentMap();
        this.currentMapId = 'principale';

        const map      = this.make.tilemap({ key: 'map-principale' });
        this.tiledMap  = map;

        // Enregistrement des tilesets
        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        // Couches statiques du sol
        for (const { name, depth } of [
            { name: 'Base',       depth: 0 },
            { name: 'base arbre', depth: 2 },
        ] as Array<{ name: string; depth: number }>) {
            const layer = map.createLayer(name, tilesets, 0, 0);
            if (!layer) continue;
            layer.setDepth(depth);
            this.tiledLayers.push(layer);
        }

        // Y-sort : 'arbre' → sprites individuels avec depth = pied de la tuile
        // Le joueur a depth = sprite.y → il passe devant/derrière chaque arbre
        // selon sa position relative (nord = derrière, sud = devant).
        this.buildYSortLayer(map, tilesets, 'arbre');

        // 'arbre fin' (cimes / bordures hautes) : toujours AU-DESSUS du joueur
        const arbreFin = map.createLayer('arbre fin', tilesets, 0, 0);
        if (arbreFin) {
            arbreFin.setDepth(10000);
            this.tiledLayers.push(arbreFin);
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
            this.spawnCorruptedPortal();
        }

        this.setupMinimap(MAP_W, MAP_H);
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
        this.addEdgeShadow(DRUID_W, DRUID_H, 'top');
        this.addEdgeShadow(DRUID_W, DRUID_H, 'bottom');

        // Zone retour village (haut)
        this.returnVillageZone = this.add.zone(DRUID_W / 2, 24, 80, 48);
        this.physics.add.existing(this.returnVillageZone);

        // Zone vers le druide (bas)
        this.druidExitZone = this.add.zone(DRUID_W / 2, DRUID_H - 24, 80, 48);
        this.physics.add.existing(this.druidExitZone);

        this.setupMinimap(DRUID_W, DRUID_H);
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

        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        const layers: Array<{ name: string; depth: number }> = [
            { name: 'Base',   depth: 0 },
            { name: 'Props1', depth: 2 },
            { name: 'props2', depth: 3 },  // minuscule dans le JSON druid
            { name: 'Props3', depth: 4 },
        ];

        for (const { name, depth } of layers) {
            const layer = map.createLayer(name, tilesets, 0, 0);
            if (!layer) continue;
            layer.setDepth(depth);
            this.tiledLayers.push(layer);
        }

        this.setupCollisionLayer(map, tilesets);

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

        this.setupMinimap(mapW, mapH);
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

        const tilesets = TILESETS.map(({ tiledName, textureKey }) =>
            map.addTilesetImage(tiledName, textureKey)!
        ).filter(Boolean);

        const layers: Array<{ name: string; depth: number }> = [
            { name: 'Base',   depth: 0 },
            { name: 'Chemin', depth: 2 },
            { name: 'Props1', depth: 4 },
            { name: 'Props2', depth: 6 },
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

        this.setupMinimap(mapW, mapH);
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
            this.launchCinematic(RITUEL_CINEMATIC);
        }
    }

    // ─── Portail corrompu (après le rituel raté) ──────────────────────────────────

    /**
     * Fait apparaître le portail corrompu sur la map :
     * utilise `portail.png` teinté en violet avec une pulsation rapide.
     * Un halo animé sur le sol renforce l'effet d'instabilité.
     */
    private spawnCorruptedPortal (fromCinematic = false): void
    {
        this.sound.play('son_ouverture_portail');

        const px = this.PORTAL_X;
        const py = this.PORTAL_Y;

        // Halo au sol (cercle violet pulsant) — sous le portail
        const halo = this.add.graphics().setDepth(9998);
        halo.fillStyle(0x9900ff, 0.18);
        halo.fillCircle(0, 0, 55);
        halo.setPosition(px, py + 10);
        this.tweens.add({
            targets:  halo,
            scaleX:   1.15, scaleY: 1.15,
            alpha:    { from: 0.5, to: 1 },
            duration: 380,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
        this.zoneGlows.push(halo);

        // Portail dessiné en code (même style que la cinématique)
        const R = 32; // rayon en world-px (visible ×2.5 zoom = ~80px à l'écran)
        const gfx = this.add.graphics().setDepth(9999).setPosition(px, py);

        const drawPortal = () => {
            gfx.clear();
            for (const { r, a } of [{ r: R * 1.6, a: 0.12 }, { r: R * 1.2, a: 0.22 }, { r: R, a: 0.35 }]) {
                gfx.fillStyle(0x9900ff, a); gfx.fillCircle(0, 0, r);
            }
            gfx.fillStyle(0x0d0018, 0.96); gfx.fillCircle(0, 0, R * 0.62);
            gfx.lineStyle(3, 0xcc00ff, 1); gfx.strokeCircle(0, 0, R);
            gfx.lineStyle(1.5, 0xff44ff, 0.75); gfx.strokeCircle(0, 0, R * 0.72);
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                gfx.lineStyle(1, 0xee00ff, 0.5);
                gfx.lineBetween(0, 0, Math.cos(a) * R * 0.65, Math.sin(a) * R * 0.65);
            }
        };
        drawPortal();

        // On réutilise gfx comme référence de position pour le collider
        this.corruptedPortal = this.add.image(px, py, '__DEFAULT').setAlpha(0).setDepth(9999);

        // Rotation continue via timer (Graphics ne supporte pas angle directement sur tweens répétés)
        let angle = 0;
        this.time.addEvent({
            delay: 16, loop: true,
            callback: () => {
                if (!gfx.active) return;
                angle = (angle + 1.8) % 360;
                gfx.clear();
                gfx.save();
                gfx.setPosition(px + Math.cos(Phaser.Math.DegToRad(angle * 0.4)) * 0.5,
                                py + Math.sin(Phaser.Math.DegToRad(angle * 0.4)) * 0.5);
                drawPortal();
                // Pulsation
                const s = 1 + Math.sin(Phaser.Math.DegToRad(angle * 3)) * 0.06;
                gfx.setScale(s);
            },
        });

        // Flash d'entrée
        this.cameras.main.flash(400, 100, 0, 100);
        this.cameras.main.shake(600, 0.018);

        // Délai avant que le portail soit interactif — uniquement après cinématique
        // (le joueur est encore sur les coordonnées du monument juste après)
        this.corruptedPortalActiveAt = fromCinematic ? this.time.now + 2500 : 0;
    }

    /**
     * Vérifie si le joueur entre dans le portail corrompu.
     * Lance la transition vers le Monde Parallèle.
     */
    private checkCorruptedPortal (): void
    {
        if (!this.corruptedPortal || this.currentMapId !== 'principale') return;
        // Cooldown anti-trigger immédiat après spawn
        if (this.time.now < this.corruptedPortalActiveAt) return;

        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x,   this.player.sprite.y,
            this.corruptedPortal.x, this.corruptedPortal.y,
        );
        if (dist < 28) {
            // Empêche tout re-trigger pendant la transition
            this.corruptedPortal = null;

            this.player.freeze();

            // ── Effet glitch ──────────────────────────────────────────────────
            this.cameras.main.shake(300, 0.04);
            this.cameras.main.flash(180, 140, 0, 180);

            this.time.delayedCall(200, () => {
                this.cameras.main.flash(120, 255, 255, 255); // inversion blanche
            });
            this.time.delayedCall(340, () => {
                this.cameras.main.flash(180, 0, 0, 0);       // fondu noir
            });

            // ── Transition vers le Monde Chaotique ───────────────────────────
            this.time.delayedCall(620, () => {
                this.scene.start('ChaosWorld', { fromPortal: true });
            });
        }
    }

    // ─── Y-sort par tuile ─────────────────────────────────────────────────────────

    /**
     * Remplace un layer Tiled par des sprites individuels, chacun avec
     * depth = tile.pixelY + tileHeight (bas de la tuile = point de référence Y-sort).
     * Cela permet au joueur de passer devant ou derrière chaque tile en fonction
     * de sa position Y relative, exactement comme un Y-sort par entité.
     */
    private buildYSortLayer (
        map:      Phaser.Tilemaps.Tilemap,
        tilesets: Phaser.Tilemaps.Tileset[],
        layerName: string,
    ): void
    {
        // Création temporaire du layer pour accéder aux données de tuiles
        const tilemapLayer = map.createLayer(layerName, tilesets, 0, 0);
        if (!tilemapLayer) return;

        tilemapLayer.forEachTile((tile: Phaser.Tilemaps.Tile) => {
            if (tile.index === -1) return;

            const ts = tile.tileset;
            if (!ts) return;

            // Trouver la clé de texture Phaser correspondant à ce tileset
            const entry = TILESETS.find(t => t.tiledName === ts.name);
            if (!entry) return;

            // Position locale du tile dans la feuille de sprites
            const localId = tile.index - ts.firstgid;
            const cols    = ts.columns;
            const tw      = ts.tileWidth;
            const th      = ts.tileHeight;
            const fx      = (localId % cols) * tw;
            const fy      = Math.floor(localId / cols) * th;

            // Enregistre le frame une seule fois dans la texture
            const frameKey = `ysort_${ts.name}_${localId}`;
            const tex      = this.textures.get(entry.textureKey);
            if (!tex.has(frameKey)) {
                tex.add(frameKey, 0, fx, fy, tw, th);
            }

            // Crée le sprite centré sur la tuile
            const img = this.add.image(
                tile.pixelX + tw / 2,
                tile.pixelY + th / 2,
                entry.textureKey,
                frameKey,
            );
            img.setFlipX(tile.flipX);
            img.setFlipY(tile.flipY);
            // Depth = bas de la tuile → Y-sort correct avec le joueur
            img.setDepth(tile.pixelY + th);

            this.ysortSprites.push(img);
        });

        // Supprime le layer temporaire (remplacé par les sprites individuels)
        tilemapLayer.destroy();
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
        this.enemyColliders.forEach(c => c.destroy());
        this.enemyColliders = [];
        this.enemies.forEach(e => e.destroy());
        this.enemies = [];

        if (!gameConfig.inventory.includes('sacred_book')) {
            gameConfig.inventory.push('sacred_book');
        }
        EventBus.emit('item-pickup', 'sacred_book');

        this.launchCinematic(BOOK_CINEMATIC);
    }

    // ─── Minimap ──────────────────────────────────────────────────────────────────

    private setupMinimap (mapW: number, mapH: number): void
    {
        this.destroyMinimap();

        const R  = 90;                  // rayon du cercle en pixels écran
        const M  = 20;                  // marge depuis le coin bas-gauche
        const S  = R * 2;               // taille du viewport carré
        const H  = this.scale.height;

        // ── Caméra minimap (bas-gauche) ───────────────────────────────────────
        this.miniCam = this.cameras.add(M, H - M - S, S, S);
        this.miniCam.setZoom(0.3);
        this.miniCam.setBounds(0, 0, mapW, mapH);
        this.miniCam.setBackgroundColor(0x080c18);
        this.miniCam.startFollow(this.player.sprite, true);

        // ── Masque circulaire via Filter (Phaser 4 WebGL) ─────────────────────
        // Texture canvas : cercle blanc (alpha=1) sur fond transparent (alpha=0)
        const maskKey = '__minimap_circle_mask__';
        if (this.textures.exists(maskKey)) this.textures.remove(maskKey);
        const canvas  = document.createElement('canvas');
        canvas.width  = S;
        canvas.height = S;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, S, S);
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(R, R, R, 0, Math.PI * 2);
        ctx.fill();
        this.textures.addCanvas(maskKey, canvas);
        this.miniCam.filters.internal.addMask(maskKey);

        // ── Cacher le sprite joueur, remplacé par un point ────────────────────
        this.miniCam.ignore(this.player.sprite);
        this.miniCam.ignore(this.player.projectiles);
        for (const bar of this.player.hpObjects) this.miniCam.ignore(bar);

        // Point joueur en espace monde (suivi dans update)
        this.miniDot = this.add
            .rectangle(this.player.sprite.x, this.player.sprite.y, 14, 14, 0xff4444)
            .setDepth(99999);
        this.cameras.main.ignore(this.miniDot);

        // Marqueur de quête : croix dorée, visible miniCam uniquement
        // Bras de 50px monde (≈15px écran au zoom 0.3), épaisseur 18px
        const ARM = 22; const THK = 5;
        this.miniMarker = this.add.graphics().setDepth(99998).setVisible(false);
        // Contour sombre pour la lisibilité
        this.miniMarker.fillStyle(0x000000, 0.7);
        this.miniMarker.fillRect(-(ARM + 3), -(THK + 3), (ARM + 3) * 2, (THK + 3) * 2);
        this.miniMarker.fillRect(-(THK + 3), -(ARM + 3), (THK + 3) * 2, (ARM + 3) * 2);
        // Croix dorée
        this.miniMarker.fillStyle(0xffdd00, 1);
        this.miniMarker.fillRect(-ARM, -THK, ARM * 2, THK * 2);
        this.miniMarker.fillRect(-THK, -ARM, THK * 2, ARM * 2);
        this.cameras.main.ignore(this.miniMarker);

        // La bordure circulaire est gérée en CSS (App.vue .minimap-frame)
        // pour éviter les problèmes de clipping du filtre masque de la miniCam.
    }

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
                // Dans la grotte : déjà à destination, pas de marqueur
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
                    return this.corruptedPortal
                        ? xy(this.corruptedPortal)
                        : { x: this.PORTAL_X, y: this.PORTAL_Y };
                if (map === 'chemin-druid' && this.returnVillageZone)  return xy(this.returnVillageZone);
                if (map === 'druide'       && this.returnCheminZone)   return xy(this.returnCheminZone);
                if (map === 'grotte'       && this.returnGrotteZone)   return xy(this.returnGrotteZone);
                return null;
        }

        return null;
    }

    private destroyMinimap (): void
    {
        if (this.miniCam)     { this.cameras.remove(this.miniCam);  this.miniCam     = null; }
        if (this.miniFrame)   { this.miniFrame.destroy();           this.miniFrame   = null; }
        if (this.miniDot)     { this.miniDot.destroy();             this.miniDot     = null; }
        if (this.miniMarker)  { this.miniMarker.destroy();          this.miniMarker  = null; }
        if (this.miniOverlay) { this.miniOverlay.destroy();         this.miniOverlay = null; }
        if (this.textures.exists('__minimap_circle_mask__')) {
            this.textures.remove('__minimap_circle_mask__');
        }
    }

    // ─── Nettoyage ────────────────────────────────────────────────────────────────

    private destroyCurrentMap (): void
    {
        this.destroyMinimap();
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
        // Zones d'interaction
        if (this.corruptedPortal) { this.corruptedPortal.destroy(); this.corruptedPortal = null; }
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
        this.enemyColliders.forEach(c => c.destroy());
        this.enemyColliders = [];
        this.enemies.forEach(e => e.destroy());
        this.enemies = [];
        // Livre sacré
        if (this.bookSprite) { this.bookSprite.destroy(); this.bookSprite = null; }
        this.bookPickedUp = false;
    }
}

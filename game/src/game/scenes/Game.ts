import { Scene }        from 'phaser';
import { EventBus }     from '../EventBus';
import { Player }       from '../classes/Player';
import { MapGenerator } from '../classes/MapGenerator';
import { Biome }        from '../constants/biomes';
import { gameConfig }   from '../gameConfig';

/** Chaque ressource détermine le biome initial du cercle joueur. */
const RESOURCE_BIOME: Record<string, Biome> = {
    rune:       Biome.Ice,
    lueur:      Biome.Nature,
    eclat:      Biome.Water,
    obsidienne: Biome.Fire,
    ether:      Biome.Ice,
};

export class Game extends Scene
{
    private player:       Player;
    private map:          MapGenerator;
    private currentBiome: Biome = Biome.Nature;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        // Biome initial dérivé de la ressource du cercle
        this.currentBiome = RESOURCE_BIOME[gameConfig.resourceType] ?? Biome.Nature;
        this.buildMap(this.currentBiome);

        // ── Cinématique d'introduction ────────────────────────────────────────
        this.player.freeze();
        this.listenCinematicEvents();
        this.scene.launch('CinematicScene');

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        this.player.update();
        this.map.update(this.player.sprite.x, this.player.sprite.y);
    }

    // ─── Cinématique ──────────────────────────────────────────────────────────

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

        // Fin de cinématique : rend le contrôle au joueur
        this.events.once('cinematic:end', () => {
            this.player.unfreeze();
        });
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────

    private buildMap (biome: Biome): void
    {
        if (this.map) this.map.destroy();

        this.map = new MapGenerator(this, {
            radius: 2400,
            biome,
            seed: gameConfig.seed,
        });
        this.map.applyBounds();

        if (!this.player) {
            this.player = new Player(this, this.map.cx, this.map.cy);
            this.player.sprite.setDepth(10);
            this.cameras.main.setZoom(2.5);
            this.cameras.main.startFollow(this.player.sprite, true, 0.08, 0.08);
        }

        this.physics.add.collider(this.player.sprite, this.map.walls);
    }

}

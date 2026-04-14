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

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        this.player.update();
        this.map.update(this.player.sprite.x, this.player.sprite.y);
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

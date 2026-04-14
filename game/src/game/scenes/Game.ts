import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { Player } from '../classes/Player';
import { MapGenerator } from '../classes/MapGenerator';
import { Portal } from '../classes/Portal';
import { Biome } from '../constants/biomes';

export class Game extends Scene
{
    private player:  Player;
    private map:     MapGenerator;
    private portal:  Portal;
    private currentBiome: Biome = Biome.Nature;
    private portalCooldown = false;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.buildMap(this.currentBiome);

        this.portal = new Portal(this, this.map.cx, this.map.cy);

        this.physics.add.overlap(
            this.player.sprite,
            this.portal.zone,
            this.onPortalEnter,
            undefined,
            this,
        );

        EventBus.on('biome-select', this.onBiomeSelect, this);
        EventBus.on('portal-leave', this.onPortalLeave, this);
        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        this.player.update();
    }

    // ─── Privé ──────────────────────────────────────────────────────────────────

    private buildMap (biome: Biome): void
    {
        if (this.map) this.map.destroy();

        this.map = new MapGenerator(this, { radius: 800, numObstacles: 18, biome });
        this.map.applyBounds();

        if (!this.player) {
            this.player = new Player(this, this.map.cx, this.map.cy);
            this.cameras.main.startFollow(this.player.sprite, true, 0.1, 0.1);
        }

        this.physics.add.collider(this.player.sprite, this.map.walls);
    }

    private onPortalEnter (): void
    {
        if (this.portalCooldown) return;
        this.portalCooldown = true;
        this.player.freeze();
        EventBus.emit('portal-enter');
    }

    private onPortalLeave (): void
    {
        this.player.unfreeze();
    }

    private onBiomeSelect (biome: Biome): void
    {
        this.currentBiome = biome;
        this.buildMap(biome);
        // Re-register overlap with existing portal
        this.physics.add.overlap(
            this.player.sprite,
            this.portal.zone,
            this.onPortalEnter,
            undefined,
            this,
        );
        // Reset cooldown after a short delay so player can walk away
        this.time.delayedCall(2000, () => { this.portalCooldown = false; });
    }
}

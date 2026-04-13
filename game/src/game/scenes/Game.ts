import { Scene } from 'phaser';
import { EventBus } from '../EventBus';
import { Player } from '../classes/Player';

export class Game extends Scene
{
    private player: Player;

    constructor ()
    {
        super('Game');
    }

    create ()
    {
        this.cameras.main.setBackgroundColor(0x87ceeb);

        this.player = new Player(this);
        this.cameras.main.startFollow(this.player.sprite, true, 0.1, 0.1);

        EventBus.emit('current-scene-ready', this);
    }

    update ()
    {
        this.player.update();
    }
}

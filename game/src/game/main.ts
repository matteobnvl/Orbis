import { Game as MainGame } from './scenes/Game';
import { AUTO, Game, Scale } from 'phaser';
import { Preloader } from './scenes/Preloader';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    backgroundColor: '#0a0e1a',
    audio: { noAudio: true },
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    scale: {
        mode: Scale.RESIZE,
        autoCenter: Scale.CENTER_BOTH,
        width: '100%',
        height: '100%',
    },
    scene: [
        Preloader,
        MainGame,
    ]
};

const StartGame = (parent: string) => new Game({ ...config, parent });

export default StartGame;

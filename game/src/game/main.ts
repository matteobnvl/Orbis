import { Game as MainGame } from './scenes/Game';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#028af8',
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    scene: [
        Preloader,
        MainGame,
    ]
};

const StartGame = (parent: string) => new Game({ ...config, parent });

export default StartGame;

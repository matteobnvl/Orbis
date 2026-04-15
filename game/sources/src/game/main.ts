import { Game as MainGame }    from './scenes/Game';
import { AUTO, Game, Scale }    from 'phaser';
import { Preloader }            from './scenes/Preloader';
import { CinematicScene }       from './scenes/CinematicScene';
import { ChaosWorld }           from './scenes/ChaosWorld';
import { Chapter3Scene }        from './scenes/Chapter3Scene';

const config: Phaser.Types.Core.GameConfig = {
    type: AUTO,
    backgroundColor: '#0a0e1a',
    // enable audio for Phaser (was previously disabled)
    render: {
        antialias:   false,  // pas de lissage sur les bords
        pixelArt:    true,   // désactive le filtre bilinéaire sur les textures
        roundPixels: true,   // arrondit la position caméra au pixel entier
    },
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH,
        width: '100%',
        height: '100%',
    },
    scene: [
        Preloader,
        MainGame,
        ChaosWorld,
        CinematicScene,
        Chapter3Scene,
    ]
};

const StartGame = (parent: string) => new Game({ ...config, parent });

export default StartGame;

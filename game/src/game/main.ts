import { AUTO, Game, Scale } from 'phaser';
import { MainMenu } from './scenes/MainMenu';

const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  backgroundColor: '#0a0e1a',
  scene: [MainMenu],
  scale: {
    mode: Scale.RESIZE,
    autoCenter: Scale.CENTER_BOTH,
    width: '100%',
    height: '100%',
  },
};

const StartGame = (parent: string) => new Game({ ...config, parent });

export default StartGame;

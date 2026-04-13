import { Scene } from 'phaser';
import { PapiConfig } from '../constants/index';

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    preload (): void
    {
        this.load.setPath('assets');
        this.load.image(PapiConfig.texture, PapiConfig.path);
    }

    create (): void
    {
        this.registerFrames();
        this.registerAnimations();
        this.scene.start('Game');
    }

    private registerFrames (): void
    {
        const tex = this.textures.get(PapiConfig.texture);
        const { frameWidth: fw, frameHeight: fh, idleY, runY, framesPerDir, dirs } = PapiConfig;

        for (const { key, start } of dirs) {
            for (let i = 0; i < framesPerDir; i++) {
                const x = (start + i) * fw;
                tex.add(`idle_${key}_${i}`, 0, x, idleY, fw, fh);
                tex.add(`run_${key}_${i}`,  0, x, runY,  fw, fh);
            }
        }
    }

    private registerAnimations (): void
    {
        const { texture, framesPerDir, dirs } = PapiConfig;

        for (const { key } of dirs) {
            const frames = (anim: string) =>
                Array.from({ length: framesPerDir }, (_, i) => ({
                    key: texture,
                    frame: `${anim}_${key}_${i}`,
                }));

            this.anims.create({ key: `papi-idle-${key}`, frames: frames('idle'), frameRate: 6,  repeat: -1 });
            this.anims.create({ key: `papi-run-${key}`,  frames: frames('run'),  frameRate: 10, repeat: -1 });
        }
    }
}

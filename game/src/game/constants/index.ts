export enum Direction {
    Right = 'right',
    Up    = 'up',
    Left  = 'left',
    Down  = 'down',
}

export class PapiConfig {
    static readonly texture      = 'papi';
    static readonly path         = 'characters/Papi.png';

    // Dimensions extraites pixel par pixel depuis Papi.png (896×640)
    static readonly frameWidth   = 16;
    static readonly frameHeight  = 26;
    static readonly idleY        = 38;
    static readonly runY         = 70;
    static readonly framesPerDir = 6;

    // Ordre dans la spritesheet : droite → haut → gauche → bas (6 frames chacun)
    static readonly dirs: ReadonlyArray<{ key: Direction; start: number }> = [
        { key: Direction.Right, start: 0  },
        { key: Direction.Up,    start: 6  },
        { key: Direction.Left,  start: 12 },
        { key: Direction.Down,  start: 18 },
    ];

    // Paramètres en jeu
    static readonly speed = 150;
    static readonly scale = 3;
}

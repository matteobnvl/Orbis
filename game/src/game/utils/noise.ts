/**
 * Value noise 2D seedé.
 * Retourne une valeur dans [0, 1) pour un point (wx, wy) donné.
 * Même seed → même carte, toujours.
 */

function smoothstep(t: number): number {
    return t * t * (3 - 2 * t);
}

/** Hash déterministe d'une cellule de grille entière. */
function hash(ix: number, iy: number, seed: number): number {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seed) * 43758.5453;
    return n - Math.floor(n); // [0, 1)
}

/**
 * Interpolation bilinéaire de 4 valeurs de hash.
 * @param scale  Taille d'une cellule de bruit en pixels (plus grand = plus doux)
 * @param seed   Graine issue de l'API (circle.seed)
 */
export function valueNoise(wx: number, wy: number, scale: number, seed: number): number {
    const sx = wx / scale;
    const sy = wy / scale;
    const ix = Math.floor(sx);
    const iy = Math.floor(sy);
    const fx = smoothstep(sx - ix);
    const fy = smoothstep(sy - iy);

    const a = hash(ix,     iy,     seed);
    const b = hash(ix + 1, iy,     seed);
    const c = hash(ix,     iy + 1, seed);
    const d = hash(ix + 1, iy + 1, seed);

    return a * (1 - fx) * (1 - fy)
         + b *      fx  * (1 - fy)
         + c * (1 - fx) *      fy
         + d *      fx  *      fy;
}

import * as Phaser from 'phaser';

/** Default enemy-style colour ramp (red shades). */
export function enemyBarColor(pct: number): number {
    return pct > 0.5 ? 0xee2222 : pct > 0.25 ? 0xff8800 : 0xff2200;
}

/** Player-style colour ramp (green → orange → red). */
export function playerBarColor(pct: number): number {
    return pct > 0.5 ? 0x44ee44 : pct > 0.25 ? 0xffaa00 : 0xff3333;
}

/**
 * Draws a two-layer HP bar (background + foreground) at the given world position.
 *
 * @param bg       Graphics object used for the dark border/background strip
 * @param fg       Graphics object used for the coloured health fill
 * @param cx       Centre X of the bar (world coordinates)
 * @param cy       Top Y of the bar (world coordinates)
 * @param hp       Current hit-points
 * @param maxHp    Maximum hit-points
 * @param barW     Width of the bar in world pixels
 * @param barH     Height of the bar in world pixels
 * @param depth    Base depth — bg gets depth, fg gets depth+1
 * @param bgAlpha  Opacity of the background strip (default 0.6)
 * @param bgColor  Fill colour of the background strip (default black)
 * @param colorFn  Maps pct [0,1] → fg fill colour (defaults to enemy ramp)
 */
export function drawHealthBar(
    bg:      Phaser.GameObjects.Graphics,
    fg:      Phaser.GameObjects.Graphics,
    cx:      number,
    cy:      number,
    hp:      number,
    maxHp:   number,
    barW:    number,
    barH:    number,
    depth:   number,
    bgAlpha  = 0.6,
    bgColor  = 0x000000,
    colorFn: (pct: number) => number = enemyBarColor,
): void {
    const x   = cx - barW / 2;
    const pct = hp / maxHp;

    bg.setDepth(depth);
    fg.setDepth(depth + 1);

    bg.clear();
    bg.fillStyle(bgColor, bgAlpha);
    bg.fillRect(x - 1, cy - 1, barW + 2, barH + 2);

    fg.clear();
    fg.fillStyle(colorFn(pct), 1);
    fg.fillRect(x, cy, barW * pct, barH);
}

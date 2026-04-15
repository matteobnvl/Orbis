// ── Shared skeleton spritesheet constants ─────────────────────────────────────
// Spritesheet 384×96, frames 16×32 → 24 columns × 3 rows
// Row 0 = misc
// Row 1 = idle  : right(0-5) up(6-11) left(12-17) down(18-23)
// Row 2 = run   : right(0-5) up(6-11) left(12-17) down(18-23)

export const COLS           = 24;
export const FRAMES_PER_DIR = 6;
export const IDLE_ROW       = 1;
export const RUN_ROW        = 2;

export const DIRS: ReadonlyArray<{ key: string; col: number }> = [
    { key: 'right', col:  0 },
    { key: 'up',    col:  6 },
    { key: 'left',  col: 12 },
    { key: 'down',  col: 18 },
];

/**
 * Returns the start/end frame range for a given row and column offset.
 * Usage: `scene.anims.generateFrameNumbers(textureKey, rowFrames(ROW, col, FRAMES_PER_DIR))`
 */
export function rowFrames(
    row:      number,
    colStart: number,
    count:    number,
): { start: number; end: number } {
    const base = row * COLS + colStart;
    return { start: base, end: base + count - 1 };
}

import * as Phaser from 'phaser';

/** Config d'un tileset : nom Tiled → clé texture Phaser */
interface TilesetEntry {
    tiledName:  string;
    textureKey: string;
}

/**
 * Crée les layers Tiled standard (non Y-sort) et les ajoute à la liste fournie.
 * Retourne les layers créés.
 */
export function createTiledLayers (
    _scene:      Phaser.Scene,
    map:         Phaser.Tilemaps.Tilemap,
    tilesets:    Phaser.Tilemaps.Tileset[],
    layerDefs:   Array<{ name: string; depth: number }>,
    outLayers:   (Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer)[],
): void {
    for (const { name, depth } of layerDefs) {
        const layer = map.createLayer(name, tilesets, 0, 0);
        if (!layer) continue;
        layer.setDepth(depth);
        outLayers.push(layer);
    }
}

/**
 * Charge les tilesets d'une map Tiled depuis le registre de textures Phaser.
 */
export function loadMapTilesets (
    map:      Phaser.Tilemaps.Tilemap,
    entries:  TilesetEntry[],
): Phaser.Tilemaps.Tileset[] {
    return entries
        .map(({ tiledName, textureKey }) => map.addTilesetImage(tiledName, textureKey)!)
        .filter(Boolean);
}

/**
 * Remplace un layer Tiled par des sprites individuels (Y-sort).
 * Chaque sprite reçoit depth = bas de la tuile pour un tri Y correct avec le joueur.
 */
export function buildYSortLayer (
    scene:      Phaser.Scene,
    map:        Phaser.Tilemaps.Tilemap,
    tilesets:   Phaser.Tilemaps.Tileset[],
    layerName:  string,
    tilesetEntries: TilesetEntry[],
    outSprites: Phaser.GameObjects.Image[],
): void {
    const tilemapLayer = map.createLayer(layerName, tilesets, 0, 0);
    if (!tilemapLayer) return;

    tilemapLayer.forEachTile((tile: Phaser.Tilemaps.Tile) => {
        if (tile.index === -1) return;
        const ts = tile.tileset;
        if (!ts) return;

        const entry = tilesetEntries.find(t => t.tiledName === ts.name);
        if (!entry) return;

        const localId = tile.index - ts.firstgid;
        const cols    = ts.columns;
        const tw      = ts.tileWidth;
        const th      = ts.tileHeight;
        const fx      = (localId % cols) * tw;
        const fy      = Math.floor(localId / cols) * th;

        const frameKey = `ysort_${ts.name}_${localId}`;
        const tex      = scene.textures.get(entry.textureKey);
        if (!tex.has(frameKey)) {
            tex.add(frameKey, 0, fx, fy, tw, th);
        }

        const img = scene.add.image(
            tile.pixelX + tw / 2,
            tile.pixelY + th / 2,
            entry.textureKey,
            frameKey,
        );
        img.setFlipX(tile.flipX);
        img.setFlipY(tile.flipY);
        img.setDepth(tile.pixelY + th);
        outSprites.push(img);
    });

    tilemapLayer.destroy();
}

/**
 * Dessine un bandeau d'ombre en haut ou en bas d'une map
 * pour indiquer visuellement une zone de transition.
 */
export function addEdgeShadow (
    scene:  Phaser.Scene,
    mapW:   number,
    mapH:   number,
    edge:   'top' | 'bottom',
    outGlows: Phaser.GameObjects.Graphics[],
): void {
    const h = 48;
    const y = edge === 'top' ? 0 : mapH - h;
    const g = scene.add.graphics();
    g.setDepth(49);

    if (edge === 'top') {
        g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0);
    } else {
        g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.75, 0.75);
    }
    g.fillRect(0, y, mapW, h);
    outGlows.push(g);
}

/**
 * Configuration partagée entre Vue (App.vue) et Phaser (Game.ts).
 * Rempli / mis à jour par App.vue à chaque changement de gameState.
 */
export const gameConfig = {
    seed:         0,
    resourceType: 'stone' as string,

    /**
     * Flags booléens du game state (ex: `quest_book_found`, `druid_met`).
     * Synchronisé depuis App.vue dès que gameState change.
     */
    flags: {} as Record<string, boolean>,

    /**
     * Inventaire du joueur — liste d'item IDs.
     * Synchronisé depuis App.vue dès que gameState change.
     * (Sera alimenté quand le système d'inventaire sera implémenté.)
     */
    inventory: [] as string[],
};

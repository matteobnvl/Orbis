/**
 * Configuration partagée entre Vue (App.vue) et Phaser (Game.ts).
 * Rempli / mis à jour par App.vue à chaque changement de gameState.
 */
export const gameConfig = {
    seed: 0,
    resourceType: 'stone' as string,

    /**
     * Flags booléens du game state (ex: `quest_book_found`, `druid_met`).
     * Synchronisé depuis App.vue dès que gameState change.
     */
    flags: {} as Record<string, boolean>,

    /** ID de la quête en cours, synchronisé depuis App.vue. */
    currentQuestId: null as string | null,

    /**
     * Inventaire du joueur — liste d'item IDs.
     * Synchronisé depuis App.vue dès que gameState change.
     * (Sera alimenté quand le système d'inventaire sera implémenté.)
     */
    inventory: [] as string[],

    /**
     * Nombre de cristaux récoltés dans le Monde Chaotique.
     * Synchronisé depuis App.vue dès que gameState change.
     */
    crystals: 0,

    /**
     * Chapitre en cours (1 = monde normal, 2 = ChaosWorld, …).
     * Mis à jour au démarrage de chaque scène de chapitre.
     */
    chapter: 1,
};

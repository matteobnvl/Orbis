/**
 * Configuration partagée entre Vue (App.vue) et Phaser (Game.ts).
 * Rempli par App.vue avant le lancement du jeu.
 */
export const gameConfig = {
    /** Seed du cercle récupérée depuis l'API (/game/me ou /game/start). */
    seed: 0,
    /** Type de ressource du cercle (pour mapper vers un biome ultérieurement). */
    resourceType: 'stone' as string,
};

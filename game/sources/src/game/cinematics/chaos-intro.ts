import type { CinematicConfig } from './types';
import { PapiConfig }           from '../constants/index';

/**
 * Cinématique d'ouverture du Chapitre 2 — "L'Errance Chaotique".
 * Eldran parvient à contacter le joueur depuis notre dimension,
 * lui explique sa situation et lui confie la première quête.
 */
export const CHAOS_INTRO_CINEMATIC: CinematicConfig = {

    callerScene: 'ChaosWorld',

    speakers: {
        joueur: {
            name:     'Moi',
            color:    0x6ea8fe,
            position: 'left',
            texture:  PapiConfig.texture,
            frame:    'idle_down_0',
        },
        druide: {
            name:     'Eldran — vision',
            color:    0xaa44ff,
            position: 'right',
            texture:  'druid',
            frame:    'idle_down_0',
            hidden:   true,
        },
    },

    steps: [

        // Instabilité de la dimension
        { type: 'action', action: 'glitch' },

        // Le Druide apparaît comme une vision floue
        { type: 'action', action: 'enter_speaker', target: 'druide' },

        {
            type:    'dialogue',
            speaker: 'druide',
            text:    '...Tu m\'entends ? C\'est moi, Eldran. Je te contacte via une fréquence résiduelle du portail. La connexion est fragile.',
            halo:    true,
        },
        {
            type:    'dialogue',
            speaker: 'joueur',
            text:    'Druide ?! Qu\'est-ce qui se passe — où suis-je ? Ce n\'est pas mon cercle...',
        },
        {
            type:    'dialogue',
            speaker: 'druide',
            text:    'Tu as mal prononcé l\'incantation. Le portail t\'a projeté dans la Déchirure — une dimension parallèle instable, hors du temps.',
        },
        {
            type:    'dialogue',
            speaker: 'joueur',
            text:    'La Déchirure... Ces silhouettes qui rôdent autour de moi, ce sont quoi ?',
        },
        {
            type:    'dialogue',
            speaker: 'druide',
            text:    'Des Errants. Des âmes consumées par le chaos de cette dimension. Chacun renferme un cristal d\'énergie — le dernier vestige de ce qu\'ils furent.',
        },
        {
            type:    'dialogue',
            speaker: 'joueur',
            text:    'Et si je les bats, je peux récupérer leurs cristaux ?',
        },
        {
            type:    'dialogue',
            speaker: 'druide',
            text:    'Exactement. Et le portail a amplifié ton énergie : tu disposes maintenant d\'une onde de choc. Appuie sur Espace pour la libérer — elle repoussera tous les Errants dans ton rayon.',
            halo:    true,
        },
        {
            type:    'dialogue',
            speaker: 'joueur',
            text:    'Une onde de choc... Je sens quelque chose de différent en moi.',
        },
        {
            type:    'dialogue',
            speaker: 'druide',
            text:    'Dix cristaux suffiront à te ramener. Fais vite — ma connexion se dégrade.',
        },
        {
            type:    'dialogue',
            speaker: 'joueur',
            text:    'Compris. Je reviens.',
        },

        // Sortie du Druide — signal perdu
        { type: 'action', action: 'exit_speaker',  target: 'druide' },
        { type: 'action', action: 'glitch' },

        // Ajout de la quête → ferme la cinématique
        {
            type:   'action',
            action: 'quest_add',
            quest:  {
                id:          'collect_crystals',
                title:       'Les Larmes de la Déchirure',
                description: 'Bats les Errants et récolte leurs cristaux d\'énergie. Dix cristaux suffiront à stabiliser ton cercle et ouvrir le chemin du retour.',
                chapter:     2,
            },
        },
    ],
};

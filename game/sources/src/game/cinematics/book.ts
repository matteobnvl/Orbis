import type { CinematicConfig } from './types';

/**
 * Cinématique déclenchée quand le joueur trouve le Livre Sacré dans la grotte.
 * Monologue interne — le joueur se parle à lui-même.
 * Le flag quest_book_found est posé via set_flag pour la persistance.
 */
export const BOOK_CINEMATIC: CinematicConfig = {

    speakers: {
        joueur: {
            name:     'Joueur',
            color:    0x2d5080,
            position: 'left',
            frame:    'idle_down_0',
        },
    },

    steps: [
        { type: 'action', action: 'bob_portrait', target: 'joueur' },
        { type: 'dialogue', speaker: 'joueur', text: 'Le Livre Sacré... C\'est lui.' },
        { type: 'dialogue', speaker: 'joueur', text: 'Je dois ramener ça au Druide. Il saura quoi faire.' },
        { type: 'action', action: 'set_flag', flag: { key: 'quest_book_found', value: true } },
        { type: 'action', action: 'quest_add', quest: {
            id:          'return_to_druid',
            title:       'Retour chez le Druide',
            description: 'Tu as trouvé le Livre Sacré dans la grotte. Retourne voir le Druide.',
        }},
    ],

};

import type { CinematicConfig } from './types';

export const INTRO_CINEMATIC: CinematicConfig = {

    speakers: {
        joueur: {
            name:     'Joueur',
            color:    0x2d5080,
            position: 'left',
            frame:    'idle_down_0',   // sprite Papi, chargé par le Preloader
        },
        marie: {
            name:     'Marie',
            color:    0x7a2d6e,
            position: 'right',
            texture:  'marie',
            frame:    'idle_down_0',
        },
    },

    steps: [
        { type: 'dialogue', speaker: 'joueur', text: 'Une si belle journée...'                          },
        { type: 'dialogue', speaker: 'marie',  text: 'Oui, tout semble si paisible.'                    },
        { type: 'action',   action:  'portal', target: 'marie'                                          },
        { type: 'dialogue', speaker: 'marie',  text: "Mais... qu'est-ce que c'est que ça ?!"            },
        { type: 'action',   action:  'absorb', target: 'marie'                                          },
        { type: 'action',   action:  'flash_shake'                                                       },
        { type: 'dialogue', speaker: 'joueur', text: 'NOOOON ! Marie !'                                 },
        { type: 'dialogue', speaker: 'joueur', text: 'Je dois vite aller voir le Druide dans sa tour !' },
        {
            type:   'action',
            action: 'quest_add',
            quest:  {
                id:          'seek_eldran',
                title:       "L'Appel des Racines Oubliées",
                description: "Rejoins le Druide Eldran au sud du village de Lumecendre. Lui seul connaît le chemin vers les portails anciens.",
            },
        },
    ],

};

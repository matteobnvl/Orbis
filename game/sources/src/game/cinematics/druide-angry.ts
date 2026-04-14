import type { CinematicConfig } from './types';

/**
 * Cinématique déclenchée quand le joueur revient voir le Druide
 * SANS avoir récupéré le Livre Sacré.
 */
export const DRUIDE_ANGRY_CINEMATIC: CinematicConfig = {

    speakers: {
        joueur: {
            name:     'Joueur',
            color:    0x2d5080,
            position: 'left',
            frame:    'idle_down_0',
        },
        druide: {
            name:     'Maître Druide',
            color:    0x2d5a30,
            position: 'right',
            texture:  'druid',
            frame:    'idle_down_0',
        },
    },

    steps: [
        { type: 'dialogue', speaker: 'druide', text: 'Encore toi ?! Tu n\'as pas l\'air d\'un livre sacré, que je sache !' },
        { type: 'dialogue', speaker: 'druide', text: 'La grotte est au NORD. N-O-R-D. C\'est clair ?' },
        { type: 'action',   action: 'shake_portrait', target: 'druide' },
        { type: 'dialogue', speaker: 'druide', text: 'Allez, ouste ! Je retourne à ma pignoufe, et je ne veux plus voir ta trombine sans ce bouquin !' },
        // exit_speaker ferme automatiquement la scène — pas besoin de clic supplémentaire
        { type: 'action',   action: 'exit_speaker', target: 'druide' },
    ],

};

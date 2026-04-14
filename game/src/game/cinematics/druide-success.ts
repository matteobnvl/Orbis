import type { CinematicConfig } from './types';

/**
 * Cinématique déclenchée quand le joueur revient voir le Druide
 * AVEC le Livre Sacré dans son inventaire.
 *
 * Flags posés en fin de scène :
 *   - ready_for_monument = true
 *   (pronunciation_error sera posé plus tard, au moment du rituel au monument)
 */
export const DRUIDE_SUCCESS_CINEMATIC: CinematicConfig = {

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
        // ── Annonce ──────────────────────────────────────────────────────────
        { type: 'dialogue', speaker: 'joueur', text: 'Maître ! J\'ai récupéré le Livre Sacré dans la grotte !' },
        { type: 'dialogue', speaker: 'druide', text: 'Par mes moustaches, tu l\'as fait ! Voyons voir...' },

        // ── Lecture du livre ─────────────────────────────────────────────────
        { type: 'action', action: 'bob_portrait', target: 'druide' },
        { type: 'dialogue', speaker: 'druide', text: 'Écoute bien : va au monument central. Pose le livre et récite ceci : « ORBIS CIRCULUS REVELATIO ».' },
        { type: 'dialogue', speaker: 'druide', text: 'Cela devrait reconstruire le passage vers le cercle où se trouve ta femme.' },

        // ── Le joueur disparaît, la caméra se focalise sur le Druide ─────────
        { type: 'action', action: 'exit_speaker', target: 'joueur' },
        { type: 'action', action: 'zoom_speaker',  target: 'druide' },

        // ── Monologue inquiétant du Druide ───────────────────────────────────
        { type: 'dialogue', speaker: 'druide', text: 'J\'espère qu\'il ne bafouillera pas... Une seule syllabe de travers et ce n\'est pas un portail qu\'il ouvrira.' },
        { type: 'dialogue', speaker: 'druide', text: 'Si les fréquences s\'entrechoquent, tous les Cercles vont se mélanger dans une collision catastrophique.' },

        // ── Glitch visuel ─────────────────────────────────────────────────────
        { type: 'action', action: 'glitch' },

        { type: 'dialogue', speaker: 'druide', text: 'Il finirait par errer éternellement dans un monde parallèle ébranlé... un chaos où la réalité n\'a plus de sens.' },
        { type: 'dialogue', speaker: 'druide', text: 'Mais bon... il a l\'air attentif. Enfin je crois. Je retourne à ma pignoufe.' },

        // ── Flags + quête ─────────────────────────────────────────────────────
        { type: 'action', action: 'set_flag', flag: { key: 'ready_for_monument', value: true } },
        { type: 'action', action: 'quest_add', quest: {
            id:          'monument_ritual',
            title:       'Le Rituel du Monument',
            description: 'Va au monument central, pose le Livre Sacré et récite : « ORBIS CIRCULUS REVELATIO ».',
        }},
    ],

};

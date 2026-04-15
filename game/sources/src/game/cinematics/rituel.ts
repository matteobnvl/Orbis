import type { CinematicConfig } from './types';

/**
 * Cinématique déclenchée quand le joueur interagit avec le monument central
 * pendant la quête `monument_ritual` (après avoir reçu le livre sacré).
 *
 * L'invocation est ratée à cause d'une faute de prononciation :
 * "CIRCULUT" au lieu de "CIRCULUS" → portail corrompu violet.
 *
 * Flags posés en fin de scène :
 *   - pronunciation_error = true  (via quest_add qui termine la cinématique)
 * Quête ajoutée : 'enter_chaos_portal'
 */
export const RITUEL_CINEMATIC: CinematicConfig = {

    speakers: {
        joueur: {
            name:     'Joueur',
            color:    0x2d5080,
            position: 'left',
            frame:    'idle_down_0',
        },
    },

    steps: [
        // ── Préparation ───────────────────────────────────────────────────────
        {
            type: 'dialogue', speaker: 'joueur',
            text: 'Bon... c\'est le moment. Marie, j\'arrive.',
        },

        // Animation de lecture — le joueur sort le livre
        { type: 'action', action: 'bob_portrait', target: 'joueur' },

        {
            type: 'dialogue', speaker: 'joueur',
            text: 'Mince, c\'est quoi déjà la phrase ? Ah oui...',
        },

        // ── L'incantation (avec l'erreur volontaire) ──────────────────────────
        {
            type: 'dialogue', speaker: 'joueur',
            text: 'ORBIS CIRCULUT REVELATIO !',
            halo: true,
        },

        // ── Le portail corrompu s'ouvre ───────────────────────────────────────
        { type: 'action', action: 'corrupt_portal' },

        // ── Glitch d'instabilité (tremblement + inversion de couleurs) ────────
        { type: 'action', action: 'glitch' },

        // ── Réactions du joueur ───────────────────────────────────────────────
        {
            type: 'dialogue', speaker: 'joueur',
            text: 'Il... il ne ressemblait pas à ça quand Eldran en a parlé. La couleur est bizarre.',
        },
        {
            type: 'dialogue', speaker: 'joueur',
            text: 'Boh, c\'est pas grave. Je n\'ai pas le temps de chipoter.',
        },

        // ── Pose le flag d'erreur de prononciation ────────────────────────────
        { type: 'action', action: 'set_flag', flag: { key: 'pronunciation_error', value: true } },

        // ── Ajout de la quête finale + fin de cinématique ─────────────────────
        {
            type:   'action',
            action: 'quest_add',
            quest: {
                id:          'enter_chaos_portal',
                title:       'Franchir le Portail de l\'Inconnu',
                description: 'Un portail violet instable s\'est ouvert au monument central. Le chemin est incertain, mais Marie est quelque part de l\'autre côté.',
            },
        },
    ],

};

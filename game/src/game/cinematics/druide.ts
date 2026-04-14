import type { CinematicConfig } from './types';

export const DRUIDE_CINEMATIC: CinematicConfig = {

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
            hidden:   true,        // entre en scène à l'étape 3
            texture:  'druid',
            frame:    'idle_down_0',
        },
    },

    steps: [
        // ── Arrivée ───────────────────────────────────────────────────────────
        { type: 'dialogue', speaker: 'joueur', text: 'Hého ? Maître Druide ? Vous êtes là ?' },
        { type: 'action',   action: 'pause',         duration: 2000 },
        { type: 'action',   action: 'enter_speaker', target: 'druide' },
        { type: 'dialogue', speaker: 'druide', text: 'Sacrébleu ! Tu m\'as dérangé en pleine pignoufe !' },
        { type: 'dialogue', speaker: 'joueur', text: 'Ma femme... elle a été engloutie par une déchirure lumineuse ! Aidez-moi !' },

        // ── Explication des Cercles ───────────────────────────────────────────
        { type: 'dialogue', speaker: 'druide', text: 'Une déchirure... La trame des mondes s\'est rompue.', halo: true },
        { type: 'dialogue', speaker: 'druide', text: 'Écoute-moi bien. La réalité n\'est pas une surface plane — elle est tissée de Cercles. Des mondes entiers, sphériques, tournant les uns autour des autres.', halo: true },
        { type: 'dialogue', speaker: 'druide', text: 'Quand deux Cercles s\'approchent trop près, leurs énergies s\'entrechoquent... et la membrane entre eux se déchire. C\'est ce qui a emporté ta femme.' },
        { type: 'dialogue', speaker: 'druide', text: 'Ce monument au centre du village ? Ce n\'est pas une ruine. C\'est un ancrage — un point de convergence entre les Cercles, scellé depuis des siècles.' },

        // ── La mission ────────────────────────────────────────────────────────
        { type: 'dialogue', speaker: 'druide', text: 'Pour le rouvrir, il me faut le Livre des Sphères — un grimoire antique enfoui dans la Grotte du Nord. Il contient la formule du passage.' },
        { type: 'dialogue', speaker: 'druide', text: 'La grotte n\'est pas déserte. Des gardiens l\'habitent — des esprits liés à ce lieu depuis l\'origine.' },
        { type: 'dialogue', speaker: 'druide', text: 'Et c\'est là que tu vas apprendre quelque chose d\'essentiel.' },

        // ── Apprentissage : cercles de puissance ──────────────────────────────
        { type: 'action',   action: 'bob_portrait', target: 'druide' },
        { type: 'dialogue', speaker: 'druide', text: 'Tu portes en toi l\'énergie des Cercles. Concentre-la... et libère-la.' },
        { type: 'dialogue', speaker: 'druide', text: 'Appuie sur Espace ou clique — tu projetteras un Cercle de Puissance. Une onde de force pure qui repousse tout ce qui se dresse face à toi.' },
        { type: 'dialogue', speaker: 'joueur', text: 'Un... Cercle de Puissance ? Je peux faire ça ?' },
        { type: 'dialogue', speaker: 'druide', text: 'Tu es lié aux Cercles depuis ta naissance, même si tu l\'ignores. C\'est pour ça que cette déchirure t\'a choisi, toi, et pas ton voisin.' },
        { type: 'dialogue', speaker: 'druide', text: 'Maintenant va. Rapporte-moi ce livre — et reviens vivant. Je suis trop vieux pour trouver un autre candidat.' },

        // ── Flag + quête ──────────────────────────────────────────────────────
        { type: 'action', action: 'set_flag', flag: { key: 'druid_taught_power', value: true } },
        {
            type:   'action',
            action: 'quest_add',
            quest:  {
                id:          'find_sacred_book',
                title:       "L'Écho des Temps Oubliés",
                description: "Pénètre dans la Grotte du Nord et rapporte le Livre des Sphères au Druide Eldran. Utilise Espace ou clic pour projeter des Cercles de Puissance.",
            },
        },
    ],

};

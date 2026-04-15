// ─── Config d'un personnage ───────────────────────────────────────────────────

export interface SpeakerConfig {
    name:      string;
    color:     number;
    position:  'left' | 'right';
    frame?:    string;
    texture?:  string;
    /** Si true : le portrait démarre hors-écran et n'arrive que via `enter_speaker`. */
    hidden?:   boolean;
}

// ─── Quête (payload embarqué dans l'action quest_add) ────────────────────────

export interface QuestPayload {
    id:          string;
    title:       string;
    description: string;
    /** Si défini, met à jour le chapitre en cours dans le game state. */
    chapter?:    number;
}

// ─── Étapes du scénario ───────────────────────────────────────────────────────

export interface DialogueStep {
    type:    'dialogue';
    speaker: string;
    text:    string;
    /** Déclenche un halo lumineux sur le portrait du speaker pendant cette réplique. */
    halo?:   boolean;
}

export interface FlagPayload {
    key:   string;
    value: boolean;
}

export interface ActionStep {
    type:   'action';
    action:
        | 'portal'
        | 'absorb'
        | 'flash_shake'
        | 'pause'            // temps mort automatique
        | 'enter_speaker'    // fait entrer un personnage hidden en scène
        | 'exit_speaker'     // expulse brusquement un personnage hors-écran
        | 'shake_portrait'   // vibration X rapide (colère)
        | 'bob_portrait'     // léger balancement haut/bas (lecture, réflexion)
        | 'zoom_speaker'     // recentre et agrandit un portrait (focus dramatique)
        | 'glitch'           // tremblement + inversion de couleurs (instabilité des mondes)
        | 'corrupt_portal'   // portail corrompu violet instable (rituel raté)
        | 'quest_add'        // ajoute une quête et termine la cinématique
        | 'set_flag';        // positionne un flag gameConfig sans fermer la cinématique
    target?:   string;       // clé du speaker ciblé
    duration?: number;       // ms — utilisé par 'pause'
    quest?:    QuestPayload; // utilisé par 'quest_add'
    flag?:     FlagPayload;  // utilisé par 'set_flag'
}

export type CinematicStep = DialogueStep | ActionStep;

// ─── Config complète d'une cinématique ───────────────────────────────────────

export interface CinematicConfig {
    speakers:     Record<string, SpeakerConfig>;
    steps:        CinematicStep[];
    /** Scène Phaser appelante — reçoit les events `cinematic:*`. Par défaut : 'Game'. */
    callerScene?: string;
}

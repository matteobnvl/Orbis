// ─── Config d'un personnage ───────────────────────────────────────────────────

export interface SpeakerConfig {
    /** Nom affiché dans la boîte de dialogue. */
    name:      string;
    /** Couleur du fond du portrait (hex). */
    color:     number;
    /** Côté de l'écran où le portrait apparaît. */
    position:  'left' | 'right';
    /** Frame enregistrée dans le TextureManager (ex: 'idle_down_0').
     *  Si absent : silhouette placeholder colorée. */
    frame?:    string;
    /** Clé de texture Phaser (défaut : 'papi' si `frame` est fourni). */
    texture?:  string;
}

// ─── Étapes du scénario ───────────────────────────────────────────────────────

export interface DialogueStep {
    type:    'dialogue';
    /** Clé dans `CinematicConfig.speakers`. */
    speaker: string;
    text:    string;
}

export interface ActionStep {
    type:   'action';
    action: 'portal' | 'absorb' | 'flash_shake';
    /** Speaker ciblé par l'action (requis pour 'portal' et 'absorb'). */
    target?: string;
}

export type CinematicStep = DialogueStep | ActionStep;

// ─── Config complète d'une cinématique ───────────────────────────────────────

export interface CinematicConfig {
    /** Dictionnaire des personnages présents dans cette cinématique. */
    speakers: Record<string, SpeakerConfig>;
    /** Séquence d'étapes à parcourir. */
    steps:    CinematicStep[];
}

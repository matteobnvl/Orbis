import * as Phaser from 'phaser';

// ─── Types du scénario ────────────────────────────────────────────────────────

interface DialogueStep {
    type:    'dialogue';
    speaker: 'player' | 'marie';
    text:    string;
}

interface ActionStep {
    type:   'action';
    action: 'portal' | 'absorb' | 'flash_shake';
}

type CinematicStep = DialogueStep | ActionStep;

// ─── Données du scénario ──────────────────────────────────────────────────────

const SCENARIO: CinematicStep[] = [
    { type: 'dialogue', speaker: 'player', text: 'Une si belle journée...'                          },
    { type: 'dialogue', speaker: 'marie',  text: 'Oui, tout semble si paisible.'                    },
    { type: 'action',   action: 'portal'                                                             },
    { type: 'dialogue', speaker: 'marie',  text: "Mais... qu'est-ce que c'est que ça ?!"            },
    { type: 'action',   action: 'absorb'                                                             },
    { type: 'action',   action: 'flash_shake'                                                        },
    { type: 'dialogue', speaker: 'player', text: 'NOOOON ! Marie !'                                 },
    { type: 'dialogue', speaker: 'player', text: 'Je dois vite aller voir le Druide dans sa tour !' },
];

// ─── Constantes UI ────────────────────────────────────────────────────────────

const PORTRAIT_W  = 140;
const PORTRAIT_H  = 200;
const DIALOG_H    = 150;
const DIALOG_PAD  = 24;
const TYPING_MS   = 38;    // ms entre deux caractères
const PORTAL_R    = 72;    // rayon du portail (px)

// ─────────────────────────────────────────────────────────────────────────────

export class CinematicScene extends Phaser.Scene
{
    // ── Portraits ─────────────────────────────────────────────────────────────
    private portraitPlayer!: Phaser.GameObjects.Container;
    private portraitMarie!:  Phaser.GameObjects.Container;

    // ── Dialog box ────────────────────────────────────────────────────────────
    private dialogBg!:       Phaser.GameObjects.Graphics;
    private speakerLabel!:   Phaser.GameObjects.Text;
    private dialogBody!:     Phaser.GameObjects.Text;
    private arrowHint!:      Phaser.GameObjects.Text;

    // ── Portail ───────────────────────────────────────────────────────────────
    private portalGfx!:      Phaser.GameObjects.Graphics;
    private portalSpinTween: Phaser.Tweens.Tween | null = null;

    // ── Coordonnées clés (calculées dans create) ──────────────────────────────
    private marieX!:     number;
    private portraitY!:  number;
    private portalY!:    number;

    // ── État machine ──────────────────────────────────────────────────────────
    private step          = 0;
    private isTyping      = false;
    private fullText      = '';
    private charIndex     = 0;
    private typingTimer:  Phaser.Time.TimerEvent | null = null;
    private locked        = false;   // bloque le clic pendant les actions auto

    // ─────────────────────────────────────────────────────────────────────────

    constructor () { super({ key: 'CinematicScene' }); }

    create (): void
    {
        const { width: W, height: H } = this.cameras.main;

        // ── Positions des portraits (calculées une seule fois) ────────────────
        // Centre les portraits dans l'espace disponible au-dessus de la dialog box
        this.portraitY = (H - DIALOG_H - DIALOG_PAD * 2) / 2;
        this.marieX    = W * 0.82;
        this.portalY   = this.portraitY + PORTRAIT_H / 2 + PORTAL_R * 0.4;

        // ── Dimmer ────────────────────────────────────────────────────────────
        this.add
            .rectangle(0, 0, W, H, 0x000000, 0.6)
            .setOrigin(0, 0)
            .setDepth(0);

        // ── Portraits ─────────────────────────────────────────────────────────
        this.portraitPlayer = this.buildPortrait('Joueur', 0x2d5080, W * 0.18, this.portraitY);
        this.portraitMarie  = this.buildPortrait('Marie',  0x7a2d6e, this.marieX, this.portraitY);
        this.portraitPlayer.setDepth(2);
        this.portraitMarie.setDepth(2);

        // ── Portail (invisible au départ) ─────────────────────────────────────
        this.portalGfx = this.add.graphics()
            .setDepth(1)
            .setAlpha(0)
            .setPosition(this.marieX, this.portalY);
        this.drawPortalGraphics(PORTAL_R);

        // ── Boîte de dialogue ─────────────────────────────────────────────────
        this.buildDialogBox(W, H);

        // ── Inputs ────────────────────────────────────────────────────────────
        this.input.on('pointerdown', this.handleAdvance, this);
        this.input.keyboard?.on('keydown-SPACE', this.handleAdvance, this);

        // ── Fade-in depuis noir ───────────────────────────────────────────────
        this.cameras.main.fadeIn(500, 0, 0, 0);

        // ── Démarrage ─────────────────────────────────────────────────────────
        this.processStep();
    }

    // ─── Construction UI ──────────────────────────────────────────────────────

    /**
     * Crée un portrait : fond coloré + cadre + libellé.
     * TODO : remplacer la partie Graphics par `this.add.sprite(x, y, 'ma_texture')`
     *        quand les assets portraits seront disponibles.
     */
    private buildPortrait (name: string, color: number, x: number, y: number): Phaser.GameObjects.Container
    {
        const gfx = this.add.graphics();

        // Fond
        gfx.fillStyle(color, 1);
        gfx.fillRoundedRect(-PORTRAIT_W / 2, -PORTRAIT_H / 2, PORTRAIT_W, PORTRAIT_H, 10);

        // Silhouette (placeholder)
        gfx.fillStyle(0xffffff, 0.08);
        gfx.fillEllipse(0, PORTRAIT_H * 0.12, PORTRAIT_W * 0.55, PORTRAIT_H * 0.55);
        gfx.fillEllipse(0, -PORTRAIT_H * 0.22, PORTRAIT_W * 0.28, PORTRAIT_H * 0.28);

        // Cadre
        gfx.lineStyle(2, 0xffffff, 0.5);
        gfx.strokeRoundedRect(-PORTRAIT_W / 2, -PORTRAIT_H / 2, PORTRAIT_W, PORTRAIT_H, 10);

        const label = this.add.text(0, PORTRAIT_H / 2 + 10, name, {
            fontFamily: '"Georgia", serif',
            fontSize:   '13px',
            color:      '#ccccdd',
        }).setOrigin(0.5, 0);

        return this.add.container(x, y, [gfx, label]);
    }

    private buildDialogBox (W: number, H: number): void
    {
        const bx = DIALOG_PAD;
        const by = H - DIALOG_H - DIALOG_PAD;
        const bw = W - DIALOG_PAD * 2;

        this.dialogBg = this.add.graphics().setDepth(4);
        this.dialogBg.fillStyle(0x08080f, 0.92);
        this.dialogBg.fillRoundedRect(bx, by, bw, DIALOG_H, 10);
        this.dialogBg.lineStyle(2, 0x5533aa, 1);
        this.dialogBg.strokeRoundedRect(bx, by, bw, DIALOG_H, 10);

        this.speakerLabel = this.add.text(bx + 18, by + 14, '', {
            fontFamily: '"Georgia", serif',
            fontSize:   '15px',
            color:      '#9988ff',
            fontStyle:  'bold',
        }).setDepth(5);

        this.dialogBody = this.add.text(bx + 18, by + 40, '', {
            fontFamily: '"Georgia", serif',
            fontSize:   '14px',
            color:      '#e8e8e8',
            wordWrap:   { width: bw - 36 },
            lineSpacing: 4,
        }).setDepth(5);

        this.arrowHint = this.add.text(W - DIALOG_PAD - 8, H - DIALOG_PAD - 8, '▼', {
            fontFamily: 'sans-serif',
            fontSize:   '16px',
            color:      '#7766cc',
        }).setOrigin(1, 1).setDepth(5).setAlpha(0);

        // Pulsation de la flèche d'avance
        this.tweens.add({
            targets:  this.arrowHint,
            y:        '-=5',
            duration: 550,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    // ─── Machine à états ──────────────────────────────────────────────────────

    private processStep (): void
    {
        if (this.step >= SCENARIO.length) {
            this.endCinematic();
            return;
        }

        const current = SCENARIO[this.step];

        if (current.type === 'dialogue') {
            this.showDialogue(current);
        } else {
            this.locked = true;
            this.runAction(current.action);
        }
    }

    // ─── Dialogue ─────────────────────────────────────────────────────────────

    private showDialogue (step: DialogueStep): void
    {
        this.locked = false;
        this.arrowHint.setAlpha(0);

        const isPlayer = step.speaker === 'player';
        this.portraitPlayer.setAlpha(isPlayer ? 1 : 0.45);
        this.portraitMarie.setAlpha(isPlayer ? 0.45 : 1);

        this.speakerLabel.setText(isPlayer ? 'Joueur' : 'Marie');
        this.startTyping(step.text);
    }

    // ─── Effet machine à écrire ───────────────────────────────────────────────

    /**
     * Affiche `text` caractère par caractère.
     * Un second clic pendant le typing complète immédiatement la phrase.
     */
    private startTyping (text: string): void
    {
        this.typingTimer?.remove();
        this.fullText  = text;
        this.charIndex = 0;
        this.isTyping  = true;
        this.dialogBody.setText('');

        this.typingTimer = this.time.addEvent({
            delay:         TYPING_MS,
            repeat:        text.length - 1,
            callback:      this.typeNextChar,
            callbackScope: this,
        });
    }

    private typeNextChar (): void
    {
        this.charIndex++;
        this.dialogBody.setText(this.fullText.slice(0, this.charIndex));

        if (this.charIndex >= this.fullText.length) {
            this.isTyping = false;
            this.arrowHint.setAlpha(1);
        }
    }

    // ─── Actions ──────────────────────────────────────────────────────────────

    private runAction (action: ActionStep['action']): void
    {
        this.arrowHint.setAlpha(0);
        this.dialogBody.setText('');
        this.speakerLabel.setText('');

        switch (action) {
            case 'portal':      this.actionPortal();     break;
            case 'absorb':      this.actionAbsorb();     break;
            case 'flash_shake': this.actionFlashShake(); break;
        }
    }

    // ── Portal ────────────────────────────────────────────────────────────────

    /** Fait apparaître le portail sous Marie + notifie la Game scene. */
    private actionPortal (): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:portal');

        // Spin continu
        this.portalSpinTween = this.tweens.add({
            targets:  this.portalGfx,
            angle:    360,
            duration: 2800,
            repeat:   -1,
            ease:     'Linear',
        });

        // Fade-in puis avance automatiquement
        this.tweens.add({
            targets:  this.portalGfx,
            alpha:    1,
            duration: 700,
            ease:     'Sine.easeOut',
            onComplete: () => {
                this.time.delayedCall(300, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    /** Dessine le portail magique (Graphics locales centrées en 0,0). */
    private drawPortalGraphics (r: number): void
    {
        this.portalGfx.clear();

        // Halos concentriques
        const halos = [
            { r: r + 24, alpha: 0.08 },
            { r: r + 14, alpha: 0.14 },
            { r: r +  5, alpha: 0.22 },
        ];
        for (const h of halos) {
            this.portalGfx.fillStyle(0x6600ff, h.alpha);
            this.portalGfx.fillCircle(0, 0, h.r);
        }

        // Intérieur sombre
        this.portalGfx.fillStyle(0x110022, 0.9);
        this.portalGfx.fillCircle(0, 0, r * 0.72);

        // Anneaux
        this.portalGfx.lineStyle(6, 0xaa44ff, 1);
        this.portalGfx.strokeCircle(0, 0, r);
        this.portalGfx.lineStyle(2, 0xdd99ff, 0.6);
        this.portalGfx.strokeCircle(0, 0, r * 0.74);

        // Rayons internes
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            this.portalGfx.lineStyle(1, 0x9955ff, 0.4);
            this.portalGfx.lineBetween(0, 0, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
        }
    }

    // ── Absorb ────────────────────────────────────────────────────────────────

    /**
     * Marie tourne, rétrécit et disparaît dans le portail.
     * Combine scale→0, angle→360 et déplacement vers le centre du portail.
     */
    private actionAbsorb (): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:absorb');

        this.tweens.add({
            targets:  this.portraitMarie,
            scaleX:   0,
            scaleY:   0,
            angle:    360,
            y:        this.portalY,
            alpha:    0.2,
            duration: 1100,
            ease:     'Cubic.easeIn',
            onComplete: () => {
                this.portraitMarie.setActive(false).setVisible(false);
                this.time.delayedCall(350, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    // ── Flash + shake ─────────────────────────────────────────────────────────

    /** Flash blanc + tremblement sur les deux scènes. */
    private actionFlashShake (): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:shake');

        // Flash sur la caméra de l'overlay
        this.cameras.main.flash(280, 255, 255, 255);

        // Shake sur la caméra de l'overlay
        this.cameras.main.shake(520, 0.014);

        this.time.delayedCall(900, () => {
            this.locked = false;
            this.step++;
            this.processStep();
        });
    }

    // ─── Avance ───────────────────────────────────────────────────────────────

    private handleAdvance (): void
    {
        if (this.locked) return;

        if (this.isTyping) {
            // Complétion instantanée
            this.typingTimer?.remove();
            this.typingTimer = null;
            this.isTyping    = false;
            this.dialogBody.setText(this.fullText);
            this.arrowHint.setAlpha(1);
            return;
        }

        this.step++;
        this.processStep();
    }

    // ─── Fin de cinématique ───────────────────────────────────────────────────

    private endCinematic (): void
    {
        this.locked = true;
        this.portalSpinTween?.stop();

        const targets = [
            this.dialogBg, this.speakerLabel, this.dialogBody,
            this.arrowHint, this.portraitPlayer, this.portalGfx,
        ];

        this.tweens.add({
            targets,
            alpha:    0,
            duration: 700,
            ease:     'Sine.easeIn',
            onComplete: () => {
                (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:end');
                this.scene.stop('CinematicScene');
            },
        });
    }
}

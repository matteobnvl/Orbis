import * as Phaser from 'phaser';
import type { CinematicConfig, CinematicStep, ActionStep } from '../cinematics/types';

// ─── Constantes UI ────────────────────────────────────────────────────────────

const DIALOG_H      = 150;
const SPRITE_SCALE  = 9;                    // 16×9 = 144 px / 26×9 = 234 px
const SPRITE_H      = 26 * SPRITE_SCALE;   // hauteur affichée du personnage
const DIALOG_PAD  = 24;
const TYPING_MS   = 38;
const PORTAL_R    = 72;

// ─────────────────────────────────────────────────────────────────────────────

export class CinematicScene extends Phaser.Scene
{
    // ── Config reçue au lancement ─────────────────────────────────────────────
    private config!: CinematicConfig;

    // ── UI ────────────────────────────────────────────────────────────────────
    private portraits    = new Map<string, Phaser.GameObjects.Container>();
    private portalGfx!:  Phaser.GameObjects.Graphics;
    private dialogBg!:   Phaser.GameObjects.Graphics;
    private speakerLabel!: Phaser.GameObjects.Text;
    private dialogBody!: Phaser.GameObjects.Text;
    private arrowHint!:  Phaser.GameObjects.Text;

    // ── Positions clés ────────────────────────────────────────────────────────
    private portraitY!:  number;

    // ── Machine à états ───────────────────────────────────────────────────────
    private step          = 0;
    private isTyping      = false;
    private fullText      = '';
    private charIndex     = 0;
    private typingTimer:  Phaser.Time.TimerEvent | null = null;
    private locked        = false;

    // ─────────────────────────────────────────────────────────────────────────

    constructor () { super({ key: 'CinematicScene' }); }

    /**
     * Phaser appelle `init` avant `create` et lui passe les données transmises
     * par `scene.launch('CinematicScene', config)`.
     */
    init (data: CinematicConfig): void
    {
        this.config   = data;
        this.step     = 0;
        this.locked   = false;
        this.isTyping = false;
        this.portraits.clear();
    }

    create (): void
    {
        const { width: W, height: H } = this.cameras.main;
        this.portraitY = (H - DIALOG_H - DIALOG_PAD * 2) / 2;

        // ── Dimmer ────────────────────────────────────────────────────────────
        this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0, 0).setDepth(0);

        // ── Portraits (un par speaker, positionnés gauche/droite) ─────────────
        this.buildPortraits(W);

        // ── Portail (caché au départ) ─────────────────────────────────────────
        this.portalGfx = this.add.graphics().setDepth(1).setAlpha(0);
        this.drawPortalGraphics(PORTAL_R);

        // ── Boîte de dialogue ─────────────────────────────────────────────────
        this.buildDialogBox(W, H);

        // ── Inputs ────────────────────────────────────────────────────────────
        this.input.on('pointerdown',         this.handleAdvance, this);
        this.input.keyboard?.on('keydown-SPACE', this.handleAdvance, this);

        // ── Fade-in ───────────────────────────────────────────────────────────
        this.cameras.main.fadeIn(500, 0, 0, 0);
        this.processStep();
    }

    // ─── Construction des portraits ───────────────────────────────────────────

    private buildPortraits (W: number): void
    {
        const xByPosition = { left: W * 0.18, right: W * 0.82 };

        for (const [key, cfg] of Object.entries(this.config.speakers)) {
            const x       = xByPosition[cfg.position];
            const portrait = this.buildPortrait(cfg.name, cfg.color, x, this.portraitY, cfg.frame, cfg.texture);
            portrait.setDepth(2);
            this.portraits.set(key, portrait);
        }
    }

    /**
     * Crée un portrait dans un container.
     * Si `frame` est fourni, affiche le sprite correspondant.
     * Sinon, affiche une silhouette placeholder colorée.
     */
    private buildPortrait (
        name:      string,
        color:     number,
        x:         number,
        y:         number,
        frame?:    string,
        textureKey = 'papi',
    ): Phaser.GameObjects.Container
    {
        const children: Phaser.GameObjects.GameObject[] = [];

        // Sprite (ou point d'ancrage vide si pas d'asset)
        if (frame) {
            // 16×26 px × SPRITE_SCALE — pixel-perfect, sans fond ni cadre
            const spr = this.add.image(0, 0, textureKey, frame);
            spr.setScale(SPRITE_SCALE);
            children.push(spr);
        }

        // Libellé centré sous les pieds du personnage
        const label = this.add.text(0, SPRITE_H / 2 + 8, name, {
            fontFamily: '"Georgia", serif',
            fontSize:   '13px',
            color:      '#ccccdd',
        }).setOrigin(0.5, 0);
        children.push(label);

        return this.add.container(x, y, children);
    }

    // ─── Boîte de dialogue ────────────────────────────────────────────────────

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
        if (this.step >= this.config.steps.length) {
            this.endCinematic();
            return;
        }

        const current = this.config.steps[this.step];

        if (current.type === 'dialogue') {
            this.locked = false;
            this.arrowHint.setAlpha(0);

            const speakerCfg = this.config.speakers[current.speaker];
            this.speakerLabel.setText(speakerCfg?.name ?? current.speaker);

            // Mise en avant du portrait actif
            for (const [key, portrait] of this.portraits) {
                portrait.setAlpha(key === current.speaker ? 1 : 0.45);
            }

            this.startTyping(current.text);
        } else {
            this.locked = true;
            this.arrowHint.setAlpha(0);
            this.dialogBody.setText('');
            this.speakerLabel.setText('');
            this.runAction(current);
        }
    }

    // ─── Effet machine à écrire ───────────────────────────────────────────────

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

    private runAction (step: ActionStep): void
    {
        switch (step.action) {
            case 'portal':      this.actionPortal(step.target);     break;
            case 'absorb':      this.actionAbsorb(step.target);     break;
            case 'flash_shake': this.actionFlashShake();            break;
        }
    }

    private actionPortal (target?: string): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:portal', target);

        // Place le portail sous le portrait ciblé
        const portrait = target ? this.portraits.get(target) : undefined;
        const px       = portrait ? portrait.x : this.cameras.main.width / 2;
        const py       = this.portraitY + SPRITE_H / 2 + PORTAL_R * 0.4;

        this.portalGfx.setPosition(px, py);

        this.tweens.add({
            targets:  this.portalGfx,
            angle:    360,
            duration: 2800,
            repeat:   -1,
            ease:     'Linear',
        });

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

    private actionAbsorb (target?: string): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:absorb', target);

        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) {
            this.locked = false;
            this.step++;
            this.processStep();
            return;
        }

        this.tweens.add({
            targets:  portrait,
            scaleX:   0,
            scaleY:   0,
            angle:    360,
            y:        this.portalGfx.y,
            alpha:    0,
            duration: 1100,
            ease:     'Cubic.easeIn',
            onComplete: () => {
                portrait.setVisible(false);
                this.time.delayedCall(350, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    private actionFlashShake (): void
    {
        (this.scene.get('Game') as Phaser.Scene | null)?.events.emit('cinematic:shake');

        this.cameras.main.flash(280, 255, 255, 255);
        this.cameras.main.shake(520, 0.014);

        this.time.delayedCall(900, () => {
            this.locked = false;
            this.step++;
            this.processStep();
        });
    }

    // ─── Dessin du portail ────────────────────────────────────────────────────

    private drawPortalGraphics (r: number): void
    {
        this.portalGfx.clear();

        const halos = [
            { r: r + 24, alpha: 0.08 },
            { r: r + 14, alpha: 0.14 },
            { r: r +  5, alpha: 0.22 },
        ];
        for (const h of halos) {
            this.portalGfx.fillStyle(0x6600ff, h.alpha);
            this.portalGfx.fillCircle(0, 0, h.r);
        }

        this.portalGfx.fillStyle(0x110022, 0.9);
        this.portalGfx.fillCircle(0, 0, r * 0.72);

        this.portalGfx.lineStyle(6, 0xaa44ff, 1);
        this.portalGfx.strokeCircle(0, 0, r);
        this.portalGfx.lineStyle(2, 0xdd99ff, 0.6);
        this.portalGfx.strokeCircle(0, 0, r * 0.74);

        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            this.portalGfx.lineStyle(1, 0x9955ff, 0.4);
            this.portalGfx.lineBetween(0, 0, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
        }
    }

    // ─── Avance ───────────────────────────────────────────────────────────────

    private handleAdvance (): void
    {
        if (this.locked) return;

        if (this.isTyping) {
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

    // ─── Fin ──────────────────────────────────────────────────────────────────

    private endCinematic (): void
    {
        this.locked = true;

        const targets = [
            this.dialogBg, this.speakerLabel, this.dialogBody,
            this.arrowHint, this.portalGfx,
            ...this.portraits.values(),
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

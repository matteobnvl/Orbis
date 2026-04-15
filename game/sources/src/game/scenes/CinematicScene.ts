import * as Phaser from 'phaser';
import type { CinematicConfig, ActionStep } from '../cinematics/types';
import {
    type ActionContext,
    triggerHalo,
    actionPause, actionEnterSpeaker, actionExitSpeaker,
    actionShakePortrait, actionBobPortrait, actionZoomSpeaker,
    actionGlitch, actionPortal, actionAbsorb, actionFlashShake,
    actionQuestAdd, actionSetFlag, actionCorruptPortal,
} from '../managers/CinematicActionHandlers';

// ─── Constantes UI ────────────────────────────────────────────────────────────

const DIALOG_H     = 150;
const DIALOG_PAD   = 24;
const TYPING_MS    = 38;
const PORTAL_R     = 72;
const SPRITE_SCALE = 9;
const SPRITE_H     = 26 * SPRITE_SCALE;

// ─────────────────────────────────────────────────────────────────────────────

export class CinematicScene extends Phaser.Scene
{
    private config!: CinematicConfig;

    // ── UI ────────────────────────────────────────────────────────────────────
    private portraits      = new Map<string, Phaser.GameObjects.Container>();
    private portraitTargetX = new Map<string, number>();
    private portalGfx!:    Phaser.GameObjects.Graphics;
    private dialogBg!:     Phaser.GameObjects.Graphics;
    private speakerLabel!: Phaser.GameObjects.Text;
    private dialogBody!:   Phaser.GameObjects.Text;
    private arrowHint!:    Phaser.GameObjects.Text;

    // ── Positions ─────────────────────────────────────────────────────────────
    private portraitY!: number;

    // ── Machine à états ───────────────────────────────────────────────────────
    private step         = 0;
    private isTyping     = false;
    private fullText     = '';
    private charIndex    = 0;
    private typingTimer: Phaser.Time.TimerEvent | null = null;
    private locked       = false;

    // ── Sons de voix ──────────────────────────────────────────────────────────
    private voiceSound:     Phaser.Sound.BaseSound | null = null;
    private currentSpeaker = '';

    constructor () { super({ key: 'CinematicScene' }); }

    /** Scène Phaser qui recevra les events `cinematic:*` (configurable via CinematicConfig). */
    private get callerScene (): Phaser.Scene | null
    {
        return this.scene.get(this.config.callerScene ?? 'Game') as Phaser.Scene | null;
    }

    /** Contexte injecté dans les handlers d'actions. */
    private get actionCtx (): ActionContext
    {
        return {
            portraits:       this.portraits,
            portraitTargetX: this.portraitTargetX,
            portraitY:       this.portraitY,
            portalGfx:       this.portalGfx,
            speakers:        this.config.speakers,
            callerScene:     this.callerScene,
            add:             this.add,
            tweens:          this.tweens,
            time:            this.time,
            cameras:         this.cameras,
            advance:         () => { this.locked = false; this.step++; this.processStep(); },
        };
    }

    init (data: CinematicConfig): void
    {
        this.config   = data;
        this.step     = 0;
        this.locked   = false;
        this.isTyping = false;
        this.portraits.clear();
        this.portraitTargetX.clear();
    }

    create (): void
    {
        const { width: W, height: H } = this.cameras.main;
        this.portraitY = (H - DIALOG_H - DIALOG_PAD * 2) / 2;

        this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0, 0).setDepth(0);

        this.buildPortraits(W);

        this.portalGfx = this.add.graphics().setDepth(1).setAlpha(0);
        this.drawPortalGraphics(PORTAL_R);

        this.buildDialogBox(W, H);

        this.input.on('pointerdown',             this.handleAdvance, this);
        this.input.keyboard?.on('keydown-SPACE', this.handleAdvance, this);

        this.cameras.main.fadeIn(500, 0, 0, 0);
        this.processStep();
    }

    // ─── Construction des portraits ───────────────────────────────────────────

    private buildPortraits (W: number): void
    {
        const xByPosition = { left: W * 0.18, right: W * 0.82 };

        for (const [key, cfg] of Object.entries(this.config.speakers)) {
            const targetX = xByPosition[cfg.position];
            this.portraitTargetX.set(key, targetX);

            const startX = cfg.hidden
                ? (cfg.position === 'right' ? W + 160 : -160)
                : targetX;

            const portrait = this.buildPortrait(
                cfg.name, cfg.color, startX, this.portraitY, cfg.frame, cfg.texture,
            );
            portrait.setDepth(2);
            if (cfg.hidden) portrait.setAlpha(0);
            this.portraits.set(key, portrait);
        }
    }

    private buildPortrait (
        name:      string,
        _color:    number,
        x:         number,
        y:         number,
        frame?:    string,
        textureKey = 'papi',
    ): Phaser.GameObjects.Container
    {
        const children: Phaser.GameObjects.GameObject[] = [];

        if (frame) {
            const spr = this.add.image(0, 0, textureKey, frame);
            spr.setScale(SPRITE_SCALE);
            children.push(spr);
        }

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
            targets: this.arrowHint, y: '-=5',
            duration: 550, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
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

            for (const [key, portrait] of this.portraits) {
                if (portrait.alpha > 0) {
                    portrait.setAlpha(key === current.speaker ? 1 : 0.45);
                }
            }

            if (current.halo) triggerHalo(this.actionCtx, current.speaker);

            this.currentSpeaker = current.speaker;
            this.startTyping(current.text);

        } else {
            this.locked = true;
            this.arrowHint.setAlpha(0);
            this.dialogBody.setText('');
            this.speakerLabel.setText('');
            this.runAction(current);
        }
    }

    // ─── Typing ───────────────────────────────────────────────────────────────

    private startTyping (text: string): void
    {
        this.typingTimer?.remove();
        this.fullText  = text;
        this.charIndex = 0;
        this.isTyping  = true;
        this.dialogBody.setText('');

        // Son de voix en boucle pendant le typing
        this.voiceSound?.stop();
        this.voiceSound = null;
        const voiceKey = this.currentSpeaker === 'joueur' ? 'son_voix_joueur'
            : this.currentSpeaker === 'marie'  ? 'son_voix_fille'
            : this.currentSpeaker === 'druide' ? 'son_voix_druid'
            : null;
        if (voiceKey) {
            this.voiceSound = this.sound.add(voiceKey, { loop: true });
            this.voiceSound.play();
        }

        this.typingTimer = this.time.addEvent({
            delay: TYPING_MS, repeat: text.length - 1,
            callback: this.typeNextChar, callbackScope: this,
        });
    }

    private typeNextChar (): void
    {
        this.charIndex++;
        this.dialogBody.setText(this.fullText.slice(0, this.charIndex));
        if (this.charIndex >= this.fullText.length) {
            this.isTyping = false;
            this.arrowHint.setAlpha(1);
            this.voiceSound?.stop();
            this.voiceSound = null;
        }
    }

    // ─── Dispatch des actions ─────────────────────────────────────────────────

    private runAction (step: ActionStep): void
    {
        const ctx = this.actionCtx;
        switch (step.action) {
            case 'portal':         actionPortal(ctx, step.target);               break;
            case 'absorb':         actionAbsorb(ctx, step.target);               break;
            case 'flash_shake':    actionFlashShake(ctx);                        break;
            case 'pause':          actionPause(ctx, step.duration ?? 1000);      break;
            case 'enter_speaker':  actionEnterSpeaker(ctx, step.target);         break;
            case 'exit_speaker':   actionExitSpeaker(ctx, step.target);          break;
            case 'shake_portrait': actionShakePortrait(ctx, step.target);        break;
            case 'bob_portrait':   actionBobPortrait(ctx, step.target);          break;
            case 'zoom_speaker':   actionZoomSpeaker(ctx, step.target);          break;
            case 'glitch':         actionGlitch(ctx);                            break;
            case 'corrupt_portal': actionCorruptPortal(ctx);                     break;
            case 'quest_add':      actionQuestAdd(ctx, step.quest);              break;
            case 'set_flag':       actionSetFlag(ctx, step.flag);                break;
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
            this.voiceSound?.stop();
            this.voiceSound = null;
            return;
        }

        this.step++;
        this.processStep();
    }

    // ─── Portail (dialog box only) ────────────────────────────────────────────

    private drawPortalGraphics (r: number): void
    {
        this.portalGfx.clear();
        for (const { radius, alpha } of [
            { radius: r + 24, alpha: 0.08 },
            { radius: r + 14, alpha: 0.14 },
            { radius: r +  5, alpha: 0.22 },
        ]) {
            this.portalGfx.fillStyle(0x6600ff, alpha);
            this.portalGfx.fillCircle(0, 0, radius);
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

    // ─── Fin ──────────────────────────────────────────────────────────────────

    private endCinematic (): void
    {
        this.locked = true;
        this.voiceSound?.stop();
        this.voiceSound = null;

        this.tweens.add({
            targets: [
                this.dialogBg, this.speakerLabel, this.dialogBody,
                this.arrowHint, this.portalGfx,
                ...this.portraits.values(),
            ],
            alpha:    0,
            duration: 700,
            ease:     'Sine.easeIn',
            onComplete: () => {
                this.callerScene?.events.emit('cinematic:end');
                this.scene.stop('CinematicScene');
            },
        });
    }
}

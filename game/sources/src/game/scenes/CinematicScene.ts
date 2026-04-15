import * as Phaser from 'phaser';
import { EventBus } from '../EventBus';
import type { CinematicConfig, ActionStep, QuestPayload, FlagPayload } from '../cinematics/types';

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

    init (data: CinematicConfig): void
    {
        this.config  = data;
        this.step    = 0;
        this.locked  = false;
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

            // Les speakers hidden démarrent hors-écran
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
        _color:     number,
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
                // N'affecte que les portraits déjà visibles (alpha > 0)
                if (portrait.alpha > 0) {
                    portrait.setAlpha(key === current.speaker ? 1 : 0.45);
                }
            }

            // Effet halo si demandé sur cette réplique
            if (current.halo) this.triggerHalo(current.speaker);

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

        // Son de voix : loop pendant toute la durée du typing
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
            // Arrête la voix quand le texte est entièrement affiché
            this.voiceSound?.stop();
            this.voiceSound = null;
        }
    }

    // ─── Actions ──────────────────────────────────────────────────────────────

    private runAction (step: ActionStep): void
    {
        switch (step.action) {
            case 'portal':          this.actionPortal(step.target);            break;
            case 'absorb':          this.actionAbsorb(step.target);            break;
            case 'flash_shake':     this.actionFlashShake();                   break;
            case 'pause':           this.actionPause(step.duration ?? 1000);   break;
            case 'enter_speaker':   this.actionEnterSpeaker(step.target);      break;
            case 'exit_speaker':    this.actionExitSpeaker(step.target);       break;
            case 'shake_portrait':  this.actionShakePortrait(step.target);     break;
            case 'bob_portrait':    this.actionBobPortrait(step.target);       break;
            case 'zoom_speaker':    this.actionZoomSpeaker(step.target);       break;
            case 'glitch':          this.actionGlitch();                       break;
            case 'corrupt_portal':  this.actionCorruptPortal();                break;
            case 'quest_add':       this.actionQuestAdd(step.quest);           break;
            case 'set_flag':        this.actionSetFlag(step.flag);             break;
        }
    }

    // ── Pause silencieuse ─────────────────────────────────────────────────────

    private actionPause (duration: number): void
    {
        this.time.delayedCall(duration, () => {
            this.locked = false;
            this.step++;
            this.processStep();
        });
    }

    // ── Entrée d'un personnage en scène ───────────────────────────────────────

    private actionEnterSpeaker (target?: string): void
    {
        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) { this.locked = false; this.step++; this.processStep(); return; }

        const targetX = target ? (this.portraitTargetX.get(target) ?? portrait.x) : portrait.x;

        // Rend le portrait visible avant de le tweener
        portrait.setAlpha(1);

        // Burst de fumée à l'arrivée
        this.playEntranceSmoke(targetX, this.portraitY);

        // Glissement avec rebond
        this.tweens.add({
            targets:  portrait,
            x:        targetX,
            duration: 700,
            ease:     'Back.easeOut',
            onComplete: () => {
                this.locked = false;
                this.step++;
                this.processStep();
            },
        });
    }

    /**
     * Burst de petites particules qui s'éparpillent et s'estompent.
     * Effet "pop" / fumée à l'apparition d'un personnage.
     */
    private playEntranceSmoke (cx: number, cy: number): void
    {
        const count  = 10;
        const colors = [0xaaffaa, 0x88cc88, 0xccffcc, 0x66aa66];

        for (let i = 0; i < count; i++) {
            const g = this.add.graphics().setDepth(3);
            const color = colors[i % colors.length];
            const radius = Phaser.Math.Between(4, 10);
            g.fillStyle(color, 0.7);
            g.fillCircle(0, 0, radius);
            g.setPosition(cx + Phaser.Math.Between(-20, 20), cy + Phaser.Math.Between(-20, 20));

            const angle = (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.3, 0.3);
            const dist  = Phaser.Math.Between(30, 80);

            this.tweens.add({
                targets:  g,
                x:        g.x + Math.cos(angle) * dist,
                y:        g.y + Math.sin(angle) * dist,
                alpha:    0,
                scaleX:   2.5,
                scaleY:   2.5,
                duration: Phaser.Math.Between(450, 750),
                ease:     'Sine.easeOut',
                onComplete: () => g.destroy(),
            });
        }
    }

    // ── Halo lumineux sur un portrait ─────────────────────────────────────────

    /**
     * Émet un cercle de lumière depuis le portrait, qui s'élargit et s'efface.
     * Non-bloquant : s'exécute en parallèle du typing.
     */
    private triggerHalo (speakerKey: string): void
    {
        const portrait = this.portraits.get(speakerKey);
        if (!portrait) return;

        const glow = this.add.graphics().setDepth(1.5);
        glow.fillStyle(0x88ccff, 0.28);
        glow.fillCircle(0, 0, 90);
        glow.setPosition(portrait.x, portrait.y);

        this.tweens.add({
            targets:  glow,
            scaleX:   2.2,
            scaleY:   2.2,
            alpha:    0,
            duration: 1800,
            ease:     'Sine.easeOut',
            onComplete: () => glow.destroy(),
        });

        // Légère pulsation du portrait lui-même
        this.tweens.add({
            targets:  portrait,
            scaleX:   1.04,
            scaleY:   1.04,
            duration: 350,
            yoyo:     true,
            repeat:   1,
            ease:     'Sine.easeInOut',
        });
    }

    // ── Vibration de colère ───────────────────────────────────────────────────

    /**
     * Secoue le portrait sur l'axe X pour simuler l'énervement.
     * 8 allers-retours rapides de ±12 px, puis avance automatiquement.
     */
    private actionShakePortrait (target?: string): void
    {
        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) { this.locked = false; this.step++; this.processStep(); return; }

        const originX = portrait.x;

        this.tweens.add({
            targets:  portrait,
            x:        originX + 12,
            duration: 45,
            yoyo:     true,
            repeat:   7,
            ease:     'Sine.easeInOut',
            onComplete: () => {
                portrait.x = originX; // remet en place au pixel près
                this.time.delayedCall(120, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    // ── Expulsion brusque ─────────────────────────────────────────────────────

    /**
     * Fait sortir le portrait hors-écran en 280 ms (slam), puis déclenche
     * `endCinematic()` sans attendre de clic — fermeture automatique.
     */
    private actionExitSpeaker (target?: string): void
    {
        const portrait = target ? this.portraits.get(target) : undefined;
        const cfg      = target ? this.config.speakers[target] : undefined;

        if (!portrait || !cfg) {
            this.locked = false;
            this.step++;
            this.processStep();
            return;
        }

        const W         = this.cameras.main.width;
        const offscreenX = cfg.position === 'right' ? W + 200 : -200;

        this.tweens.add({
            targets:  portrait,
            x:        offscreenX,
            duration: 280,
            ease:     'Cubic.easeIn',
            onComplete: () => {
                portrait.setVisible(false);
                // Avance → step >= scenario.length → endCinematic() automatique
                this.locked = false;
                this.step++;
                this.processStep();
            },
        });
    }

    // ── Balancement de lecture ────────────────────────────────────────────────

    /**
     * Fait osciller le portrait de haut en bas 3 fois (lecture, réflexion).
     * Avance automatiquement à la fin.
     */
    private actionBobPortrait (target?: string): void
    {
        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) { this.locked = false; this.step++; this.processStep(); return; }

        const originY = portrait.y;

        this.tweens.add({
            targets:  portrait,
            y:        originY - 10,
            duration: 280,
            yoyo:     true,
            repeat:   3,
            ease:     'Sine.easeInOut',
            onComplete: () => {
                portrait.y = originY;
                this.time.delayedCall(120, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    // ── Focus dramatique ──────────────────────────────────────────────────────

    /**
     * Recentre le portrait d'un speaker et l'agrandit légèrement.
     * Utilisé pour un "zoom" sur un personnage qui prend de l'importance.
     */
    private actionZoomSpeaker (target?: string): void
    {
        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) { this.locked = false; this.step++; this.processStep(); return; }

        const centerX = this.cameras.main.width / 2;

        this.tweens.add({
            targets:  portrait,
            x:        centerX,
            scaleX:   1.15,
            scaleY:   1.15,
            duration: 600,
            ease:     'Cubic.easeOut',
            onComplete: () => {
                this.locked = false;
                this.step++;
                this.processStep();
            },
        });
    }

    // ── Glitch d'instabilité ──────────────────────────────────────────────────

    /**
     * Simule l'instabilité des mondes : tremblement de caméra + stroboscope
     * d'inversion de couleurs (rectangle blanc en blend DIFFERENCE).
     */
    private actionGlitch (): void
    {
        const { width: W, height: H } = this.cameras.main;

        // Tremblement caméra (relayé aussi à la scène Game derrière l'overlay)
        this.callerScene?.events.emit('cinematic:shake');
        this.cameras.main.shake(500, 0.03);

        // Overlay d'inversion : blanc + blend DIFFERENCE = invert couleurs WebGL
        const inv = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff)
            .setDepth(10)
            .setBlendMode(Phaser.BlendModes.DIFFERENCE)
            .setAlpha(0);

        // Stroboscope : 4 flashs rapides
        this.tweens.chain({
            tweens: [
                { targets: inv, alpha: 1,   duration: 60 },
                { targets: inv, alpha: 0,   duration: 60 },
                { targets: inv, alpha: 0.8, duration: 60 },
                { targets: inv, alpha: 0,   duration: 80 },
                { targets: inv, alpha: 0.5, duration: 60 },
                { targets: inv, alpha: 0,   duration: 120 },
            ],
            onComplete: () => {
                inv.destroy();
                this.time.delayedCall(250, () => {
                    this.locked = false;
                    this.step++;
                    this.processStep();
                });
            },
        });
    }

    // ── Ajout de quête ────────────────────────────────────────────────────────

    /**
     * Émet la quête vers Vue via l'EventBus puis termine la cinématique.
     */
    private actionQuestAdd (quest?: QuestPayload): void
    {
        if (quest) EventBus.emit('quest:add', quest);

        // Petite pause narrative avant le fade-out final
        this.time.delayedCall(600, () => {
            this.locked = false;
            this.step++;
            this.processStep(); // → endCinematic()
        });
    }

    // ── Flag gameConfig ───────────────────────────────────────────────────────

    /**
     * Positionne un flag sans fermer la cinématique.
     * Le flag est transmis via l'EventBus → App.vue → gameConfig.
     */
    private actionSetFlag (flag?: FlagPayload): void
    {
        if (flag) EventBus.emit('flag:set', flag);
        this.locked = false;
        this.step++;
        this.processStep();
    }

    // ── Portal ────────────────────────────────────────────────────────────────

    private actionPortal (target?: string): void
    {
        this.callerScene?.events.emit('cinematic:portal', target);

        const portrait = target ? this.portraits.get(target) : undefined;
        const px = portrait ? portrait.x : this.cameras.main.width / 2;
        const py = this.portraitY + SPRITE_H / 2 + PORTAL_R * 0.4;

        this.portalGfx.setPosition(px, py);

        this.tweens.add({
            targets: this.portalGfx, angle: 360,
            duration: 2800, repeat: -1, ease: 'Linear',
        });

        this.tweens.add({
            targets: this.portalGfx, alpha: 1,
            duration: 700, ease: 'Sine.easeOut',
            onComplete: () => {
                this.time.delayedCall(300, () => {
                    this.locked = false; this.step++; this.processStep();
                });
            },
        });
    }

    // ── Absorption ────────────────────────────────────────────────────────────

    private actionAbsorb (target?: string): void
    {
        this.callerScene?.events.emit('cinematic:absorb', target);

        const portrait = target ? this.portraits.get(target) : undefined;
        if (!portrait) { this.locked = false; this.step++; this.processStep(); return; }

        this.tweens.add({
            targets:  portrait,
            scaleX: 0, scaleY: 0, angle: 360,
            y:        this.portalGfx.y,
            alpha:    0,
            duration: 1100,
            ease:     'Cubic.easeIn',
            onComplete: () => {
                portrait.setVisible(false);
                this.time.delayedCall(350, () => {
                    this.locked = false; this.step++; this.processStep();
                });
            },
        });
    }

    // ── Flash + shake ─────────────────────────────────────────────────────────

    private actionFlashShake (): void
    {
        this.callerScene?.events.emit('cinematic:shake');
        this.cameras.main.flash(280, 255, 255, 255);
        this.cameras.main.shake(520, 0.014);
        this.time.delayedCall(900, () => {
            this.locked = false; this.step++; this.processStep();
        });
    }

    // ── Portail corrompu (rituel raté) ────────────────────────────────────────

    /**
     * Portail corrompu — entièrement dessiné en code (pas d'image spritesheet).
     * Trois couches animées indépendamment :
     *  1. Halo de fond pulsant (Graphics statique, scale 0→1)
     *  2. Anneau extérieur tournant lentement
     *  3. Anneau intérieur tournant en sens inverse + rayons
     * Flash violet en fond.
     * Émet `cinematic:corrupt_portal` vers Game.ts pour préparer le portail in-game.
     */
    private actionCorruptPortal (): void
    {
        const { width: W, height: H } = this.cameras.main;
        const cx = W / 2;
        const cy = H * 0.36;
        const R  = Math.min(W, H) * 0.21; // rayon adapté à la taille de l'écran

        // ── Signal vers Game.ts ───────────────────────────────────────────────
        this.callerScene
            ?.events.emit('cinematic:corrupt_portal');

        // ── Halo de fond (cercles concentriques, scale 0 → 1) ─────────────────
        const halo = this.add.graphics().setDepth(1).setPosition(cx, cy).setScale(0);
        for (const { r, a } of [
            { r: R * 1.7, a: 0.07 },
            { r: R * 1.4, a: 0.13 },
            { r: R * 1.15, a: 0.22 },
        ]) {
            halo.fillStyle(0x9900ff, a);
            halo.fillCircle(0, 0, r);
        }
        this.tweens.add({
            targets: halo, scaleX: 1, scaleY: 1,
            duration: 1100, ease: 'Sine.easeOut',
        });
        this.tweens.add({
            targets: halo, scaleX: 1.06, scaleY: 1.06,
            duration: 280, yoyo: true, repeat: -1, delay: 1100, ease: 'Sine.easeInOut',
        });

        // ── Cœur sombre ───────────────────────────────────────────────────────
        const core = this.add.graphics().setDepth(1.3).setPosition(cx, cy).setScale(0);
        core.fillStyle(0x0d0018, 0.97);
        core.fillCircle(0, 0, R * 0.66);
        this.tweens.add({
            targets: core, scaleX: 1, scaleY: 1,
            duration: 900, ease: 'Back.easeOut',
        });

        // ── Anneau extérieur (tourne dans le sens horaire) ────────────────────
        const outerRing = this.add.graphics().setDepth(1.4).setPosition(cx, cy).setScale(0);
        outerRing.lineStyle(9, 0xcc00ff, 1);
        outerRing.strokeCircle(0, 0, R);
        // 6 encoches sur l'anneau
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            outerRing.fillStyle(0xff66ff, 0.9);
            outerRing.fillRect(Math.cos(a) * R - 4, Math.sin(a) * R - 4, 8, 8);
        }
        this.tweens.add({
            targets: outerRing, scaleX: 1, scaleY: 1,
            duration: 1200, ease: 'Back.easeOut',
        });
        this.tweens.add({
            targets: outerRing, angle: 360,
            duration: 3500, repeat: -1, ease: 'Linear',
        });

        // ── Anneau intérieur + rayons (tourne en sens inverse) ────────────────
        const innerRing = this.add.graphics().setDepth(1.5).setPosition(cx, cy).setScale(0);
        innerRing.lineStyle(4, 0xff44ff, 0.8);
        innerRing.strokeCircle(0, 0, R * 0.72);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            innerRing.lineStyle(2, 0xee00ff, 0.55);
            innerRing.lineBetween(0, 0, Math.cos(a) * R * 0.68, Math.sin(a) * R * 0.68);
        }
        this.tweens.add({
            targets: innerRing, scaleX: 1, scaleY: 1,
            duration: 1200, ease: 'Back.easeOut',
        });
        this.tweens.add({
            targets: innerRing, angle: -360,
            duration: 2200, repeat: -1, ease: 'Linear',
        });

        // ── Flash violet en fond ──────────────────────────────────────────────
        const bg = this.add.rectangle(cx, H / 2, W, H, 0x550077, 0).setDepth(0.5);
        this.tweens.add({
            targets: bg, alpha: 0.38,
            duration: 700, ease: 'Sine.easeOut',
        });

        this.time.delayedCall(1800, () => {
            this.locked = false;
            this.step++;
            this.processStep();
        });
    }

    /**
     * Portail corrompu : violet saturé, plus large, rayons chaotiques.
     * Version intensifiée de `drawPortalGraphics` pour le rituel raté.
     */
    private drawCorruptPortalGraphics (r: number): void
    {
        this.portalGfx.clear();

        // Halos concentrés et plus opaques
        for (const { radius, alpha } of [
            { radius: r + 38, alpha: 0.10 },
            { radius: r + 22, alpha: 0.20 },
            { radius: r +  8, alpha: 0.32 },
        ]) {
            this.portalGfx.fillStyle(0x9900ff, alpha);
            this.portalGfx.fillCircle(0, 0, radius);
        }

        // Cœur très sombre
        this.portalGfx.fillStyle(0x1a0033, 0.96);
        this.portalGfx.fillCircle(0, 0, r * 0.68);

        // Anneau extérieur — violet chaud
        this.portalGfx.lineStyle(8, 0xcc00ff, 1);
        this.portalGfx.strokeCircle(0, 0, r);

        // Anneau intérieur — rose électrique
        this.portalGfx.lineStyle(3, 0xff44ff, 0.75);
        this.portalGfx.strokeCircle(0, 0, r * 0.73);

        // 8 rayons (chaos, vs 6 du portail normal)
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            this.portalGfx.lineStyle(1.5, 0xee00ff, 0.55);
            this.portalGfx.lineBetween(0, 0, Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
        }
    }

    // ── Portail graphique ─────────────────────────────────────────────────────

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
            // Arrête la voix si le joueur raccourcit l'affichage
            this.voiceSound?.stop();
            this.voiceSound = null;
            return;
        }

        this.step++;
        this.processStep();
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

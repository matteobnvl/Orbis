import * as Phaser from 'phaser';
import { gameConfig } from '../gameConfig';
import { EventBus }   from '../EventBus';

// ─── Constantes UI ────────────────────────────────────────────────────────────

const DIALOG_H   = 150;
const DIALOG_PAD = 24;
const TYPING_MS  = 38;

// ─────────────────────────────────────────────────────────────────────────────

export class Chapter3Scene extends Phaser.Scene
{
    // ── Galaxy ────────────────────────────────────────────────────────────────
    private galaxyContainer!:  Phaser.GameObjects.Container;
    private playerCircleGfx!:  Phaser.GameObjects.Graphics;

    // ── Dialog UI ─────────────────────────────────────────────────────────────
    private dialogBg!:         Phaser.GameObjects.Graphics;
    private speakerLabel!:     Phaser.GameObjects.Text;
    private dialogBody!:       Phaser.GameObjects.Text;
    private arrowHint!:        Phaser.GameObjects.Text;
    private eldranPortrait!:   Phaser.GameObjects.Container;

    // stored dialog box geometry for redraws
    private dialogBx = 0;
    private dialogBy = 0;
    private dialogBw = 0;

    // ── State machine ─────────────────────────────────────────────────────────
    private step      = 0;
    private locked    = false;
    private isTyping  = false;
    private fullText  = '';
    private charIndex = 0;
    private typingTimer: Phaser.Time.TimerEvent | null = null;

    // ── Border color interpolation ────────────────────────────────────────────
    private borderColorProxy = { t: 0 };
    private borderTween: Phaser.Tweens.Tween | null = null;

    constructor () { super('Chapter3Scene'); }

    // ─── Init ────────────────────────────────────────────────────────────────

    init (): void
    {
        this.step             = 0;
        this.locked           = false;
        this.isTyping         = false;
        this.charIndex        = 0;
        this.borderColorProxy = { t: 0 };
        this.borderTween      = null;
    }

    // ─── Create ──────────────────────────────────────────────────────────────

    create (): void
    {
        gameConfig.chapter = 3;
        const { width: W, height: H } = this.scale;

        // Black background
        this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0, 0).setDepth(0);

        // Galaxy container — will be scaled down during zoom-out tween
        this.galaxyContainer = this.add.container(W / 2, H / 2).setDepth(1);

        // Stars (inside container, drawn first so they're behind circles)
        this.buildStars();

        // Player circle — added after stars so it renders on top
        this.playerCircleGfx = this.add.graphics();
        this.drawPlayerCircle(this.playerCircleGfx, 120);
        this.galaxyContainer.add(this.playerCircleGfx);

        // Slow rotation on the player circle's rays
        this.tweens.add({
            targets:  this.playerCircleGfx,
            angle:    360,
            duration: 18000,
            repeat:   -1,
            ease:     'Linear',
        });

        // Galaxy spin — the whole container rotates slowly like a real galaxy disc
        this.tweens.add({
            targets:  this.galaxyContainer,
            angle:    360,
            duration: 90000,
            repeat:   -1,
            ease:     'Linear',
        });

        // Dialog box (fixed UI)
        this.buildDialogBox(W, H);

        // Eldran portrait (starts off-screen right)
        this.buildEldranPortrait(W, H);

        // Input
        this.input.on('pointerdown', this.handleAdvance, this);
        this.input.keyboard?.on('keydown-SPACE', this.handleAdvance, this);

        // Hide the minimap CSS frame for the duration of this cinematic scene
        EventBus.emit('cinematic:start');

        // Begin sequence
        this.processStep();
    }

    // ─── Stars ───────────────────────────────────────────────────────────────

    private buildStars (): void
    {
        const bg = this.add.graphics();
        for (let i = 0; i < 600; i++) {
            const sx = Phaser.Math.Between(-5000, 5000);
            const sy = Phaser.Math.Between(-5000, 5000);
            const sr = Phaser.Math.FloatBetween(0.5, 2.5);
            const sa = Phaser.Math.FloatBetween(0.15, 0.85);
            bg.fillStyle(0xffffff, sa);
            bg.fillCircle(sx, sy, sr);
        }
        this.galaxyContainer.add(bg);
    }

    // ─── Player circle ────────────────────────────────────────────────────────

    private drawPlayerCircle (g: Phaser.GameObjects.Graphics, r: number): void
    {
        g.clear();
        // Pulsing halo backdrop
        g.fillStyle(0x6600ff, 0.08);
        g.fillCircle(0, 0, r * 1.4);
        // Outer ring
        g.lineStyle(3, 0x8844ff, 1);
        g.strokeCircle(0, 0, r);
        // Inner ring
        g.lineStyle(1.5, 0xcc88ff, 0.6);
        g.strokeCircle(0, 0, r * 0.7);
        // 6 rays
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            g.lineStyle(1, 0xaa66ff, 0.35);
            g.lineBetween(0, 0, Math.cos(a) * r * 0.65, Math.sin(a) * r * 0.65);
        }
    }

    // ─── Dialog box ───────────────────────────────────────────────────────────

    private buildDialogBox (W: number, H: number): void
    {
        this.dialogBx = DIALOG_PAD;
        this.dialogBy = H - DIALOG_H - DIALOG_PAD;
        this.dialogBw = W - DIALOG_PAD * 2;

        this.dialogBg = this.add.graphics().setDepth(100).setScrollFactor(0);
        this.redrawDialogBg(0x5533aa);

        this.speakerLabel = this.add.text(
            this.dialogBx + 18, this.dialogBy + 14, '',
            {
                fontFamily: '"Georgia", serif',
                fontSize:   '15px',
                color:      '#9988ff',
                fontStyle:  'bold',
            },
        ).setDepth(101).setScrollFactor(0);

        this.dialogBody = this.add.text(
            this.dialogBx + 18, this.dialogBy + 40, '',
            {
                fontFamily:  '"Georgia", serif',
                fontSize:    '14px',
                color:       '#e8e8e8',
                wordWrap:    { width: this.dialogBw - 36 },
                lineSpacing: 4,
            },
        ).setDepth(101).setScrollFactor(0);

        this.arrowHint = this.add.text(
            W - DIALOG_PAD - 8, H - DIALOG_PAD - 8, '▼',
            {
                fontFamily: 'sans-serif',
                fontSize:   '16px',
                color:      '#7766cc',
            },
        ).setOrigin(1, 1).setDepth(101).setScrollFactor(0).setAlpha(0);

        this.tweens.add({
            targets:  this.arrowHint,
            y:        '-=5',
            duration: 550,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    private redrawDialogBg (borderColor: number): void
    {
        this.dialogBg.clear();
        this.dialogBg.fillStyle(0x08080f, 0.92);
        this.dialogBg.fillRoundedRect(this.dialogBx, this.dialogBy, this.dialogBw, DIALOG_H, 10);
        this.dialogBg.lineStyle(2, borderColor, 1);
        this.dialogBg.strokeRoundedRect(this.dialogBx, this.dialogBy, this.dialogBw, DIALOG_H, 10);
    }

    // ─── Eldran portrait ──────────────────────────────────────────────────────

    private buildEldranPortrait (W: number, H: number): void
    {
        const SPRITE_SCALE = 9;
        const SPRITE_H     = 26 * SPRITE_SCALE;
        const portraitY    = (H - DIALOG_H - DIALOG_PAD * 2) / 2;

        const spr = this.add.image(0, 0, 'druid', 'idle_down_0').setScale(SPRITE_SCALE);
        const label = this.add.text(0, SPRITE_H / 2 + 8, 'Eldran', {
            fontFamily: '"Georgia", serif',
            fontSize:   '13px',
            color:      '#ccccdd',
        }).setOrigin(0.5, 0);

        this.eldranPortrait = this.add.container(W + 160, portraitY, [spr, label])
            .setDepth(102)
            .setScrollFactor(0)
            .setAlpha(0);
    }

    // ─── Galaxy circles ───────────────────────────────────────────────────────

    /**
     * Returns a position distributed along spiral arms.
     * numArms = 3, quadratic radial distribution (denser toward centre).
     */
    private spiralPosition (): { cx: number; cy: number }
    {
        const numArms = 3;
        const arm     = Phaser.Math.Between(0, numArms - 1);
        const baseAngle = (arm / numArms) * Math.PI * 2;

        // Quadratic remap: more circles close-in, fewer at the edge
        const t    = Math.random();
        const dist = 300 + t * t * 4200; // 300 → 4500 px

        // Spiral offset: outer circles are angularly ahead
        const spiralAngle = baseAngle + (dist / 4500) * Math.PI * 3;

        // Scatter within the arm
        const scatter   = Phaser.Math.FloatBetween(-0.55, 0.55);
        const finalAngle = spiralAngle + scatter;

        return {
            cx: Math.cos(finalAngle) * dist,
            cy: Math.sin(finalAngle) * dist,
        };
    }

    private spawnGalaxyCircle (): void
    {
        const { cx, cy } = this.spiralPosition();
        const r     = Phaser.Math.Between(20, 80);
        const palette: number[] = [0x4444ff, 0x8844ff, 0x44aaff, 0xaa44ff, 0x2244cc, 0x3366ff, 0x6622cc];
        const color = palette[Phaser.Math.Between(0, palette.length - 1)];

        const gfx = this.add.graphics();
        gfx.setPosition(cx, cy);

        gfx.fillStyle(color, 0.06);
        gfx.fillCircle(0, 0, r * 1.5);
        gfx.lineStyle(2, color, 1);
        gfx.strokeCircle(0, 0, r);
        gfx.lineStyle(1, color, 0.5);
        gfx.strokeCircle(0, 0, r * 0.7);
        gfx.setAlpha(0);

        // Keep player circle on top
        const playerIdx = this.galaxyContainer.list.indexOf(this.playerCircleGfx);
        if (playerIdx >= 0) {
            this.galaxyContainer.addAt(gfx, playerIdx);
        } else {
            this.galaxyContainer.add(gfx);
        }

        // Fade in with staggered delay so waves feel organic
        const delay       = Phaser.Math.Between(0, 600);
        const fadeDur     = Phaser.Math.Between(600, 1400);
        const targetAlpha = Phaser.Math.FloatBetween(0.5, 1.0);
        this.tweens.add({
            targets:  gfx,
            alpha:    targetAlpha,
            duration: fadeDur,
            delay,
            ease:     'Sine.easeIn',
        });

        // Pulsation
        this.tweens.add({
            targets:  gfx,
            scaleX:   1.05,
            scaleY:   1.05,
            duration: Phaser.Math.Between(2000, 4000),
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    private spawnWave (count: number): void
    {
        for (let i = 0; i < count; i++) this.spawnGalaxyCircle();
    }

    // ─── Endcard ──────────────────────────────────────────────────────────────

    private showEndcard (): void
    {
        // Cinematic fully over — restore minimap frame if something ever follows
        EventBus.emit('cinematic:end');

        const { width: W, height: H } = this.scale;

        const line1 = this.add.text(W / 2, H / 2 - 40, "Elle t'attend quelque part.", {
            fontSize: '22px',
            color:    '#ffe588',
        }).setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line2 = this.add.text(W / 2, H / 2 + 10, "— Chapitre 4 : L'Exploration —", {
            fontSize: '16px',
            color:    '#cc88ff',
        }).setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line3 = this.add.text(W / 2, H / 2 + 40, 'À venir...', {
            fontSize: '13px',
            color:    '#888899',
        }).setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        this.time.delayedCall(500, () => {
            this.tweens.add({ targets: line1, alpha: 1,   duration: 1200, ease: 'Sine.easeIn' });
        });
        this.time.delayedCall(2500, () => {
            this.tweens.add({ targets: line2, alpha: 1,   duration: 900,  ease: 'Sine.easeIn' });
        });
        this.time.delayedCall(4000, () => {
            this.tweens.add({ targets: line3, alpha: 0.7, duration: 700,  ease: 'Sine.easeIn' });
        });
        this.time.delayedCall(5500, () => {
            this.tweens.add({
                targets:  [line1, line2, line3],
                alpha:    { from: 0.7, to: 1 },
                duration: 2000,
                yoyo:     true,
                repeat:   -1,
                ease:     'Sine.easeInOut',
            });
        });
    }

    // ─── Step processor ───────────────────────────────────────────────────────

    private advance (): void
    {
        this.locked = false;
        this.step++;
        this.processStep();
    }

    private processStep (): void
    {
        const W = this.scale.width;

        switch (this.step) {

            // ── STEP 0: Fade in ───────────────────────────────────────────────
            case 0: {
                this.locked = true;
                this.cameras.main.fadeIn(1200, 0, 0, 0);
                this.cameras.main.once('camerafadeincomplete', () => this.advance());
                break;
            }

            // ── STEP 1: Eldran enters from right ──────────────────────────────
            case 1: {
                this.locked = true;
                this.eldranPortrait.setAlpha(1);
                const targetX = W * 0.82;
                this.tweens.add({
                    targets:    this.eldranPortrait,
                    x:          targetX,
                    duration:   700,
                    ease:       'Back.easeOut',
                    onComplete: () => this.advance(),
                });
                break;
            }

            // ── STEP 2 ────────────────────────────────────────────────────────
            case 2:
                this.showDialogue('Eldran', 'Tu as traversé le chaos. Tu as prouvé ce que peu osent même imaginer.');
                break;

            // ── STEP 3 ────────────────────────────────────────────────────────
            case 3:
                this.showDialogue('Eldran', 'Mais avant de te dire où elle est... laisse-moi te montrer quelque chose.');
                break;

            // ── STEP 4: Start zoom + wave 1 (90 circles) ─────────────────────
            case 4: {
                this.locked = true;
                this.cameras.main.shake(400, 0.008);
                this.tryPlaySound('son_ouverture_portail');
                this.tweens.add({
                    targets:  this.galaxyContainer,
                    scaleX:   0.08,
                    scaleY:   0.08,
                    duration: 8000,
                    ease:     'Sine.easeInOut',
                });
                this.spawnWave(90);
                this.time.delayedCall(1500, () => this.advance());
                break;
            }

            // ── STEP 5 ────────────────────────────────────────────────────────
            case 5:
                this.showDialogue('Eldran', "Ce monde que tu habites... il n'est qu'un cercle parmi d'autres.");
                break;

            // ── STEP 6: Wave 2 (90 more circles) ─────────────────────────────
            case 6: {
                this.locked = true;
                this.spawnWave(90);
                this.time.delayedCall(800, () => this.advance());
                break;
            }

            // ── STEP 7 ────────────────────────────────────────────────────────
            case 7:
                this.showDialogue('Eldran', 'Une galaxie entière. Des milliers de cercles. Chacun un monde. Chacun une vie.');
                break;

            // ── STEP 8: Wave 3 (70 circles) ──────────────────────────────────
            case 8: {
                this.locked = true;
                this.spawnWave(70);
                this.time.delayedCall(1800, () => this.advance());
                break;
            }

            // ── STEP 9: Revelation ───────────────────────────────────────────
            case 9:
                this.startBorderColorTween();
                this.showDialogue('Eldran', "Ta dulcinée... elle est dans l'un de ces cercles.");
                break;

            // ── STEP 10: Player speaks ────────────────────────────────────────
            case 10:
                this.showDialogue('???', 'Lequel ?');
                break;

            // ── STEP 11 ───────────────────────────────────────────────────────
            case 11:
                this.showDialogue('Eldran', "Ça... même moi je ne peux pas le savoir.");
                break;

            // ── STEP 12 ───────────────────────────────────────────────────────
            case 12:
                this.showDialogue('Eldran', "Tu devras les explorer. Les traverser. Un par un.\nEt dans chacun d'eux, tu trouveras un gardien.");
                break;

            // ── STEP 13 ───────────────────────────────────────────────────────
            case 13:
                this.showDialogue('Eldran', "Certains seront des alliés. D'autres... ne t'accueilleront pas en ami.");
                break;

            // ── STEP 14: Eldran exits ─────────────────────────────────────────
            case 14: {
                this.locked = true;
                this.tweens.add({
                    targets:    this.eldranPortrait,
                    x:          W + 200,
                    duration:   500,
                    ease:       'Cubic.easeIn',
                    onComplete: () => {
                        this.eldranPortrait.setVisible(false);
                        this.time.delayedCall(800, () => this.advance());
                    },
                });
                break;
            }

            // ── STEP 15: Final fade to black → endcard ────────────────────────
            case 15: {
                this.locked = true;
                this.sound.stopAll();
                const { width: W15, height: H15 } = this.scale;
                // Use a rect overlay so endcard texts (depth 9001) remain visible above it
                const fadeRect = this.add.rectangle(0, 0, W15, H15, 0x000000, 0)
                    .setOrigin(0, 0)
                    .setDepth(9000)
                    .setScrollFactor(0);
                this.tweens.add({
                    targets:    fadeRect,
                    alpha:      1,
                    duration:   1500,
                    ease:       'Sine.easeIn',
                    onComplete: () => this.showEndcard(),
                });
                break;
            }

            default:
                break;
        }
    }

    // ─── Dialogue helpers ────────────────────────────────────────────────────

    private showDialogue (speaker: string, text: string): void
    {
        this.locked = false;
        this.arrowHint.setAlpha(0);
        this.speakerLabel.setText(speaker);
        this.startTyping(text);
    }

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

    // ─── Input ────────────────────────────────────────────────────────────────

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

    // ─── Border color tween ──────────────────────────────────────────────────

    private startBorderColorTween (): void
    {
        this.borderTween?.stop();
        this.borderColorProxy = { t: 0 };

        this.borderTween = this.tweens.add({
            targets:  this.borderColorProxy,
            t:        1,
            duration: 4000,
            ease:     'Sine.easeInOut',
            onUpdate: () => {
                const t = this.borderColorProxy.t;
                // Interpolate 0x5533aa → 0xffaa33
                const r = Math.round(0x55 + (0xff - 0x55) * t);
                const g = Math.round(0x33 + (0xaa - 0x33) * t);
                const b = Math.round(0xaa + (0x33 - 0xaa) * t);
                this.redrawDialogBg((r << 16) | (g << 8) | b);
            },
        });
    }

    // ─── Sound helper ─────────────────────────────────────────────────────────

    private tryPlaySound (key: string, loop = false): void
    {
        if (this.cache.audio.exists(key)) {
            this.sound.play(key, { loop });
        }
    }
}

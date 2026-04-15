import * as Phaser from 'phaser';
import { EventBus }  from '../EventBus';
import type { QuestPayload, FlagPayload, SpeakerConfig } from '../cinematics/types';

// ─── Contexte injecté par CinematicScene ─────────────────────────────────────

export interface ActionContext
{
    portraits:       Map<string, Phaser.GameObjects.Container>;
    portraitTargetX: Map<string, number>;
    portraitY:       number;
    portalGfx:       Phaser.GameObjects.Graphics;
    speakers:        Record<string, SpeakerConfig>;
    callerScene:     Phaser.Scene | null;

    // APIs Phaser de la scène
    add:     Phaser.GameObjects.GameObjectFactory;
    tweens:  Phaser.Tweens.TweenManager;
    time:    Phaser.Time.Clock;
    cameras: Phaser.Cameras.Scene2D.CameraManager;

    /** Passe au step suivant (locked=false, step++, processStep). */
    advance (): void;
}

// ─── Helpers visuels ──────────────────────────────────────────────────────────

/** Burst de particules à l'entrée d'un personnage (effet fumée). */
export function playEntranceSmoke (ctx: ActionContext, cx: number, cy: number): void
{
    const count  = 10;
    const colors = [0xaaffaa, 0x88cc88, 0xccffcc, 0x66aa66];

    for (let i = 0; i < count; i++) {
        const g      = ctx.add.graphics().setDepth(3);
        const color  = colors[i % colors.length];
        const radius = Phaser.Math.Between(4, 10);
        g.fillStyle(color, 0.7);
        g.fillCircle(0, 0, radius);
        g.setPosition(cx + Phaser.Math.Between(-20, 20), cy + Phaser.Math.Between(-20, 20));

        const angle = (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.3, 0.3);
        const dist  = Phaser.Math.Between(30, 80);

        ctx.tweens.add({
            targets: g,
            x: g.x + Math.cos(angle) * dist,
            y: g.y + Math.sin(angle) * dist,
            alpha: 0, scaleX: 2.5, scaleY: 2.5,
            duration: Phaser.Math.Between(450, 750),
            ease: 'Sine.easeOut',
            onComplete: () => g.destroy(),
        });
    }
}

/** Halo lumineux pulsant autour d'un portrait de speaker. */
export function triggerHalo (ctx: ActionContext, speakerKey: string): void
{
    const portrait = ctx.portraits.get(speakerKey);
    if (!portrait) return;

    const glow = ctx.add.graphics().setDepth(1.5);
    glow.fillStyle(0x88ccff, 0.28);
    glow.fillCircle(0, 0, 90);
    glow.setPosition(portrait.x, portrait.y);

    ctx.tweens.add({
        targets: glow, scaleX: 2.2, scaleY: 2.2, alpha: 0,
        duration: 1800, ease: 'Sine.easeOut',
        onComplete: () => glow.destroy(),
    });
    ctx.tweens.add({
        targets: portrait, scaleX: 1.04, scaleY: 1.04,
        duration: 350, yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
    });
}

// ─── Handlers d'actions ───────────────────────────────────────────────────────

export function actionPause (ctx: ActionContext, duration: number): void
{
    ctx.time.delayedCall(duration, () => ctx.advance());
}

export function actionEnterSpeaker (ctx: ActionContext, target?: string): void
{
    const portrait = target ? ctx.portraits.get(target) : undefined;
    if (!portrait) { ctx.advance(); return; }

    const targetX = ctx.portraitTargetX.get(target!) ?? portrait.x;
    portrait.setAlpha(1);
    playEntranceSmoke(ctx, targetX, ctx.portraitY);

    ctx.tweens.add({
        targets: portrait, x: targetX,
        duration: 700, ease: 'Back.easeOut',
        onComplete: () => ctx.advance(),
    });
}

export function actionExitSpeaker (
    ctx:     ActionContext,
    target?: string,
): void {
    const portrait = target ? ctx.portraits.get(target) : undefined;
    const cfg: SpeakerConfig | undefined = target ? ctx.speakers[target] : undefined;

    if (!portrait || !cfg) { ctx.advance(); return; }

    const W          = ctx.cameras.main.width;
    const offscreenX = cfg.position === 'right' ? W + 200 : -200;

    ctx.tweens.add({
        targets: portrait, x: offscreenX,
        duration: 280, ease: 'Cubic.easeIn',
        onComplete: () => { portrait.setVisible(false); ctx.advance(); },
    });
}

export function actionShakePortrait (ctx: ActionContext, target?: string): void
{
    const portrait = target ? ctx.portraits.get(target) : undefined;
    if (!portrait) { ctx.advance(); return; }

    const originX = portrait.x;
    ctx.tweens.add({
        targets: portrait, x: originX + 12,
        duration: 45, yoyo: true, repeat: 7, ease: 'Sine.easeInOut',
        onComplete: () => {
            portrait.x = originX;
            ctx.time.delayedCall(120, () => ctx.advance());
        },
    });
}

export function actionBobPortrait (ctx: ActionContext, target?: string): void
{
    const portrait = target ? ctx.portraits.get(target) : undefined;
    if (!portrait) { ctx.advance(); return; }

    const originY = portrait.y;
    ctx.tweens.add({
        targets: portrait, y: originY - 10,
        duration: 280, yoyo: true, repeat: 3, ease: 'Sine.easeInOut',
        onComplete: () => {
            portrait.y = originY;
            ctx.time.delayedCall(120, () => ctx.advance());
        },
    });
}

export function actionZoomSpeaker (ctx: ActionContext, target?: string): void
{
    const portrait = target ? ctx.portraits.get(target) : undefined;
    if (!portrait) { ctx.advance(); return; }

    ctx.tweens.add({
        targets: portrait,
        x: ctx.cameras.main.width / 2,
        scaleX: 1.15, scaleY: 1.15,
        duration: 600, ease: 'Cubic.easeOut',
        onComplete: () => ctx.advance(),
    });
}

export function actionGlitch (ctx: ActionContext): void
{
    const { width: W, height: H } = ctx.cameras.main;
    ctx.callerScene?.events.emit('cinematic:shake');
    ctx.cameras.main.shake(500, 0.03);

    const inv = ctx.add.rectangle(W / 2, H / 2, W, H, 0xffffff)
        .setDepth(10)
        .setBlendMode(Phaser.BlendModes.DIFFERENCE)
        .setAlpha(0);

    ctx.tweens.chain({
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
            ctx.time.delayedCall(250, () => ctx.advance());
        },
    });
}

export function actionPortal (ctx: ActionContext, target?: string): void
{
    ctx.callerScene?.events.emit('cinematic:portal', target);

    const portrait = target ? ctx.portraits.get(target) : undefined;
    const SPRITE_H = 26 * 9; // SPRITE_SCALE = 9
    const PORTAL_R = 72;
    const px = portrait ? portrait.x : ctx.cameras.main.width / 2;
    const py = ctx.portraitY + SPRITE_H / 2 + PORTAL_R * 0.4;

    ctx.portalGfx.setPosition(px, py);

    ctx.tweens.add({ targets: ctx.portalGfx, angle: 360, duration: 2800, repeat: -1, ease: 'Linear' });
    ctx.tweens.add({
        targets: ctx.portalGfx, alpha: 1, duration: 700, ease: 'Sine.easeOut',
        onComplete: () => ctx.time.delayedCall(300, () => ctx.advance()),
    });
}

export function actionAbsorb (ctx: ActionContext, target?: string): void
{
    ctx.callerScene?.events.emit('cinematic:absorb', target);

    const portrait = target ? ctx.portraits.get(target) : undefined;
    if (!portrait) { ctx.advance(); return; }

    ctx.tweens.add({
        targets: portrait,
        scaleX: 0, scaleY: 0, angle: 360,
        y: ctx.portalGfx.y, alpha: 0,
        duration: 1100, ease: 'Cubic.easeIn',
        onComplete: () => {
            portrait.setVisible(false);
            ctx.time.delayedCall(350, () => ctx.advance());
        },
    });
}

export function actionFlashShake (ctx: ActionContext): void
{
    ctx.callerScene?.events.emit('cinematic:shake');
    ctx.cameras.main.flash(280, 255, 255, 255);
    ctx.cameras.main.shake(520, 0.014);
    ctx.time.delayedCall(900, () => ctx.advance());
}

export function actionQuestAdd (ctx: ActionContext, quest?: QuestPayload): void
{
    if (quest) EventBus.emit('quest:add', quest);
    ctx.time.delayedCall(600, () => ctx.advance());
}

export function actionSetFlag (ctx: ActionContext, flag?: FlagPayload): void
{
    if (flag) EventBus.emit('flag:set', flag);
    ctx.advance();
}

export function actionCorruptPortal (ctx: ActionContext): void
{
    const { width: W, height: H } = ctx.cameras.main;
    const cx = W / 2;
    const cy = H * 0.36;
    const R  = Math.min(W, H) * 0.21;

    ctx.callerScene?.events.emit('cinematic:corrupt_portal');

    // Halo de fond pulsant
    const halo = ctx.add.graphics().setDepth(1).setPosition(cx, cy).setScale(0);
    for (const { r, a } of [
        { r: R * 1.7,  a: 0.07 },
        { r: R * 1.4,  a: 0.13 },
        { r: R * 1.15, a: 0.22 },
    ]) {
        halo.fillStyle(0x9900ff, a);
        halo.fillCircle(0, 0, r);
    }
    ctx.tweens.add({ targets: halo, scaleX: 1, scaleY: 1, duration: 1100, ease: 'Sine.easeOut' });
    ctx.tweens.add({ targets: halo, scaleX: 1.06, scaleY: 1.06, duration: 280, yoyo: true, repeat: -1, delay: 1100, ease: 'Sine.easeInOut' });

    // Cœur sombre
    const core = ctx.add.graphics().setDepth(1.3).setPosition(cx, cy).setScale(0);
    core.fillStyle(0x0d0018, 0.97);
    core.fillCircle(0, 0, R * 0.66);
    ctx.tweens.add({ targets: core, scaleX: 1, scaleY: 1, duration: 900, ease: 'Back.easeOut' });

    // Anneau extérieur
    const outerRing = ctx.add.graphics().setDepth(1.4).setPosition(cx, cy).setScale(0);
    outerRing.lineStyle(9, 0xcc00ff, 1);
    outerRing.strokeCircle(0, 0, R);
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        outerRing.fillStyle(0xff66ff, 0.9);
        outerRing.fillRect(Math.cos(a) * R - 4, Math.sin(a) * R - 4, 8, 8);
    }
    ctx.tweens.add({ targets: outerRing, scaleX: 1, scaleY: 1, duration: 1200, ease: 'Back.easeOut' });
    ctx.tweens.add({ targets: outerRing, angle: 360, duration: 3500, repeat: -1, ease: 'Linear' });

    // Anneau intérieur + rayons
    const innerRing = ctx.add.graphics().setDepth(1.5).setPosition(cx, cy).setScale(0);
    innerRing.lineStyle(4, 0xff44ff, 0.8);
    innerRing.strokeCircle(0, 0, R * 0.72);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        innerRing.lineStyle(2, 0xee00ff, 0.55);
        innerRing.lineBetween(0, 0, Math.cos(a) * R * 0.68, Math.sin(a) * R * 0.68);
    }
    ctx.tweens.add({ targets: innerRing, scaleX: 1, scaleY: 1, duration: 1200, ease: 'Back.easeOut' });
    ctx.tweens.add({ targets: innerRing, angle: -360, duration: 2200, repeat: -1, ease: 'Linear' });

    // Flash violet de fond
    const bg = ctx.add.rectangle(cx, H / 2, W, H, 0x550077, 0).setDepth(0.5);
    ctx.tweens.add({ targets: bg, alpha: 0.38, duration: 700, ease: 'Sine.easeOut' });

    ctx.time.delayedCall(1800, () => ctx.advance());
}

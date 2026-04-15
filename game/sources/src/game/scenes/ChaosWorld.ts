import { Scene }                  from 'phaser';
import * as Phaser                from 'phaser';
import { Player }                 from '../classes/Player';
import { MapGenerator }           from '../classes/MapGenerator';
import { Errant }                 from '../classes/Errant';
import { Biome }                  from '../constants/biomes';
import { EventBus }               from '../EventBus';
import { gameConfig }             from '../gameConfig';
import { CHAOS_INTRO_CINEMATIC }  from '../cinematics/chaos-intro';

// ─── Constantes ────────────────────────────────────────────────────────────────

const CIRCLE_RADIUS   = 800;
const MAX_ERRANTS     = 5;
const DROP_CHANCE     = 0.8;
const CRYSTALS_NEEDED = 10;
const SHOCKWAVE_CD    = 1500;   // ms entre deux ondes
const SHOCKWAVE_R     = 80;     // rayon en world-px (≈240px à l'écran ×3)
const DAMAGE_CD       = 800;    // ms entre deux dégâts consécutifs du même errant

const PORTAL_X        = 0;     // position world du portail de retour
const PORTAL_Y        = -280;
const PORTAL_ENTER_R  = 32;    // rayon d'interaction (world-px)

// ─── Scène ─────────────────────────────────────────────────────────────────────

export class ChaosWorld extends Scene
{
    private player!:       Player;
    private genMap!:       MapGenerator;
    private errantGroup!:  Phaser.Physics.Arcade.Group;
    private errantList:    Errant[] = [];
    private crystalGroup!: Phaser.Physics.Arcade.Group;

    private crystalCount   = 0;
    private goalReached    = false;
    private shockwaveCd    = 0;
    private damageCd       = 0;
    private fromPortal     = false;

    // Portail de retour
    private portalGfx!:    Phaser.GameObjects.Graphics;
    private portalActive   = false;
    private chapterDone    = false;

    private spaceKey!:     Phaser.Input.Keyboard.Key;
    private crystalText!:  Phaser.GameObjects.Text;
    private portalMsg!:    Phaser.GameObjects.Text;

    constructor () { super('ChaosWorld'); }

    // ─── Init (données de transition) ─────────────────────────────────────────

    init (data?: { fromPortal?: boolean }): void
    {
        this.fromPortal  = data?.fromPortal ?? false;
        this.portalActive = false;
        this.chapterDone  = false;
        this.goalReached  = false;
    }

    // ─── Création ─────────────────────────────────────────────────────────────

    create (): void
    {
        // Lecture du progrès sauvegardé (cristaux déjà récoltés)
        this.crystalCount = gameConfig.crystals ?? 0;

        // ── Map chaotique ─────────────────────────────────────────────────────
        this.genMap = new MapGenerator(this, {
            radius: CIRCLE_RADIUS,
            biome:  Biome.Chaos,
            seed:   Math.floor(Math.random() * 99_999),
        });
        this.genMap.applyBounds();
        this.cameras.main.setZoom(3);

        // ── Joueur ────────────────────────────────────────────────────────────
        this.player = new Player(this, 0, 0);
        this.player.depthOffset = 2000;
        this.cameras.main.startFollow(this.player.sprite, true, 0.08, 0.08);
        this.physics.add.collider(this.player.sprite, this.genMap.walls);

        // ── Groupes physiques ─────────────────────────────────────────────────
        this.errantGroup  = this.physics.add.group();
        this.crystalGroup = this.physics.add.group();

        // ── Input ─────────────────────────────────────────────────────────────
        this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

        // ── Collisions ────────────────────────────────────────────────────────
        this.setupCollisions();

        // ── Portail de retour ─────────────────────────────────────────────────
        this.spawnBrokenPortal();
        // Si reprise avec déjà 10 cristaux → portail directement actif
        if (this.crystalCount >= CRYSTALS_NEEDED) {
            this.portalActive = true;
            this.goalReached  = true;
            this.drawActivePortal(true);
        }

        // ── HUD cristaux ──────────────────────────────────────────────────────
        this.crystalText = this.add
            .text(16, 16, '', {
                fontSize:         '12px',
                color:            '#44ccff',
                stroke:           '#000000',
                strokeThickness:  3,
            })
            .setScrollFactor(0)
            .setDepth(10000);
        this.updateCrystalHUD();

        // ── Message de proximité portail ──────────────────────────────────────
        const { width: W, height: H } = this.scale;
        this.portalMsg = this.add
            .text(W / 2, H - 40, '', {
                fontSize:        '11px',
                color:           '#cc88ff',
                stroke:          '#000000',
                strokeThickness: 3,
                align:           'center',
            })
            .setOrigin(0.5, 1)
            .setScrollFactor(0)
            .setDepth(10000)
            .setVisible(false);

        // ── Intro ou reprise ──────────────────────────────────────────────────
        if (this.fromPortal) {
            this.player.freeze();
            this.showChapterTitle();
        } else {
            for (let i = 0; i < MAX_ERRANTS; i++) this.spawnErrant();
        }

        EventBus.emit('current-scene-ready', this);
    }

    // ─── Boucle ───────────────────────────────────────────────────────────────

    update (): void
    {
        this.player.update();
        this.genMap.update(this.player.sprite.x, this.player.sprite.y);

        for (const errant of this.errantList) {
            errant.update(this.player.sprite.x, this.player.sprite.y);
        }

        this.handleShockwave();
        this.handlePortalProximity();
    }

    // ─── Overlay titre + lancement cinématique ────────────────────────────────

    private showChapterTitle (): void
    {
        const { width: W, height: H } = this.scale;

        const bg = this.add
            .rectangle(W / 2, H / 2, W, H, 0x000000, 0.88)
            .setScrollFactor(0).setDepth(9000);

        const line1 = this.add
            .text(W / 2, H / 2 - 28, 'CHAPITRE 2', {
                fontSize: '28px', color: '#9900ff',
                fontStyle: 'bold', stroke: '#000000', strokeThickness: 4,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line2 = this.add
            .text(W / 2, H / 2 + 14, "L'ERRANCE CHAOTIQUE", {
                fontSize: '18px', color: '#cc44ff',
                stroke: '#000000', strokeThickness: 3,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        this.cameras.main.shake(300, 0.02);

        this.tweens.add({
            targets: [line1, line2], alpha: 1, duration: 700, ease: 'Power2',
            onComplete: () => {
                this.time.delayedCall(1800, () => {
                    this.tweens.add({
                        targets:  [bg, line1, line2],
                        alpha:    0,
                        duration: 500,
                        onComplete: () => {
                            bg.destroy(); line1.destroy(); line2.destroy();
                            EventBus.emit('cinematic:start');
                            this.listenCinematicEvents();
                            this.scene.launch('CinematicScene', CHAOS_INTRO_CINEMATIC);
                        },
                    });
                });
            },
        });
    }

    // ─── Events cinématique ───────────────────────────────────────────────────

    private listenCinematicEvents (): void
    {
        this.events.once('cinematic:end', () => {
            this.player.unfreeze();
            EventBus.emit('cinematic:end');
            for (let i = 0; i < MAX_ERRANTS; i++) this.spawnErrant();
        });
    }

    // ─── Nettoyage (quand la scène est arrêtée) ───────────────────────────────

    shutdown (): void
    {
        this.genMap?.destroy();
    }

    // ─── Collisions ───────────────────────────────────────────────────────────

    private setupCollisions (): void
    {
        // Projectile → Errant
        this.physics.add.overlap(
            this.player.projectiles,
            this.errantGroup,
            (projObj, errantSprObj) =>
            {
                const proj      = projObj      as Phaser.Physics.Arcade.Image;
                const errantSpr = errantSprObj as Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
                const errant    = this.errantList.find(e => e.sprite === errantSpr);
                if (!errant || errant.isDead) return;

                const dx  = errantSpr.x - proj.x;
                const dy  = errantSpr.y - proj.y;
                const len = Math.sqrt(dx * dx + dy * dy) || 1;

                const dropX = errantSpr.x;
                const dropY = errantSpr.y;
                const died  = errant.hit(dx / len, dy / len);
                proj.destroy();

                if (died) this.onErrantDied(errant, dropX, dropY);
            },
        );

        // Errant → Joueur
        this.physics.add.overlap(
            this.player.sprite,
            this.errantGroup,
            () =>
            {
                if (this.player.isFrozen) return;
                const now = this.time.now;
                if (now < this.damageCd) return;
                this.damageCd = now + DAMAGE_CD;
                this.player.takeDamage(10);
            },
        );

        // Joueur → Cristal
        this.physics.add.overlap(
            this.player.sprite,
            this.crystalGroup,
            (_pl, crystalObj) =>
            {
                this.collectCrystal(crystalObj as Phaser.Physics.Arcade.Image);
            },
        );
    }

    // ─── Portail de retour ────────────────────────────────────────────────────

    private spawnBrokenPortal (): void
    {
        this.portalGfx = this.add.graphics()
            .setPosition(PORTAL_X, PORTAL_Y)
            .setDepth(2007);   // au-dessus du sol, sous les entités

        this.drawBrokenPortal();

        // Scintillement irrégulier pour simuler un portail brisé
        this.tweens.add({
            targets:  this.portalGfx,
            alpha:    { from: 0.6, to: 1 },
            duration: 850,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    private drawBrokenPortal (): void
    {
        const g = this.portalGfx;
        g.clear();

        // Halo de fond (lueur violette diffuse)
        g.fillStyle(0x6600cc, 0.18);
        g.fillCircle(0, 0, 32);

        // Anneau extérieur
        g.lineStyle(3, 0x8833cc, 1);
        g.strokeCircle(0, 0, 22);

        // Anneau intérieur brisé
        g.lineStyle(1.5, 0x6622aa, 0.9);
        g.strokeCircle(0, 0, 14);

        // Croisillons au centre (effet "cassé")
        g.lineStyle(1.5, 0xaa55dd, 0.75);
        g.lineBetween(-8,  2,  8, -2);
        g.lineBetween(-4, -6,  4,  6);
        g.lineBetween( 0, -10, 0, 10);

        // Éclats autour de l'anneau
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const r1 = 24, r2 = 30;
            g.lineStyle(1.5, 0xbb66ee, 0.7);
            g.lineBetween(
                Math.cos(a) * r1, Math.sin(a) * r1,
                Math.cos(a) * r2, Math.sin(a) * r2,
            );
        }
    }

    private drawActivePortal (instant = false): void
    {
        const g = this.portalGfx;
        g.clear();
        g.lineStyle(3, 0xaa44ff, 1);
        g.strokeCircle(0, 0, 22);
        g.lineStyle(2, 0xdd88ff, 0.8);
        g.strokeCircle(0, 0, 14);
        g.lineStyle(1, 0xee99ff, 0.5);
        g.strokeCircle(0, 0, 7);

        if (!instant) return;
        // Rotation continue simulée via tween sur l'objet graphics
        // (les graphics ne pivotent pas, on anime l'alpha pour un effet pulsé)
        this.tweens.killTweensOf(g);
        this.tweens.add({
            targets:  g,
            alpha:    { from: 0.75, to: 1 },
            duration: 600,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    // ─── Activation du portail (10 cristaux atteints) ─────────────────────────

    private activatePortal (): void
    {
        this.portalActive = true;
        this.tweens.killTweensOf(this.portalGfx);
        this.portalGfx.setAlpha(0);

        // Animation d'activation : expansion et apparition progressive
        const prog = { t: 0 };
        this.tweens.add({
            targets:  prog,
            t:        1,
            duration: 700,
            ease:     'Back.Out',
            onUpdate: () => {
                const g = this.portalGfx;
                g.clear();
                const r  = 22 * prog.t;
                const a  = prog.t;
                g.lineStyle(3, 0xaa44ff, a);
                g.strokeCircle(0, 0, r);
                g.lineStyle(2, 0xdd88ff, a * 0.8);
                g.strokeCircle(0, 0, r * 0.63);
                g.lineStyle(1, 0xee99ff, a * 0.5);
                g.strokeCircle(0, 0, r * 0.32);
            },
            onComplete: () => {
                this.portalGfx.setAlpha(1);
                // Pulsation douce une fois actif
                this.tweens.add({
                    targets:  this.portalGfx,
                    alpha:    { from: 0.75, to: 1 },
                    duration: 600,
                    yoyo:     true,
                    repeat:   -1,
                    ease:     'Sine.easeInOut',
                });
                // Feedback caméra
                this.cameras.main.shake(400, 0.022);
                this.cameras.main.flash(250, 100, 0, 200, false);
            },
        });

        EventBus.emit('chapter:stabilised');
    }

    // ─── Proximité portail (update) ───────────────────────────────────────────

    private handlePortalProximity (): void
    {
        if (this.chapterDone || this.player.isFrozen) return;

        const dist = Phaser.Math.Distance.Between(
            this.player.sprite.x, this.player.sprite.y,
            PORTAL_X, PORTAL_Y,
        );
        const near = dist < PORTAL_ENTER_R;

        if (near && this.portalActive) {
            this.enterPortal();
            return;
        }

        if (near && !this.portalActive) {
            const remaining = CRYSTALS_NEEDED - this.crystalCount;
            this.portalMsg
                .setText(`Portail instable — récupérer encore ${remaining} cristal${remaining > 1 ? 's' : ''}`)
                .setVisible(true);
        } else {
            this.portalMsg.setVisible(false);
        }
    }

    // ─── Entrée dans le portail réactivé ──────────────────────────────────────

    private enterPortal (): void
    {
        this.chapterDone = true;
        this.player.freeze();
        this.portalMsg.setVisible(false);

        this.cameras.main.shake(500, 0.05);
        this.cameras.main.flash(200, 120, 0, 220, false);

        this.time.delayedCall(350, () => {
            this.cameras.main.flash(300, 255, 255, 255, false);
        });

        this.time.delayedCall(700, () => this.showChapter3Title());
    }

    // ─── Titre Chapitre 3 ─────────────────────────────────────────────────────

    private showChapter3Title (): void
    {
        const { width: W, height: H } = this.scale;

        const bg = this.add
            .rectangle(W / 2, H / 2, W, H, 0x000000, 0.92)
            .setScrollFactor(0).setDepth(9000);

        const line1 = this.add
            .text(W / 2, H / 2 - 28, 'CHAPITRE 3', {
                fontSize: '28px', color: '#ff7700',
                fontStyle: 'bold', stroke: '#000000', strokeThickness: 4,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line2 = this.add
            .text(W / 2, H / 2 + 14, '— À venir —', {
                fontSize: '16px', color: '#ffaa44',
                stroke: '#000000', strokeThickness: 3,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        this.cameras.main.shake(250, 0.02);

        this.tweens.add({
            targets:  [line1, line2],
            alpha:    1,
            duration: 900,
            ease:     'Power2',
        });

        // Légère pulsation des textes (on reste sur cet écran — pas de transition)
        this.time.delayedCall(1200, () => {
            this.tweens.add({
                targets:  [line1, line2],
                alpha:    { from: 1, to: 0.7 },
                duration: 1800,
                yoyo:     true,
                repeat:   -1,
                ease:     'Sine.easeInOut',
            });
            // Fond qui pulse légèrement en orange
            this.tweens.add({
                targets:  bg,
                fillColor: { from: 0x000000, to: 0x1a0800 } as unknown as number,
                duration: 2500,
                yoyo:     true,
                repeat:   -1,
                ease:     'Sine.easeInOut',
            });
        });
    }

    // ─── Gestion des Errants ──────────────────────────────────────────────────

    private spawnErrant (): void
    {
        const angle  = Math.random() * Math.PI * 2;
        const dist   = 200 + Math.random() * (CIRCLE_RADIUS * 0.65);
        const x      = Math.cos(angle) * dist;
        const y      = Math.sin(angle) * dist;
        const errant = new Errant(this, x, y);
        this.errantGroup.add(errant.sprite);
        this.errantList.push(errant);
    }

    private onErrantDied (errant: Errant, dropX: number, dropY: number): void
    {
        this.errantList = this.errantList.filter(e => e !== errant);
        this.maybeDropCrystal(dropX, dropY);
        this.time.delayedCall(3000, () => {
            if (!this.goalReached) this.spawnErrant();
        });
    }

    // ─── Onde de choc (Espace) ────────────────────────────────────────────────

    private handleShockwave (): void
    {
        if (!Phaser.Input.Keyboard.JustDown(this.spaceKey)) return;
        const now = this.time.now;
        if (now < this.shockwaveCd) return;
        this.shockwaveCd = now + SHOCKWAVE_CD;

        const { x, y } = this.player.sprite;

        const ring   = this.add.graphics().setDepth(9999).setPosition(x, y);
        const target = { r: 0 };
        this.tweens.add({
            targets:  target,
            r:        SHOCKWAVE_R,
            duration: 380,
            ease:     'Power2.Out',
            onUpdate: () => {
                ring.clear();
                ring.lineStyle(3, 0x8844ff, 1 - target.r / SHOCKWAVE_R);
                ring.strokeCircle(0, 0, target.r);
            },
            onComplete: () => ring.destroy(),
        });

        this.cameras.main.flash(160, 80, 0, 120, false);

        for (const errant of [...this.errantList]) {
            if (errant.isDead) continue;
            const dist = Phaser.Math.Distance.Between(x, y, errant.sprite.x, errant.sprite.y);
            if (dist > SHOCKWAVE_R) continue;

            const dx    = errant.sprite.x - x;
            const dy    = errant.sprite.y - y;
            const len   = Math.sqrt(dx * dx + dy * dy) || 1;
            const dropX = errant.sprite.x;
            const dropY = errant.sprite.y;
            const died  = errant.hit(dx / len, dy / len);
            if (died) this.onErrantDied(errant, dropX, dropY);
        }
    }

    // ─── Drops de cristaux ────────────────────────────────────────────────────

    private maybeDropCrystal (x: number, y: number): void
    {
        if (Math.random() > DROP_CHANCE) return;

        const crystal = this.crystalGroup.create(x, y, 'crystal') as Phaser.Physics.Arcade.Image;
        crystal.setDepth(6).setScale(1.5);
        (crystal.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);

        this.tweens.add({
            targets:  crystal,
            y:        y - 10,
            duration: 280,
            yoyo:     true,
            ease:     'Sine.easeOut',
        });

        this.tweens.add({
            targets:  crystal,
            alpha:    { from: 1, to: 0.6 },
            duration: 700,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut',
        });
    }

    private collectCrystal (crystal: Phaser.Physics.Arcade.Image): void
    {
        if (!crystal.active) return;
        crystal.setActive(false).setVisible(false);
        crystal.destroy();

        this.crystalCount++;
        this.updateCrystalHUD();

        this.cameras.main.flash(80, 0, 150, 255, false);

        EventBus.emit('resource-collected', { type: 'crystal', count: this.crystalCount });

        if (this.crystalCount >= CRYSTALS_NEEDED && !this.goalReached) {
            this.goalReached = true;
            this.time.delayedCall(400, () => this.activatePortal());
        }
    }

    // ─── HUD ──────────────────────────────────────────────────────────────────

    private updateCrystalHUD (): void
    {
        this.crystalText?.setText(`Cristaux : ${this.crystalCount} / ${CRYSTALS_NEEDED}`);
    }
}

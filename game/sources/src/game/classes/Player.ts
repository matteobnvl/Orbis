import * as Phaser from 'phaser';
import { Direction, PapiConfig } from '../constants/index';
import { EventBus } from '../EventBus';
import { gameConfig } from '../gameConfig';
import { drawHealthBar, playerBarColor } from '../utils/healthBar';

// ─── Constantes ────────────────────────────────────────────────────────────────

const MAX_HP = 100;
const ATTACK_CD_MS    = 400;   // cooldown entre deux lancers (ms)
const PROJECTILE_SPD  = 280;   // vitesse du cercle en world-px/s
const PROJECTILE_TTL  = 900;   // durée de vie du projectile (ms)
const SHOCKWAVE_CD_MS = 1500;  // cooldown onde de choc (ms)
const SHOCKWAVE_R     = 80;    // rayon de l'onde (world-px)
const SHOCKWAVE_TTL   = 150;   // durée de vie du projectile hitbox (ms)
const HP_BAR_W = 20;    // largeur de la barre de vie (world-px)
const HP_BAR_H = 3;
const HURT_FLASH_MS = 250;   // durée du flash rouge après dégâts
const ATTACK_FLASH_MS = 120;   // durée du flash bleu après attaque
const REGEN_DELAY_MS = 6000;  // ms sans dégâts avant début de régénération
const REGEN_RATE_MS = 1200;  // ms entre chaque tick de regen (+1 HP)

// ─── Types ─────────────────────────────────────────────────────────────────────

type Keys = {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    q: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    b: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
};

// ─── Classe ────────────────────────────────────────────────────────────────────

export class Player {
    readonly sprite: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;

    /**
     * Groupe physique contenant les projectiles actifs.
     * Exposé publiquement pour que la scène puisse ajouter des colliders ennemis.
     */
    readonly projectiles: Phaser.Physics.Arcade.Group;

    /** Barres de vie — exposées pour que la minimap puisse les ignorer. */
    get hpObjects(): Phaser.GameObjects.Graphics[] {
        return [this.hpBarBg, this.hpBarFg];
    }

    private scene: Phaser.Scene;
    private keys: Keys;
    private facing: Direction = Direction.Down;
    private frozen = false;
    private invincible = false; // iframes après un coup

    /**
     * Décalage ajouté au depth du sprite dans update().
     * Mettre à 2000 pour les maps circulaires centrées en (0,0)
     * afin de rester au-dessus de l'overlay (depth 5).
     */
    depthOffset = 0;

    // ── Vie ────────────────────────────────────────────────────────────────────
    private hp = MAX_HP;
    private lastDamageTs = 0;   // timestamp du dernier dégât reçu
    private lastRegenTs = 0;   // timestamp du dernier tick de regen
    private hpBarBg!: Phaser.GameObjects.Graphics;
    private hpBarFg!: Phaser.GameObjects.Graphics;

    // ── Attaque ────────────────────────────────────────────────────────────────
    private attackCooldown  = 0;
    private shockwaveCd     = 0;
    private pendingAttack   = false; // levé par le clic souris, consommé dans update()

    // ── Sons ───────────────────────────────────────────────────────────────────
    private walkSound: Phaser.Sound.BaseSound | null = null;

    // ─────────────────────────────────────────────────────────────────────────

    constructor(scene: Phaser.Scene, x?: number, y?: number) {
        this.scene = scene;

        this.sprite = scene.physics.add.sprite(
            x ?? scene.scale.width / 2,
            y ?? scene.scale.height / 2,
            PapiConfig.texture,
            `idle_${Direction.Down}_0`
        );
        this.sprite.setScale(PapiConfig.scale);
        this.sprite.setCollideWorldBounds(true);

        // Hitbox réduite aux pieds (bas du sprite uniquement)
        const body = this.sprite.body as Phaser.Physics.Arcade.Body;
        body.setSize(12, 8);
        body.setOffset(2, 18);
        this.sprite.play(`papi-idle-${Direction.Down}`);

        // ── Clavier ───────────────────────────────────────────────────────────
        const kb = scene.input.keyboard!;
        const K = Phaser.Input.Keyboard.KeyCodes;

        this.keys = {
            up: kb.addKey(K.UP),
            down: kb.addKey(K.DOWN),
            left: kb.addKey(K.LEFT),
            right: kb.addKey(K.RIGHT),
            z: kb.addKey(K.Z),
            q: kb.addKey(K.Q),
            s: kb.addKey(K.S),
            d: kb.addKey(K.D),
            b: kb.addKey(K.B),
            space: kb.addKey(K.SPACE),
        };

        // ── Clic souris → attaque ─────────────────────────────────────────────
        scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (pointer.leftButtonDown()) this.pendingAttack = true;
        });

        // ── Projectiles ───────────────────────────────────────────────────────
        this.projectiles = scene.physics.add.group();

        // ── Son de marche (loop) ──────────────────────────────────────────────
        this.walkSound = scene.sound.add('son_marche', { loop: true });

        // ── Barre de vie flottante ────────────────────────────────────────────
        this.hpBarBg = scene.add.graphics().setDepth(11);
        this.hpBarFg = scene.add.graphics().setDepth(12);
        this.redrawHpBar();
    }

    // ─── Contrôle ─────────────────────────────────────────────────────────────

    freeze(): void {
        this.frozen = true;
        this.sprite.setVelocity(0, 0);
        this.sprite.play(`papi-idle-${this.facing}`);
        this.walkSound?.stop();
    }

    unfreeze(): void {
        this.frozen = false;
    }

    // ─── Dégâts ───────────────────────────────────────────────────────────────

    /**
     * Inflige `amount` points de dégâts.
     * - Flash rouge sur le sprite + iframes de 500 ms.
     * - Émet `player:hp` sur l'EventBus avec { hp, maxHp }.
     * - Émet `player:dead` si les PV tombent à 0.
     * @returns true si le joueur est mort.
     */
    takeDamage(amount: number): boolean {
        if (this.invincible || this.frozen) return false;

        this.hp = Math.max(0, this.hp - amount);
        this.lastDamageTs = this.scene.time.now;
        this.redrawHpBar();
        EventBus.emit('player:hp', { hp: this.hp, maxHp: MAX_HP });
        this.scene.sound.play('son_degat_joueur');

        // Flash rouge + iframes
        this.invincible = true;
        this.sprite.setTint(0xff4444);
        this.scene.time.delayedCall(HURT_FLASH_MS, () => {
            if (this.sprite.active) this.sprite.clearTint();
        });
        this.scene.time.delayedCall(500, () => { this.invincible = false; });

        if (this.hp <= 0) {
            EventBus.emit('player:dead');
            return true;
        }
        return false;
    }

    /** Soigne le joueur (clamp à MAX_HP). */
    heal(amount: number): void {
        this.hp = Math.min(MAX_HP, this.hp + amount);
        this.redrawHpBar();
        EventBus.emit('player:hp', { hp: this.hp, maxHp: MAX_HP });
    }

    get currentHp(): number { return this.hp; }
    get maximumHp(): number { return MAX_HP; }
    get isFrozen(): boolean { return this.frozen; }

    // ─── Update ───────────────────────────────────────────────────────────────

    update(): void {
        // Depth toujours mis à jour (même si frozen), sinon le sprite reste
        // à depth 0 et se retrouve caché sous l'overlay RT (depth 5).
        this.sprite.setDepth(this.sprite.y + this.depthOffset);
        this.redrawHpBar();

        if (this.frozen) return;

        // ── Mouvement ─────────────────────────────────────────────────────────
        const { up, down, left, right, z, q, s, d, b, space } = this.keys;

        const goLeft = left.isDown || q.isDown;
        const goRight = right.isDown || d.isDown;
        const goUp = up.isDown || z.isDown;
        const goDown = down.isDown || s.isDown;

        const vx = goRight ? PapiConfig.speed : goLeft ? -PapiConfig.speed : 0;
        const vy = goDown ? PapiConfig.speed : goUp ? -PapiConfig.speed : 0;
        this.sprite.setVelocity(vx, vy);

        if (goRight) this.facing = Direction.Right;
        else if (goLeft) this.facing = Direction.Left;
        else if (goDown) this.facing = Direction.Down;
        else if (goUp) this.facing = Direction.Up;

        const moving = vx !== 0 || vy !== 0;
        const animKey = `papi-${moving ? 'run' : 'idle'}-${this.facing}`;
        if (this.sprite.anims.currentAnim?.key !== animKey) {
            this.sprite.play(animKey);
        }

        // ── Son de marche ─────────────────────────────────────────────────────
        if (moving) {
            if (!this.walkSound?.isPlaying) this.walkSound?.play();
        } else {
            if (this.walkSound?.isPlaying) this.walkSound?.stop();
        }

        // ── Attaque ───────────────────────────────────────────────────────────
        const now           = this.scene.time.now;
        const bJustDown     = Phaser.Input.Keyboard.JustDown(b);
        const spaceJustDown = Phaser.Input.Keyboard.JustDown(space);
        const wantsCircle   = bJustDown || this.pendingAttack;
        this.pendingAttack  = false;

        // Peut tirer si le flag est positionné OU si on est déjà à la quête 2+
        // (le flag peut ne pas être persisté pour les anciennes parties)
        const qId = gameConfig.currentQuestId;
        const hasLearnedPower = gameConfig.flags['druid_taught_power']
            || (qId !== null && qId !== 'seek_eldran');

        if (wantsCircle && now >= this.attackCooldown && hasLearnedPower) {
            this.attackCooldown = now + ATTACK_CD_MS;
            this.scene.sound.play('son_attaque_touche_b');
            this.fireCircle();
        }

        if (spaceJustDown && gameConfig.chapter >= 2) {
            this.fireShockwave();
        }

        // ── Régénération de vie ───────────────────────────────────────────────
        if (this.hp > 0 && this.hp < MAX_HP
            && now - this.lastDamageTs > REGEN_DELAY_MS
            && now - this.lastRegenTs > REGEN_RATE_MS) {
            this.lastRegenTs = now;
            this.heal(1);
        }

        // ── Nettoyage projectiles ─────────────────────────────────────────────
        this.cleanProjectiles(now);
    }

    // ─── Cercle de puissance ──────────────────────────────────────────────────

    private fireCircle(): void {
        // Flash bleu (feedback d'attaque)
        this.sprite.setTint(0x88aaff);
        this.scene.time.delayedCall(ATTACK_FLASH_MS, () => {
            if (this.sprite.active) this.sprite.clearTint();
        });

        // Vecteur de direction + décalage de spawn
        const velMap: Record<Direction, { vx: number; vy: number; ox: number; oy: number }> = {
            [Direction.Right]: { vx: PROJECTILE_SPD, vy: 0, ox: 14, oy: 0 },
            [Direction.Left]: { vx: -PROJECTILE_SPD, vy: 0, ox: -14, oy: 0 },
            [Direction.Down]: { vx: 0, vy: PROJECTILE_SPD, ox: 0, oy: 14 },
            [Direction.Up]: { vx: 0, vy: -PROJECTILE_SPD, ox: 0, oy: -14 },
        };
        const { vx, vy, ox, oy } = velMap[this.facing];

        // Création via le groupe pour garantir un body dynamique cohérent
        const proj = this.projectiles.create(
            this.sprite.x + ox,
            this.sprite.y + oy,
            'magic-circle',
        ) as Phaser.Physics.Arcade.Image;

        proj.setDepth(9).setScale(1);
        proj.setData('born', this.scene.time.now);

        const body = proj.body as Phaser.Physics.Arcade.Body;
        body.setVelocity(vx, vy);
        body.setAllowGravity(false);

        // Rotation pendant le vol
        this.scene.tweens.add({
            targets: proj,
            angle: 360,
            duration: PROJECTILE_TTL,
            ease: 'Linear',
        });

        // Légère pulsation (scale in/out)
        this.scene.tweens.add({
            targets: proj,
            scaleX: 1.25,
            scaleY: 1.25,
            duration: 180,
            yoyo: true,
            repeat: 2,
            ease: 'Sine.easeInOut',
        });
    }

    // ─── Onde de choc (Espace, Chapitre 2+) ──────────────────────────────────

    fireShockwave(): void {
        const now = this.scene.time.now;
        if (now < this.shockwaveCd) return;
        this.shockwaveCd = now + SHOCKWAVE_CD_MS;

        const { x, y } = this.sprite;

        // Son + flash caméra
        this.scene.sound.play('son_attaque_touche_espace');
        this.scene.cameras.main.flash(160, 80, 0, 120, false);

        // Anneau visuel expansif
        const ring   = this.scene.add.graphics().setDepth(9999).setPosition(x, y);
        const target = { r: 0 };
        this.scene.tweens.add({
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

        // Projectile circulaire statique + invisible — hitbox utilisée par les
        // collisions de la scène (overlap projectiles ↔ ennemis).
        const proj = this.projectiles.create(x, y, '__DEFAULT') as Phaser.Physics.Arcade.Image;
        proj.setAlpha(0);
        proj.setData('born', now);
        proj.setData('type', 'shockwave');          // ne pas détruire sur le 1er hit
        proj.setData('hitSet', new Set<object>());  // un seul hit par ennemi par onde
        const body = proj.body as Phaser.Physics.Arcade.Body;
        body.setSize(SHOCKWAVE_R * 2, SHOCKWAVE_R * 2);
        body.setAllowGravity(false);
        body.setVelocity(0, 0);

        // TTL court : le projectile est détruit bien avant le nettoyage standard
        this.scene.time.delayedCall(SHOCKWAVE_TTL, () => {
            if (proj.active) proj.destroy();
        });
    }

    // ─── Barre de vie ─────────────────────────────────────────────────────────

    private redrawHpBar(): void {
        const cx = this.sprite.x;
        const cy = this.sprite.y - (PapiConfig.frameHeight * PapiConfig.scale) / 2 - 5;
        drawHealthBar(
            this.hpBarBg, this.hpBarFg,
            cx, cy,
            this.hp, MAX_HP,
            HP_BAR_W, HP_BAR_H,
            this.sprite.depth + 1,
            0.55,
            0x000000,
            playerBarColor,
        );
    }

    // ─── Nettoyage ────────────────────────────────────────────────────────────

    private cleanProjectiles(now: number): void {
        for (const child of this.projectiles.getChildren()) {
            const proj = child as Phaser.Physics.Arcade.Image;
            if (proj.active && (proj.getData('born') as number) + PROJECTILE_TTL < now) {
                proj.destroy();
            }
        }
    }
}

import * as Phaser from 'phaser';
import type { Enemy } from '../classes/Enemy';
import { Skeleton } from '../classes/Skeleton';
import { SkeletonBoss } from '../classes/SkeletonBoss';
import { gameConfig } from '../gameConfig';

const PROJECTILE_DAMAGE = 20; // dégâts d'un cercle de puissance sur un ennemi

/**
 * Manages all active enemies in a scene: spawn, update, collider setup,
 * and cleanup.
 *
 * Extracted from Game.ts — all logic is identical; only the home has changed.
 */
export class EnemyManager
{
    readonly enemies:        Enemy[]                           = [];
    private  enemyColliders: Phaser.Physics.Arcade.Collider[] = [];
    private  scene:          Phaser.Scene;

    constructor (scene: Phaser.Scene) {
        this.scene = scene;
    }

    // ─── Public API ───────────────────────────────────────────────────────────

    /**
     * Adds an enemy to the scene with its two overlaps (projectile + contact).
     *
     * @param enemy              The enemy instance to register.
     * @param playerSprite       Player's physics sprite (for contact overlap).
     * @param playerProjectiles  Player's projectile group (for hit overlap).
     * @param collisionLayer     Optional tilemap collision layer for enemy physics and LoS.
     * @param onPlayerHit        Callback invoked when the enemy successfully hits the player.
     */
    spawnEnemy (
        enemy:             Enemy,
        playerSprite:      Phaser.Types.Physics.Arcade.SpriteWithDynamicBody,
        playerProjectiles: Phaser.Physics.Arcade.Group,
        collisionLayer:    Phaser.Tilemaps.TilemapLayer | null,
        onPlayerHit:       (damage: number) => void,
    ): void
    {
        const c1 = (this.scene as Phaser.Scene).physics.add.overlap(
            playerProjectiles,
            enemy.sprite,
            (a, b) => {
                const isAProj = playerProjectiles.contains(a as Phaser.GameObjects.GameObject);
                const proj    = (isAProj ? a : b) as Phaser.Physics.Arcade.Image;
                if (!proj.active || !enemy.isAlive) return;
                proj.destroy();
                enemy.takeDamage(PROJECTILE_DAMAGE);
            },
            undefined,
            this.scene,
        );

        const c2 = (this.scene as Phaser.Scene).physics.add.overlap(
            playerSprite,
            enemy.sprite,
            () => {
                if (enemy.isAlive && enemy.tryAttack((this.scene as Phaser.Scene).time.now)) {
                    onPlayerHit(enemy.damage);
                }
            },
            undefined,
            this.scene,
        );

        if (collisionLayer) {
            const c3 = (this.scene as Phaser.Scene).physics.add.collider(enemy.sprite, collisionLayer);
            this.enemyColliders.push(c3);
            enemy.losBlocker = collisionLayer;
        }

        this.enemies.push(enemy);
        this.enemyColliders.push(c1, c2);
    }

    /**
     * Spawns the grotte boss + initial minions.
     * Calls `spawnEnemy` internally for each new enemy.
     *
     * @param playerSprite       Player's physics sprite.
     * @param playerProjectiles  Player's projectile group.
     * @param collisionLayer     Optional tilemap collision layer.
     * @param onPlayerHit        Callback invoked on player contact hit.
     * @param onSpawnBook        Called when the boss dies and the book has not been found yet.
     */
    spawnGrotteEnemies (
        playerSprite:      Phaser.Types.Physics.Arcade.SpriteWithDynamicBody,
        playerProjectiles: Phaser.Physics.Arcade.Group,
        collisionLayer:    Phaser.Tilemaps.TilemapLayer | null,
        onPlayerHit:       (damage: number) => void,
        onSpawnBook:       (x: number, y: number) => void,
    ): void
    {
        const boss = new SkeletonBoss(this.scene, 243, 438, (x, y) => {
            this.spawnEnemy(
                new Skeleton(this.scene, x, y),
                playerSprite, playerProjectiles, collisionLayer, onPlayerHit,
            );
        });

        boss.onDeathCallback = () => {
            gameConfig.flags['grotte_boss_killed'] = true;
            const bookFound = gameConfig.flags['quest_book_found'] === true
                           || gameConfig.inventory.includes('sacred_book');
            if (!bookFound) onSpawnBook(248, 63);
        };

        this.spawnEnemy(boss, playerSprite, playerProjectiles, collisionLayer, onPlayerHit);
    }

    /** Calls `update(playerX, playerY)` on every living enemy. */
    update (playerX: number, playerY: number): void
    {
        for (const enemy of this.enemies) {
            if (enemy.isAlive) enemy.update(playerX, playerY);
        }
    }

    /** Destroys all enemies and their colliders. */
    clear (): void
    {
        this.enemyColliders.forEach(c => c.destroy());
        this.enemyColliders.length = 0;
        this.enemies.forEach(e => e.destroy());
        this.enemies.length = 0;
    }
}

import * as Phaser        from 'phaser';
import { EventBus }       from '../EventBus';
import { Player }         from '../classes/Player';
import type { CinematicConfig } from '../cinematics/types';
import {
    INTRO_CINEMATIC,
    DRUIDE_CINEMATIC,
    DRUIDE_ANGRY_CINEMATIC,
    DRUIDE_SUCCESS_CINEMATIC,
    RITUEL_CINEMATIC,
    BOOK_CINEMATIC,
} from '../cinematics';
import { gameConfig }     from '../gameConfig';

/**
 * Centralise le déclenchement et l'écoute des cinématiques pour la scène Game.
 *
 * Usage :
 *   this.cinematicCtrl = new CinematicController(this, this.player, {
 *       onEnd:          () => { this.player.unfreeze(); ... },
 *       onCorruptPortal: () => { this.pendingCorruptPortal = true; },
 *   });
 */
export class CinematicController
{
    /**
     * @param getPlayer  Getter lazy car le joueur est instancié après le controller
     *                   (il est créé dans buildTiledMap(), appelé après create()).
     */
    constructor (
        private scene:     Phaser.Scene,
        private getPlayer: () => Player,
        private callbacks: {
            onEnd:           () => void;
            onCorruptPortal: () => void;
        },
    ) {}

    // ── API publique ───────────────────────────────────────────────────────────

    /** Gèle le joueur, branche les events et lance la cinématique. */
    launch (config: CinematicConfig): void
    {
        this.getPlayer().freeze();
        EventBus.emit('cinematic:start');
        this.listenEvents();
        this.scene.scene.launch('CinematicScene', config);
    }

    /**
     * Affiche l'écran titre "Chapitre 1 / Le Départ" puis enchaîne
     * sur la cinématique d'introduction.
     */
    showChapterTitle (): void
    {
        const { width: W, height: H } = this.scene.scale;

        const bg = this.scene.add
            .rectangle(W / 2, H / 2, W, H, 0x000000, 0.92)
            .setScrollFactor(0).setDepth(9000);

        const line1 = this.scene.add
            .text(W / 2, H / 2 - 28, 'CHAPITRE 1', {
                fontSize: '28px', color: '#ffcc44',
                fontStyle: 'bold', stroke: '#000000', strokeThickness: 4,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        const line2 = this.scene.add
            .text(W / 2, H / 2 + 14, 'LE DÉPART', {
                fontSize: '18px', color: '#ffe588',
                stroke: '#000000', strokeThickness: 3,
            })
            .setOrigin(0.5).setScrollFactor(0).setDepth(9001).setAlpha(0);

        this.scene.tweens.add({
            targets: [line1, line2], alpha: 1, duration: 700, ease: 'Power2',
            onComplete: () => {
                this.scene.time.delayedCall(1800, () => {
                    this.scene.tweens.add({
                        targets:  [bg, line1, line2],
                        alpha:    0,
                        duration: 500,
                        onComplete: () => {
                            bg.destroy(); line1.destroy(); line2.destroy();
                            this.listenEvents();
                            this.scene.scene.launch('CinematicScene', INTRO_CINEMATIC);
                            // Le freeze a déjà été posé avant l'appel à showChapterTitle()
                        },
                    });
                });
            },
        });
    }

    /**
     * Sélectionne la cinématique druide selon l'état de la quête courante
     * et le contenu de l'inventaire.
     */
    launchDruidCinematic (): void
    {
        const questId = gameConfig.currentQuestId;
        const hasBook = gameConfig.flags['quest_book_found'] === true
                     || gameConfig.inventory.includes('sacred_book');

        if (questId === 'find_sacred_book' || questId === 'return_to_druid') {
            this.launch(hasBook ? DRUIDE_SUCCESS_CINEMATIC : DRUIDE_ANGRY_CINEMATIC);
        } else {
            this.launch(DRUIDE_CINEMATIC);
        }
    }

    launchRituelCinematic (): void { this.launch(RITUEL_CINEMATIC); }
    launchBookCinematic   (): void { this.launch(BOOK_CINEMATIC);   }

    // ── Interne ───────────────────────────────────────────────────────────────

    private listenEvents (): void
    {
        this.scene.events.once('cinematic:portal', () => {
            // TODO : faire apparaître le portail Phaser sur la map réelle ici
        });

        this.scene.events.once('cinematic:absorb', () => {
            // TODO : tween d'aspiration sur le sprite Marie de la map
        });

        this.scene.events.once('cinematic:shake', () => {
            (this.scene as Phaser.Scene & { cameras: Phaser.Cameras.Scene2D.CameraManager })
                .cameras.main.shake(520, 0.014);
        });

        this.scene.events.once('cinematic:corrupt_portal', () => {
            this.callbacks.onCorruptPortal();
        });

        this.scene.events.once('cinematic:end', () => {
            this.getPlayer().unfreeze();
            EventBus.emit('cinematic:end');
            this.callbacks.onEnd();
        });
    }
}

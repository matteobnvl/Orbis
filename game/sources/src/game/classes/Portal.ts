import * as Phaser from 'phaser';

export class Portal
{
    /** Zone physique pour la détection d'overlap */
    readonly zone: Phaser.GameObjects.Zone;

    constructor (private readonly scene: Phaser.Scene, x: number, y: number)
    {
        this.drawVisuals(x, y);
        this.zone = this.createZone(x, y);
    }

    private drawVisuals (x: number, y: number): void
    {
        const { scene } = this;

        const glow = scene.add.graphics();
        glow.setDepth(5);
        glow.fillStyle(0x6ea8fe, 0.08);
        glow.fillCircle(x, y, 72);

        const ring = scene.add.graphics();
        ring.setDepth(5);
        ring.lineStyle(6, 0x6ea8fe, 0.9);
        ring.strokeCircle(x, y, 48);

        const innerRing = scene.add.graphics();
        innerRing.setDepth(5);
        innerRing.lineStyle(3, 0xadd8ff, 0.7);
        innerRing.strokeCircle(x, y, 30);

        const core = scene.add.graphics();
        core.setDepth(5);
        core.fillStyle(0x1a4a8a, 0.85);
        core.fillCircle(x, y, 28);
        core.fillStyle(0x6ea8fe, 0.5);
        core.fillCircle(x, y, 18);
        core.fillStyle(0xffffff, 0.3);
        core.fillCircle(x, y, 8);

        // Pulsation de la lueur
        scene.tweens.add({
            targets:  glow,
            alpha:    { from: 0.4, to: 1 },
            scaleX:   { from: 0.9, to: 1.15 },
            scaleY:   { from: 0.9, to: 1.15 },
            duration: 1400,
            ease:     'Sine.easeInOut',
            yoyo:     true,
            repeat:   -1,
        });

        // Rotation de l'anneau extérieur
        scene.tweens.add({
            targets:  ring,
            angle:    360,
            duration: 6000,
            ease:     'Linear',
            repeat:   -1,
        });

        // Rotation inverse de l'anneau intérieur
        scene.tweens.add({
            targets:  innerRing,
            angle:    -360,
            duration: 4000,
            ease:     'Linear',
            repeat:   -1,
        });

        // Battement du cœur
        scene.tweens.add({
            targets:  core,
            alpha:    { from: 0.7, to: 1 },
            scaleX:   { from: 0.92, to: 1.06 },
            scaleY:   { from: 0.92, to: 1.06 },
            duration: 900,
            ease:     'Sine.easeInOut',
            yoyo:     true,
            repeat:   -1,
        });
    }

    private createZone (x: number, y: number): Phaser.GameObjects.Zone
    {
        const zone = this.scene.add.zone(x, y, 96, 96);
        this.scene.physics.add.existing(zone);
        return zone;
    }
}

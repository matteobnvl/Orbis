import { Scene } from 'phaser';
import { EventBus } from '../EventBus';

export class MainMenu extends Scene {
  constructor() {
    super('MainMenu');
  }

  create() {
    const { width, height } = this.scale;

    // Fond dégradé sombre
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0a0e1a, 0x0a0e1a, 0x0d1f3c, 0x0d1f3c, 1);
    bg.fillRect(0, 0, width, height);

    // Étoiles statiques
    const stars = this.add.graphics();
    for (let i = 0; i < 200; i++) {
      const x = Phaser.Math.Between(0, width);
      const y = Phaser.Math.Between(0, height);
      const r = Math.random();
      const size = r < 0.7 ? 1 : r < 0.9 ? 1.5 : 2;
      const alpha = 0.3 + Math.random() * 0.7;
      stars.fillStyle(0xffffff, alpha);
      stars.fillCircle(x, y, size);
    }

    // Orbes lumineux en arrière-plan
    this.addOrb(width * 0.15, height * 0.3, 220, 0x1a4a8a, 0.18);
    this.addOrb(width * 0.82, height * 0.65, 280, 0x2d1b6e, 0.2);
    this.addOrb(width * 0.5, height * 0.85, 180, 0x0e3a6e, 0.15);

    // Particules flottantes
    for (let i = 0; i < 30; i++) {
      this.spawnParticle(width, height);
    }

    EventBus.emit('current-scene-ready', this);
  }

  private addOrb(x: number, y: number, radius: number, color: number, alpha: number) {
    const gfx = this.add.graphics();
    for (let i = radius; i > 0; i -= 4) {
      const a = alpha * (1 - i / radius) * 2;
      gfx.fillStyle(color, Math.min(a, alpha));
      gfx.fillCircle(x, y, i);
    }
    this.tweens.add({
      targets: gfx,
      alpha: { from: 0.6, to: 1 },
      duration: 3000 + Math.random() * 2000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private spawnParticle(width: number, height: number) {
    const x = Phaser.Math.Between(0, width);
    const y = Phaser.Math.Between(0, height);
    const size = 0.5 + Math.random() * 1.5;

    const gfx = this.add.graphics();
    gfx.fillStyle(0xaaccff, 0.6);
    gfx.fillCircle(0, 0, size);
    gfx.setPosition(x, y);

    this.tweens.add({
      targets: gfx,
      y: y - Phaser.Math.Between(40, 120),
      alpha: { from: 0.6, to: 0 },
      duration: 4000 + Math.random() * 6000,
      delay: Math.random() * 5000,
      onComplete: () => {
        gfx.destroy();
        this.spawnParticle(width, height);
      },
    });
  }
}

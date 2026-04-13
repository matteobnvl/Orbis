import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Circle, ResourceType } from './circle.entity';

const RESOURCES = Object.values(ResourceType);

@Injectable()
export class GameService {
  constructor(
    @InjectRepository(Circle)
    private readonly circlesRepo: Repository<Circle>,
  ) {}

  getCircle(userId: string): Promise<Circle | null> {
    return this.circlesRepo.findOneBy({ userId });
  }

  async startGame(userId: string): Promise<Circle> {
    const existing = await this.circlesRepo.findOneBy({ userId });
    if (existing) throw new ConflictException('Une partie existe déjà');

    const resource_type = RESOURCES[Math.floor(Math.random() * RESOURCES.length)];
    const seed = Math.floor(Math.random() * 1_000_000);

    return this.circlesRepo.save(
      this.circlesRepo.create({ userId, resource_type, seed }),
    );
  }
}

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async findOrCreate(email: string): Promise<{ user: User; created: boolean }> {
    const existing = await this.usersRepo.findOneBy({ email });
    if (existing) return { user: existing, created: false };

    const user = await this.usersRepo.save(this.usersRepo.create({ email }));
    return { user, created: true };
  }

  async findById(id: string): Promise<User> {
    const user = await this.usersRepo.findOneBy({ id });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    return user;
  }

  async setUsername(userId: string, username: string): Promise<User> {
    const user = await this.usersRepo.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    const taken = await this.usersRepo.findOneBy({ username });
    if (taken) throw new ConflictException('Ce pseudo est déjà pris');

    user.username = username;
    return this.usersRepo.save(user);
  }
}

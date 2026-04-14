import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Circle, ResourceType } from './circle.entity';
import { GameState, GameStateData, Quest } from './game-state.entity';

const RESOURCES = Object.values(ResourceType);

// ─── Quête initiale (déclenchée à la fin de la cinématique intro) ─────────────
const FIRST_QUEST: Quest = {
  id:          'seek_eldran',
  title:       "L'Appel des Racines Oubliées",
  description: "Rejoins le Druide Eldran au sud du village de Lumecendre. " +
               "Lui seul connaît le chemin vers les portails anciens.",
  status:      'active',
  startedAt:   new Date().toISOString(),
};

@Injectable()
export class GameService {
  constructor(
    @InjectRepository(Circle)
    private readonly circlesRepo: Repository<Circle>,

    @InjectRepository(GameState)
    private readonly statesRepo: Repository<GameState>,
  ) {}

  // ─── Circle (conservé pour compatibilité) ────────────────────────────────────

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

  // ─── GameState ───────────────────────────────────────────────────────────────

  getState(userId: string): Promise<GameState | null> {
    return this.statesRepo.findOneBy({ userId });
  }

  async createState(userId: string): Promise<GameState> {
    const existing = await this.statesRepo.findOneBy({ userId });
    if (existing) throw new ConflictException('Une partie existe déjà');

    const initialData: GameStateData = {
      chapter:        1,
      currentQuestId: FIRST_QUEST.id,
      quests:         [{ ...FIRST_QUEST, startedAt: new Date().toISOString() }],
      flags:          {},
    };

    return this.statesRepo.save(
      this.statesRepo.create({ userId, data: initialData }),
    );
  }

  async updateState(userId: string, patch: Partial<GameStateData>): Promise<GameState> {
    const state = await this.statesRepo.findOneBy({ userId });
    if (!state) throw new NotFoundException('Aucune partie trouvée');

    // Fusion profonde : quests et flags sont remplacés si fournis, sinon conservés
    state.data = { ...state.data, ...patch };

    return this.statesRepo.save(state);
  }
}

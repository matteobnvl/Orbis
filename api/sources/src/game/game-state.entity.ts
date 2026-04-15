import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

// ─── Modèles du JSON ──────────────────────────────────────────────────────────

export interface Quest {
  id:           string;
  title:        string;
  description:  string;
  status:       'active' | 'completed' | 'failed';
  startedAt:    string;
  completedAt?: string;
}

export interface GameStateData {
  chapter:        number;
  currentQuestId: string | null;
  quests:         Quest[];
  /** Flags booléens libres : événements déclenchés, zones visitées, etc. */
  flags:          Record<string, boolean>;
  /** Cristaux récoltés dans le Monde Chaotique (Chapitre 2). */
  crystals?:      number;
}

// ─── Entité ───────────────────────────────────────────────────────────────────

@Entity('game_states')
@Unique(['userId'])          // une seule partie par joueur
export class GameState {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @Column({ type: 'jsonb' })
  data: GameStateData;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}

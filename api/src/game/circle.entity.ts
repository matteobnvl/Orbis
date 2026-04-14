import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

export enum ResourceType {
  RUNE       = 'rune',
  LUEUR      = 'lueur',
  ECLAT      = 'eclat',
  OBSIDIENNE = 'obsidienne',
  ETHER      = 'ether',
}

@Entity('circles')
export class Circle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id' })
  userId: string;

  @Column({ type: 'enum', enum: ResourceType })
  resource_type: ResourceType;

  @Column({ type: 'int' })
  seed: number;

  @CreateDateColumn()
  created_at: Date;
}

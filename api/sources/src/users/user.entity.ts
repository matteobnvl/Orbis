import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({
    type: 'varchar',
    unique: true,
    nullable: true,
    length: 32,
    default: null,
  })
  username: string | null;

  @CreateDateColumn()
  created_at: Date;
}

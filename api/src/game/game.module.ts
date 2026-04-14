import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Circle } from './circle.entity';
import { GameState } from './game-state.entity';
import { GameService } from './game.service';
import { GameController } from './game.controller';
import { JwtGuard } from '../common/guards/jwt.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([Circle, GameState]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET', 'changeme'),
      }),
    }),
  ],
  providers: [GameService, JwtGuard],
  controllers: [GameController],
})
export class GameModule {}

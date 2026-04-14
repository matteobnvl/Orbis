import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GameService } from './game.service';
import { JwtGuard } from '../common/guards/jwt.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import { Circle } from './circle.entity';
import { GameState, GameStateData } from './game-state.entity';

@Controller('game')
export class GameController {
  constructor(private readonly gameService: GameService) {}

  // ─── Circle (conservé) ───────────────────────────────────────────────────────

  @Get('me')
  @UseGuards(JwtGuard)
  getMyCircle(@CurrentUser() user: JwtPayload): Promise<Circle | null> {
    return this.gameService.getCircle(user.sub);
  }

  @Post('start')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtGuard)
  startGame(@CurrentUser() user: JwtPayload): Promise<Circle> {
    return this.gameService.startGame(user.sub);
  }

  // ─── GameState ───────────────────────────────────────────────────────────────

  /** Retourne l'état de jeu courant, ou null si aucune partie n'existe. */
  @Get('state')
  @UseGuards(JwtGuard)
  getState(@CurrentUser() user: JwtPayload): Promise<GameState | null> {
    return this.gameService.getState(user.sub);
  }

  /** Crée une nouvelle partie avec la première quête. */
  @Post('state')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtGuard)
  createState(@CurrentUser() user: JwtPayload): Promise<GameState> {
    return this.gameService.createState(user.sub);
  }

  /** Met à jour le game state (fusion du JSON). Appelé à chaque fin de quête. */
  @Patch('state')
  @UseGuards(JwtGuard)
  updateState(
    @CurrentUser() user: JwtPayload,
    @Body() body: { data: Partial<GameStateData> },
  ): Promise<GameState> {
    return this.gameService.updateState(user.sub, body.data);
  }
}

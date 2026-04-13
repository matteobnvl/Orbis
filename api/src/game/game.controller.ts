import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GameService } from './game.service';
import { JwtGuard } from '../common/guards/jwt.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import { Circle } from './circle.entity';

@Controller('game')
export class GameController {
  constructor(private readonly gameService: GameService) {}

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
}

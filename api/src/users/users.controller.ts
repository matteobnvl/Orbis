import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { JwtGuard } from '../common/guards/jwt.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { JwtPayload } from '../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { SetUsernameDto } from './dto/set-username.dto';
import { User } from './user.entity';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtGuard)
  getMe(@CurrentUser() currentUser: JwtPayload): Promise<User> {
    return this.usersService.findById(currentUser.sub);
  }

  @Patch('me')
  @UseGuards(JwtGuard)
  setUsername(
    @CurrentUser() currentUser: JwtPayload,
    @Body() dto: SetUsernameDto,
  ): Promise<User> {
    return this.usersService.setUsername(currentUser.sub, dto.username);
  }
}

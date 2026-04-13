import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RequestCodeDto } from './dto/request-code.dto';
import { VerifyCodeDto } from './dto/verify-code.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('request-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  requestCode(@Body() dto: RequestCodeDto): Promise<void> {
    return this.authService.requestCode(dto.email);
  }

  @Post('verify-code')
  verifyCode(@Body() dto: VerifyCodeDto): Promise<{ access_token: string }> {
    return this.authService.verifyCode(dto.email, dto.code);
  }
}

import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as nodemailer from 'nodemailer';
import { AuthCode } from './entities/auth-code.entity';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(
    @InjectRepository(AuthCode)
    private readonly authCodesRepo: Repository<AuthCode>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: config.get<string>('SMTP_HOST'),
      port: config.get<number>('SMTP_PORT', 587),
      auth: {
        user: config.get<string>('SMTP_USER'),
        pass: config.get<string>('SMTP_PASS'),
      },
    });
  }

  async requestCode(email: string): Promise<void> {
    await this.authCodesRepo.delete({ email });

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expires_at = new Date(Date.now() + 5 * 60 * 1000);

    await this.authCodesRepo.save(
      this.authCodesRepo.create({ email, code, expires_at }),
    );

    await this.transporter.sendMail({
      from: this.config.get<string>('SMTP_FROM', 'noreply@orbis.app'),
      to: email,
      subject: 'Votre code de connexion Orbis',
      text: `Votre code : ${code}\nValable 5 minutes.`,
      html: `<p>Votre code de connexion : <strong style="font-size:1.5em">${code}</strong></p><p>Valable 5 minutes.</p>`,
    });

    this.logger.log(`Code envoyé à ${email}`);
  }

  async verifyCode(
    email: string,
    code: string,
  ): Promise<{ access_token: string; is_new_user: boolean }> {
    const authCode = await this.authCodesRepo.findOne({
      where: { email, code, expires_at: MoreThan(new Date()) },
    });

    if (!authCode) {
      throw new BadRequestException('Code invalide ou expiré');
    }

    await this.authCodesRepo.delete({ email });

    const { user, created } = await this.usersService.findOrCreate(email);

    const payload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
      is_new_user: created,
    };
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async cleanExpiredCodes(): Promise<void> {
    const result = await this.authCodesRepo
      .createQueryBuilder()
      .delete()
      .where('expires_at < :now', { now: new Date() })
      .execute();

    if (result.affected) {
      this.logger.debug(`${result.affected} code(s) expiré(s) supprimé(s)`);
    }
  }
}

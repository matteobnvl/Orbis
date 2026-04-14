import { IsString, Length, Matches } from 'class-validator';

export class SetUsernameDto {
  @IsString()
  @Length(3, 32)
  @Matches(/^[a-zA-Z0-9_-]+$/, {
    message: 'Le pseudo ne peut contenir que des lettres, chiffres, _ et -',
  })
  username: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

const EXAMPLE_EMAIL = 'user@example.com';

export class VerifyEmailDto {
  @ApiProperty({
    example: EXAMPLE_EMAIL,
    description: 'Registered user email',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    example: 'A1B2C3',
    description: '6-character OTP verification code',
  })
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class ResendVerificationEmailDto {
  @ApiProperty({
    example: EXAMPLE_EMAIL,
    description: 'Registered user email',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class ForgotPasswordDto {
  @ApiProperty({
    example: EXAMPLE_EMAIL,
    description: 'Email đăng ký tài khoản cần đặt lại mật khẩu',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;
}

export class VerifyPasswordResetOtpDto {
  @ApiProperty({
    example: EXAMPLE_EMAIL,
    description: 'Email yêu cầu đặt lại mật khẩu',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    example: 'A1B2C3',
    description: 'Mã OTP 6 ký tự đã gửi tới email',
  })
  @IsString()
  @IsNotEmpty()
  code: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    example: EXAMPLE_EMAIL,
    description: 'Email yêu cầu đặt lại mật khẩu',
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    example: 'A1B2C3',
    description: 'Mã OTP 6 ký tự đã gửi tới email',
  })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    example: 'NewPass@123',
    description: 'Mật khẩu mới đáp ứng yêu cầu bảo mật',
  })
  @IsString()
  @IsNotEmpty()
  newPassword: string;
}

export class LoginDto {
  @ApiProperty({ example: EXAMPLE_EMAIL, description: 'User email' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'Password@123', description: 'User password' })
  @IsString()
  @IsNotEmpty()
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Valid JWT refresh token',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;
}

export class LogoutDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    description: 'Valid JWT refresh token to revoke',
  })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;

  @ApiProperty({ example: 'uuid-user-id', description: 'ID of the user' })
  @IsString()
  @IsNotEmpty()
  userId: string;
}

export class LogoutAllDto {
  @ApiProperty({ example: 'uuid-user-id', description: 'ID of the user' })
  @IsString()
  @IsNotEmpty()
  userId: string;
}

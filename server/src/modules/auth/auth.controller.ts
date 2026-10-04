import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';

import { Public } from './decorators/public.decorator';
import { AuthService } from './auth.service';
import { CreateUserDto } from './dto/create-user.dto';
import { LoginDto } from './dto/login.dto';
import { UserRole } from '@prisma/client';
import { Roles } from './decorators/roles.decorator';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @UseGuards(JwtAuthGuard)
  @Post('register')
  register(
    @Body() createUserDto: CreateUserDto,
    @GetUser() user: AuthenticatedUser,
  ) {
    return this.authService.register(createUserDto, user.tenantId, user.role);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  me(@GetUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.id || user.userId);
  }
  @Roles(UserRole.SUPER_ADMIN)
  @UseGuards(JwtAuthGuard)
  @Get('admin')
  admin() {
    return {
      success: true,
      message: 'Welcome Super Admin!',
    };
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { memoryStorage } from 'multer';
import {
  CustomerLoginDto,
  ResendRegistrationOtpDto,
  StartCustomerRegistrationDto,
  UpdateCustomerProfileDto,
  VerifyRegistrationOtpDto,
} from './dto/customer-auth.dto';
import {
  CUSTOMER_ACCESS_COOKIE,
  CustomerAuthService,
} from './customer-auth.service';

@ApiTags('Customer Authentication')
@Controller('auth')
export class CustomerAuthController {
  constructor(private readonly customerAuthService: CustomerAuthService) {}

  @Post('register/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Start customer registration and send email verification OTP',
  })
  async startRegistration(@Body() dto: StartCustomerRegistrationDto) {
    return this.customerAuthService.startRegistration(dto);
  }

  @Post('register/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend email verification OTP (optionally updating email)',
  })
  async resendOtp(@Body() dto: ResendRegistrationOtpDto) {
    return this.customerAuthService.resendOtp(dto);
  }

  @Post('register/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify email OTP, create customer account, and issue session',
  })
  async verifyOtp(
    @Body() dto: VerifyRegistrationOtpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.customerAuthService.verifyOtp(dto, res);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Customer login with email/username and password' })
  async login(
    @Body() dto: CustomerLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.customerAuthService.login(dto, res);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get currently authenticated customer profile' })
  async me(@Req() req: Request) {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    return this.customerAuthService.getMeFromToken(token);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update currently authenticated customer profile' })
  async updateProfile(
    @Req() req: Request,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    return this.customerAuthService.updateMyProfile(token, dto);
  }

  @Post('profile/avatar')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload and update customer profile avatar image' })
  async uploadAvatar(
    @Req() req: Request,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    return this.customerAuthService.uploadMyAvatar(token, file);
  }

  @Delete('profile/avatar')
  @ApiOperation({ summary: 'Remove customer profile avatar image' })
  async removeAvatar(@Req() req: Request) {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    return this.customerAuthService.removeMyAvatar(token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear customer session cookie' })
  logout(@Res({ passthrough: true }) res: Response) {
    this.customerAuthService.clearCustomerCookie(res);
    return { ok: true };
  }
}

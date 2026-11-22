import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CUSTOMER_ACCESS_COOKIE } from '../customer-auth/customer-auth.service';
import { AddFavoriteDto } from './dto/favorites.dto';
import { FavoritesService } from './favorites.service';

@ApiTags('Customer Favorites')
@Controller('favorites')
export class FavoritesController {
  constructor(
    private readonly favoritesService: FavoritesService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private extractCustomerId(req: Request): string {
    const token = req.cookies?.[CUSTOMER_ACCESS_COOKIE] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('يرجى تسجيل الدخول للمتابعة.');
    }

    let payload: { sub?: string; type?: string };
    try {
      payload = this.jwtService.verify<{ sub?: string; type?: string }>(token, {
        secret: this.configService.get<string>('jwt.accessSecret'),
      });
    } catch {
      throw new UnauthorizedException('انتهت صلاحية الجلسة، يرجى تسجيل الدخول.');
    }

    if (payload.type !== 'customer' || !payload.sub) {
      throw new UnauthorizedException('جلسة غير صالحة.');
    }

    return payload.sub;
  }

  @Get()
  @ApiOperation({ summary: 'List favorite products for authenticated customer' })
  async list(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    const favorites = await this.favoritesService.listForCustomer(customerId);
    return { favorites };
  }

  @Post()
  @ApiOperation({ summary: 'Add a product to customer favorites' })
  async add(@Req() req: Request, @Body() dto: AddFavoriteDto) {
    const customerId = this.extractCustomerId(req);
    const favorite = await this.favoritesService.addFavorite(
      customerId,
      dto.productId,
    );
    return { favorite };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove a product from customer favorites' })
  async remove(@Req() req: Request, @Param('id') id: string) {
    const customerId = this.extractCustomerId(req);
    return this.favoritesService.removeFavorite(customerId, id);
  }

  @Delete()
  @ApiOperation({ summary: 'Clear all customer favorites' })
  async clearAll(@Req() req: Request) {
    const customerId = this.extractCustomerId(req);
    return this.favoritesService.clearAll(customerId);
  }
}

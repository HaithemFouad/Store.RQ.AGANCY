import { IsNotEmpty, IsString } from 'class-validator';

export class AddFavoriteDto {
  @IsString({ message: 'معرف المنتج غير صالح.' })
  @IsNotEmpty({ message: 'معرف المنتج مطلوب.' })
  productId!: string;
}

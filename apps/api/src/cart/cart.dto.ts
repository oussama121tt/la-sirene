import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CartLineDto {
  @IsString()
  variantId!: string;
  @IsInt({ message: 'La quantité doit être un entier.' })
  @Min(1, { message: 'La quantité minimale est 1.' })
  @Max(99, { message: 'La quantité maximale est 99.' })
  quantity!: number;
}

export class PriceCartDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'Le panier est vide.' })
  @ArrayMaxSize(50, { message: '50 articles différents au maximum.' })
  @ValidateNested({ each: true })
  @Type(() => CartLineDto)
  items!: CartLineDto[];

  // Aperçu seulement : jamais incrémenté ni validé définitivement ici (voir
  // orders.service.ts, qui revalide tout à la commande).
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @MaxLength(30)
  couponCode?: string;
}

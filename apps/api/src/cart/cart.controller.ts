import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators.js';
import { CartService } from './cart.service.js';
import { PriceCartDto } from './cart.dto.js';

// Le panier vit côté boutique (navigateur) : cette route ne fait que
// recalculer prix, stock et total à partir des identifiants envoyés,
// jamais à partir d'un prix ou d'un total fourni par le client.
@Public()
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  // Limite resserrée : un code promo accepté par cette route se devine
  // sinon par essais successifs.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('price')
  @HttpCode(200)
  price(@Body() dto: PriceCartDto) {
    return this.cart.price(dto.items, dto.couponCode, dto.governorate);
  }
}

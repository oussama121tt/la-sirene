import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AddressDto, UpdateProfileDto } from './account.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CustomerProfile } from '../auth/http.js';
import { ImagesService } from '../media/images.service.js';
import { productCard } from '../public-catalog/card.js';
import { orderNumber } from '../common/order-number.js';

const MAX_ADDRESSES = 5;

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly images: ImagesService,
  ) {}

  async updateProfile(
    customerId: string,
    dto: UpdateProfileDto,
  ): Promise<CustomerProfile> {
    return this.prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      },
      select: { id: true, fullName: true, phone: true, email: true },
    });
  }

  async listWishlist(customerId: string) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            brand: true,
            images: { orderBy: { position: 'asc' }, take: 1 },
            variants: true,
          },
        },
      },
    });
    return items.map((item) => ({
      id: item.productId,
      addedAt: item.createdAt,
      ...productCard(this.images, item.product),
    }));
  }

  async addToWishlist(customerId: string, productId: string): Promise<void> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit introuvable.');
    }
    await this.prisma.wishlistItem.upsert({
      where: { customerId_productId: { customerId, productId } },
      create: { customerId, productId },
      update: {},
    });
  }

  async removeFromWishlist(customerId: string, productId: string): Promise<void> {
    await this.prisma.wishlistItem.deleteMany({
      where: { customerId, productId },
    });
  }

  listAddresses(customerId: string) {
    return this.prisma.customerAddress.findMany({
      where: { customerId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async createAddress(customerId: string, dto: AddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.customerAddress.count({ where: { customerId } });
      // Même plafond que l'affichage (AddressList) : vérifié ici aussi,
      // l'API restant la seule source de vérité.
      if (count >= MAX_ADDRESSES) {
        throw new BadRequestException('Cinq adresses au maximum par compte.');
      }
      if (dto.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.create({
        data: { ...dto, customerId, isDefault: dto.isDefault ?? count === 0 },
      });
    });
  }

  async updateAddress(customerId: string, id: string, dto: AddressDto) {
    await this.ensureOwnAddress(customerId, id);
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId },
          data: { isDefault: false },
        });
      }
      return tx.customerAddress.update({ where: { id }, data: dto });
    });
  }

  async deleteAddress(customerId: string, id: string): Promise<void> {
    await this.ensureOwnAddress(customerId, id);
    await this.prisma.customerAddress.delete({ where: { id } });
  }

  async setDefaultAddress(customerId: string, id: string): Promise<void> {
    await this.ensureOwnAddress(customerId, id);
    await this.prisma.$transaction([
      this.prisma.customerAddress.updateMany({
        where: { customerId },
        data: { isDefault: false },
      }),
      this.prisma.customerAddress.update({
        where: { id },
        data: { isDefault: true },
      }),
    ]);
  }

  private async ensureOwnAddress(customerId: string, id: string): Promise<void> {
    const address = await this.prisma.customerAddress.findUnique({
      where: { id },
      select: { customerId: true },
    });
    if (!address || address.customerId !== customerId) {
      throw new NotFoundException('Adresse introuvable.');
    }
  }

  async listOrders(customerId: string) {
    return this.prisma.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
  }

  /** Numéro affiché recalculé pour chaque commande du client : pas d'index
   * dédié, le nombre de commandes d'un client reste faible. */
  async getOrderDetail(customerId: string, number: string) {
    const orders = await this.prisma.order.findMany({
      where: { customerId },
      include: { items: true, events: { orderBy: { createdAt: 'asc' } } },
    });
    const order = orders.find((o) => orderNumber(o.createdAt, o.seq) === number);
    if (!order) {
      throw new NotFoundException('Commande introuvable.');
    }
    return order;
  }
}

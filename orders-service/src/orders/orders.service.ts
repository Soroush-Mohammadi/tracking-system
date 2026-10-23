import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { randomInt } from 'crypto';

@Injectable()
export class OrdersService {
    constructor(private prisma: PrismaService) { }

    private async generateUniqueTrackingCode(): Promise<string> {
        for (let i = 0; i < 20; i++) {
            const code = Array.from({ length: 10 }, () => randomInt(0, 10)).join('');
            const exists = await this.prisma.order.findUnique({
                where: { trackingCode: code },
            });
            if (!exists) return code;
        }
        throw new Error('Could not generate unique tracking code');
    }

    async create(dto: CreateOrderDto) {
        const trackingCode = await this.generateUniqueTrackingCode();
        return this.prisma.order.create({
            data: { ...dto, trackingCode },
        });
    }

    async findByTrackingCode(code: string) {
        const order = await this.prisma.order.findUnique({
            where: { trackingCode: code },
        });
        if (!order) throw new NotFoundException('Order not found');
        return order;
    }

    async findAll() {
        return this.prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
    }
}
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StationsService {
    constructor(private prisma: PrismaService) { }

    findAll() {
        return this.prisma.station.findMany({
            orderBy: [{ province: 'asc' }, { city: 'asc' }],
        });
    }

    findOrCreate(province: string, city: string) {
        return this.prisma.station.upsert({
            where: { province_city: { province, city } },
            update: {},
            create: { province, city },
        });
    }
}
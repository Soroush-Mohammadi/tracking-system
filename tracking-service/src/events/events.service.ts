import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StationsService } from '../stations/stations.service';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService {
    constructor(
        private prisma: PrismaService,
        private stations: StationsService,
    ) { }

    private async verifyOrderExists(trackingCode: string) {
        const url = `${process.env.ORDERS_SERVICE_URL}/orders/${trackingCode}`;
        const res = await fetch(url).catch(() => null);
        if (!res || !res.ok) {
            throw new BadRequestException(
                `Tracking code "${trackingCode}" does not exist`,
            );
        }
    }

    async create(dto: CreateEventDto) {
        await this.verifyOrderExists(dto.trackingCode);

        const station = await this.stations.findOrCreate(dto.province, dto.city);

        return this.prisma.trackingEvent.create({
            data: {
                trackingCode: dto.trackingCode,
                stationId: station.id,
                status: dto.status,
            },
            include: { station: true },
        });
    }

    async findByCode(trackingCode: string) {
        return this.prisma.trackingEvent.findMany({
            where: { trackingCode },
            include: { station: true },
            orderBy: { occurredAt: 'desc' },
        });
    }

    async latestByCode(trackingCode: string) {
        const latest = await this.prisma.trackingEvent.findFirst({
            where: { trackingCode },
            include: { station: true },
            orderBy: { occurredAt: 'desc' },
        });
        if (!latest) throw new NotFoundException('No tracking events found');
        return latest;
    }
}
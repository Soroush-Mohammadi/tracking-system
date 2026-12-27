import {
    BadRequestException,
    Injectable,
    NotFoundException,
    ServiceUnavailableException,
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
        if (!/^\d{10}$/.test(trackingCode)) {
            throw new BadRequestException('Tracking code must be 10 digits');
        }

        const ordersServiceUrl = process.env.ORDERS_SERVICE_URL;
        if (!ordersServiceUrl) {
            throw new ServiceUnavailableException('Orders service is not configured');
        }

        const url = new URL(`/orders/${trackingCode}`, ordersServiceUrl);
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) }).catch(() => null);
        if (!res || (res.status !== 404 && !res.ok)) {
            throw new ServiceUnavailableException('Orders service is unavailable');
        }
        if (res.status === 404) {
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
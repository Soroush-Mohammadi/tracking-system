import { Module } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { StationsModule } from '../stations/stations.module';

@Module({
    imports: [StationsModule],
    controllers: [EventsController],
    providers: [EventsService],
})
export class EventsModule { }
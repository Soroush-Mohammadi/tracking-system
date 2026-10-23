import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { StationsModule } from './stations/stations.module';
import { EventsModule } from './events/events.module';

@Module({
  imports: [PrismaModule, StationsModule, EventsModule],
})
export class AppModule { }
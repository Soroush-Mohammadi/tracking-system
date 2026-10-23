import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';

@Controller('events')
export class EventsController {
    constructor(private readonly eventsService: EventsService) { }

    @Post()
    create(@Body() dto: CreateEventDto) {
        return this.eventsService.create(dto);
    }

    @Get(':code')
    findByCode(@Param('code') code: string) {
        return this.eventsService.findByCode(code);
    }

    @Get(':code/latest')
    latest(@Param('code') code: string) {
        return this.eventsService.latestByCode(code);
    }
}
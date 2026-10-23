import { Body, Controller, Get, Post } from '@nestjs/common';
import { StationsService } from './stations.service';

@Controller('stations')
export class StationsController {
    constructor(private readonly stationsService: StationsService) { }

    @Get()
    findAll() {
        return this.stationsService.findAll();
    }

    @Post()
    create(@Body() body: { province: string; city: string }) {
        return this.stationsService.findOrCreate(body.province, body.city);
    }
}
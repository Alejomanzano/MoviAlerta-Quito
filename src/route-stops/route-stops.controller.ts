import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RouteStopsService } from './route-stops.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

@Controller('route-stops')
@UseGuards(JwtAuthGuard)
export class RouteStopsController {

    constructor(
        private readonly routeStopsService: RouteStopsService,
    ){}

    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('administrador')
    create(
        @Body('routeId', ParseIntPipe) routeId: number,
        @Body('stopId', ParseIntPipe) stopId: number,
        @Body('sequence', ParseIntPipe) sequence: number,
        
    ){
        return this.routeStopsService.create(
            routeId,
            stopId,
            sequence,
        );
    }

    @Get('route/:routeId')
    findByRoute(
        @Param('routeId', ParseIntPipe) routeId: number,
    ){
        return this.routeStopsService.findByRoute(routeId);
    }
}

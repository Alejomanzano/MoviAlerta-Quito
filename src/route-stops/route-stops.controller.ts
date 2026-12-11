// Importar decoradores, pipes y guards de NestJS
import { Controller, Get, Post, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';

// Importar guards, servicio y decoradores de autorización para relación ruta-parada
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RouteStopsService } from './route-stops.service.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

// Definir ruta base /route-stops protegida con autenticación JWT
@Controller('route-stops')
@UseGuards(JwtAuthGuard)
export class RouteStopsController {

    // Inyectar el servicio de relación ruta-parada
    constructor(
        private readonly routeStopsService: RouteStopsService,
    ){}

    // Asignar una parada con su secuencia a una ruta (solo administrador)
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

    // Consultar las paradas asociadas a una ruta por ID de ruta
    @Get('route/:routeId')
    findByRoute(
        @Param('routeId', ParseIntPipe) routeId: number,
    ){
        return this.routeStopsService.findByRoute(routeId);
    }
}
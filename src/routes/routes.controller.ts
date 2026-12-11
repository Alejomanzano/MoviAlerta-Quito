// Importar decoradores, pipes y guards de NestJS
import { Controller, Get, Put, Post, Delete, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
// Importar servicio, DTOs, guards y decorador de roles de rutas
import { RoutesService } from './routes.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateRouteDto } from './dto/create-route.dto.js';
import { UpdateRouteDto } from './dto/update-route.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

// Definir ruta base /routes protegida con autenticación JWT
@Controller('routes')
@UseGuards(JwtAuthGuard)

export class RoutesController {

    // Inyectar el servicio de rutas
    constructor(private readonly routesService: RoutesService){}

    // Crear una ruta (solo administrador)
    @Post()
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('administrador')
    create(@Body()data: CreateRouteDto){
        return this.routesService.create(data);
    }

    // Consultar todas las rutas
    @Get()
    findAll(){
        return this.routesService.findAll();
    }

    // Consultar una ruta por ID
    @Get(':id')
    findOne(@Param('id', ParseIntPipe)id: number){
        return this.routesService.findOne(id);
    }
    
    // Actualizar una ruta por ID (solo administrador)
    @Put(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('administrador')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() data: UpdateRouteDto,
    ){
        return this.routesService.update(id, data);
    }

    // Eliminar una ruta por ID (solo administrador)
    @Delete(':id')
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('administrador')
    remove(@Param('id', ParseIntPipe) id: number){
        return this.routesService.remove(id);
    }
}
// Importar decoradores, módulos de NestJS, TypeORM y entidades de relación ruta-parada
import { Module } from '@nestjs/common';
import { RouteStopsService } from './route-stops.service.js';
import { RouteStopsController } from './route-stops.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RouteStop } from './entities/route-stop.entity.js';
import { Stop } from '../stops/entities/stop.entity.js';
import { Route } from '../routes/entities/route.entity.js';
import { AuthModule } from '../auth/auth.module.js';

// Configurar el módulo de relación entre rutas y paradas
@Module({
  // Registrar repositorios de RouteStop, Route y Stop e importar autenticación
  imports:[TypeOrmModule.forFeature([RouteStop, Route, Stop]),AuthModule,],
  // Registrar servicio y controlador de relación ruta-parada
  providers: [RouteStopsService],
  controllers: [RouteStopsController],
  // Exportar repositorios de TypeORM para otros módulos
  exports: [TypeOrmModule]
})
export class RouteStopsModule {}
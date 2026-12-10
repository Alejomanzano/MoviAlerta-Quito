// Importar decorador de módulo de NestJS
import { Module } from '@nestjs/common';
// Importar módulo de TypeORM para registrar entidades
import { TypeOrmModule } from '@nestjs/typeorm';

// Importar controlador, servicio, entidades y módulos relacionados a paradas y rutas
import { StopsController } from './stops.controller.js';
import { StopsService } from './stops.service.js';
import { Stop } from './entities/stop.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { RoutesModule } from '../routes/routes.module.js';
import { Route } from '../routes/entities/route.entity.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';

// Configurar el módulo de paradas
@Module({
  // Registrar repositorios de entidades e importar módulos necesarios
  imports: [TypeOrmModule.forFeature([Stop, Route, RouteStop]), AuthModule, RoutesModule],
  // Registrar el controlador de paradas
  controllers: [StopsController],
  // Registrar el servicio de paradas
  providers: [StopsService]
})
export class StopsModule {}
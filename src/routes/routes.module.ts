// Importar decorador de módulo de NestJS y registro de entidades con TypeORM
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

// Importar controlador, servicio, entidad y módulo de autenticación de rutas
import { RoutesController } from './routes.controller.js';
import { RoutesService } from './routes.service.js';
import { Route } from './entities/route.entity.js';
import { AuthModule } from '../auth/auth.module.js';
import { Incidence } from '../incidences/entities/incidence.entity.js';

// Configurar el módulo de rutas
@Module({
  // Registrar la entidad de ruta e importar el módulo de autenticación
  imports: [TypeOrmModule.forFeature([Route, Incidence]), AuthModule,],
  // Registrar el controlador de rutas
  controllers: [RoutesController],
  // Registrar y exportar el servicio de rutas para otros módulos
  providers: [RoutesService],
  exports: [RoutesService],
})
export class RoutesModule {}
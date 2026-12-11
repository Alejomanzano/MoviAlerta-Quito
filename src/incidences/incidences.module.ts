// Importar decorador de módulo de NestJS y registro de entidades con TypeORM
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

// Importar controlador, servicio y entidad de incidencias
import { IncidencesController } from './incidences.controller.js';
import { IncidencesService } from './incidences.service.js';
import { Incidence } from './entities/incidence.entity.js';

// Importar entidades relacionadas de rutas, paradas y relación ruta-parada
import { Route } from '../routes/entities/route.entity.js';
import { Stop } from '../stops/entities/stop.entity.js';

// Importar módulos de autenticación, rutas y paradas, junto a la entidad intermedia RouteStop
import { AuthModule } from '../auth/auth.module.js';
import { RoutesModule } from '../routes/routes.module.js';
import { StopsModule } from '../stops/stops.module.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';

// Configurar el módulo de incidencias
@Module({
  // Registrar entidades para repositorios TypeORM e importar módulos relacionados
  imports: [
    TypeOrmModule.forFeature([Incidence, Route, Stop, RouteStop]),
    AuthModule,
    RoutesModule,
    StopsModule,
  ],
  // Registrar controlador y servicio de incidencias
  controllers: [IncidencesController],
  providers: [IncidencesService],
})
export class IncidencesModule {}
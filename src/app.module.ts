// Importar decorador de módulo principal de NestJS
import { Module } from '@nestjs/common';
// Importar controlador y servicio raíz de la aplicación
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
// Importar módulos de funcionalidades de la aplicación
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
// Importar módulos de configuración global y conexión a base de datos con TypeORM
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoutesModule } from './routes/routes.module.js';
import { StopsModule } from './stops/stops.module.js';
import { IncidencesModule } from './incidences/incidences.module.js';
import { RouteStopsModule } from './route-stops/route-stops.module.js';

// Configurar el módulo raíz de la aplicación
@Module({
  imports: [
    // Cargar variables de entorno de forma global
    ConfigModule.forRoot({
      isGlobal: true,
      
    }),

    // Configurar conexión asíncrona a PostgreSQL usando TypeORM y ConfigService
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.getOrThrow<string>('DB_HOST'),
        port: Number(configService.get<string>('DB_PORT') ?? 5432),
        username: configService.getOrThrow<string>('DB_USERNAME'),
        password: configService.getOrThrow<string>('DB_PASSWORD'),
        database: configService.getOrThrow<string>('DB_DATABASE'),
        autoLoadEntities: true,
        synchronize: true,
        ssl: configService.get<string>('DB_SSL') == 'true' ? {
          rejectUnauthorized: false,
        } : false,
    }),
}),

    // Registrar módulos de usuarios, autenticación, rutas, paradas, incidencias y relación ruta-parada
    UsersModule,
    AuthModule,
    RoutesModule,
    StopsModule,
    IncidencesModule,
    RouteStopsModule,
  ],

  // Registrar controlador y servicio raíz
  controllers:[AppController],
  providers:[AppService],
})
export class AppModule {}
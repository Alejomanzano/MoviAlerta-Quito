// Importar módulos, controladores, servicios y configuraciones de NestJS, JWT y TypeORM
import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity.js';

// Configurar el módulo de usuarios
@Module({
  imports: [
    // Registrar la entidad de usuario en TypeORM
    TypeOrmModule.forFeature([User]),
    // Configurar JWT de forma asíncrona con secreto y expiración de 1 hora
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: '1h',
        },
      }),
    }),
  ],
  // Registrar controlador y servicio de usuarios
  controllers: [UsersController],
  providers: [UsersService],
  // Exportar el servicio para usarlo en otros módulos
  exports: [UsersService],
})
export class UsersModule {}
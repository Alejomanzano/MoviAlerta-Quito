// Importar decoradores, módulos y servicios de NestJS, JWT, configuración y autorización
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { UsersModule } from '../users/users.module.js';
import { ConfigService } from '@nestjs/config';
import { RolesGuard } from './guards/roles.guards.js';

// Configurar el módulo de autenticación y control de acceso por roles
@Module({
  imports: [
    // Importar módulo de usuarios para validar credenciales y consultar cuentas
    UsersModule, 
    // Registrar JwtModule de forma asíncrona leyendo el secreto desde variables de entorno
    JwtModule.registerAsync({
      inject:[ConfigService],
      useFactory:(ConfigService : ConfigService) => ({
        secret: ConfigService.get<string>('JWT_SECRET'),
        signOptions:{
          // Establecer vigencia de 1 hora para los tokens emitidos
          expiresIn: '1h',
        }
      }),
    })
  ],
  // Registrar servicio de autenticación y guard de roles como proveedores del módulo
  providers: [AuthService,RolesGuard],
  controllers: [AuthController],
  // Exportar JwtModule y RolesGuard para reutilizarlos en otros módulos protegidos
  exports: [JwtModule, RolesGuard],
})
export class AuthModule {}
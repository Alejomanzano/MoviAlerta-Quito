// Importar decorador inyectable, interfaz de guard, contexto de ejecución y excepción de acceso denegado
import {Injectable,CanActivate,ExecutionContext,ForbiddenException,} from '@nestjs/common';

// Importar Reflector para leer metadatos definidos por decoradores y dependencias de roles
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { UserRole } from '../../users/entities/user.entity.js';

// Marcar la clase como guard inyectable para control de acceso basado en roles (RBAC)
@Injectable()
export class RolesGuard implements CanActivate {

    // Inyectar Reflector para obtener los metadatos de roles de la ruta o clase
    constructor(private readonly reflector: Reflector) {}

    // Evaluar si el usuario autenticado tiene alguno de los roles requeridos
    canActivate(context: ExecutionContext): boolean {

        // Leer los roles configurados en el manejador y priorizar/combinar con los de la clase
        const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
            ROLES_KEY,
            [
                context.getHandler(),
                context.getClass(),
            ],
        );

        // Permitir el acceso si la ruta o controlador no exige roles específicos
        if (!requiredRoles || requiredRoles.length === 0) {
            return true;
        }

        // Obtener el objeto request HTTP y el usuario adjuntado por el guard de autenticación previo
        const request = context.switchToHttp().getRequest();
        const user = request.user;

        // Denegar el acceso si no hay usuario o si su rol no está en la lista permitida
        if (!user || !requiredRoles.includes(user.role)) {
            throw new ForbiddenException(
                'No tienes permisos para realizar esta acción',
            );
        }

        // Autorizar la ejecución del manejador
        return true;
    }
}
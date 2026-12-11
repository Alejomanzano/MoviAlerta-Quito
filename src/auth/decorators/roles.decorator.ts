// Importar función de NestJS para adjuntar metadatos a rutas o manejadores
import { SetMetadata } from "@nestjs/common";
// Importar el enum o tipo de roles de usuario
import { UserRole } from "../../users/entities/user.entity.js";

// Clave utilizada para almacenar y consultar los roles requeridos en metadatos
export const ROLES_KEY = 'roles';

// Decorador para asignar uno o más roles permitidos a un endpoint o controlador
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
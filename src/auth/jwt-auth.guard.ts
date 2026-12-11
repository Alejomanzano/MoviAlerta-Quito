// Importar decorador inyectable, interfaz de guard, contexto de ejecución y excepción de no autorizado
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
// Importar servicio JWT para verificar y decodificar tokens de acceso
import { JwtService } from '@nestjs/jwt';

// Marcar la clase como guard inyectable para proteger rutas mediante JSON Web Tokens (JWT)
@Injectable()
export class JwtAuthGuard implements CanActivate {
  // Inyectar JwtService para validar la firma y vigencia del token
  constructor(private readonly jwtService: JwtService) {}

  // Evaluar si la petición HTTP incluye un token Bearer válido
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Obtener el objeto request de la petición HTTP entrante
    const request = context.switchToHttp().getRequest();

    // Leer la cabecera Authorization
    const authHeader = request.headers.authorization;

    // Exigir que la cabecera exista y tenga el formato Bearer <token>
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token no proporcionado');
    }

    // Extraer el token omitiendo el prefijo "Bearer "
    const token = authHeader.substring(7);

    try {
      // Verificar el token de forma asíncrona y adjuntar su payload al request para guards/controladores posteriores
      const payload = await this.jwtService.verifyAsync(token);
      request.user = payload;
      return true;
    } catch {
      // Rechazar peticiones con tokens malformados, alterados o caducados
      throw new UnauthorizedException('Token invalido o expirado');
    }
  }
}
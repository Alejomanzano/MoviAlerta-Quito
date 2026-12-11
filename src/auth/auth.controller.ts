// Importar decoradores de NestJS, servicio de autenticación y DTOs de login y registro
import { Body, Controller, Post } from '@nestjs/common';
import {AuthService} from './auth.service.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';

// Definir ruta base /auth para endpoints de autenticación
@Controller('auth')
export class AuthController {

    // Inyectar el servicio de autenticación
    constructor(private readonly authService: AuthService){}
    
    // Autenticar credenciales de usuario y emitir sesión/token
    @Post('login')
    login(@Body() body: LoginDto){
        return this.authService.login(body);
    }

    // Registrar una nueva cuenta de usuario
    @Post('register')
    register(@Body() body: RegisterDto){
        return this.authService.register(body)
    }
}
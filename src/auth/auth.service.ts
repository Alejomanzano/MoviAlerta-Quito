// Importar excepciones HTTP, decorador inyectable, servicio de usuarios, bcrypt, JWT y DTO de registro
import { Inject, UnauthorizedException, BadRequestException, ConflictException } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { access } from 'fs';
import { RegisterDto } from './register.dto.js';

// Marcar la clase como servicio inyectable de autenticación
@Injectable()
export class AuthService {

    // Inyectar el servicio de usuarios y el servicio JWT para emisión de tokens
    constructor(private readonly userService: UsersService,
                private readonly jwtService : JwtService){}

    // Autenticar credenciales del usuario y generar un token de acceso JWT
    async login (body: any){
        // Validar que se envíen correo y contraseña
        if(!body.email || !body.password){
            throw new BadRequestException('Obligatorio Correo y Contrasenia');
        }

        // Buscar usuario por correo electrónico
        const user = await this.userService.findByEmail(body.email);
        
        // Rechazar si el usuario no existe
        if(!user){
            throw new UnauthorizedException('Usuario o Contrasenia Incorrectos')
        } 

        // Comparar la contraseña ingresada con el hash almacenado
        const passwordValid = await bcrypt.compare(
            body.password,
            user.password
        )
        
        // Rechazar si la contraseña no coincide
        if(!passwordValid){
            throw new UnauthorizedException('Contrasenia Incorrecta')
            
        }

        // Construir payload del JWT con identificador, correo y rol del usuario
        const payload = {
            sub: user.id,
            email : user.email,
            role: user.role,
        };

        // Firmar y generar el token de acceso de forma asíncrona
        const token = await this.jwtService.signAsync(payload);
        
        // Retornar confirmación, token y datos básicos del usuario autenticado
        return{
            message: 'Inicio Exitoso',
            access_token : token,
            user: {
                id: user.id,
                name: user.name,
                lastname: user.lastname,
                email: user.email,
                role: user.role,
            },
        };
    }

    // Registrar un nuevo usuario si el correo aún no está en uso
    async register(body: RegisterDto) {
        // Verificar que no exista una cuenta previa con el mismo correo
        const existingUser = await this.userService.findByEmail(body.email);

        if (existingUser) {
            throw new ConflictException('El correo ya está registrado');
        }

        // Crear el usuario delegando el hashing y persistencia a UsersService
        const user = await this.userService.createUser(
            body.name,
            body.lastname,
            body.email,
            body.password
        );

        // Retornar confirmación y datos del usuario registrado
        return {
            message: 'Registro exitoso',
            user: {
                id: user.id,
                name: user.name,
                lastname: user.lastname,
                email: user.email,
                role: user.role,
            },
        };
    }
}
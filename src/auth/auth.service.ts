import { Inject, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { access } from 'fs';
import { ConflictException } from '@nestjs/common';
import { RegisterDto } from './register.dto.js';

@Injectable()
export class AuthService {

    constructor(private readonly userService: UsersService,
                private readonly jwtService : JwtService){}

    async login (body: any){
        
        if(!body.email || !body.password){
            throw new BadRequestException('Obligatorio Correo y Contrasenia');
        }

        const user = await this.userService.findByEmail(body.email);
        
        if(!user){
            throw new UnauthorizedException('Usuario o Contrasenia Incorrectos')
        } 
        const passwordValid = await bcrypt.compare(
            body.password,
            user.password
        )
        
        if(!passwordValid){
            throw new UnauthorizedException('Contrasenia Incorrecta')
            
        }

        const payload = {
            sub: user.id,
            email : user.email,
            role: user.role,
        };

        const token = await this.jwtService.signAsync(payload);
        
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

    async register(body: RegisterDto) {
    const existingUser = await this.userService.findByEmail(body.email);

    if (existingUser) {
        throw new ConflictException('El correo ya está registrado');
    }

    const user = await this.userService.createUser(
        body.name,
        body.lastname,
        body.email,
        body.password
    );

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

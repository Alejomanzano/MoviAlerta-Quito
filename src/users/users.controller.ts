// Importar decoradores y utilidades de NestJS y class-validator
import { Body, Controller, Get, Post, Put, Param, Delete } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { useContainer } from 'class-validator';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

// Definir ruta base /users restringida a administradores autenticados
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('administrador')
@Controller('users')
export class UsersController {

    

    // Inyectar el servicio de usuarios
    constructor (private readonly usersService : UsersService){}
    // Obtener todos los usuarios
    @Get()
    getUsers() {
        return this.usersService.getUsers();
    }

    // Crear un nuevo usuario
    @Post()
    createUser(@Body()body : {name: string, lastname: string, email:string, password : string}){
        console.log('Body:', body)
        return this.usersService.createUser(
            body.name, 
            body.lastname, 
            body.email,
            body.password
        );
    }

    

    // Actualizar los datos de un usuario por ID
    @Put(':id') 
    updateUser(
        @Param('id') id: string,
        @Body() body: { name: string; lastname: string; email: string, password: string },
    ) {
        return this.usersService.updateUser(
            id,
            body.name,
            body.lastname,
            body.email,
            body.password
        );
    }

    // Eliminar un usuario por ID
    @Delete(':id') 
    deletUser(@Param('id') id: string){
        return this.usersService.deletUser(id);
    }

}
// Importar utilidades de NestJS, TypeORM, bcrypt y la entidad de usuario
import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity.js';

// Marcar la clase como servicio inyectable
@Injectable()
export class UsersService implements OnModuleInit{
  // Inyectar el repositorio de usuarios
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  // Crear o asegurar el usuario administrador inicial al arrancar el módulo
    async onModuleInit() {
        const email = 'ariel.manzano@udla.edu.ec';

        // Buscar si ya existe el usuario administrador por correo
        const existingUser = await this.findByEmail(email);

        if (!existingUser) {
            // Encriptar contraseña inicial y crear usuario administrador
            const password = await bcrypt.hash('123456', 10);

            const user = this.userRepository.create({
            name: 'Alejandro',
            lastname: 'Manzano',
            email,
            password,
            role: 'administrador',
            });

            await this.userRepository.save(user);
            console.log('Usuario administrador creado correctamente');
        } else {
            // Garantizar que el usuario existente conserve el rol de administrador
            existingUser.role = 'administrador';
            await this.userRepository.save(existingUser);
            console.log('Usuario actualizado como administrador');
        }
    }

    // Consultar todos los usuarios sin exponer la contraseña
    async getUsers() {
    return this.userRepository.find({
      select: {
        id: true,
        name: true,
        lastname: true,
        email: true,
        role: true,
      },
    });
  }

    // Crear un nuevo usuario con contraseña encriptada
    async createUser(
    name: string,
    lastname: string,
    email: string,
    password: string,
    ) {
        // Hashear la contraseña antes de guardarla
        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = this.userRepository.create({
            name,
            lastname,
            email,
            password: hashedPassword,
        });
        
        const savedUser = await this.userRepository.save(newUser);

        // Retornar datos del usuario creado sin contraseña
        return {
            id : savedUser.id,
            name : savedUser.name,
            lastname : savedUser.lastname,
            email : savedUser.email,
            role: savedUser.role,
        };
    }
    
    // Actualizar datos de un usuario existente por ID
    async updateUser(
        id : string,
        name : string,
        lastname : string,
        email : string,
        password : string
    ){
        const user = await this.userRepository.findOneBy({
            id: Number(id),
            
        });
        
        if(!user){
            return new NotFoundException('Usuario no encontrado')
        }

        // Actualizar campos básicos del usuario
        user.name = name;
        user.lastname = lastname;
        user.email = email;
        
        // Reencriptar contraseña solo si se envía una nueva
        if(password){
            user.password = await bcrypt.hash(password, 10);
        }

        const updateUser = await this.userRepository.save(user)

        return {
            id: updateUser.id,
            name: updateUser.name,
            lastname: updateUser.lastname,
            email: updateUser.email,
        };
    }

    // Eliminar un usuario por ID
    async deletUser(id : string){
        const result = await this.userRepository.delete(Number(id));
        if(result.affected == 0){
            throw new NotFoundException('Usuario no encontrado');
        }

        return{
            message: 'Usuario eliminado correctamente'
        }
    }

    // Buscar un usuario por su correo electrónico
    async findByEmail(email: string){
        return this.userRepository.findOneBy({ email });
    }
}
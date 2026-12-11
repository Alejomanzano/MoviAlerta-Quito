// Importar decoradores y tipos de TypeORM para definir la entidad
import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
// Definir los roles válidos de usuario en el sistema
export type UserRole = 'ciudadano' | 'administrador'

// Mapear la clase a la tabla users en la base de datos
@Entity('users') export class User{
    // Clave primaria autoincremental del usuario
    @PrimaryGeneratedColumn() id:number;

    // Nombre del usuario
    @Column({length: 100}) name:string;

    // Apellido del usuario
    @Column({length: 100}) lastname:string;

    // Correo electrónico único del usuario
    @Column({unique: true, length:150}) email:string;

    // Contraseña encriptada del usuario
    @Column() password:string;

    // Rol del usuario con valor por defecto ciudadano
    @Column({type: 'varchar', length: 20, default: 'ciudadano'})

    role: UserRole = 'ciudadano';
}
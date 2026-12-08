import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';
export type UserRole = 'ciudadano' | 'administrador'

@Entity('users') export class User{
    @PrimaryGeneratedColumn() id:number;

    @Column({length: 100}) name:string;

    @Column({length: 100}) lastname:string;

    @Column({unique: true, length:150}) email:string;

    @Column() password:string;

    @Column({type: 'varchar', length: 20, default: 'ciudadano'})

    role: UserRole = 'ciudadano';
}
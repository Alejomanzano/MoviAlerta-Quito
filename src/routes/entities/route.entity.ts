// Importar decoradores y tipos de TypeORM para definir la entidad
import { Entity, PrimaryGeneratedColumn, Column, OneToMany, Unique } from 'typeorm';
// Importar entidad de relación entre rutas y paradas
import { RouteStop } from '../../route-stops/entities/route-stop.entity.js';

// Mapear la clase a la tabla routes con restricción única por código base y sentido
@Entity('routes')
@Unique(['baseCode', 'direction'])
export class Route {
    // Clave primaria autoincremental de la ruta
    @PrimaryGeneratedColumn()
    id!: number;

    // Código único de la ruta
    @Column({ unique: true, length: 20 })
    code!: string;

    // Nombre de la ruta
    @Column({ length: 150 })
    name!: string;

    // Descripción opcional de la ruta
    @Column({ type: 'text', nullable: true })
    description!: string | null;

    // Indica si la ruta está activa
    @Column({ default: true })
    isActive!: boolean;

    // Identificador original de la ruta en los datos municipales
    @Column({ type: 'int', nullable: true, unique: true })
    externalId!: number | null;

    // Código base y sentido: por ejemplo S27 + ida
    @Column({ type: 'varchar', length: 20, nullable: true })
    baseCode!: string | null;

    // Sentido o dirección de la ruta
    @Column({ type: 'varchar', length: 20, nullable: true })
    direction!: string | null;

    // Relación uno a muchos con las paradas asignadas a la ruta
    @OneToMany(() => RouteStop, routeStop => routeStop.route)
    routeStops!: RouteStop[];
}
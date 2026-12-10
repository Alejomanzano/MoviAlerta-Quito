// Importar decoradores y tipos de TypeORM para definir la entidad
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from "typeorm";
// Importar entidades relacionadas de ruta y relación ruta-parada
import { Route } from "../../routes/entities/route.entity.js";
import { RouteStop } from "../../route-stops/entities/route-stop.entity.js";

// Mapear la clase a la tabla stops en la base de datos
@Entity('stops') export class Stop{

    // Clave primaria autoincremental de la parada
    @PrimaryGeneratedColumn() id!: number;

    // Nombre de la parada
    @Column({length: 100}) name!: string;

    // Dirección de la parada
    @Column({length: 200}) address!: string;

    // Latitud geográfica de la parada
    @Column ({type: 'numeric', precision: 10, scale: 7, nullable: true})
    latitude!:string | null;

    // Longitud geográfica de la parada
    @Column ({ type: 'numeric', precision: 10, scale: 7, nullable: true})
    longitude!: string | null;

    // Descripción adicional de la parada
    @Column({ type: 'text', nullable: true}) description!: string | null;

    // Indica si la parada está activa
    @Column({default: true}) isActive!: boolean;

    // Identificador externo único de la parada
    @Column({ type: 'int', nullable: true, unique: true })
    externalId!: number | null;

    // Relación uno a muchos con las asignaciones en rutas
    @OneToMany(() => RouteStop, routestop => routestop.stop)
    routeStops!: RouteStop[];
}
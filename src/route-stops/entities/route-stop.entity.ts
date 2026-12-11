// Importar decoradores y tipos de TypeORM para definir la entidad intermedia
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique } from "typeorm";

import type { Relation } from "typeorm";
// Importar entidades de ruta y parada
import { Route } from "../../routes/entities/route.entity.js";
import { Stop } from "../../stops/entities/stop.entity.js";

// Mapear la clase a la tabla route_stops con unicidad por secuencia y por parada en cada ruta
@Entity('route_stops')
@Unique(['route', 'sequence'])
@Unique(['route', 'stop'])
export class RouteStop{

    // Clave primaria autoincremental de la relación ruta-parada
    @PrimaryGeneratedColumn()
    id!: number;

    // Número de orden o secuencia de la parada dentro de la ruta
    @Column({ type: 'int'})
    sequence!:number;

    // Relación muchos a uno con la ruta; elimina en cascada si se borra la ruta
    @ManyToOne(() => Route, { nullable: false, onDelete: 'CASCADE'})
    @JoinColumn({ name: 'routeId'})
    route!: Relation<Route>;

    // Relación muchos a uno con la parada; restringe el borrado si hay paradas vinculadas
    @ManyToOne(() => Stop, { nullable: false, onDelete: 'RESTRICT'})
    @JoinColumn({ name: 'stopId'})
    stop! : Relation<Stop>;
}
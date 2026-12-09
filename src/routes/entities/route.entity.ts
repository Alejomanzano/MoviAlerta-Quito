
import { Entity, PrimaryGeneratedColumn, Column, OneToMany, Unique } from 'typeorm';
import { RouteStop } from '../../route-stops/entities/route-stop.entity.js';

@Entity('routes')
@Unique(['baseCode', 'direction'])
export class Route {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ unique: true, length: 20 })
    code!: string;

    @Column({ length: 150 })
    name!: string;

    @Column({ type: 'text', nullable: true })
    description!: string | null;

    @Column({ default: true })
    isActive!: boolean;

    // Identificador original de la ruta en los datos municipales
    @Column({ type: 'int', nullable: true, unique: true })
    externalId!: number | null;

    // Código base y sentido: por ejemplo S27 + ida
    @Column({ type: 'varchar', length: 20, nullable: true })
    baseCode!: string | null;

    @Column({ type: 'varchar', length: 20, nullable: true })
    direction!: string | null;

    @OneToMany(() => RouteStop, routeStop => routeStop.route)
    routeStops!: RouteStop[];
}

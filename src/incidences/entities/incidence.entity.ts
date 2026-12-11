// Importar decoradores y tipos de TypeORM para definir la entidad de incidencia
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

// Importar entidades de ruta y parada
import { Route } from '../../routes/entities/route.entity.js';
import { Stop } from '../../stops/entities/stop.entity.js';

// Mapear la clase a la tabla incidences
@Entity('incidences')
export class Incidence {
  // Clave primaria autoincremental de la incidencia
  @PrimaryGeneratedColumn()
  id!: number;

  // Tipo de incidencia reportada
  @Column({ length: 30 })
  type!: string;

  // Descripción detallada de la incidencia
  @Column({ type: 'text' })
  description!: string;

  // Nivel de gravedad de la incidencia
  @Column({ length: 20 })
  severity!: string;

  // Indica si la incidencia sigue activa
  @Column({ default: true })
  isActive!: boolean;

  // Fecha y hora de creación con zona horaria
  @Column({ type: 'timestamptz', nullable: true, default: null })
  createdAt!: Date | null;

  // Relación obligatoria muchos a uno con la ruta; restringe el borrado si tiene incidencias
  @ManyToOne(() => Route, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'routeId' })
  route!: Route;

  // Relación opcional muchos a uno con la parada; pone en nulo si se elimina la parada
  @ManyToOne(() => Stop, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'stopId' })
  stop!: Stop | null;
}
// Importar excepciones estándar de NestJS
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

// Importar utilidades de TypeORM para repositorios
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// Importar entidades y DTOs de paradas y rutas
import { Stop } from './entities/stop.entity.js';
import { Route } from '../routes/entities/route.entity.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';
import { CreateStopDto } from './dto/create-stop.dto.js';
import { UpdateStopDto } from './dto/update-stop.dto.js';

// Marcar la clase como servicio inyectable
@Injectable()
export class StopsService {
  // Inyectar repositorios de parada, ruta y relación ruta-parada
  constructor(
    @InjectRepository(Stop)
    private stopRepository: Repository<Stop>,

    @InjectRepository(Route)
    private routeRepository: Repository<Route>,
    
    @InjectRepository(RouteStop)
    private routeStopRepository: Repository<RouteStop>,

  ) {}

  // Crear una parada y asociarla a una ruta
  async create(data: CreateStopDto) {
    // Buscar la ruta indicada por ID
    const route = await this.routeRepository.findOneBy({
      id: Number(data.routeId),
    });

    // Verificar que la ruta exista
    if (!route) {
      throw new NotFoundException('La ruta seleccionada no existe');
    }

    // Validar que el orden de la parada sea un entero positivo
    const sequence = Number (data.sequence);
    if(!Number.isInteger(sequence) || sequence < 1){
      throw new BadRequestException(
        'La secuencia debe ser un numero mayor a cero',
      )
    }

    // Revisar si la posición ya está ocupada en esa ruta
    const existingSequence = await this.routeStopRepository.findOne({
      where: {
        route: {id: route.id},
        sequence,
      },
    });

    // Evitar dos paradas en el mismo orden dentro de la ruta
    if(existingSequence){
      throw new ConflictException(
        'Ya existe una parada en esta posicion de la ruta',
      );
    }
    
    // Preparar la entidad de parada con sus datos y coordenadas
    const stop = this.stopRepository.create({
      name: data.name,
      address: data.address,
      description: data.description,
      isActive: data.isActive ?? true,
      latitude: data.latitude !== undefined ? String(data.latitude) : null,
      longitude: data.longitude !== undefined ? String(data.longitude) : null,

      
    });

    // Guardar la nueva parada en la base de datos
    const savedStop = await this.stopRepository.save(stop);

    // Vincular la parada guardada con la ruta en su secuencia
    const routeStop= this.routeStopRepository.create({
      route,
      stop: savedStop,
      sequence,
    })

    // Guardar la relación ruta-parada
    await this.routeStopRepository.save(routeStop);

    // Devolver la parada creada
    return savedStop;
  }

  // Consultar todas las paradas con sus rutas asociadas
  async findAll() {
    // Obtener paradas ordenadas por ID ascendente
    return await this.stopRepository.find({
      relations: {
        routeStops: {
          route: true,
        },
      },

      order: {
        id: 'ASC'
      }
    });
  }

  // Consultar paradas activas con campos públicos básicos
  async findPublic() {
  // Buscar paradas activas ordenadas alfabéticamente por nombre
  return await this.stopRepository.find({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
      },
     order: {
        name: 'ASC',
      },
    });
  }

  // Consultar una parada por ID
  async findOne(id: number) {
    // Buscar parada incluyendo las rutas relacionadas
    const stop = await this.stopRepository.findOne({
      where: { id },
      relations: {
        routeStops:{
          route: true,
        }
      },
    });

    // Lanzar error si no existe la parada
    if (!stop) {
      throw new NotFoundException('Parada no encontrada');
    }

    // Devolver la parada encontrada
    return stop;
  }

  // Actualizar una parada y opcionalmente su ruta o secuencia
  async update(id: number, data: UpdateStopDto) {
    // Obtener la parada actual o fallar si no existe
    const stop = await this.findOne(id);

    // Variables auxiliares para nueva ruta, relación existente y secuencia
    let routeToAssociate: Route | null = null;
    let relationToUpdate: RouteStop | null = null;
    let newSequence = 0;

    // No se puede modificar una secuencia sin indicar su ruta
    if (data.sequence !== undefined && data.routeId === undefined) {
      throw new BadRequestException(
        'Debe indicar la ruta para modificar la secuencia',
      );
    }

    // Validar la ruta y su asociación
    if (data.routeId !== undefined) {
      // Verificar que la ruta exista
      const route = await this.routeRepository.findOneBy({
        id: Number(data.routeId),
      });

      if (!route) {
        throw new NotFoundException(
          'La ruta seleccionada no existe',
        );
      }

      // Buscar si la parada ya pertenece a esa ruta
      const existingRelation = await this.routeStopRepository.findOne({
        where: {
          route: { id: route.id },
          stop: { id: stop.id },
        },
      });

      // Si ya existe la asociación, se puede actualizar su secuencia
      if (existingRelation) {
        if (data.sequence !== undefined) {
          // Validar que la nueva secuencia sea válida
          newSequence = Number(data.sequence);

          if (!Number.isInteger(newSequence) || newSequence < 1) {
            throw new BadRequestException(
              'La secuencia debe ser un numero mayor a cero',
            );
          }

          // Comprobar que no haya otra parada en la nueva secuencia
          const existingSequence = await this.routeStopRepository.findOne({
            where: {
              route: { id: route.id },
              sequence: newSequence,
            },
          });

          if (
            existingSequence &&
            existingSequence.id !== existingRelation.id
          ) {
            throw new ConflictException(
              'Ya existe una parada en esta posicion de la ruta',
            );
          }

          // Preparar actualización de la secuencia en la relación existente
          existingRelation.sequence = newSequence;
          relationToUpdate = existingRelation;
        }
      } else {
        // Si no existe la asociación, se necesita una secuencia nueva
        if (data.sequence === undefined) {
          throw new BadRequestException(
            'Debe indicar la secuencia para asociar la parada a una nueva ruta',
          );
        }

        // Validar la secuencia para la nueva asociación
        newSequence = Number(data.sequence);

        if (!Number.isInteger(newSequence) || newSequence < 1) {
          throw new BadRequestException(
            'La secuencia debe ser un numero mayor a cero',
          );
        }

        // Verificar que la secuencia esté libre en esa ruta
        const existingSequence = await this.routeStopRepository.findOne({
          where: {
            route: { id: route.id },
            sequence: newSequence,
          },
        });

        if (existingSequence) {
          throw new ConflictException(
            'Ya existe una parada en esta posicion de la ruta',
          );
        }

        // Marcar la ruta para crear la nueva relación
        routeToAssociate = route;
      }
    }

    // Actualizar los datos propios de la parada
    Object.assign(stop, {
      name: data.name ?? stop.name,
      address: data.address ?? stop.address,
      description: data.description ?? stop.description,
      isActive: data.isActive ?? stop.isActive,
      latitude:
        data.latitude !== undefined
          ? String(data.latitude)
          : stop.latitude,
      longitude:
        data.longitude !== undefined
          ? String(data.longitude)
          : stop.longitude,
    });

    // Guardar cambios de la parada
    await this.stopRepository.save(stop);

    // Guardar el cambio de secuencia si la asociación ya existía
    if (relationToUpdate) {
      await this.routeStopRepository.save(relationToUpdate);
    }

    // Crear la asociación si la parada todavía no pertenecía a esa ruta
    if (routeToAssociate) {
      const routeStop = this.routeStopRepository.create({
        route: routeToAssociate,
        stop,
        sequence: newSequence,
      });

      await this.routeStopRepository.save(routeStop);
    }

    // Devolver la parada actualizada con sus relaciones
    return await this.findOne(id);
  }

  // Eliminar una parada
  async remove(id: number) {
    // Comprobar que la parada exista antes de eliminarla
    const stop = await this.findOne(id);

    // Eliminar primero las asociaciones en rutas de esta parada
    await this.routeStopRepository.delete({
      stop: {id: stop.id},
    });

    // Eliminar la parada de la base de datos
    await this.stopRepository.remove(stop);

    // Confirmar la eliminación
    return { message: 'Parada eliminada correctamente' };
  }
}
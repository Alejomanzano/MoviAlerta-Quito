import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Stop } from './entities/stop.entity.js';
import { Route } from '../routes/entities/route.entity.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';
import { CreateStopDto } from './dto/create-stop.dto.js';
import { UpdateStopDto } from './dto/update-stop.dto.js';

@Injectable()
export class StopsService {
  constructor(
    @InjectRepository(Stop)
    private stopRepository: Repository<Stop>,

    @InjectRepository(Route)
    private routeRepository: Repository<Route>,
    
    @InjectRepository(RouteStop)
    private routeStopRepository: Repository<RouteStop>,

  ) {}

  // Crear una parada
  async create(data: CreateStopDto) {
    const route = await this.routeRepository.findOneBy({
      id: Number(data.routeId),
    });

    if (!route) {
      throw new NotFoundException('La ruta seleccionada no existe');
    }

    const sequence = Number (data.sequence);
    if(!Number.isInteger(sequence) || sequence < 1){
      throw new BadRequestException(
        'La secuencia debe ser un numero mayor a cero',
      )
    }

    const existingSequence = await this.routeStopRepository.findOne({
      where: {
        route: {id: route.id},
        sequence,
      },
    });

    if(existingSequence){
      throw new ConflictException(
        'Ya existe una parada en esta posicion de la ruta',
      );
    }
    

    const stop = this.stopRepository.create({
      name: data.name,
      address: data.address,
      description: data.description,
      isActive: data.isActive ?? true,
      latitude: data.latitude !== undefined ? String(data.latitude) : null,
      longitude: data.longitude !== undefined ? String(data.longitude) : null,

      
    });

    const savedStop = await this.stopRepository.save(stop);

    const routeStop= this.routeStopRepository.create({
      route,
      stop: savedStop,
      sequence,
    })

    await this.routeStopRepository.save(routeStop);

    return savedStop;
  }

  // Consultar todas las paradas
  async findAll() {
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

  async findPublic() {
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
    const stop = await this.stopRepository.findOne({
      where: { id },
      relations: {
        routeStops:{
          route: true,
        }
      },
    });

    if (!stop) {
      throw new NotFoundException('Parada no encontrada');
    }

    return stop;
  }

  // Actualizar una parada
  async update(id: number, data: UpdateStopDto) {
    const stop = await this.findOne(id);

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
      const route = await this.routeRepository.findOneBy({
        id: Number(data.routeId),
      });

      if (!route) {
        throw new NotFoundException(
          'La ruta seleccionada no existe',
        );
      }

      const existingRelation = await this.routeStopRepository.findOne({
        where: {
          route: { id: route.id },
          stop: { id: stop.id },
        },
      });

      // Si ya existe la asociación, se puede actualizar su secuencia
      if (existingRelation) {
        if (data.sequence !== undefined) {
          newSequence = Number(data.sequence);

          if (!Number.isInteger(newSequence) || newSequence < 1) {
            throw new BadRequestException(
              'La secuencia debe ser un numero mayor a cero',
            );
          }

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

        newSequence = Number(data.sequence);

        if (!Number.isInteger(newSequence) || newSequence < 1) {
          throw new BadRequestException(
            'La secuencia debe ser un numero mayor a cero',
          );
        }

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

    return await this.findOne(id);
  }
  // Eliminar una parada
  async remove(id: number) {
    const stop = await this.findOne(id);

    await this.routeStopRepository.delete({
      stop: {id: stop.id},
    });

    await this.stopRepository.remove(stop);

    return { message: 'Parada eliminada correctamente' };
  }
}

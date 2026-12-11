// Importar decorador inyectable, excepciones HTTP y utilidades de TypeORM
import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { RouteStop } from './entities/route-stop.entity.js';
import { Repository } from 'typeorm';

// Importar entidades de ruta y parada
import { Route } from '../routes/entities/route.entity.js';
import { Stop } from '../stops/entities/stop.entity.js';

// Marcar la clase como servicio inyectable
@Injectable()
export class RouteStopsService {

    // Inyectar repositorios de relación ruta-parada, ruta y parada
    constructor(
        @InjectRepository(RouteStop)
        private readonly routeStopRepository: Repository<RouteStop>,

        @InjectRepository(Route)
        private readonly routeRepository: Repository<Route>,

        @InjectRepository(Stop)
        private readonly stopRepository: Repository<Stop>,
    ){}

    // Asociar una parada a una ruta en una posición de secuencia válida
    async create(routeid: number, stopId: number, sequence:number){
        // Validar que la secuencia sea un número entero mayor a cero
        if(!Number.isInteger(sequence) || sequence <1){
            throw new BadRequestException(
                'La secuencia debe ser un numero entero mayor a cero'
            );
        }

        // Verificar que la ruta exista
        const route = await this.routeRepository.findOneBy({
            id:routeid,
        });

        if(!route){
            throw new NotFoundException('la ruta no existe');
        }

        // Verificar que la parada exista
        const stop = await this.stopRepository.findOneBy({
            id: stopId,
        });

        if(!stop){
            throw new NotFoundException('la parada no existe');
        }

        // Verificar que no exista otra parada en la misma secuencia de la ruta
        const existingSequence = await this.routeStopRepository.findOne({
            where: {
                route: { id: routeid},
                sequence,
            },
        });

        if(existingSequence){
            throw new ConflictException(
                'Ya existe una parada en esta posicion de la ruta'
            );
        }

        // Verificar que la parada no esté ya vinculada a la misma ruta
        const existingStop = await this.routeStopRepository.findOne({
            where: {
                route: {id: routeid},
                stop: {id:stopId},
            },
        });

        if(existingStop){
            throw new ConflictException(
                'la parada ya esta asociada a la ruta',
            );
        }

        // Crear y guardar la relación ruta-parada en la base de datos
        const routeStop = this.routeStopRepository.create({
            route,
            stop,
            sequence,
        });

        return await this.routeStopRepository.save(routeStop);
    }

    // Consultar las paradas de una ruta ordenadas por secuencia ascendente
    async findByRoute(routeid: number){
        // Verificar que la ruta exista antes de buscar sus paradas
        const route = await this.routeRepository.findOneBy({
            id: routeid,
        });

        if(!route){
            throw new NotFoundException('la ruta no existe');
        }

        // Obtener paradas asociadas incluyendo datos de la parada y ordenadas por secuencia
        return await this.routeStopRepository.find({
            where:{
                route: { id: routeid}
            },
            relations: {
                stop: true,
            },

            order: {
                sequence: 'ASC',
            },
        });
    }
}
// Importar decorador inyectable, excepciones y utilidades de TypeORM
import { Injectable, NotFoundException, ConflictException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// Importar la entidad de ruta
import { Route } from './entities/route.entity.js';
import { Incidence } from '../incidences/entities/incidence.entity.js';

// Marcar la clase como servicio inyectable
@Injectable()
export class RoutesService {
    @InjectRepository(Incidence)
    private incidenceRepository : Repository<Incidence> 
    // Inyectar el repositorio de rutas
    constructor(
        @InjectRepository(Route)
        private routeRepository: Repository<Route>,
    ){}

    // Crear una ruta verificando que el código no esté repetido
    async create(data: Partial<Route>){
        // Buscar si ya existe una ruta con ese código
        const existingRoute = await this.routeRepository.findOneBy({
            code: data.code,
        })

        // Lanzar error si el código ya está en uso
        if(existingRoute){
            throw new ConflictException('El codigo de ruta ya existe');
        }

        // Crear y guardar la nueva ruta en la base de datos
        const route = this.routeRepository.create(data);

        return await this.routeRepository.save(route);

    }

    // Consultar todas las rutas
    async findAll() {
    const rutas = await this.routeRepository.find();
    return Promise.all(
        rutas.map(async (ruta) => {
            const totalIncidencias = await this.incidenceRepository.count({
                where: {
                    route: { id: ruta.id }
                }
            });
            return {
                ...ruta,
                totalIncidencias
            };
        })
    );
    }

    // Consultar una ruta por ID
    async findOne(id: number){
        // Buscar la ruta por su identificador
        const route = await this.routeRepository.findOneBy({id});

        // Lanzar error si no existe la ruta
        if(!route){
            throw new NotFoundException('Ruta no encontrada');
        }

        return route;
    }

    // Actualizar una ruta existente por ID
    async update(id: number, data: Partial<Route>){
        // Obtener la ruta actual o fallar si no existe
        const route = await this.findOne(id);

        // Si se cambia el código, validar que no lo use otra ruta
        if(data.code && data.code !== route.code){
            const existingRoute = await this.routeRepository.findOneBy({
                code: data.code,
            });

            if(existingRoute){
                throw new ConflictException('El codigo de ruta ya existe');
            }
        }

        // Aplicar los cambios y guardar la ruta actualizada
        Object.assign(route, data);

        return await this.routeRepository.save(route);
    }

    // Eliminar una ruta por ID
    async remove(id:number){
        // Verificar que la ruta exista antes de eliminarla
        const route = await this.findOne(id);

        // Eliminar la ruta de la base de datos
        await this.routeRepository.remove(route);

        return{
            message: 'Ruta eliminada correctamente'
        };
    }
}


// Importar decorador inyectable y excepciones HTTP de NestJS
import {Injectable,NotFoundException,} from '@nestjs/common';

// Importar decorador de repositorio y clase Repository de TypeORM
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// Importar entidades de incidencia, ruta, parada y relación ruta-parada
import { Incidence } from './entities/incidence.entity.js';
import { Route } from '../routes/entities/route.entity.js';
import { Stop } from '../stops/entities/stop.entity.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';

// Importar DTOs de creación y actualización de incidencias
import { CreateIncidenceDto } from './dto/create-incidence.dto.js';
import { UpdateIncidenceDto } from './dto/update-incidence.dto.js';

// Marcar la clase como servicio inyectable
@Injectable()
export class IncidencesService {
  // Inyectar repositorios de TypeORM para incidencias, rutas, paradas y relaciones ruta-parada
  constructor(
    @InjectRepository(Incidence)
    private incidenceRepository: Repository<Incidence>,

    @InjectRepository(Route)
    private routeRepository: Repository<Route>,

    @InjectRepository(Stop)
    private stopRepository: Repository<Stop>,

    @InjectRepository(RouteStop)
    private routeStopRepository: Repository<RouteStop>,

  ) {}

  // Crear una incidencia validando existencia de ruta, parada y su pertenencia a la ruta
  async create(data: CreateIncidenceDto) {
    // Verificar que la ruta indicada exista
    const route = await this.routeRepository.findOneBy({
      id: Number(data.routeId),
    });

    if (!route) {
      throw new NotFoundException('La ruta seleccionada no existe');
    }

    // La parada es opcional al registrar una incidencia
    let stop: Stop | null = null;

    // Si se envía stopId, validar que la parada exista y pertenezca a la ruta seleccionada
    if (data.stopId !== undefined && data.stopId !== null) {
      stop = await this.stopRepository.findOneBy({
        
        id:Number(data.stopId),
        
      });

      if (!stop) {
        throw new NotFoundException('La parada seleccionada no existe');
      }

      // Comprobar que exista la relación entre la parada y la ruta en route_stops
      const routeStop = await this.routeStopRepository.findOne({
        where: {
          route: { id: route.id},
          stop: {id: stop.id},
        },
      })

      if(!routeStop){
        throw new NotFoundException(
          'la parada no pertence a la ruta'
        )
      }
    }

      // Construir la entidad con estado activo por defecto y marca de tiempo actual
      const incidence = this.incidenceRepository.create({
        type: data.type,
        description: data.description,
        severity: data.severity,
        isActive: data.isActive ?? true,
        createdAt: new Date(),
        route,
        stop,
      });

    // Guardar y retornar la incidencia persistida
    return await this.incidenceRepository.save(incidence);
  }


  // Generar análisis estadístico para el informe
  async generateReport(months: number) {
    // Restringir el período del reporte a ventanas válidas de meses
    const allowedMonths = [1, 3, 6, 12];

    if (!allowedMonths.includes(months)) {
      throw new Error('El período debe ser 1, 3, 6 o 12 meses');
    }

    // Obtener todas las incidencias con sus relaciones cargadas
    const incidences = await this.findAll();

    // Calcular el rango de fechas desde hace `months` meses hasta el momento actual
    const now = new Date();
    const startDate = new Date(now);
    startDate.setMonth(startDate.getMonth() - months);

    // Separar registros históricos sin fecha de creación definida
    const historical = incidences.filter(
      (incidence) => !incidence.createdAt,
    );

    // Filtrar incidencias cuya fecha de creación caiga dentro del período solicitado
    const filtered = incidences.filter((incidence) => {
      if (!incidence.createdAt) return false;

      const date = new Date(incidence.createdAt);

      return date >= startDate && date <= now;
    });

    // Agrupar elementos por una clave derivada y ordenar de mayor a menor frecuencia
    const countBy = (items: any[], getKey: (item: any) => string) => {
      const result = new Map<string, number>();

      items.forEach((item) => {
        const key = getKey(item);
        result.set(key, (result.get(key) ?? 0) + 1);
      });

      return Array.from(result, ([name, total]) => ({
        name,
        total,
      })).sort((a, b) => b.total - a.total);
    };

    // Conteos agrupados por nivel de gravedad
    const bySeverity = countBy(
      filtered,
      (item) => item.severity,
    );

    // Conteos agrupados por tipo de incidencia
    const byType = countBy(
      filtered,
      (item) => item.type,
    );

    // Conteos agrupados por código y nombre de ruta
    const byRoute = countBy(
      filtered,
      (item) => `${item.route.code} - ${item.route.name}`,
    );

    // Conteos agrupados por nombre de parada (excluyendo incidencias sin parada)
    const byStop = countBy(
      filtered.filter((item) => item.stop),
      (item) => item.stop.name,
    );

    // Conteos agrupados por mes en formato YYYY-MM (UTC)
    const monthly = countBy(
      filtered,
      (item) => {
        const date = new Date(item.createdAt);
        return `${date.getUTCFullYear()}-${String(
          date.getUTCMonth() + 1,
        ).padStart(2, '0')}`;
      },
    );

    // Ponderación numérica para ordenar incidencias según su gravedad
    const severityOrder: Record<string, number> = {
      Alta: 3,
      Media: 2,
      Baja: 1,
    };

    // Ordenar incidencias filtradas de mayor a menor gravedad
    const byRouteSeverity = [...filtered].sort(
      (a, b) =>
        (severityOrder[b.severity] ?? 0) -
        (severityOrder[a.severity] ?? 0),
    );

    // Filtrar incidencias ordenadas por gravedad que estén asociadas a una parada
    const byStopSeverity = byRouteSeverity.filter(
      (item) => item.stop,
    );

    // Retornar métricas resumidas, agrupaciones, destacados y listado del período
    return {
      period: {
        months,
        from: startDate,
        to: now,
      },

      summary: {
        total: filtered.length,
        active: filtered.filter((item) => item.isActive).length,
        inactive: filtered.filter((item) => !item.isActive).length,
        historicalWithoutDate: historical.length,
      },

      bySeverity,
      byType,
      byRoute,
      byStop,
      monthly,

      mostSevereIncidence:
        byRouteSeverity[0] ?? null,

      mostAffectedRoute:
        byRoute[0] ?? null,

      mostAffectedStop:
        byStop[0] ?? null,

      mostSevereStopIncidence:
        byStopSeverity[0] ?? null,

      incidences: filtered,
    };
  }

  // Consultar todas las incidencias incluyendo ruta y parada relacionadas
  async findAll() {
    return await this.incidenceRepository.find({
      relations: {
        route: true,
        stop: true,
      },
    });
  }

  // Consultar una incidencia por ID incluyendo sus relaciones
  async findOne(id: number) {
    const incidence = await this.incidenceRepository.findOne({
      where: { id },
      relations: {
        route: true,
        stop: true,
      },
    });

    if (!incidence) {
      throw new NotFoundException('Incidencia no encontrada');
    }

    return incidence;
  }

  // Actualizar una incidencia validando ruta, parada y coherencia entre ambas
  async update(id: number, data: UpdateIncidenceDto) {
    // Obtener la incidencia existente o lanzar 404 si no existe
    const incidence = await this.findOne(id);

    // Determinar el ID de ruta objetivo (nuevo o actual) y validar su existencia
    const routeId =
      data.routeId !== undefined
        ? Number(data.routeId)
        : incidence.route.id;

    const route = await this.routeRepository.findOneBy({
      id: routeId,
    });

    if (!route) {
      throw new NotFoundException('La ruta seleccionada no existe');
    }

    // Resolver la parada según se modifique stopId, se limpie (null) o se mantenga la actual
    let stop: Stop | null = incidence.stop;

    if (data.stopId !== undefined) {
      if (data.stopId === null) {
        stop = null;
      } else {
        stop = await this.stopRepository.findOneBy({
          id: Number(data.stopId),
        });

        if (!stop) {
          throw new NotFoundException('La parada seleccionada no existe');
        }

        // Verificar que la nueva parada pertenezca a la ruta indicada
        const routeStop = await this.routeStopRepository.findOne({
          where: {
            route: {id: route.id},
            stop: { id:stop.id},
          }
        })

        if(!routeStop){
          throw new NotFoundException(
            'la parada seleccionada no pertenece a la ruta indicada'
          )
        }
      }
    } else if (stop) {
      // Si no se cambió stopId pero sí había parada y se cambió la ruta, validar pertenencia
      const routeStop = await this.routeStopRepository.findOne({
        where:{
          route: {id: route.id},
          stop: {id: stop.id},
        },
      });

      if(!routeStop){
        throw new NotFoundException(
          'La parada actual no pertenece a la nueva ruta seleccionada'
        )
      }
    }

    // Aplicar solo los campos proporcionados preservando valores existentes cuando no se envían
    Object.assign(incidence, {
      type: data.type ?? incidence.type,
      description: data.description ?? incidence.description,
      severity: data.severity ?? incidence.severity,
      isActive: data.isActive ?? incidence.isActive,
      route,
      stop,
    });

    // Guardar y retornar la incidencia actualizada
    return await this.incidenceRepository.save(incidence);
  }

  // Eliminar una incidencia existente por ID
  async remove(id: number) {
    const incidence = await this.findOne(id);

    await this.incidenceRepository.remove(incidence);

    return { message: 'Incidencia eliminada correctamente' };
  }
}
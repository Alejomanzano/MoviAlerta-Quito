import {Injectable,NotFoundException,} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Incidence } from './entities/incidence.entity.js';
import { Route } from '../routes/entities/route.entity.js';
import { Stop } from '../stops/entities/stop.entity.js';
import { RouteStop } from '../route-stops/entities/route-stop.entity.js';

import { CreateIncidenceDto } from './dto/create-incidence.dto.js';
import { UpdateIncidenceDto } from './dto/update-incidence.dto.js';
@Injectable()
export class IncidencesService {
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

  // Crear una incidencia
  async create(data: CreateIncidenceDto) {
    const route = await this.routeRepository.findOneBy({
      id: Number(data.routeId),
    });

    if (!route) {
      throw new NotFoundException('La ruta seleccionada no existe');
    }

    let stop: Stop | null = null;

    if (data.stopId !== undefined && data.stopId !== null) {
      stop = await this.stopRepository.findOneBy({
        
        id:Number(data.stopId),
        
      });

      if (!stop) {
        throw new NotFoundException('La parada seleccionada no existe');
      }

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

      const incidence = this.incidenceRepository.create({
        type: data.type,
        description: data.description,
        severity: data.severity,
        isActive: data.isActive ?? true,
        createdAt: new Date(),
        route,
        stop,
      });

    return await this.incidenceRepository.save(incidence);
  }


  // Generar análisis estadístico para el informe
  async generateReport(months: number) {
    const allowedMonths = [1, 3, 6, 12];

    if (!allowedMonths.includes(months)) {
      throw new Error('El período debe ser 1, 3, 6 o 12 meses');
    }

    const incidences = await this.findAll();

    const now = new Date();
    const startDate = new Date(now);
    startDate.setMonth(startDate.getMonth() - months);

    const historical = incidences.filter(
      (incidence) => !incidence.createdAt,
    );

    const filtered = incidences.filter((incidence) => {
      if (!incidence.createdAt) return false;

      const date = new Date(incidence.createdAt);

      return date >= startDate && date <= now;
    });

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

    const bySeverity = countBy(
      filtered,
      (item) => item.severity,
    );

    const byType = countBy(
      filtered,
      (item) => item.type,
    );

    const byRoute = countBy(
      filtered,
      (item) => `${item.route.code} - ${item.route.name}`,
    );

    const byStop = countBy(
      filtered.filter((item) => item.stop),
      (item) => item.stop.name,
    );

    const monthly = countBy(
      filtered,
      (item) => {
        const date = new Date(item.createdAt);
        return `${date.getUTCFullYear()}-${String(
          date.getUTCMonth() + 1,
        ).padStart(2, '0')}`;
      },
    );

    const severityOrder: Record<string, number> = {
      Alta: 3,
      Media: 2,
      Baja: 1,
    };

    const byRouteSeverity = [...filtered].sort(
      (a, b) =>
        (severityOrder[b.severity] ?? 0) -
        (severityOrder[a.severity] ?? 0),
    );

    const byStopSeverity = byRouteSeverity.filter(
      (item) => item.stop,
    );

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

  // Consultar todas las incidencias
  async findAll() {
    return await this.incidenceRepository.find({
      relations: {
        route: true,
        stop: true,
      },
    });
  }

  // Consultar una incidencia por ID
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

  // Actualizar una incidencia
  async update(id: number, data: UpdateIncidenceDto) {
    const incidence = await this.findOne(id);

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

    Object.assign(incidence, {
      type: data.type ?? incidence.type,
      description: data.description ?? incidence.description,
      severity: data.severity ?? incidence.severity,
      isActive: data.isActive ?? incidence.isActive,
      route,
      stop,
    });

    return await this.incidenceRepository.save(incidence);
  }

  // Eliminar una incidencia
  async remove(id: number) {
    const incidence = await this.findOne(id);

    await this.incidenceRepository.remove(incidence);

    return { message: 'Incidencia eliminada correctamente' };
  }
}

import {Controller,Get,Post,Put,Delete,Body,Param,ParseIntPipe,UseGuards,Query} from '@nestjs/common';
import { IncidencesService } from './incidences.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateIncidenceDto } from './dto/create-incidence.dto.js';
import { UpdateIncidenceDto } from './dto/update-incidence.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

@Controller('incidences')
@UseGuards(JwtAuthGuard)
export class IncidencesController {
  constructor(
    private readonly incidencesService: IncidencesService,
  ) {}

  // Crear una incidencia
  @Post()
  create(@Body() data: CreateIncidenceDto) {
    return this.incidencesService.create(data);
  }

  // Consultar todas las incidencias
  @Get()
  findAll() {
    return this.incidencesService.findAll();
  }

    @Get('report')
  generateReport(@Query('months') months: string) {
    return this.incidencesService.generateReport(Number(months));
  }

  // Consultar una incidencia por ID
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.incidencesService.findOne(id);
  }

  // Actualizar una incidencia
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateIncidenceDto,
  ) {
    return this.incidencesService.update(id, data);
  }

  // Eliminar una incidencia
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.incidencesService.remove(id);
  }
}

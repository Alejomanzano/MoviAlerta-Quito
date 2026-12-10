import { Controller,Get,Post,Put,Delete,Body,Param,ParseIntPipe,UseGuards,} from '@nestjs/common';
import { StopsService } from './stops.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateStopDto } from './dto/create-stop.dto.js';
import { UpdateStopDto } from './dto/update-stop.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guards.js';

@Controller('stops')

export class StopsController {
  constructor(private readonly stopsService: StopsService) {}

  // Crear una parada
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  create(@Body() data: CreateStopDto) {
    return this.stopsService.create(data);
  }

  // Consultar todas las paradas
  @Get()
  @UseGuards(JwtAuthGuard)
  findAll() {
    return this.stopsService.findAll();
  }

  @Get('public')
  findPublic() {
    return this.stopsService.findPublic();
  }
  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.stopsService.findOne(id);
  }

  // Actualizar una parada
  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() data: UpdateStopDto,
  ) {
    return this.stopsService.update(id, data);
  }

  // Eliminar una parada
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('administrador')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.stopsService.remove(id);
  }
}

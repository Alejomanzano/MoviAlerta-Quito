// Importar decoradores de validación de class-validator
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsInt, Min, MaxLength,IsIn } from "class-validator";

// Definir DTO para validar los datos al registrar una incidencia
export class CreateIncidenceDto{
    // Validar que el tipo sea un texto obligatorio de hasta 30 caracteres
    @IsString({ message: 'El tipo debe ser un texto'})
    @IsNotEmpty({message: 'El tipo de incidencia es obligatoria'})
    @MaxLength(30, {message: 'El tipo no puede superar los 30 caracteres'})
    type!: string;

    // Validar que la descripción sea un texto obligatorio
    @IsString({ message: 'La descripcion debe ser un texto'})
    @IsNotEmpty({message: 'La descripcion es obligatoria'})
    description!: string;

    // Validar que la gravedad sea obligatoria y esté dentro de Baja, Media o Alta
    @IsString({ message: 'La gravedad debe ser un texto'})
    @IsNotEmpty({ message: 'La gravedad es obligatoria'})
    @MaxLength(20, { message: 'La gravedad no puede superar los 20 caracteres',})
    @IsIn(['Baja', 'Media', 'Alta'], {
    message: 'La gravedad debe ser Baja, Media o Alta'})
    severity!: string;

    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser verdadero o falso'})
    isActive?: boolean;

    // Validar que el ID de ruta sea un entero obligatorio mayor a cero
    @IsInt({message: 'El ID de la ruta debe ser un numero entero'})
    @Min(1, {message: 'El ID de la ruta debe ser mayor a cero'})
    routeId!: number;

    // Validar ID de parada opcional como entero mayor a cero o nulo
    @IsOptional()
    @IsInt({message: 'El ID de la parada debe ser un numero entero'})
    @Min(1,{message: 'El ID de la parada debe ser mayor a cero'})
    stopId?: number | null;
}
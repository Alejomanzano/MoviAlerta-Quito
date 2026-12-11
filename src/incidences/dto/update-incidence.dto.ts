// Importar decoradores de validación de class-validator
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsInt, Min, MaxLength, IsIn } from "class-validator";

// Definir DTO para validar los datos opcionales al actualizar una incidencia
export class UpdateIncidenceDto{
    // Validar tipo opcional como texto no vacío de hasta 30 caracteres
    @IsOptional()
    @IsString({message: 'El tipo debe ser un texto'})
    @IsNotEmpty({ message: 'El tipo no puede estar vacio'})
    @MaxLength(30,{ message: 'El tipo no puede superar los 30 caracteres',})
    type?: string;
    
    // Validar descripción opcional como texto no vacío
    @IsOptional()
    @IsString({message: 'La descripcion debe ser un texto'})
    @IsNotEmpty({message: 'La descripcion no puede estar vacia'})
    description?: string;

    // Validar gravedad opcional dentro de Baja, Media o Alta
    @IsOptional()
    @IsString({message: 'La gravedad debe ser un texto'})
    @IsNotEmpty({ message: 'La gravedad no puede estar vacia'})
    @MaxLength(20,{ message: 'La gravedad no puede superar los 20 caracteres',})
    @IsIn(['Baja', 'Media', 'Alta'], {
    message: 'La gravedad debe ser Baja, Media o Alta'})
    severity?: string;



    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
    isActive?: boolean;

    // Validar ID de ruta opcional como entero mayor a cero
    @IsOptional()
    @IsInt({ message: 'El ID de la ruta debe ser un número entero' })
    @Min(1, { message: 'El ID de la ruta debe ser mayor a cero' })
    routeId?: number;

    // Validar ID de parada opcional como entero mayor a cero o nulo
    @IsOptional()
    @IsInt({ message: 'El ID de la parada debe ser un número entero' })
    @Min(1, { message: 'El ID de la parada debe ser mayor a cero' })
    stopId?: number | null;
}
// Importar decoradores de validación de class-validator
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsInt, Min, MaxLength, IsNumber } from "class-validator";

// Definir DTO para validar los datos opcionales al actualizar una parada
export class UpdateStopDto{
    // Validar nombre opcional como texto no vacío de hasta 100 caracteres
    @IsOptional()
    @IsString({message: 'El nombre debe ser un texto'})
    @IsNotEmpty({message: 'El nombre no puede estar vacio'})
    @MaxLength(100, {message: 'El nombre no tiene que superar los 100 caracteres'})
    name?: string;

    // Validar dirección opcional como texto no vacío de hasta 200 caracteres
    @IsOptional()
    @IsString({message: 'La direccion debe ser un texto'})
    @IsNotEmpty({message: 'La direccion no puede estar vacia'})
    @MaxLength(200, {message: 'La direccion no puede superar los 200 caracteres'})
    address?: string;

    // Validar descripción opcional como texto
    @IsOptional()
    @IsString({ message: 'La descripcion debe ser un texto'})
    description?: string;

    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser verdadero o falso'})
    isActive?: boolean;

    // Validar ID de ruta opcional como entero mayor a cero
    @IsOptional()
    @IsInt({message: 'El ID de la ruta debe ser un numero'})
    @Min(1, {message: 'El ID de la ruta tiene que ser mayor a cero'})
    routeId?: number;

    // Validar secuencia opcional como entero mayor a cero
    @IsOptional()
    @IsInt({message: 'La secuencia debe ser un numero entero'})
    @Min(1, {message: 'La secuencia debe ser mayor a cero'})
    sequence?: number;

    // Validar latitud opcional como número
    @IsOptional()
    @IsNumber()
    latitude?: number;

    // Validar longitud opcional como número
    @IsOptional()
    @IsNumber()
    longitude?: number;
}
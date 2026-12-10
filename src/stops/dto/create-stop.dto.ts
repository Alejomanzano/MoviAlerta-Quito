// Importar decoradores de validación de class-validator
import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsInt, Min, MaxLength, isNumber, IsNumber } from "class-validator";

// Definir DTO para validar los datos al crear una parada
export class CreateStopDto{
    // Validar que el nombre sea un texto obligatorio de hasta 100 caracteres
    @IsString({ message: 'El nombre debe ser de un texto'})
    @IsNotEmpty({ message: 'El nombre de la parada es obligatorio'})
    @MaxLength(100, { message: 'El nombre no puede superar los 100 caracteres'})
    name!: string;

    // Validar que la dirección sea un texto obligatorio de hasta 200 caracteres
    @IsString({message: 'la direccion debe ser un texto'})
    @IsNotEmpty({ message: 'la direccion es obligatorio'})
    @MaxLength(200, {message: 'la direccion no puede superar los 200 caracteres'})
    address!: string;

    // Validar descripción opcional como texto
    @IsOptional()
    @IsString({ message: 'La descripcion debe ser un texto'})
    description?: string;

    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser un verdadero o falso'})
    isActive?:boolean;

    // Validar latitud opcional como número
    @IsOptional()
    @IsNumber()
    latitude?: number;

    // Validar longitud opcional como número
    @IsOptional()
    @IsNumber()
    longitude?: number;

    // Validar ID de ruta obligatorio como entero mayor a cero
    @IsInt({message: 'El ID de la tura debe ser un numero entero'})
    @Min(1,{ message: 'El ID de la ruta debe ser mayor a cero'})
    routeId!: number;

    // Validar posición de secuencia obligatoria como entero mayor a cero
    @IsInt({ message: 'La secuencia debe ser un numero entero'})
    @Min(1,{ message: 'La secuencia debe ser mayor a cero'})
    sequence!: number;
}
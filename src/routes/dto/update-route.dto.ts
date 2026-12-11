// Importar decoradores de validación de class-validator
import {
    IsString,
    IsOptional,
    IsBoolean,
    MaxLength,
    IsNotEmpty,
} from 'class-validator';

// Definir DTO para validar los datos opcionales al actualizar una ruta
export class UpdateRouteDto {
    // Validar código opcional como texto no vacío de hasta 20 caracteres
    @IsOptional()
    @IsString({ message: 'El código debe ser un texto' })
    @IsNotEmpty({ message: 'El código no puede estar vacío' })
    @MaxLength(20, { message: 'El código no puede superar los 20 caracteres' })
    code?: string;

    // Validar nombre opcional como texto no vacío de hasta 150 caracteres
    @IsOptional()
    @IsString({ message: 'El nombre debe ser un texto' })
    @IsNotEmpty({ message: 'El nombre no puede estar vacío' })
    @MaxLength(150, { message: 'El nombre no puede superar los 150 caracteres' })
    name?: string;

    // Validar descripción opcional como texto
    @IsOptional()
    @IsString({ message: 'La descripción debe ser un texto' })
    description?: string;

    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
    isActive?: boolean;
}
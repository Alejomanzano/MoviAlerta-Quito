// Importar decoradores de validación de class-validator
import { IsString, IsNotEmpty, IsOptional, MaxLength, IsBoolean } from "class-validator";

// Definir DTO para validar los datos al crear una ruta
export class CreateRouteDto{
    // Validar que el código sea un texto obligatorio de hasta 20 caracteres
    @IsString({ message: 'El codigo debe ser un texto'})
    @IsNotEmpty({message: 'El codigo de la ruta es obligatorio'})
    @MaxLength(20, { message: 'El codigo no puede superar los 20 caracteres '})
    code!: string;

    // Validar que el nombre sea un texto obligatorio de hasta 150 caracteres
    @IsString({ message: 'El nombre debe ser un texto'})
    @IsNotEmpty({ message: 'El nombre de la ruta es obligatorio'})
    @MaxLength(150,{ message: 'El nombre no puede superar los 150 caracteres'})
    name!: string;

    // Validar descripción opcional como texto
    @IsOptional()
    @IsString({message: 'La descripcion debe ser un texto'})
    description?: string;

    // Validar estado activo opcional como booleano
    @IsOptional()
    @IsBoolean({ message: 'El estado debe ser verdadero o falso'})
    isActive?: boolean;

    
}
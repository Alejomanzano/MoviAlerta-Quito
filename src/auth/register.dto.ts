// Importar decoradores de validación de cadenas, correos y longitudes de class-validator
import {IsEmail,IsNotEmpty,IsString,MaxLength,MinLength,} from 'class-validator';

// Definir DTO para validar los datos requeridos al registrar un nuevo usuario
export class RegisterDto {
    // Validar que el nombre sea texto obligatorio de hasta 100 caracteres
    @IsString()
    @IsNotEmpty({ message: 'El nombre es obligatorio' })
    @MaxLength(100)
    name: string = '';

    // Validar que el apellido sea texto obligatorio de hasta 100 caracteres
    @IsString()
    @IsNotEmpty({ message: 'El apellido es obligatorio' })
    @MaxLength(100)
    lastname: string = '';

    // Validar que el correo tenga formato válido, sea obligatorio y no supere 150 caracteres
    @IsEmail({}, { message: 'El correo no es válido' })
    @IsNotEmpty({ message: 'El correo es obligatorio' })
    @MaxLength(150)
    email: string = '';

    // Validar que la contraseña sea texto de al menos 6 caracteres
    @IsString()
    @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
    password: string = '';
}
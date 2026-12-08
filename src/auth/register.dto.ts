
import {IsEmail,IsNotEmpty,IsString,MaxLength,MinLength,} from 'class-validator';

export class RegisterDto {
    @IsString()
    @IsNotEmpty({ message: 'El nombre es obligatorio' })
    @MaxLength(100)
    name: string = '';

    @IsString()
    @IsNotEmpty({ message: 'El apellido es obligatorio' })
    @MaxLength(100)
    lastname: string = '';

    @IsEmail({}, { message: 'El correo no es válido' })
    @IsNotEmpty({ message: 'El correo es obligatorio' })
    @MaxLength(150)
    email: string = '';

    @IsString()
    @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
    password: string = '';
}

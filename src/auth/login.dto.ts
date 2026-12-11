// Importar decoradores de validación de cadenas y correos de class-validator
import { IsEmail, IsNotEmpty, IsString } from "class-validator";

// Definir DTO para validar las credenciales requeridas al iniciar sesión
export class LoginDto{
    // Validar que el correo tenga formato válido y no esté vacío
    @IsEmail({}, {message : 'El Correo no es valido'})
    @IsNotEmpty({message : 'El Correo es Obligatorio'})
    email : string = '';

    // Validar que la contraseña sea texto y no esté vacía
    @IsString({message: 'La contrasenia debe ser texto'})
    @IsNotEmpty({message: 'La contrasenia es Obligatoria'})
    password: string = '';
}
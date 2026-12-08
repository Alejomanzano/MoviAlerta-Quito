import { Body, Controller, Post } from '@nestjs/common';
import {AuthService} from './auth.service.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';

@Controller('auth')
export class AuthController {

    constructor(private readonly authService: AuthService){}
    
    @Post('login')
    login(@Body() body: LoginDto){
        return this.authService.login(body);
    }

    @Post('register')
    register(@Body() body: RegisterDto){
        return this.authService.register(body)
    }
}

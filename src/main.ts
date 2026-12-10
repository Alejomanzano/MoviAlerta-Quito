// Importar fábrica principal de aplicaciones NestJS
import { NestFactory } from '@nestjs/core';
// Importar módulo raíz de la aplicación
import { AppModule } from './app.module.js';
// Importar utilidad para construir rutas de archivos
import { join } from 'node:path';
// Importar tipo de aplicación Express para NestJS
import { NestExpressApplication } from '@nestjs/platform-express';
// Importar pipe global de validación de datos
import { ValidationPipe } from '@nestjs/common';

// Iniciar y configurar el servidor de la aplicación
async function bootstrap() {
  // Crear la instancia de la aplicación con soporte Express
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Configurar validación global para limpiar y transformar datos entrantes
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);

  // Servir archivos estáticos desde la carpeta public
  app.useStaticAssets(join(process.cwd(), 'public'));

  // Habilitar CORS para permitir peticiones desde otros orígenes
  app.enableCors();

  // Obtener el puerto desde variables de entorno o usar 3000 por defecto
  const port = process.env.PORT ?? 3000;

  // Escuchar peticiones en todas las interfaces de red
  await app.listen(port, '0.0.0.0');

}

// Ejecutar la función de arranque
bootstrap();
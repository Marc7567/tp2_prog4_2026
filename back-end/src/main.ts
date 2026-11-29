import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';

async function bootstrap() {
  // crea la aplicacion de NestJS utilizando el modulo principal.
  const app = await NestFactory.create(AppModule);

  // permite leer las cookies que llegan en las solicitudes HTTP.
  app.use(cookieParser());

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // se comunique con el backend desde el origen, 
  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:4300',
    credentials: true,
  });

  // nicia el servidor en el puerto configurado, que por defecto es el 3200.
  await app.listen(process.env.PORT ?? 3200);
}

bootstrap();


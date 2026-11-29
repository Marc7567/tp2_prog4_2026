import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

@Injectable()
export class LogsMiddleware implements NestMiddleware {
    private readonly logger = new Logger('HTTP');

    use(req: Request, res: Response, next: NextFunction) {
        const inicio = Date.now();

        // registra el metodo HTTP (get, post, put, delete) y la url 
        // los muestra por consola
        this.logger.log(`${req.method} ${req.originalUrl.split('?')[0]}`);

        // obtenemos el codigo de estado de la peticion
        // y el tiempo que tardo en ejecutarse
        res.once('finish', () => {
            const duracion = Date.now() - inicio;

            this.logger.log(`${res.statusCode} (${duracion} ms)`);
        });

        // la peticion continua
        next();
    }
}

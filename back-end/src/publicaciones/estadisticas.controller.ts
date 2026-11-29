import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import type { Request } from 'express';
import { EstadisticasService } from './estadisticas.service.js';
import { ActividadService } from '../usuarios/actividad.service.js';
import { AuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';

// interfface que define los datos del usuario autenticado que Autt.guard agrega a la peticion.
interface RequestAutenticada extends Request {
    user: {
        sub: string;
        email: string;
        nombre: string;
        rol: string;
    };
}

@Controller('publicaciones/estadisticas')
// Exige usuario autenticado 
// y comprueba que el usuario tenga el rol requerido.
@UseGuards(AuthGuard, RolesGuard)
@Roles('administrador')
export class EstadisticasController {
    constructor(
        // Servicio con las estadisticas de publicaciones y comentarios.
        private readonly estadisticasService: EstadisticasService,
        // Servicio con los eventos de inicio de sesion, me gusta y visitas.
        private readonly actividadService: ActividadService
    ) {}

    // GET: Devuelve la cantidad de publicaciones creadas por cada usuario.
    @Get('publicaciones-usuario')
    publicacionesPorUsuario(
        @Query('desde') desde: string,
        @Query('hasta') hasta: string,
    ) {
        return this.estadisticasService.publicacionesPorUsuario(desde, hasta);
    }

    // GET: Devuelve la cantidad de comentarios agrupados por dia.
    @Get('comentarios')
    comentariosPorDia(
        @Query('desde') desde: string,
        @Query('hasta') hasta: string
    ) {
        return this.estadisticasService.comentariosPorDia(desde, hasta);
    }

    // GET: Devuelve cuantos comentarios recibio cada publicacion.
    @Get('comentarios-publicacion')
    comentariosPorPublicacion(
        @Query('desde') desde: string,
        @Query('hasta') hasta: string
    ) {
        return this.estadisticasService.comentariosPorPublicacion(desde, hasta);
    }

    // GET: Cuenta los inicios de sesion de cada usuario dentro del periodo elegido.
    @Get('actividad/ingresos-usuario')
    ingresosPorUsuario(
        @Query('desde') desde: string,
        @Query('hasta') hasta: string
    ) {
        return this.actividadService.ingresosPorUsuario(desde, hasta);
    }

    // GET: Cuenta los me gusta que dio el administrador autenticado por dia.
    @Get('actividad/me-gusta-por-dia')
    meGustaPorDia(
        @Req() req: RequestAutenticada,
        @Query('desde') desde: string,
        @Query('hasta') hasta: string,
    ) {
        // El identificador se obtiene del token validado, no de la URL.
        return this.actividadService.meGustaPorDia(
            req.user.sub, desde, hasta
        );
    }

    // GET: Cuenta las visitas que recibio el perfil del administrador autenticado.
    @Get('actividad/visitas-perfil')
    visitasPerfil(
        @Req() req: RequestAutenticada,
        @Query('desde') desde: string,
        @Query('hasta') hasta: string
    ) {
        // Asi cada usuario consulta las visitas a su propio perfil.
        return this.actividadService.visitasPerfil(
            req.user.sub, desde, hasta
        );
    }
}

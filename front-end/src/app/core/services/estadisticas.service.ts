import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment.js';

// Datos del grafico de publicaciones por usuario.
export interface PublicacionesPorUsuario {
    usuarioId: string;
    nombre: string;
    apellido: string;
    username: string;
    cantidad: number;
}

// Cantidad de comentarios agrupados por dia.
export interface ComentariosPorDia {
    fecha: string;
    cantidad: number;
}

// Cantidad de comentarios agrupados por publicacion.
export interface ComentariosPorPublicacion {
    publicacionId: string;
    titulo: string;
    cantidad: number;
}

// Cantidad de ingresos por usuario.
export interface IngresosPorUsuario {
    usuarioId: string;
    nombre: string;
    apellido: string;
    username: string;
    cantidad: number;
}

// Cantidad de me gusta por dia.
export interface MeGustaPorDia {
    fecha: string;
    cantidad: number;
}

// Total de visitas recibidas por el perfil.
export interface VisitasPerfil {
    cantidad: number;
    porDia: VisitasPorDia[];
}

export interface VisitasPorDia {
    fecha: string;
    cantidad: number;
}

@Injectable({
    providedIn: 'root',
})
export class EstadisticasService {
    private http = inject(HttpClient);
    private url = environment.apiUrl + '/publicaciones/estadisticas';

    // Construye los parametros de fecha compartidos por las consultas.
    private crearParametros(desde: string, hasta: string): HttpParams {
        return new HttpParams()
            .set('desde', desde)
            .set('hasta', hasta);
    }

    // Estadisticas existentes: publicaciones por usuario.
    publicacionesPorUsuario(desde: string, hasta: string) {
        return this.http.get<PublicacionesPorUsuario[]>(
            `${this.url}/publicaciones-usuario`,
            { params: this.crearParametros(desde, hasta) }
        );
    }

    // Estadisticas existentes: comentarios por dia.
    comentariosPorDia(desde: string, hasta: string) {
        return this.http.get<ComentariosPorDia[]>(
            `${this.url}/comentarios`,
            { params: this.crearParametros(desde, hasta) }
        );
    }

    // Estadisticas existentes: comentarios por publicacion.
    comentariosPorPublicacion(desde: string, hasta: string) {
        return this.http.get<ComentariosPorPublicacion[]>(
            `${this.url}/comentarios-publicacion`,
            { params: this.crearParametros(desde, hasta) }
        );
    }

    // Nueva estadistica: ingresos agrupados por usuario.
    ingresosPorUsuario(desde: string, hasta: string) {
        return this.http.get<IngresosPorUsuario[]>(
            `${this.url}/actividad/ingresos-usuario`,
            { params: this.crearParametros(desde, hasta) }
        );
    }

    // Nueva estadistica: me gusta diarios del usuario autenticado.
    meGustaPorDia(desde: string, hasta: string) {
        return this.http.get<MeGustaPorDia[]>(
            `${this.url}/actividad/me-gusta-por-dia`,
            { params: this.crearParametros(desde, hasta) }
        );
    }

    // Nueva estadistica: visitas recibidas por el perfil autenticado.
    visitasPerfil(desde: string, hasta: string) {
        return this.http.get<VisitasPerfil>(
            `${this.url}/actividad/visitas-perfil`,
            { params: this.crearParametros(desde, hasta) }
        );
    }
}
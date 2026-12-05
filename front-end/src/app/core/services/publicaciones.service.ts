import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment.js';
import { Publicacion, RespuestaPublicaciones, RespuestaPublicacionesCompartidas} from '../models/publicacion.interface.js';

@Injectable({
    providedIn: 'root',
})   
export class PublicacionesService {
    private http = inject(HttpClient);
    private url = environment.apiUrl + '/publicaciones';

    listar(
        orden = 'fecha',
        offset = 0,
        limit = 5,
        usuarioId?: string,
    ) {
        let params = new HttpParams()
            .set('orden', orden)
            .set('offset', offset)
            .set('limit', limit);

        if (usuarioId) {
            params = params.set('usuarioId', usuarioId);
        }

        return this.http.get<RespuestaPublicaciones>(this.url, { params });
    }

    obtenerPorId(id: string) {
        return this.http.get<Publicacion>(`${this.url}/${id}`);
    }

    crear(datos: FormData) {
        return this.http.post<Publicacion>(this.url, datos);
    }

    // eliminar publicacion
    eliminar(id: string) {
        return this.http.delete<{ mensaje: string }>(`${this.url}/${id}`);
    }

    // dar me gustas
    darMeGusta(id: string) {
        return this.http.post<{
            publicacionId: string;
            cantidadMeGusta: number;
            meGustaUsuario: boolean;
        }>(`${this.url}/${id}/me-gusta`, {});
    }

    // eliminar me gustas
    quitarMeGusta(id: string) {
        return this.http.delete<{
            publicacionId: string;
            cantidadMeGusta: number;
            meGustaUsuario: boolean;
        }>(`${this.url}/${id}/me-gusta`);
    }

    // Guarda una publicacion para el usuario autenticado.
    guardar(id: string) {
        return this.http.post<{ mensaje: string }>(
            `${this.url}/${id}/guardados`,
            {}
        );
    }

    // Quita una publicacion de los guardados del usuario autenticado.
    quitarGuardado(id: string) {
        return this.http.post<{ mensaje: string }>(
            `${this.url}/${id}/quitar-guardado`,
            {}
        );
    }

    // Obtiene las publicaciones guardadas por el usuario autenticado.
    listarGuardadas() {
        return this.http.get<{
            items: Publicacion[];
            total: number;
        }>(`${this.url}/guardados`);
    }

    // Comparte una publicacion con el destinatario seleccionado.
    compartir(id: string, destinatarioId: string) {
        return this.http.post<{
            mensaje: string;
            compartido: boolean;
            compartirId: string;
            publicacionId: string;
            destinatarioId: string;
        }>(`${this.url}/${id}/compartir`, { destinatarioId });
    }

    // Obtiene las publicaciones que compartieron con el usuario autenticado.
    listarCompartidas() {
        return this.http.get<RespuestaPublicacionesCompartidas>(`${this.url}/compartidos`);
    }
}
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment.js';

// Datos que el backend permite mostrar en un perfil publico.
export interface PerfilPublico {
    id: string;
    nombre: string;
    apellido: string;
    username: string;
    descripcion: string;
    imagenPerfil: string;
    rol: 'usuario' | 'administrador';
    createdAt: string;
}

@Injectable({providedIn: 'root'})
export class PerfilPublicoService {
    private http = inject(HttpClient);
    private url = environment.apiUrl + '/usuarios';

    // Obtiene los datos publicos de un usuario por su identificador.
    obtenerPorId(id: string) {
        return this.http.get<PerfilPublico>(`${this.url}/${id}/perfil-publico`);
    }
}
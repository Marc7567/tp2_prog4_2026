import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service.js';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import { Usuario } from '../../core/models/usuario.interface.js';
import { Router } from '@angular/router';
import { Comentarios } from '../comentarios/comentarios.js';
import { NombreCompletoPipe } from '../../shared/pipes/nombre-completo.pipe.js';
import { InicialesPipe } from '../../shared/pipes/iniciales.pipe.js';
import { TiempoTranscurridoPipe } from '../../shared/pipes/tiempo-transcurrido.pipe.js';
import { ConfirmarAccionDirective } from '../../shared/directives/confirmar-accion.directive.js';

@Component({
    selector: 'app-publicacion-detail',
    standalone: true,
    imports: [
        Comentarios,
        NombreCompletoPipe,
        InicialesPipe,
        TiempoTranscurridoPipe,
        ConfirmarAccionDirective
    ],
    templateUrl: './publicacion-detail.html',
    styleUrl: './publicacion-detail.css'
})

export class PublicacionDetail {
    private authService = inject(AuthService);
    private router = inject(Router);

    @Input({ required: true }) publicacion!: Publicacion;
    @Input() accionEnCurso = false;
    @Input() mostrarComentarios = true;
    @Output() meGusta = new EventEmitter<Publicacion>();
    @Output() eliminar = new EventEmitter<Publicacion>();

    // Comprueba si el usuario actual puede eliminar esta publicacion.
    puedeEliminar(): boolean {
        const usuario = this.authService.currentUser() as
            (Usuario & { _id?: string }) | null;

        // comprobamos que exista usuario
        if (!usuario) return false;

        const idUsuario = usuario.id || usuario._id;
        const idAutor = this.publicacion.autor?._id;

        return usuario.rol === 'administrador' || idUsuario === idAutor;
    }

    // Devuelve la inicial del autor cuando no tiene foto de perfil.
    inicialAutor(): string {
        return this.publicacion.autor?.nombre?.charAt(0) || '?';
    }

    // Abre el detalle de la publicacion al hacer clic en la tarjeta.
    abrirPublicacion(): void {
        void this.router.navigate(['/publicacion', this.publicacion._id]);
    }

    // Abre el perfil publico del autor sin abrir el detalle de la publicacion.
    abrirPerfilAutor(event: Event): void {
        event.stopPropagation();

        const idAutor = this.publicacion.autor?._id;

        if (!idAutor) return;

        void this.router.navigate(['/perfil-publico', idAutor]);
    }
}
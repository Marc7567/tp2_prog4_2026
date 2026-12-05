import { Component, ChangeDetectorRef, EventEmitter, Input, Output, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service.js';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import { Usuario } from '../../core/models/usuario.interface.js';
import { Router } from '@angular/router';
import { Comentarios } from '../comentarios/comentarios.js';
import { NombreCompletoPipe } from '../../shared/pipes/nombre-completo.pipe.js';
import { InicialesPipe } from '../../shared/pipes/iniciales.pipe.js';
import { TiempoTranscurridoPipe } from '../../shared/pipes/tiempo-transcurrido.pipe.js';
import { ConfirmarAccionDirective } from '../../shared/directives/confirmar-accion.directive.js';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';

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
    private publicacionesService = inject(PublicacionesService);
    private cdr = inject(ChangeDetectorRef);

    @Input({ required: true }) publicacion!: Publicacion;
    @Input() accionEnCurso = false;
    @Input() mostrarComentarios = true;
    @Output() meGusta = new EventEmitter<Publicacion>();
    @Output() eliminar = new EventEmitter<Publicacion>();
    
    // Indica si se esta guardando o quitando una publicacion.
    guardando = false;

    @Output() guardadoCambiado = new EventEmitter<{
        publicacion: Publicacion;
        guardada: boolean;
    }>();

    errorGuardado = '';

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

    // Guarda o quita la publicacion de la lista personal.
    alternarGuardado(): void {
        if (this.guardando) {
            return;
        }

        this.guardando = true;
        this.errorGuardado = '';
        this.cdr.markForCheck();

        const estabaGuardada = this.publicacion.guardadaUsuario === true;

        const peticion = estabaGuardada
            ? this.publicacionesService.quitarGuardado(this.publicacion._id)
            : this.publicacionesService.guardar(this.publicacion._id);

        peticion.subscribe({
            next: () => {
                const guardada = !estabaGuardada;

                this.publicacion.guardadaUsuario = guardada;

                this.guardadoCambiado.emit({
                    publicacion: this.publicacion,
                    guardada
                });

                this.guardando = false;
                this.cdr.markForCheck();
            },
            error: () => {
                this.errorGuardado = 'No se pudo actualizar la publicacion guardada.';

                this.guardando = false;
                this.cdr.markForCheck();
            }
        });
    }
}
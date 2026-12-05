import { Component, ChangeDetectorRef, EventEmitter, Input, Output, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service.js';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import type { UsuarioDestinatario } from '../../core/models/publicacion.interface.js';
import { Usuario } from '../../core/models/usuario.interface.js';
import { Router } from '@angular/router';
import { Comentarios } from '../comentarios/comentarios.js';
import { NombreCompletoPipe } from '../../shared/pipes/nombre-completo.pipe.js';
import { InicialesPipe } from '../../shared/pipes/iniciales.pipe.js';
import { TiempoTranscurridoPipe } from '../../shared/pipes/tiempo-transcurrido.pipe.js';
import { ConfirmarAccionDirective } from '../../shared/directives/confirmar-accion.directive.js';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';
import { FormsModule } from '@angular/forms';
import { UsuariosService } from '../../core/services/usuarios.service.js';

@Component({
    selector: 'app-publicacion-detail',
    standalone: true,
    imports: [
        Comentarios,
        NombreCompletoPipe,
        InicialesPipe,
        TiempoTranscurridoPipe,
        ConfirmarAccionDirective,
        FormsModule
    ],
    templateUrl: './publicacion-detail.html',
    styleUrl: './publicacion-detail.css'
})
export class PublicacionDetail {
    private authService = inject(AuthService);
    private router = inject(Router);
    private publicacionesService = inject(PublicacionesService);
    private usuariosService = inject(UsuariosService);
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

    // Estado del modal de compartir.
    mostrarModalCompartir = false;
    cargandoDestinatarios = false;
    compartiendo = false;
    mostrarModalExitoCompartir = false;
    
    // Control del modal de confirmacion de eliminacion.
    mostrarModalEliminar = false;

    destinatarios: UsuarioDestinatario[] = [];
    destinatarioSeleccionado = '';
    errorCompartir = '';
    mensajeCompartir = '';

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

    // Abre el modal y carga los destinatarios disponibles.
    abrirModalCompartir(): void {
        this.mostrarModalCompartir = true;
        this.cargandoDestinatarios = true;
        this.destinatarioSeleccionado = '';
        this.errorCompartir = '';
        this.mensajeCompartir = '';

        // Actualiza inmediatamente la vista para mostrar el modal y la carga.
        this.cdr.detectChanges();

        this.usuariosService.listarParaCompartir().subscribe({
            next: (usuarios) => {
                this.destinatarios = usuarios;
                this.cargandoDestinatarios = false;

                // Refleja los usuarios recibidos sin necesitar otro clic.
                this.cdr.detectChanges();
            },
            error: (error) => {
                console.error('Error al cargar destinatarios:', error);

                this.errorCompartir = 'No se pudieron cargar los usuarios disponibles.';
                this.cargandoDestinatarios = false;

                this.cdr.detectChanges();
            }
        });
    }

    // Cierra el modal sin realizar la operacion.
    cerrarModalCompartir(): void {
        if (this.compartiendo) return;

        this.mostrarModalCompartir = false;
        this.destinatarioSeleccionado = '';
        this.errorCompartir = '';
        this.cdr.markForCheck();
    }

    confirmarCompartir(): void {
        if (this.compartiendo || !this.destinatarioSeleccionado) {
            return;
        }

        this.compartiendo = true;
        this.errorCompartir = '';
        this.mensajeCompartir = '';
        this.cdr.detectChanges();

        this.publicacionesService.compartir(
            this.publicacion._id,
            this.destinatarioSeleccionado
        ).subscribe({
            next: () => {
                this.compartiendo = false;
                this.mostrarModalCompartir = false;
                this.mensajeCompartir = 'Publicacion compartida correctamente.';
                this.mostrarModalExitoCompartir = true;

                this.cdr.detectChanges();
            },
            error: (error) => {
                console.error('Error al compartir:', error);

                this.compartiendo = false;
                this.errorCompartir = error?.error?.message ?? 'No se pudo compartir la publicacion.';
                this.cdr.detectChanges();
            }
        });
    }
    
    // Cierra el modal de éxito después de compartir una publicación.
    cerrarModalExitoCompartir(): void {
        this.mostrarModalExitoCompartir = false;
        this.cdr.detectChanges();
    }

    // Abre el modal sin eliminar la publicacion.
    abrirModalEliminar(): void {
        this.mostrarModalEliminar = true;
    }

    // Cierra el modal sin realizar ninguna accion.
    cerrarModalEliminar(): void {
        if (this.accionEnCurso) {
            return;
        }

        this.mostrarModalEliminar = false;
    }

    // Solicita la eliminacion al componente padre.
    // El modal permanece abierto hasta que la operacion termine.
    confirmarEliminar(): void {
        if (this.accionEnCurso) {
            return;
        }

        this.eliminar.emit(this.publicacion);
    }
}
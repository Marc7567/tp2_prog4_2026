import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import type { PublicacionCompartida } from '../../core/models/publicacion.interface.js';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';
import { PublicacionDetail } from '../publicacion-detail/publicacion-detail.js';

@Component({
    selector: 'app-publicaciones-compartidas',
    standalone: true,
    imports: [CommonModule, PublicacionDetail],
    templateUrl: './publicaciones-compartidas.html',
    styleUrl: './publicaciones-compartidas.css'
})
export class PublicacionesCompartidas implements OnInit {
    private publicacionesService = inject(PublicacionesService);
    private router = inject(Router);

    // Permite actualizar la vista despues de las respuestas HTTP.
    private cdr = inject(ChangeDetectorRef);

    // Lista de publicaciones que otros usuarios compartieron con el usuario actual.
    publicacionesCompartidas: PublicacionCompartida[] = [];

    cargando = false;
    error = '';
    errorAccion = '';
    accionEnCurso = '';

    ngOnInit(): void {
        // Carga las publicaciones compartidas al entrar en la pagina.
        this.cargarCompartidas();
    }

    cargarCompartidas(): void {
        // Reinicia el estado antes de realizar la consulta.
        this.cargando = true;
        this.error = '';

        // Solicita al backend las publicaciones recibidas.
        this.publicacionesService.listarCompartidas().subscribe({
            next: (respuesta) => {
                // Guarda los resultados recibidos o una lista vacia si no hay elementos.
                this.publicacionesCompartidas = respuesta.items ?? [];
                this.cargando = false;

                // Notifica que hay cambios para actualizar la vista.
                this.cdr.markForCheck();
            },
            error: () => {
                this.error = 'No se pudieron cargar las publicaciones compartidas.';
                this.cargando = false;
                this.cdr.markForCheck();
            }
        });
    }

    alternarMeGusta(publicacion: Publicacion): void {
        // Evita ejecutar otra accion sobre la publicacion que se esta eliminando.
        if (this.accionEnCurso === publicacion._id) {
            return;
        }

        this.errorAccion = '';

        // Comprueba si el usuario ya habia dado Me gusta.
        const teniaMeGusta = publicacion.meGustaUsuario === true;

        // Si ya habia dado Me gusta, lo quita; de lo contrario, lo agrega.
        const peticion = teniaMeGusta
            ? this.publicacionesService.quitarMeGusta(publicacion._id)
            : this.publicacionesService.darMeGusta(publicacion._id);

        peticion.subscribe({
            next: (respuesta) => {
                // Actualiza solamente los elementos que corresponden
                // a la publicacion modificada.
                this.publicacionesCompartidas = this.publicacionesCompartidas.map(
                    compartida => {
                        if (compartida.publicacion._id !== publicacion._id) {
                            return compartida;
                        }

                        // Conserva los datos existentes y actualiza
                        // el estado y la cantidad de Me gusta.
                        return {
                            ...compartida,
                            publicacion: {
                                ...compartida.publicacion,
                                meGustaUsuario: respuesta.meGustaUsuario,
                                cantidadMeGusta: respuesta.cantidadMeGusta
                            }
                        };
                    }
                );

                this.cdr.markForCheck();
            },
            error: () => {
                this.errorAccion = 'No se pudo actualizar el Me gusta. Intenta nuevamente.';
                this.cdr.markForCheck();
            }
        });
    }

    eliminarPublicacion(publicacion: Publicacion): void {
        // Evita iniciar varias eliminaciones simultaneamente.
        if (this.accionEnCurso) {
            return;
        }

        this.errorAccion = '';

        // Guarda el ID para indicar que esta publicacion se esta eliminando.
        this.accionEnCurso = publicacion._id;
        this.cdr.markForCheck();

        // Solicita eliminar la publicacion.
        // El backend valida los permisos.
        this.publicacionesService.eliminar(publicacion._id).subscribe({
            next: () => {
                // Si la eliminacion fue exitosa, 
                // quita de la lista esa publicacion.
                this.publicacionesCompartidas =
                    this.publicacionesCompartidas.filter(
                        compartida => compartida.publicacion._id !== publicacion._id
                    );

                // Libera el estado de la accion.
                this.accionEnCurso = '';
                this.cdr.markForCheck();
            },
            error: (error) => {
                // Intenta mostrar el mensaje enviado por el backend.
                const detalle = error?.error?.message;

                this.errorAccion = Array.isArray(detalle)
                    ? detalle.join(', ')
                    : detalle ||
                    'No se pudo eliminar la publicacion. Verifica tus permisos e intenta nuevamente.';

                // Restablece el estado para permitir otro intento.
                this.accionEnCurso = '';
                this.cdr.markForCheck();
            }
        });
    }

    // Navega de regreso a la pagina principal.
    volverHome(): void {
        void this.router.navigate(['/home']);
    }
}

import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';
import { PublicacionDetail } from '../publicacion-detail/publicacion-detail.js';

@Component({
  selector: 'app-publicaciones-guardadas',
  standalone: true,
  imports: [PublicacionDetail],
  templateUrl: './publicaciones-guardadas.html',
  styleUrl: './publicaciones-guardadas.css'
})
export class PublicacionesGuardadas implements OnInit {
  private publicacionesService = inject(PublicacionesService);
  private router = inject(Router);

  publicaciones = signal<Publicacion[]>([]);
  cargando = signal(true);
  error = signal('');
  errorAccion = signal('');
  accionEnCurso = signal('');

  ngOnInit(): void {
    this.cargarGuardadas();
  }

  // Obtiene las publicaciones guardadas por el usuario actual.
  cargarGuardadas(): void {
    this.cargando.set(true);
    this.error.set('');

    this.publicacionesService.listarGuardadas().subscribe({
      next: respuesta => {
        this.publicaciones.set(
          respuesta.items.map(publicacion => ({
            ...publicacion,
            guardadaUsuario: true
          }))
        );

        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron cargar las publicaciones guardadas.');
        this.cargando.set(false);
      }
    });
  }

  // Quita de la lista una publicacion que se acaba de desguardar.
  actualizarGuardado(evento: {
    publicacion: Publicacion;
    guardada: boolean;
  }): void {
    if (!evento.guardada) {
      this.publicaciones.update(publicaciones =>
        publicaciones.filter(publicacion => publicacion._id !== evento.publicacion._id)
      );
    }
  }

  // Da o quita Me gusta y actualiza la publicacion en pantalla.
  alternarMeGusta(publicacion: Publicacion): void {
    this.errorAccion.set('');

    const teniaMeGusta = publicacion.meGustaUsuario === true;

    const peticion = teniaMeGusta
      ? this.publicacionesService.quitarMeGusta(publicacion._id)
      : this.publicacionesService.darMeGusta(publicacion._id);

    peticion.subscribe({
      next: () => {
        this.publicaciones.update(publicaciones =>
          publicaciones.map(item => {
            if (item._id !== publicacion._id) {
              return item;
            }

            return {
              ...item,
              meGustaUsuario: !teniaMeGusta,
              cantidadMeGusta: Math.max(
                0,
                (item.cantidadMeGusta ?? 0) + (teniaMeGusta ? -1 : 1)
              )
            };
          })
        );
      },
      error: () => {
        this.errorAccion.set('No se pudo actualizar el Me gusta. Intenta nuevamente.');
      }
    });
  }

  // Elimina la publicacion y actualiza la lista de guardados.
  eliminarPublicacion(publicacion: Publicacion): void {
    if (this.accionEnCurso()) {
      return;
    }

    this.errorAccion.set('');
    this.accionEnCurso.set(publicacion._id);

    this.publicacionesService.eliminar(publicacion._id).subscribe({
      next: () => {
        this.publicaciones.update(publicaciones =>
          publicaciones.filter(item => item._id !== publicacion._id)
        );

        this.accionEnCurso.set('');
      },
      error: (error) => {
        const detalle = error?.error?.message;

        this.errorAccion.set(
          Array.isArray(detalle)
            ? detalle.join(', ')
            : detalle ||
            'No se pudo eliminar la publicacion. Intenta nuevamente.'
        );

        // Libera el estado para permitir reintentar.
        // El modal permanece abierto.
        this.accionEnCurso.set('');
      }
    });
  }

  volverHome(): void {
    void this.router.navigate(['/home']);
  }
}

import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PerfilPublico, PerfilPublicoService } from '../../core/services/perfil-publico.service.js';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';
import { Publicacion } from '../../core/models/publicacion.interface.js';
import { PublicacionDetail } from '../publicacion-detail/publicacion-detail.js';
import { TiempoTranscurridoPipe } from '../../shared/pipes/tiempo-transcurrido.pipe.js';

@Component({
  selector: 'app-perfil-publico',
  standalone: true,
  imports: [PublicacionDetail, TiempoTranscurridoPipe],
  templateUrl: './perfil-publico.html',
  styleUrl: './perfil-publico.css'
})

export class PerfilPublicoComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private perfilService = inject(PerfilPublicoService);
  private publicacionesService = inject(PublicacionesService);

  perfil = signal<PerfilPublico | null>(null);
  publicaciones = signal<Publicacion[]>([]);
  cargando = signal(true);
  error = signal('');
  accionEnCurso = signal(false);

  constructor() {
    // Vuelve a cargar el contenido si el ID de la ruta cambia.
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');

      if (!id) {
        this.error.set('No se encontro el usuario.');
        this.cargando.set(false);
        return;
      }

      this.cargarPerfil(id);
    });
  }

  // Carga los datos del perfil y sus tres publicaciones mas recientes.
  private cargarPerfil(id: string): void {
    this.cargando.set(true);
    this.error.set('');

    // que hace?
    forkJoin({
      perfil: this.perfilService.obtenerPorId(id),
      publicaciones: this.publicacionesService.listar('fecha', 0, 3, id),
    }).subscribe({
      next: respuesta => {
          this.perfil.set(respuesta.perfil);
          this.publicaciones.set(respuesta.publicaciones.items);
          this.cargando.set(false);
          this.accionEnCurso.set(false);
        },
      error: error => {
        this.perfil.set(null);
        this.publicaciones.set([]);

        if (error.status === 404) {
          this.error.set('Este perfil no existe o ya no esta disponible.');
        } else {
          this.error.set('No se pudo cargar el perfil. Intenta nuevamente.');
        }

        this.cargando.set(false);
        this.accionEnCurso.set(false);
      },
    });
  }

  // Alterna el me gusta y actualiza la publicacion en pantalla.
  cambiarMeGusta(publicacion: Publicacion): void {
    if (this.accionEnCurso()) return;

    this.accionEnCurso.set(true);

    const peticion = publicacion.meGustaUsuario
      ? this.publicacionesService.quitarMeGusta(publicacion._id)
      : this.publicacionesService.darMeGusta(publicacion._id);

    peticion.subscribe({
      next: resultado => {
        this.publicaciones.update(lista =>
          lista.map(item =>
            item._id === publicacion._id
              ? {
                ...item,
                cantidadMeGusta: resultado.cantidadMeGusta,
                meGustaUsuario: resultado.meGustaUsuario
              } : item
          )
        );
        this.accionEnCurso.set(false);
      },
      error: () => {
        this.error.set('No se pudo actualizar el me gusta.');
        this.accionEnCurso.set(false);
      }
    });
  }

  // Solicita la eliminacion; el componente de publicacion ya pide confirmacion.
  eliminarPublicacion(publicacion: Publicacion): void {
    if (this.accionEnCurso()) return;

    this.accionEnCurso.set(true);

    this.publicacionesService.eliminar(publicacion._id).subscribe({
      next: () => {
        const idPerfil = this.perfil()?.id;

        if (idPerfil) {
          this.cargarPerfil(idPerfil);
        } else {
          this.accionEnCurso.set(false);
        }
      },
      error: () => {
        this.error.set('No se pudo eliminar la publicacion.');
        this.accionEnCurso.set(false);
      }
    });
  }

  // Regresa a la pagina principal.
  volverAlInicio(): void {
    void this.router.navigate(['/home']);
  }
}

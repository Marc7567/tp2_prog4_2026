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

  // Quita de la pantalla una publicacion que se acaba de desguardar.
  actualizarGuardado(evento: { publicacion: Publicacion; guardada: boolean }): void {
    if (!evento.guardada) {
      this.publicaciones.update(publicaciones =>
        publicaciones.filter(publicacion => publicacion._id !== evento.publicacion._id)
      );
    }
  }

  volverHome(): void {
    void this.router.navigate(['/home']);
  }
}

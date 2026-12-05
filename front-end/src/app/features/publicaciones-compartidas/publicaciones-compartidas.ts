import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { PublicacionesService } from '../../core/services/publicaciones.service.js';
import type { PublicacionCompartida} from '../../core/models/publicacion.interface.js';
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
    private cdr = inject(ChangeDetectorRef);

    publicacionesCompartidas: PublicacionCompartida[] = [];

    cargando = false;
    error = '';

    ngOnInit(): void {
        this.cargarCompartidas();
    }

    cargarCompartidas(): void {
        this.cargando = true;
        this.error = '';

        this.publicacionesService.listarCompartidas().subscribe({
            next: (respuesta) => {
                this.publicacionesCompartidas = respuesta.items ?? [];
                this.cargando = false;
                this.cdr.markForCheck();
            },
            error: () => {
                this.error = 'No se pudieron cargar las publicaciones compartidas.';
                this.cargando = false;
                this.cdr.markForCheck();
            }
        });
    }

    volverHome(): void {
        void this.router.navigate(['/home']);
    }
}
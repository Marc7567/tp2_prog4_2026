import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, Subscription } from 'rxjs';
import { EstadisticasService, IngresosPorUsuario, MeGustaPorDia } from '../../../core/services/estadisticas.service.js';

@Component({
  selector: 'app-estadisticas-dia',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './estadisticas-dia.html',
  styleUrl: './estadisticas-dia.css'
})
export class EstadisticasDia implements OnInit, OnDestroy {
  private readonly estadisticasService = inject(EstadisticasService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  fecha = '';
  fechaConsultada = '';

  ingresos: IngresosPorUsuario[] = [];
  meGustaDiarios: MeGustaPorDia[] = [];
  totalVisitas = 0;

  cargando = false;
  consultado = false;
  error = '';
  errorFecha = '';

  private consultaActual: Subscription | null = null;

  ngOnInit(): void {
    this.fecha = this.fechaLocal(new Date());

    // La carga inicial muestra las estadisticas del dia actual.
    this.cargarEstadisticas();
  }

  ngOnDestroy(): void {
    this.consultaActual?.unsubscribe();
  }

  volverEstadisticas(): void {
    this.router.navigate(['/dashboard/estadisticas']);
  }

  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  private fechaValida(fecha: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      return false;
    }

    const [anio, mes, dia] = fecha.split('-').map(Number);
    const valor = new Date(anio, mes - 1, dia);

    return valor.getFullYear() === anio
      && valor.getMonth() === mes - 1
      && valor.getDate() === dia
      && anio > 0;
  }

  private validarFecha(): boolean {
    this.errorFecha = '';

    if (!this.fecha) {
      this.errorFecha = 'Selecciona el dia que queres consultar.';
    } else if (!this.fechaValida(this.fecha)) {
      this.errorFecha = 'La fecha seleccionada no es valida.';
    } else if (this.fecha > this.fechaMaxima) {
      this.errorFecha = 'No podes seleccionar una fecha futura.';
    }

    return this.errorFecha === '';
  }

  cargarEstadisticas(): void {
    // Cancelamos una consulta anterior, si existe.
    this.consultaActual?.unsubscribe();
    this.consultaActual = null;

    this.error = '';
    this.consultado = false;

    // Validamos la fecha antes de consultar el backend.
    if (!this.validarFecha()) {
      this.cdr.detectChanges();
      return;
    }

    // Guardamos la fecha exacta que se esta consultando.
    const fechaConsultada = this.fecha;

    this.cargando = true;
    this.cdr.detectChanges();

    this.consultaActual = forkJoin({
      ingresos: this.estadisticasService.ingresosPorUsuario(
        fechaConsultada,
        fechaConsultada
      ),
      meGusta: this.estadisticasService.meGustaPorDia(
        fechaConsultada,
        fechaConsultada
      ),
      visitas: this.estadisticasService.visitasPerfil(
        fechaConsultada,
        fechaConsultada
      )
    }).subscribe({
      next: datos => {
        this.ingresos = datos.ingresos;
        this.meGustaDiarios = this.completarDia(
          datos.meGusta,
          fechaConsultada
        );
        this.totalVisitas = datos.visitas.cantidad;

        this.fechaConsultada = fechaConsultada;
        this.consultado = true;
        this.cargando = false;

        this.cdr.detectChanges();
      },
      error: error => {
        console.error(
          'Error al cargar las estadisticas por dia:',
          error
        );

        this.error = 'No se pudieron cargar las estadisticas.';
        this.cargando = false;
        this.consultado = false;

        this.cdr.detectChanges();
      }
    });
  }

  private completarDia(
    datos: MeGustaPorDia[],
    fecha: string
  ): MeGustaPorDia[] {
    const registro = datos.find(dato => dato.fecha === fecha);

    return [{
      fecha,
      cantidad: registro?.cantidad ?? 0
    }];
  }

  nombreUsuario(usuario: IngresosPorUsuario): string {
    const nombre = `${usuario.nombre} ${usuario.apellido}`.trim();

    return nombre || usuario.username;
  }

  get maxIngresos(): number {
    return Math.max(
      1,
      ...this.ingresos.map(usuario => usuario.cantidad)
    );
  }

  get maxMeGusta(): number {
    return Math.max(
      1,
      ...this.meGustaDiarios.map(dato => dato.cantidad)
    );
  }

  get totalIngresos(): number {
    return this.ingresos.reduce(
      (total, usuario) => total + usuario.cantidad,
      0
    );
  }

  get totalMeGusta(): number {
    return this.meGustaDiarios.reduce(
      (total, dato) => total + dato.cantidad,
      0
    );
  }

  anchoBarraIngresos(cantidad: number): number {
    return (cantidad / this.maxIngresos) * 100;
  }

  alturaBarraMeGusta(cantidad: number): number {
    return (cantidad / this.maxMeGusta) * 100;
  }

  fechaCorta(fecha: string): string {
    const [, mes, dia] = fecha.split('-');

    return `${dia}/${mes}`;
  }

  get fechaMaxima(): string {
    return this.fechaLocal(new Date());
  }

  reintentar(): void {
    this.cargarEstadisticas();
  }
}

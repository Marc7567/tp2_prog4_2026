import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { delay, forkJoin, Subscription } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { EstadisticasService, IngresosPorUsuario, MeGustaPorDia, VisitasPorDia } from '../../../core/services/estadisticas.service.js';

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

  desde = '';
  hasta = '';

  fechaDesdeConsultada = '';
  fechaHastaConsultada = '';

  ingresos: IngresosPorUsuario[] = [];
  meGustaDiarios: MeGustaPorDia[] = [];
  visitasDiarias: VisitasPorDia[] = [];

  totalVisitas = 0;

  cargando = false;
  consultado = false;
  error = '';
  errorFecha = '';

  private consultaActual: Subscription | null = null;

  ngOnInit(): void {
    const hoy = new Date();
    const haceSeisDias = new Date(hoy);

    haceSeisDias.setDate(hoy.getDate() - 6);

    this.desde = this.fechaLocal(haceSeisDias);
    this.hasta = this.fechaLocal(hoy);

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

  fechaValida(fecha: string): boolean {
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

  validarFechas(): boolean {
    this.errorFecha = '';

    if (!this.desde || !this.hasta) {
      this.errorFecha = 'Selecciona las fechas desde y hasta.';
    } else if (
      !this.fechaValida(this.desde) ||
      !this.fechaValida(this.hasta)
    ) {
      this.errorFecha = 'Una de las fechas seleccionadas no es valida.';
    } else if (
      this.desde > this.fechaMaxima ||
      this.hasta > this.fechaMaxima
    ) {
      this.errorFecha = 'No podes seleccionar fechas futuras.';
    } else if (this.desde > this.hasta) {
      this.errorFecha = 'La fecha desde no puede ser posterior a hasta.';
    }

    return this.errorFecha === '';
  }

  cargarEstadisticas(): void {
    this.consultaActual?.unsubscribe();
    this.consultaActual = null;

    this.error = '';
    this.consultado = false;

    if (!this.validarFechas()) {
      this.cdr.detectChanges();
      return;
    }

    const desdeConsultado = this.desde;
    const hastaConsultado = this.hasta;

    this.cargando = true;
    this.cdr.detectChanges();

    this.consultaActual = forkJoin({
      ingresos: this.estadisticasService.ingresosPorUsuario(
        desdeConsultado,
        hastaConsultado
      ),
      meGusta: this.estadisticasService.meGustaPorDia(
        desdeConsultado,
        hastaConsultado
      ),
      visitas: this.estadisticasService.visitasPerfil(
        desdeConsultado,
        hastaConsultado
      )
    })
    .pipe(delay(600))
    .subscribe({
      next: datos => {
        this.ingresos = datos.ingresos;

        this.meGustaDiarios = this.completarRango(
          datos.meGusta,
          desdeConsultado,
          hastaConsultado
        );

        this.visitasDiarias = this.completarRango(
          datos.visitas.porDia,
          desdeConsultado,
          hastaConsultado
        );

        this.totalVisitas = datos.visitas.cantidad;

        this.fechaDesdeConsultada = desdeConsultado;
        this.fechaHastaConsultada = hastaConsultado;

        this.consultado = true;
        this.cargando = false;

        this.cdr.markForCheck();
      },
      error: error => {
        console.error(
          'Error al cargar las estadisticas por rango de fechas:',
          error
        );

        this.error = 'No se pudieron cargar las estadisticas.';
        this.cargando = false;
        this.consultado = false;
        this.cdr.markForCheck();
      }
    });
  }

  private completarRango(
    datos: VisitasPorDia[],
    desde: string,
    hasta: string
  ): VisitasPorDia[];

  private completarRango(
    datos: MeGustaPorDia[],
    desde: string,
    hasta: string
  ): MeGustaPorDia[];

  private completarRango(
    datos: (VisitasPorDia | MeGustaPorDia)[],
    desde: string,
    hasta: string
  ): (VisitasPorDia | MeGustaPorDia)[] {
    const cantidades = new Map(
      datos.map(dato => [dato.fecha, dato.cantidad])
    );

    const resultado: (VisitasPorDia | MeGustaPorDia)[] = [];
    const fechaActual = new Date(`${desde}T12:00:00`);
    const fechaFinal = new Date(`${hasta}T12:00:00`);

    while (fechaActual <= fechaFinal) {
      const fecha = this.fechaLocal(fechaActual);

      resultado.push({
        fecha,
        cantidad: cantidades.get(fecha) ?? 0
      });

      fechaActual.setDate(fechaActual.getDate() + 1);
    }

    return resultado;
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

  get maxVisitas(): number {
    return Math.max(
      1,
      ...this.visitasDiarias.map(dato => dato.cantidad)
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

  posicionXVisita(indice: number): number {
    const ancho = 640;
    const margen = 30;

    if (this.visitasDiarias.length <= 1) {
      return margen + ancho / 2;
    }

    return margen + (indice / (this.visitasDiarias.length - 1)) * ancho;
  }

  posicionYVisita(cantidad: number): number {
    const altoUtil = 160;
    const margenInferior = 190;

    return margenInferior - (cantidad / this.maxVisitas) * altoUtil;
  }

  get puntosLineaVisitas(): string {
    return this.visitasDiarias
      .map((dato, indice) =>
        `${this.posicionXVisita(indice)},${this.posicionYVisita(dato.cantidad)}`
      )
      .join(' ');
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

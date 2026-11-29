import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { EstadisticasService, IngresosPorUsuario, MeGustaPorDia } from '../../../core/services/estadisticas.service.js';

@Component({
  selector: 'app-estadisticas-dia',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './estadisticas-dia.html',
  styleUrl: './estadisticas-dia.css'
})
export class EstadisticasDia implements OnInit {
  private estadisticasService = inject(EstadisticasService);

  // Dia que se utilizara para consultar las tres estadisticas.
  fecha = '';

  ingresos: IngresosPorUsuario[] = [];
  meGustaDiarios: MeGustaPorDia[] = [];
  totalVisitas = 0;

  cargando = false;
  consultado = false;
  error = '';
  errorFecha = '';

  ngOnInit(): void {
    // Al entrar, selecciona el dia actual.
    this.fecha = this.fechaLocal(new Date());
    this.cargarEstadisticas();
  }

  // Convierte una fecha a AAAA-MM-DD usando la fecha local.
  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');

    return `${anio}-${mes}-${dia}`;
  }

  // Comprueba que la fecha exista y tenga el formato esperado.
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

  // Comprueba la fecha antes de consultar el backend.
  private validarFecha(): boolean {
    this.errorFecha = '';

    if (!this.fecha) {
      this.errorFecha = 'Selecciona el dia que queres consultar.';
    } else if (!this.fechaValida(this.fecha)) {
      this.errorFecha = 'La fecha seleccionada no es valida.';
    } else if (this.fecha > this.fechaMaxima) {
      this.errorFecha = 'No podes seleccionar una fecha futura.';
    }

    return !this.errorFecha;
  }

  // Consulta las tres estadisticas para el mismo dia.
  cargarEstadisticas(): void {
    this.error = '';
    this.consultado = false;

    if (!this.validarFecha()) {
      return;
    }

    this.cargando = true;

    // Se envia el mismo dia como inicio y fin del periodo.
    // De esta forma reutilizamos los endpoints existentes.
    forkJoin({
      ingresos: this.estadisticasService.ingresosPorUsuario(
        this.fecha,
        this.fecha
      ),
      meGusta: this.estadisticasService.meGustaPorDia(
        this.fecha,
        this.fecha
      ),
      visitas: this.estadisticasService.visitasPerfil(
        this.fecha,
        this.fecha
      ),
    }).subscribe({
      next: datos => {
        this.ingresos = datos.ingresos;
        this.meGustaDiarios = this.completarDia(datos.meGusta);
        this.totalVisitas = datos.visitas.cantidad;
        this.consultado = true;
        this.cargando = false;
      },
      error: () => {
        this.error =
          'No se pudieron cargar las estadisticas. Verifica tu acceso e intenta nuevamente.';
        this.cargando = false;
      },
    });
  }

  // Siempre muestra el dia seleccionado, incluso si no hubo actividad.
  private completarDia(datos: MeGustaPorDia[]): MeGustaPorDia[] {
    const registro = datos.find(dato => dato.fecha === this.fecha);

    return [{
      fecha: this.fecha,
      cantidad: registro?.cantidad ?? 0,
    }];
  }

  // Nombre que se muestra junto a cada barra de ingresos.
  nombreUsuario(usuario: IngresosPorUsuario): string {
    const nombre = `${usuario.nombre} ${usuario.apellido}`.trim();
    return nombre || usuario.username;
  }

  get maxIngresos(): number {
    return Math.max(1, ...this.ingresos.map(usuario => usuario.cantidad));
  }

  get maxMeGusta(): number {
    return Math.max(1, ...this.meGustaDiarios.map(dato => dato.cantidad));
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

  // Calcula el ancho de cada barra de ingresos.
  anchoBarraIngresos(cantidad: number): number {
    return (cantidad / this.maxIngresos) * 100;
  }

  // Calcula la altura de la barra de Me gusta del dia.
  alturaBarraMeGusta(cantidad: number): number {
    return (cantidad / this.maxMeGusta) * 100;
  }

  // Presenta una fecha en formato dia/mes.
  fechaCorta(fecha: string): string {
    const [, mes, dia] = fecha.split('-');
    return `${dia}/${mes}`;
  }

  // Impide seleccionar fechas posteriores al dia actual.
  get fechaMaxima(): string {
    return this.fechaLocal(new Date());
  }

  reintentar(): void {
    this.cargarEstadisticas();
  }
}

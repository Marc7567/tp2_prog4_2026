import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Actividad, TipoActividad } from './schemas/actividad.schema.js';

// Servicio encargado de registrar y consultar la actividad de los usuarios.
@Injectable()
export class ActividadService {
    constructor(
        // Permite acceder a la coleccion actividades mediante Mongoose.
        @InjectModel(Actividad.name)
        private readonly actividadModel: Model<Actividad>,
    ) { }

    // Registra un evento cada vez que un usuario inicia sesion correctamente.
    async registrarLogin(usuarioId: string): Promise<void> {
        // Evita guardar referencias con un identificador invalido.
        if (!Types.ObjectId.isValid(usuarioId)) return;

        await this.actividadModel.create({
            tipo: 'login',
            usuario: new Types.ObjectId(usuarioId),
            fecha: new Date()
        });
    }

    // Registra un me gusta nuevo en una publicacion.
    async registrarMeGusta(
        usuarioId: string,
        publicacionId: string,
    ): Promise<void> {
        // Comprobamos que ambos identificadores tengan un formato valido.
        if (
            !Types.ObjectId.isValid(usuarioId) || !Types.ObjectId.isValid(publicacionId)
        ) {
            return;
        }

        await this.actividadModel.create({
            tipo: 'me-gusta',
            usuario: new Types.ObjectId(usuarioId),
            publicacion: new Types.ObjectId(publicacionId),
            fecha: new Date()
        });
    }

    // Registra cuando un usuario visita el perfil de otra persona.
    async registrarVisitaPerfil(
        visitanteId: string,
        perfilVisitadoId: string
    ): Promise<void> {
        // No se registran identificadores invalidos ni visitas al propio perfil.
        if (
            !Types.ObjectId.isValid(visitanteId) ||
            !Types.ObjectId.isValid(perfilVisitadoId) ||
            visitanteId === perfilVisitadoId
        ) {
            return;
        }

        await this.actividadModel.create({
            tipo: 'visita-perfil',
            usuario: new Types.ObjectId(visitanteId),
            perfilVisitado: new Types.ObjectId(perfilVisitadoId),
            fecha: new Date()
        });
    }

    // Convierte las fechas recibidas por la API en un periodo de consulta.
    private obtenerPeriodo(desde: string, hasta: string) {
        // Exige el formato de fecha AAAA-MM-DD.
        const formatoFecha = /^\d{4}-\d{2}-\d{2}$/;

        if (!formatoFecha.test(desde) || !formatoFecha.test(hasta)) {
            throw new BadRequestException('Las fechas deben tener un formato valido (YYYY-MM-DD).');
        }

        // Interpreta la medianoche de Argentina.
        const inicio = new Date(`${desde}T03:00:00.000Z`);
        const fin = new Date(`${hasta}T03:00:00.000Z`);

        // Comprueba que las fechas existan en el calendario.
        if (
            Number.isNaN(inicio.getTime()) ||
            Number.isNaN(fin.getTime()) ||
            inicio.toISOString().slice(0, 10) !== `${desde.slice(0, 4)}-${desde.slice(5, 7)}-${desde.slice(8, 10)}` ||
            fin.toISOString().slice(0, 10) !== `${hasta.slice(0, 4)}-${hasta.slice(5, 7)}-${hasta.slice(8, 10)}`
        ) {
            throw new BadRequestException('Una de las fechas no es valida.');
        }

        if (inicio > fin) {
            throw new BadRequestException('La fecha inicial no puede ser posterior a la fecha final.');
        }

        // Incluye todo el ultimo dia usando el inicio del dia siguiente
        // como limite exclusivo.
        fin.setUTCDate(fin.getUTCDate() + 1);

        return { inicio, fin };
    }

    // Cuenta los inicios de sesion de cada usuario en el periodo indicado.
    async ingresosPorUsuario(desde: string, hasta: string) {
        const { inicio, fin } = this.obtenerPeriodo(desde, hasta);

        return this.actividadModel.aggregate([
            // Selecciona solamente los inicios de sesion del periodo.
            {
                $match: {
                    tipo: 'login' as TipoActividad,
                    fecha: { $gte: inicio, $lt: fin }
                }
            },
            // Agrupa los eventos por usuario y cuenta sus inicios de sesion.
            {
                $group: {
                    _id: '$usuario',
                    cantidad: { $sum: 1 }
                }
            },
            // Busca los datos del usuario para mostrar su nombre y username.
            {
                $lookup: {
                    from: 'usuarios',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'datosUsuario'
                }
            },
            // Convierte el resultado del lookup en un objeto individual.
            { $unwind: '$datosUsuario' },
            // Devuelve unicamente los datos que necesita el grafico.
            {
                $project: {
                    _id: 0,
                    usuarioId: { $toString: '$_id' },
                    nombre: '$datosUsuario.nombre',
                    apellido: '$datosUsuario.apellido',
                    username: '$datosUsuario.username',
                    cantidad: 1
                }
            },
            // Ordena desde el usuario con mas ingresos hasta el que tiene menos.
            { $sort: { cantidad: -1, username: 1 } }
        ]);
    }

    // Cuenta los me gusta que dio el usuario autenticado, agrupados por dia.
    async meGustaPorDia(
        usuarioId: string,
        desde: string,
        hasta: string
    ) {
        const { inicio, fin } = this.obtenerPeriodo(desde, hasta);

        // El identificador debe ser valido para consultar la actividad.
        if (!Types.ObjectId.isValid(usuarioId)) {
            throw new BadRequestException('El usuario no es valido.');
        }

        return this.actividadModel.aggregate([
            // Filtra los me gusta del usuario dentro del periodo solicitado.
            {
                $match: {
                    tipo: 'me-gusta' as TipoActividad,
                    usuario: new Types.ObjectId(usuarioId),
                    fecha: { $gte: inicio, $lt: fin }
                }
            },
            // Agrupa los eventos por dia y suma la cantidad de me gusta.
            {
                $group: {
                    _id: {
                        $dateToString: {
                            format: '%Y-%m-%d',
                            date: '$fecha',
                            timezone: 'America/Argentina/Buenos_Aires'
                        }
                    },
                    cantidad: { $sum: 1 }
                }
            },
            // Cambia el nombre de _id por fecha para facilitar su uso en Angular.
            {
                $project: {
                    _id: 0,
                    fecha: '$_id',
                    cantidad: 1
                }
            },
            // Devuelve los dias en orden cronologico.
            { $sort: { fecha: 1 } }
        ]);
    }

    // Cuenta cuantas visitas recibio el perfil del usuario autenticado.
    async visitasPerfil(
        usuarioId: string,
        desde: string,
        hasta: string
    ) {
        const { inicio, fin } = this.obtenerPeriodo(desde, hasta);

        if (!Types.ObjectId.isValid(usuarioId)) {
            throw new BadRequestException('El usuario no es valido.');
        }

        const resultado = await this.actividadModel.aggregate([
            {
                $match: {
                    tipo: 'visita-perfil',
                    perfilVisitado: new Types.ObjectId(usuarioId),
                    fecha: { $gte: inicio, $lt: fin }
                }
            },
            {
                $facet: {
                    total: [
                        { $count: 'cantidad' }
                    ],
                    porDia: [
                        {
                            $group: {
                                _id: {
                                    $dateToString: {
                                        format: '%Y-%m-%d',
                                        date: '$fecha',
                                        timezone: 'America/Argentina/Buenos_Aires'
                                    }
                                },
                                cantidad: { $sum: 1 }
                            }
                        },
                        {
                            $project: {
                                _id: 0,
                                fecha: '$_id',
                                cantidad: 1
                            }
                        },
                        { $sort: { fecha: 1 } }
                    ]
                }
            },
            {
                $project: {
                    _id: 0,
                    cantidad: {
                        $ifNull: [
                            { $arrayElemAt: ['$total.cantidad', 0] },
                            0
                        ]
                    },
                    porDia: 1
                }
            }
        ]);

        return resultado[0] ?? { cantidad: 0, porDia: [] };
    }
}

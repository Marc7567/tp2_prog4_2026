import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Publicacion } from './schemas/publicaciones.schema.js';
import { CrearPublicacionDto } from './dto/crear-publicacion.dto.js';
import { Usuario } from '../usuarios/schemas/usuario.schema.js';
import { ActividadService } from '../usuarios/actividad.service.js';
import { GuardarPublicacion } from './schemas/guardar-publicacion.schema.js';
import { CompartirPublicacion } from './schemas/compartir-publicacion.schema.js';

@Injectable()
export class PublicacionesService {
    constructor(
        @InjectModel(Publicacion.name)
        private readonly modelo: Model<Publicacion>,

        @InjectModel(Usuario.name)
        private readonly usuarios: Model<Usuario>,
        
        @InjectModel(GuardarPublicacion.name)
        private readonly guardados: Model<GuardarPublicacion>,

        @InjectModel(CompartirPublicacion.name)
        private readonly compartidos: Model<CompartirPublicacion>,
        
        private readonly actividadService: ActividadService
    ) {}

    async crear(datos: CrearPublicacionDto, usuarioId: string, imagenPublicId = '') {
        const publicacion = await this.modelo.create({
            titulo: datos.titulo.trim(),
            mensaje: datos.mensaje.trim(),
            imagen: datos.imagen?.trim() ?? '',
            imagenPublicId,
            autor: new Types.ObjectId(usuarioId)
        });

        const resultado = await publicacion.populate({
            path: 'autor',
            select: 'nombre apellido username imagenPerfil'
        });

        return {
            _id: resultado._id,
            titulo: resultado.titulo,
            mensaje: resultado.mensaje,
            imagen: resultado.imagen,
            autor: resultado.autor,
            meGusta: [],
            cantidadMeGusta: 0,
            meGustaUsuario: false,
            createdAt: resultado.createdAt,
            updatedAt: resultado.updatedAt
        };
    }

    // Lista las publicaciones activas. Por ordenamiento
    async listar(
        usuarioActualId: string,
        orden = 'fecha',
        usuarioId?: string,
        offset = 0,
        limit = 5
    ) {
        // Acepta los cuatro criterios de ordenamiento disponibles.
        const ordenesValidos = [
            'fecha',
            'meGusta',
            'guardados',
            'compartidos'
        ];

        if (!ordenesValidos.includes(orden)) {
            throw new BadRequestException('El orden debe ser por fecha, Me Gustas, guardados o compartidos');
        }

        // Valida la paginacion para evitar valores negativos o limites excesivos.
        if (!Number.isInteger(offset) || offset < 0) {
            throw new BadRequestException('Debe ser un numero mayor o igual a 0');
        }

        if (!Number.isInteger(limit) || limit < 1 || limit > 5) {
            throw new BadRequestException('Debe ser un numero entre 1 y 5');
        }

        // Valida el identificador del usuario autenticado.
        if (!Types.ObjectId.isValid(usuarioActualId)) {
            throw new BadRequestException('ID de usuario invalido');
        }

        // Si se consulta el perfil de un usuario, valida su identificador.
        if (usuarioId && !Types.ObjectId.isValid(usuarioId)) {
            throw new BadRequestException('usuario invalido');
        }

        // Solo se muestran publicaciones que no fueron eliminadas.
        const filtro: Record<string, any> = { eliminada: false };

        if (usuarioId) {
            filtro.autor = new Types.ObjectId(usuarioId);
        }

        // Define el orden solicitado y usa la fecha como desempate.
        let criterioOrden: Record<string, 1 | -1>;

        switch (orden) {
            case 'meGusta':
                criterioOrden = {
                    cantidadMeGusta: -1,
                    createdAt: -1
                };
                break;

            case 'guardados':
                criterioOrden = {
                    cantidadGuardados: -1,
                    createdAt: -1
                };
                break;

            case 'compartidos':
                criterioOrden = {
                    cantidadCompartidos: -1,
                    createdAt: -1
                };
                break;

            default:
                criterioOrden = { createdAt: -1 };
                break;
        }

        // Ejecuta el listado y el conteo en paralelo.
        const [publicaciones, total] = await Promise.all([
            this.modelo.aggregate([
                // Filtra las publicaciones activas y, si corresponde, las de un autor.
                { $match: filtro },

                // Calcula cuantos Me gusta tiene cada publicacion.
                {
                    $addFields: {
                        cantidadMeGusta: {
                            $size: { $ifNull: ['$meGusta', []] }
                        }
                    }
                },

                // Busca los registros de usuarios que guardaron cada publicacion.
                {
                    $lookup: {
                        from: 'guardados',
                        localField: '_id',
                        foreignField: 'publicacion',
                        as: 'registrosGuardados'
                    }
                },

                // Convierte los registros encontrados en una cantidad.
                {
                    $addFields: {
                        cantidadGuardados: {
                            $size: '$registrosGuardados'
                        }
                    }
                },

                // Busca todos los registros de veces que se compartio cada publicacion.
                {
                    $lookup: {
                        from: 'publicaciones_compartidas',
                        localField: '_id',
                        foreignField: 'publicacion',
                        as: 'registrosCompartidos'
                    }
                },

                // Calcula la cantidad total de veces que se compartio.
                {
                    $addFields: {
                        cantidadCompartidos: {
                            $size: '$registrosCompartidos'
                        }
                    }
                },

                // Ordena antes de paginar para que los resultados sean correctos.
                { $sort: criterioOrden },

                // Devuelve solo el bloque solicitado.
                { $skip: offset },
                { $limit: limit },

                // Obtiene los datos publicos del autor.
                {
                    $lookup: {
                        from: 'usuarios',
                        localField: 'autor',
                        foreignField: '_id',
                        as: 'autor'
                    }
                },
                { $unwind: '$autor' },

                // Define los campos que recibira el frontend.
                {
                    $project: {
                        titulo: 1,
                        mensaje: 1,
                        imagen: 1,
                        autor: {
                            _id: '$autor._id',
                            nombre: '$autor.nombre',
                            apellido: '$autor.apellido',
                            username: '$autor.username',
                            imagenPerfil: '$autor.imagenPerfil'
                        },
                        createdAt: 1,
                        updatedAt: 1,
                        cantidadMeGusta: 1,
                        cantidadGuardados: 1,
                        cantidadCompartidos: 1,

                        // Indica si el usuario autenticado dio Me gusta.
                        meGustaUsuario: {
                            $in: [
                                new Types.ObjectId(usuarioActualId),
                                { $ifNull: ['$meGusta', []] }
                            ]
                        },

                        // Indica si el usuario autenticado guardo la publicacion.
                        guardadaUsuario: {
                            $gt: [
                                {
                                    $size: {
                                        $filter: {
                                            input: '$registrosGuardados',
                                            as: 'guardado',
                                            cond: {
                                                $eq: [
                                                    '$$guardado.usuario',
                                                    new Types.ObjectId(usuarioActualId)
                                                ]
                                            }
                                        }
                                    }
                                },
                                0
                            ]
                        }
                    }
                }
            ]).exec(),

            // Cuenta todas las publicaciones que coinciden con el filtro,
            // no solamente las de la pagina actual.
            this.modelo.countDocuments(filtro).exec()
        ]);

        return {
            items: publicaciones,
            total,
            offset,
            limit
        };
    }

    // Obtiene una publicacion por su ID e indica si el usuario actual
    // le dio Me gusta y si la tiene guardada.
    async obtenerPorId(id: string, usuarioActualId: string) {
        if (!Types.ObjectId.isValid(id)) {
            throw new BadRequestException('ID de publicacion invalido');
        }

        const publicacion = await this.modelo
            .findOne({ _id: id, eliminada: false })
            .select('+meGusta')
            .populate('autor', 'nombre apellido username imagenPerfil')
            .exec();

        if (!publicacion) {
            throw new NotFoundException('Publicacion no encontrada');
        }

        // Obtiene los Me gusta de la publicacion.
        const likes = publicacion.meGusta ?? [];

        // Comprueba si el usuario actual guardo esta publicacion.
        const guardada = await this.guardados.exists({
            usuario: new Types.ObjectId(usuarioActualId),
            publicacion: new Types.ObjectId(id)
        });

        return {
            _id: publicacion._id,
            titulo: publicacion.titulo,
            mensaje: publicacion.mensaje,
            imagen: publicacion.imagen,
            autor: publicacion.autor,
            cantidadMeGusta: likes.length,
            meGustaUsuario: likes.some(idUsuario => idUsuario.toString() === usuarioActualId),
            guardadaUsuario: !!guardada,
            createdAt: publicacion.createdAt,
            updatedAt: publicacion.updatedAt
        };
    }

    async eliminar(id: string, usuarioId: string) {
        const publicacion = await this.buscarActiva(id);
        const usuario = await this.usuarios.findById(usuarioId).select('rol').exec();

        if (!usuario) {
            throw new NotFoundException('Usuario no encontrado');
        }

        const esAutor = publicacion.autor.toString() === usuarioId;
        const esAdministrador = usuario.rol === 'administrador';

        if (!esAutor && !esAdministrador) {
            throw new ForbiddenException('No tienes permiso para eliminar esta publicacion');
        }

        await this.modelo.updateOne(
            { _id: publicacion._id, eliminada: false },
            { $set: { eliminada: true } }
        ).exec();

        return { mensaje: 'Publicacion eliminada correctamente' };
    }

    // Agrega un "me gusta" a una publicacion y registra el evento para las estadisticas.
    async darMeGusta(id: string, usuarioId: string) {
        // Busca la publicacion y verifica que exista y no este eliminada.
        const publicacion = await this.buscarActiva(id);

        // Comprueba si el usuario ya habia dado me gusta.
        // Esto evita registrar varias actividades por una misma accion.
        const yaLeGusta = (publicacion.meGusta ?? []).some(
            (idUsuario) => idUsuario.toString() === usuarioId
        );

        // $addToSet agrega el usuario solo si todavia no esta en el arreglo.
        await this.modelo.updateOne(
            { _id: publicacion._id, eliminada: false },
            { $addToSet: {meGusta: new Types.ObjectId(usuarioId)} }
            ).exec();

        // Guardamos el evento solo cuando se agrego un me gusta nuevo.
        if (!yaLeGusta) {
            await this.actividadService.registrarMeGusta(
                usuarioId, publicacion._id.toString()
            );
        }

        // Devuelve el estado actualizado para que Angular muestre el resultado.
        return this.obtenerEstadoMeGusta(id, usuarioId);
    }

    async quitarMeGusta(id: string, usuarioId: string) {
        const publicacion = await this.buscarActiva(id);
        const yaLeGusta = (publicacion.meGusta ?? [])
            .some((idUsuario) => idUsuario.toString() === usuarioId);

        if (!yaLeGusta) {
            throw new NotFoundException('No habias dado me gusta a esta publicacion');
        }

        await this.modelo.updateOne(
            { _id: publicacion._id, eliminada: false },
            { $pull: { meGusta: new Types.ObjectId(usuarioId)}}
        ).exec();

        return this.obtenerEstadoMeGusta(id, usuarioId);
    }

    private async obtenerEstadoMeGusta(id: string, usuarioId: string) {
        const publicacion = await this.modelo
            .findOne({ _id: id, eliminada: false })
            .select('+meGusta')
            .exec();

        if (!publicacion) {
            throw new NotFoundException('Publicacion no encontrada');
        }

        const likes = publicacion.meGusta ?? [];

        return {
            publicacionId: id,
            cantidadMeGusta: likes.length,
            meGustaUsuario: likes.some((idUsuario) => idUsuario.toString() === usuarioId)
        };
    }

    private async buscarActiva(id: string) {
        if (!Types.ObjectId.isValid(id)) {
            throw new BadRequestException('ID de publicacion invalido');
        }

        const publicacion = await this.modelo
            .findOne({ _id: id, eliminada: false })
            .select('+meGusta')
            .exec();

        if (!publicacion) {
            throw new NotFoundException('Publicacion no encontrada');
        }

        return publicacion;
    }
    
    // Un usuario puede guardar una publicacion para verla despues. Se registra en la coleccion "guardados".
    async guardar(id: string, usuarioId: string) {
        const publicacion = await this.buscarActiva(id);

        await this.guardados.updateOne(
            {
                usuario: new Types.ObjectId(usuarioId),
                publicacion: publicacion._id
            },
            {
                $setOnInsert: {
                    usuario: new Types.ObjectId(usuarioId),
                    publicacion: publicacion._id
                }
            },
            { upsert: true }
        ).exec();

        return {
            mensaje: 'La Publicacion se guardo correctamente',
            publicacionId: publicacion._id.toString(),
            guardada: true
        };
    }

    // Un usuario puede quitar una publicacion de sus guardados.
    async quitarGuardado(id: string, usuarioId: string) {
        if (!Types.ObjectId.isValid(id)) {
            throw new BadRequestException('ID de publicacion invalido');
        }

        const publicacion = await this.modelo
            .findById(id)
            .select('_id')
            .exec();

        if (!publicacion) {
            throw new NotFoundException('Publicacion no encontrada');
        }

        await this.guardados.deleteOne({
            usuario: new Types.ObjectId(usuarioId),
            publicacion: publicacion._id
        }).exec();

        return {
            mensaje: 'Publicacion quitada de los guardados',
            publicacionId: publicacion._id.toString(),
            guardada: false
        };
    }

    // Devuelve las publicaciones guardadas por el usuario autenticado.
    async listarGuardadas(usuarioId: string) {
        // Verifica que el ID recibido sea valido.
        if (!Types.ObjectId.isValid(usuarioId)) {
            throw new BadRequestException('ID de usuario invalido');
        }

        const items = await this.guardados.aggregate([
            // Busca exclusivamente los guardados del usuario actual.
            {$match: {usuario: new Types.ObjectId(usuarioId)}},
            // Muestra primero las publicaciones guardadas mas recientemente.
            {$sort: {createdAt: -1}},
            // Recupera los datos de cada publicacion guardada.
            {
                $lookup: {
                    from: 'publicacions',
                    localField: 'publicacion',
                    foreignField: '_id',
                    as: 'datosPublicacion'
                }
            },
            {$unwind: '$datosPublicacion'},
            // No muestra publicaciones eliminadas.
            {$match: {'datosPublicacion.eliminada': false}},
            // Recupera los datos del autor de cada publicacion.
            {
                $lookup: {
                    from: 'usuarios',
                    localField: 'datosPublicacion.autor',
                    foreignField: '_id',
                    as: 'datosAutor'
                }
            },
            {$unwind: '$datosAutor'},
            // Devuelve los campos que necesita la tarjeta de publicacion.
            {
                $project: {
                    _id: '$datosPublicacion._id',
                    titulo: '$datosPublicacion.titulo',
                    mensaje: '$datosPublicacion.mensaje',
                    imagen: '$datosPublicacion.imagen',
                    createdAt: '$datosPublicacion.createdAt',
                    updatedAt: '$datosPublicacion.updatedAt',

                    autor: {
                        _id: '$datosAutor._id',
                        nombre: '$datosAutor.nombre',
                        apellido: '$datosAutor.apellido',
                        username: '$datosAutor.username',
                        imagenPerfil: '$datosAutor.imagenPerfil'
                    },

                    // Calcula la cantidad actual de Me gusta.
                    cantidadMeGusta: {
                        $size: {
                            $ifNull: [
                                '$datosPublicacion.meGusta',
                                []
                            ]
                        }
                    },

                    // Informa que esta publicacion esta guardada
                    // por el usuario que consulta la pantalla.
                    guardadaUsuario: {$literal: true},

                    // Indica si el usuario actual dio Me gusta.
                    meGustaUsuario: {
                        $in: [
                            new Types.ObjectId(usuarioId),
                            {
                                $ifNull: [
                                    '$datosPublicacion.meGusta',
                                    []
                                ]
                            }
                        ]
                    }
                }
            }
        ]).exec();

        return {items, total: items.length};
    }

    // Compartir una publicacion con otro usuario
    async compartir(
        publicacionId: string,
        remitenteId: string,
        destinatarioId: string
    ) {
        const publicacion = await this.buscarActiva(publicacionId);

        if (!Types.ObjectId.isValid(destinatarioId)) {
            throw new BadRequestException('ID del destinatario invalido');
        }

        if (remitenteId === destinatarioId) {
            throw new BadRequestException('No podes compartir una publicacion con vos mismo');
        }

        const destinatario = await this.usuarios
            .findOne({
                _id: new Types.ObjectId(destinatarioId),
                habilitado: true
            })
            .select('_id')
            .exec();

        if (!destinatario) {
            throw new NotFoundException('El destinatario no existe o esta deshabilitado');
        }

        const registro = await this.compartidos.create({
            remitente: new Types.ObjectId(remitenteId),
            destinatario: new Types.ObjectId(destinatarioId),
            publicacion: publicacion._id
        });

        return {
            mensaje: 'La Publicacion se compartio correctamente',
            compartido: true,
            compartirId: registro._id.toString(),
            publicacionId: publicacion._id.toString(),
            destinatarioId
        };
    }

    // Devuelve las publicaciones compartidas.
    async listarCompartidas(usuarioId: string) {
        // Verifica que el ID del usuario sea valido.
        if (!Types.ObjectId.isValid(usuarioId)) {
            throw new BadRequestException('ID de usuario invalido');
        }

        const idUsuario = new Types.ObjectId(usuarioId);

        const items = await this.compartidos.aggregate([
            // Busca las publicaciones compartidas con el usuario actual.
            {$match: {destinatario: idUsuario}},
            // Muestra primero las publicaciones compartidas mas recientemente.
            {$sort: { createdAt: -1 }},
            // Busca los datos de cada publicacion compartida.
            {
                $lookup: {
                    from: 'publicacions',
                    localField: 'publicacion',
                    foreignField: '_id',
                    as: 'datosPublicacion'
                }
            },
            {$unwind: '$datosPublicacion'},
            // Excluye las publicaciones que fueron eliminadas.
            {$match: {'datosPublicacion.eliminada': false}},
            // Busca los datos del usuario que compartio la publicacion.
            {
                $lookup: {
                    from: 'usuarios',
                    localField: 'remitente',
                    foreignField: '_id',
                    as: 'datosRemitente'
                }
            },
            {$unwind: '$datosRemitente'},
            // Busca los datos del autor original de la publicacion.
            {
                $lookup: {
                    from: 'usuarios',
                    localField: 'datosPublicacion.autor',
                    foreignField: '_id',
                    as: 'datosAutor'
                }
            },
            {$unwind: '$datosAutor'},

            // Construye la respuesta que recibira el frontend.
            {
                $project: {
                    _id: 1,
                    createdAt: 1,

                    publicacion: {
                        _id: '$datosPublicacion._id',
                        titulo: '$datosPublicacion.titulo',
                        mensaje: '$datosPublicacion.mensaje',
                        imagen: '$datosPublicacion.imagen',
                        createdAt: '$datosPublicacion.createdAt',
                        updatedAt: '$datosPublicacion.updatedAt',

                        // Calcula la cantidad actual de Me gusta.
                        cantidadMeGusta: {
                            $size: {
                                $ifNull: [
                                    '$datosPublicacion.meGusta',
                                    []
                                ]
                            }
                        },

                        // Comprueba si el usuario actual ya dio Me gusta.
                        meGustaUsuario: {
                            $in: [
                                idUsuario,
                                {
                                    $ifNull: [
                                        '$datosPublicacion.meGusta',
                                        []
                                    ]
                                }
                            ]
                        },

                        // Datos publicos del autor original.
                        autor: {
                            _id: '$datosAutor._id',
                            nombre: '$datosAutor.nombre',
                            apellido: '$datosAutor.apellido',
                            username: '$datosAutor.username',
                            imagenPerfil: '$datosAutor.imagenPerfil'
                        }
                    },

                    // Datos de la persona que compartio la publicacion.
                    compartidoPor: {
                        _id: '$datosRemitente._id',
                        nombre: '$datosRemitente.nombre',
                        apellido: '$datosRemitente.apellido',
                        username: '$datosRemitente.username',
                        imagenPerfil: '$datosRemitente.imagenPerfil'
                    }
                }
            }
        ]).exec();

        return {items, total: items.length};
    }
}

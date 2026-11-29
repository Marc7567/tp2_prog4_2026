import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

@Schema({
    // Nombre de la coleccion donde MongoDB guardara los eventos.
    collection: 'actividades',
    // Evita agregar el campo versionKey (__v) a cada documento.
    versionKey: false
})
export class Actividad {
    @Prop({
        type: String,
        enum: ['login', 'me-gusta', 'visita-perfil'],
        required: true,
        index: true,
    })
    // Indica que accion realizo el usuario.
    tipo!: TipoActividad;

    @Prop({
        type: Types.ObjectId,
        ref: 'Usuario',
        required: true,
        index: true,
    })
    // Usuario que inicio sesion, dio me gusta o visito otro perfil.
    usuario!: Types.ObjectId;

    @Prop({
        type: Types.ObjectId,
        ref: 'Usuario',
        default: null,
        index: true,
    })
    // Perfil que recibio la visita. Solo se completa para ese tipo de evento.
    perfilVisitado!: Types.ObjectId | null;

    @Prop({
        type: Types.ObjectId,
        ref: 'Publicacion',
        default: null,
    })
    // Publicacion que recibio el me gusta, si corresponde.
    publicacion!: Types.ObjectId | null;

    @Prop({
        type: Date,
        default: Date.now,
        required: true,
        index: true,
    })
    // Fecha y hora exactas en las que ocurrio el evento.
    fecha!: Date;
}

export type ActividadDocument = HydratedDocument<Actividad>;
// tipos de actividad que se registran.
export type TipoActividad = 'login' | 'me-gusta' | 'visita-perfil';

// Conviertemos la clase en un esquema que Mongoose pueda utilizar.
export const ActividadSchema = SchemaFactory.createForClass(Actividad);

// Estos indices ayudan a buscar eventos por tipo, fecha y usuario
ActividadSchema.index({ tipo: 1, fecha: 1, usuario: 1 });

// Este indice facilita consultar cuantas visitas recibio un perfil
// durante un periodo determinado.
ActividadSchema.index({ tipo: 1, fecha: 1, perfilVisitado: 1 });

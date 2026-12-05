import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument, Types } from 'mongoose';
import { Schema as MongooseSchema } from 'mongoose';

@Schema({ timestamps: true, collection: 'guardados' })
export class GuardarPublicacion {
    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'Usuario',
        required: true,
        index: true
    })
    usuario!: Types.ObjectId;

    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'Publicacion',
        required: true,
        index: true
    })
    publicacion!: Types.ObjectId;

    createdAt!: Date;
    updatedAt!: Date;
}

export type GuardarPublicacionDocument = HydratedDocument<GuardarPublicacion>;

export const GuardarPublicacionSchema = SchemaFactory.createForClass(GuardarPublicacion);

// Un usuario no puede guardar dos veces la misma publicacion.
GuardarPublicacionSchema.index(
    { usuario: 1, publicacion: 1 },
    { unique: true }
);
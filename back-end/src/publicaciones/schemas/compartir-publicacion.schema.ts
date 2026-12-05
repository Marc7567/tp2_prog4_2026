import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument, Types } from 'mongoose';
import { Schema as MongooseSchema } from 'mongoose';

@Schema({
    timestamps: true,
    collection: 'publicaciones_compartidas'
})
export class CompartirPublicacion {
    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'Usuario',
        required: true,
        index: true
    })
    remitente!: Types.ObjectId;

    @Prop({
        type: MongooseSchema.Types.ObjectId,
        ref: 'Usuario',
        required: true,
        index: true
    })
    destinatario!: Types.ObjectId;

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

export type CompartirPublicacionDocument = HydratedDocument<CompartirPublicacion>;

export const CompartirPublicacionSchema = SchemaFactory.createForClass(CompartirPublicacion);

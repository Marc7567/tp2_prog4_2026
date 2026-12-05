import { IsMongoId } from 'class-validator';

export class CompartirPublicacionDto {
    @IsMongoId({ message: 'El ID del destinatario no es valido'})
    destinatarioId!: string;
}

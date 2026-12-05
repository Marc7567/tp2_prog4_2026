import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Express, Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { Types } from 'mongoose';
import { PublicacionesService } from './publicaciones.service.js';
import { CrearPublicacionDto } from './dto/crear-publicacion.dto.js';
import { CompartirPublicacionDto } from './dto/compartir-publicacion.dto.js';
import { AuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ImagenesService, MAX_IMAGEN_BYTES } from '../imagenes/imagenes.service.js';
import { ImagenesInterceptor } from '../imagenes/imagenes.interceptor.js';
import { ParseMongoIdPipe } from '../common/pipes/parse-mongo-id.pipe.js';

// Define la estructura de la peticion una vez que AuthGuard
// verifico el token y agrego el identificador del usuario.
interface RequestAutenticado extends Request {
    user: { sub: string };
}

@Controller('publicaciones')
export class PublicacionesController {
    constructor(
        private readonly publicacionesService: PublicacionesService,
        private readonly imagenesService: ImagenesService,
        private readonly jwtService: JwtService
    ) { }

    // Crea una publicacion. 
    // Si recibe una imagen, la procesa y la sube a Cloudinary antes de guardar la publicacion en MongoDB.
    @Post()
    @UseGuards(AuthGuard)
    @UseInterceptors(
        ImagenesInterceptor,
        FileInterceptor('imagen', {
            storage: memoryStorage(),
            limits: {
                fileSize: MAX_IMAGEN_BYTES,
                files: 1,
                fields: 3,
                parts: 4,
                fieldSize: 4096,
                fieldNameSize: 100
            }
        })
    )
    async crear(
        @Body() datos: CrearPublicacionDto,
        @Req() request: RequestAutenticado,
        @UploadedFile() archivo?: Express.Multer.File
    ) {
        // Si no se envio un archivo, el servicio procesa la publicacion
        // usando los datos recibidos, incluida una posible URL de imagen.
        if (!archivo) {
            return this.publicacionesService.crear(
                datos,
                request.user.sub
            );
        }

        // Impide enviar una imagen como archivo y como URL al mismo tiempo.
        if (datos.imagen?.trim()) {
            throw new BadRequestException(
                'Envía la imagen como archivo o como URL'
    );
        }

        // Normaliza la imagen y la sube a Cloudinary.
        const buffer = await this.imagenesService.normalizar(archivo);
        const subida = await this.imagenesService.subir(buffer, 'red-social/publicaciones');

        try {
            // Guarda la publicacion usando la URL que devolvio Cloudinary.
            return await this.publicacionesService.crear(
                { ...datos, imagen: subida.url },
                request.user.sub,
                subida.publicId
            );
        } catch (error) {
            // Si falla el guardado en MongoDB, elimina la imagen subida
            // para evitar dejar archivos sin una publicacion asociada.
            await this.imagenesService.eliminar(subida.publicId);
            throw error;
        }
    }

    // Lista publicaciones. El token es opcional para que el listado
    // siga siendo publico, pero permite identificar los Me gusta del usuario.
    @Get()
    async listar(
        @Req() request: Request,
        @Query('orden') orden = 'fecha',
        @Query('usuarioId') usuarioId?: string,
        @Query('offset') offsetTexto = '0',
        @Query('limit') limitTexto = '5'
    ) {
        // Este ID ficticio se utiliza cuando no hay un token valido.
        let usuarioActualId = '000000000000000000000000';
        const authorization = request.headers.authorization;

        if (authorization?.startsWith('Bearer ')) {
            try {
                const payload = await this.jwtService.verifyAsync(
                    authorization.slice(7)
                );

                // Solo utiliza el ID si el token contiene un sub valido.
                if (
                    typeof payload.sub === 'string' &&
                    Types.ObjectId.isValid(payload.sub)
                ) {
                    usuarioActualId = payload.sub;
                }
            } catch {
                // Si el token no es valido, el listado sigue siendo publico.
            }
        }

        return this.publicacionesService.listar(
            usuarioActualId,
            orden,
            usuarioId,
            Number(offsetTexto),
            Number(limitTexto)
        );
    }

    // Devuelve las publicaciones compartidas con el usuario autenticado.
    // Se declara antes de @Get(':id') para distinguir la ruta estatica.
    @Get('compartidos')
    @UseGuards(AuthGuard)
    listarCompartidas(
        @Req() request: Request & { user: { sub: string } }
    ) {
        return this.publicacionesService.listarCompartidas(request.user.sub);
    }

    // Lista las publicaciones guardadas por el usuario autenticado.
    @Get('guardados')
    @UseGuards(AuthGuard)
    listarGuardadas(@Req() request: RequestAutenticado) {
        return this.publicacionesService.listarGuardadas(request.user.sub);
    }


    // Obtiene una publicacion por su ID. Requiere autenticacion.
    @Get(':id')
    @UseGuards(AuthGuard)
    obtenerPorId(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.obtenerPorId(
            id,
            request.user.sub
        );
    }

    // Elimina logicamente una publicacion, si el servicio confirma
    // que el usuario es su autor o tiene permisos de administrador.
    @Delete(':id')
    @UseGuards(AuthGuard)
    eliminar(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.eliminar(
            id,
            request.user.sub
        );
    }

    // Registra un Me gusta en una publicacion.
    @Post(':id/me-gusta')
    @UseGuards(AuthGuard)
    darMeGusta(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.darMeGusta(
            id,
            request.user.sub
        );
    }

    // Quita el Me gusta del usuario autenticado.
    @Delete(':id/me-gusta')
    @UseGuards(AuthGuard)
    quitarMeGusta(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.quitarMeGusta(
            id,
            request.user.sub
        );
    }

    // Guarda una publicacion para que el usuario pueda consultarla despues.
    @Post(':id/guardados')
    @UseGuards(AuthGuard)
    guardar(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.guardar(
            id,
            request.user.sub
        );
    }

    // Quita una publicacion de los guardados del usuario.
    @Post(':id/quitar-guardado')
    @UseGuards(AuthGuard)
    quitarGuardado(
        @Param('id', ParseMongoIdPipe) id: string,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.quitarGuardado(
            id,
            request.user.sub
        );
    }

    // Comparte una publicacion con el usuario indicado en el cuerpo.
    // El remitente se obtiene del token, no del cuerpo de la peticion.
    @Post(':id/compartir')
    @UseGuards(AuthGuard)
    compartir(
        @Param('id', ParseMongoIdPipe) id: string,
        @Body() datos: CompartirPublicacionDto,
        @Req() request: RequestAutenticado
    ) {
        return this.publicacionesService.compartir(
            id,
            request.user.sub,
            datos.destinatarioId
        );
    }
}

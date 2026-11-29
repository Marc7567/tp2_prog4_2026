import { Controller, Get, NotFoundException, Param, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { Types } from 'mongoose';
import { AuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ActividadService } from './actividad.service.js';
import { UsuariosService } from './usuarios.service.js';

// Agrega a Request los datos del usuario que ya verifico AuthGuard.
interface RequestAutenticada extends Request {
    user: {
        sub: string;
        email: string;
        nombre: string;
        rol: string;
    };
}

@Controller('usuarios')
@UseGuards(AuthGuard)
export class UsuariosPublicosController {
    constructor(
        private readonly usuariosService: UsuariosService,
        private readonly actividadService: ActividadService
    ) { }

    // GET: Devuelve los datos publicos de un usuario y registra la visita.
    @Get(':id/perfil-publico')
    async obtenerPerfilPublico(
        @Param('id') id: string,
        @Req() req: RequestAutenticada,
    ) {
        // Verifica el formato del identificador antes de consultar MongoDB.
        if (!Types.ObjectId.isValid(id)) {
            throw new NotFoundException('El usuario no existe.');
        }

        // Busca el usuario usando el servicio que ya existe.
        const usuario = await this.usuariosService.buscarPorId(id);

        // No se muestran perfiles inexistentes o de cuentas deshabilitadas.
        if (!usuario || usuario.habilitado === false) {
            throw new NotFoundException('El usuario no existe.');
        }

        // Solo registramos visitas de otras personas, no las propias.
        if (req.user.sub !== id) {
            await this.actividadService.registrarVisitaPerfil(req.user.sub, id);
        }

        // Devolvemos solamente los datos necesarios para el perfil publico.
        // No incluimos la contrasena ni otros datos internos de la cuenta.
        return {
            id: usuario._id.toString(),
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            username: usuario.username,
            descripcion: usuario.descripcion,
            imagenPerfil: usuario.imagenPerfil,
            rol: usuario.rol,
            createdAt: usuario.createdAt
        };
    }
}

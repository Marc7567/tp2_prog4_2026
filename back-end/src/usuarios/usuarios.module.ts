import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Usuario, UsuarioSchema } from './schemas/usuario.schema.js';
import { Actividad, ActividadSchema } from './schemas/actividad.schema.js';
import { UsuariosService } from './usuarios.service.js';
import { ActividadService } from './actividad.service.js';
import { PerfilService } from './perfil.service.js';
import { UsuariosController } from './usuarios.controller.js';
import { PerfilController } from './perfil.controller.js';
import { UsuariosPublicosController } from './usuarios-publicos.controller.js';
import { ImagenesModule } from '../imagenes/imagenes.module.js';
import { AuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../common/guards/roles.guard.js';

@Module({
    imports: [
        // Registra los modelos que este modulo necesita consultar en MongoDB.
        MongooseModule.forFeature([
            { name: Usuario.name, schema: UsuarioSchema },
            { name: Actividad.name, schema: ActividadSchema },
        ]),

        // Permite reutilizar la funcionalidad de carga y gestion de imagenes.
        ImagenesModule
    ],
    controllers: [
        // Rutas de:
        // administracion y gestion de usuarios.
        UsuariosController,
        // para consultar y editar el perfil propio.
        PerfilController,
        // para consultar perfiles publicos de otros usuarios.
        UsuariosPublicosController
    ],

    providers: [
        // Servicios principales de usuarios y perfiles.
        UsuariosService,
        PerfilService,
        // Servicio que registra y consulta la actividad de los usuarios.
        ActividadService,
        // Guards utilizados para comprobar autenticacion y permisos.
        AuthGuard,
        RolesGuard
    ],
    // Permite que otros modulos reutilicen estos servicios.
    exports: [
        UsuariosService,
        ActividadService
    ]
})
export class UsuariosModule {}

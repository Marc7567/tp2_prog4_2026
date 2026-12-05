import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import { ActividadService } from '../usuarios/actividad.service.js';

@Injectable()
export class AuthService {
    constructor(
        private readonly usuariosService: UsuariosService,
        private readonly jwtService: JwtService,
        // Permite registrar cada inicio de sesion correcto.
        private readonly actividadService: ActividadService
    ) { }

    async login(
        email: string | undefined,
        username: string | undefined,
        password: string
    ) {
        // Exige un unico identificador: email o username.
        if (Boolean(email) === Boolean(username)) {
            throw new BadRequestException('Debes enviar email o username');
        }

        const usuario = await this.usuariosService.buscarParaLogin(
            email?.trim().toLowerCase(),
            username?.trim().toLowerCase()
        );

        if (!usuario) {
            throw new UnauthorizedException('Credenciales incorrectas');
        }

        // Impide el acceso a cuentas deshabilitadas.
        if (usuario.habilitado === false) {
            throw new UnauthorizedException('Esta cuenta esta deshabilitada');
        }

        // Compara la contrasena recibida con el hash almacenado.
        const passwordValida = await compare(
            password, usuario.password
        );

        if (!passwordValida) {
            throw new UnauthorizedException('Credenciales incorrectas');
        }

        // Guardamos el ingreso. (para estadistica ingreso por dia)
        await this.actividadService.registrarLogin(usuario._id.toString());

        // Datos que se guardan dentro del JWT.
        const payload = {
            sub: usuario._id.toString(),
            email: usuario.email,
            nombre: usuario.nombre,
            rol: usuario.rol,
        };

        // Generamos el token JWT utilizando this.jwtService
        // .signAsync(payload): genera el token con los datos del payload (datos del usuario)
        const accessToken = await this.jwtService.signAsync(payload);

        // convertimos el doc del usuario de MongoDB en un objeto.
        const resultado = usuario.toObject();

        // Devuelve el token y los datos del usuario.
        return {
            access_token: accessToken,
            usuario: {
                id: usuario._id.toString(),
                nombre: resultado.nombre,
                apellido: resultado.apellido,
                username: resultado.username,
                email: resultado.email,
                fechaNacimiento: resultado.fechaNacimiento,
                descripcion: resultado.descripcion,
                imagenPerfil: resultado.imagenPerfil,
                rol: resultado.rol,
                habilitado: resultado.habilitado ?? true,
                createdAt: resultado.createdAt,
                updatedAt: resultado.updatedAt
            }
        };
    }

    // Genara un nuevo Token con los datos recibidos
    async renovarToken(payload: {
        sub: string; email: string; nombre: string;
        rol: 'usuario' | 'administrador';
    }) {
        const access_token = await this.jwtService.signAsync(payload);

        return { access_token };
    }
}
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsuariosService } from '../../usuarios/usuarios.service.js';

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
        private readonly usuariosService: UsuariosService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();
        const authorization = request.headers.authorization;

        // Comprueba que exista el token y que tenga el formato Bearer
        if (!authorization?.startsWith('Bearer ')) {
            throw new UnauthorizedException('Token no proporcionado');
        }

        const token = authorization.slice(7);

        try {
            // Verifica el JWT para comprobar su firma y vigencia.
            const payload = await this.jwtService.verifyAsync(token);

            if (typeof payload.sub !== 'string') {
                throw new UnauthorizedException('Token invalido');
            }

            // buscamos al usuario
            const usuario = await this.usuariosService.buscarPorId(payload.sub);

            // verifica si exista la cuenta y este habilitado
            if (!usuario || usuario.habilitado === false) {
                throw new UnauthorizedException('Tu cuenta esta deshabilitada o ya no existe');
            }

            // guardamos los datos del usuario
            request.user = {
                sub: usuario._id.toString(),
                email: usuario.email,
                nombre: usuario.nombre,
                rol: usuario.rol,
            };

            return true;
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                throw error;
            }

            throw new UnauthorizedException('Token invalido o vencido');
        }
    }
}

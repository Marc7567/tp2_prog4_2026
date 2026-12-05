export interface Publicacion {
    _id: string;
    titulo: string;
    mensaje: string;
    imagen: string;
    autor: AutorPublicacion;
    cantidadMeGusta: number;
    meGustaUsuario: boolean;
    guardadaUsuario?: boolean;
    cantidadGuardados?: number;
    cantidadCompartidos?: number;
    createdAt: string;
    updatedAt: string;
}

export interface AutorPublicacion {
    _id: string;
    nombre: string;
    apellido: string;
    username: string;
    imagenPerfil: string;
}

export interface RespuestaPublicaciones {
    items: Publicacion[];
    total: number;
    offset?: number;
    limit?: number;
}

export interface RespuestaPublicacionesGuardadas {
    items: Publicacion[];
    total: number;
}

export interface UsuarioDestinatario {
    _id: string;
    nombre: string;
    apellido: string;
    username: string;
    imagenPerfil?: string;
}

export interface PublicacionCompartida {
    _id: string;
    publicacion: Publicacion;
    createdAt: string;
    compartidoPor: UsuarioDestinatario;
}

export interface RespuestaPublicacionesCompartidas {
    items: PublicacionCompartida[];
    total: number;
}
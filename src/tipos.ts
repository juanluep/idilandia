/** Tipos de datos compartidos para ficheros JSON y sistemas del juego */

export interface DatosEquilibrio {
  pantalla: {
    anchoLogico: number;
    altoMinimo: number;
  };
  mundo: {
    ancho: number;
    alto: number;
    tamanoCuadricula: number;
  };
  jugador: {
    velocidadBase: number;
    vidaMaximaBase: number;
    invulnerabilidadMs: number;
    radioColision: number;
  };
  joystick: {
    radioExterior: number;
    radioInterior: number;
    zonaMuerta: number;
  };
  oleadaInicial: {
    intervaloAparicionMs: number;
    intervaloMinimoMs: number;
    reduccionPorMinutoMs: number;
    maxEnemigosActivos: number;
    margenFueraDeVista: number;
  };
  feedback: {
    duracionGolpeEnemigoMs: number;
    empujeGolpe: number;
    duracionSacudidaCamaraMs: number;
    intensidadSacudida: number;
  };
}

export type TipoArma = 'disparo' | 'area' | 'orbita' | 'rebote' | 'apoyo' | 'rastro';

export interface DatosArma {
  nombre: string;
  tipo: TipoArma;
  dano: number;
  cadenciaMs: number;
  velocidadProyectil: number;
  alcance: number;
  tamanoProyectil: number;
}

export interface DatosPersonaje {
  id: string;
  nombre: string;
  inicial: string;
  color: string;
  colorSecundario: string;
  arma: DatosArma;
  frases: string[];
}

export interface DatosEnemigo {
  id: string;
  nombre: string;
  vida: number;
  velocidad: number;
  danoContacto: number;
  radioColision: number;
  color: string;
  colorDetalle: string;
}

export interface DimensionesLogicas {
  ancho: number;
  alto: number;
}

export interface MargenesSeguros {
  arriba: number;
  derecha: number;
  abajo: number;
  izquierda: number;
}

export interface Vector2D {
  x: number;
  y: number;
}

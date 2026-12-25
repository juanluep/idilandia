/** Tipos de datos compartidos para ficheros JSON y sistemas del juego */

export interface DatosOleada {
  desde_s: number;
  cada_s: number;
  cantidad: number;
  tipos: string[];
}

export interface AtaqueJefe {
  frase: string;
  tipo: 'embestida' | 'invoca_10_bugs' | 'confunde_controles_2s';
  cada_s?: number;
  al_vida_pct?: number[];
}

export interface DatosJefeFinal {
  id: string;
  nombre: string;
  titulo: string;
  sprite: string;
  aparece_s: number;
  vida: number;
  velocidad: number;
  dano: number;
  altoSpritePantalla: number;
  frasesEntrada: string[];
  ataques: AtaqueJefe[];
}

export interface DatosSecundarios {
  dani_urgente: {
    sprite: string;
    aparece_s: number;
    vida: number;
    lanza_tickets_cada_s: number;
  };
  alex_cruzado: {
    sprite: string;
    aparece_s: number;
    vida: number;
    reduce_dano_pct: number;
    radio: number;
  };
  don_javier: {
    sprite: string;
    probabilidad_por_partida: number;
    aparece_s: number;
    vida: number;
    dano: number;
    velocidad: number;
  };
  quino: {
    sprite: string;
    aparece_s: number[];
    cura: number;
  };
}

export interface DatosGantt {
  duracion_tarea_s: number;
  relojes_por_tarea: number;
  reloj_cada_s: number;
  premio: string;
  castigo: string;
}

export interface DatosInterrupcionesJefes {
  primera_s: number;
  cada_s: number;
  tarea_urgente: string;
  limite_s: number;
  castigo_dano: number;
}

export interface DatosActualizaciones {
  en_s: number[];
  duracion_s: number;
}

export interface DatosElefante {
  sprite: string;
  escala_inicial: number;
  escala_final: number;
  opacidad: number;
}

export type TipoActualizacionInNube = 'contabilidad' | 'rrhh' | 'campos';

export interface DatosEquilibrio {
  pantalla: {
    anchoLogico: number;
    altoMinimo: number;
  };
  mundo: {
    ancho: number;
    alto: number;
    tamanoCuadricula: number;
    escalaVelocidadMapa: number;
  };
  jugador: {
    invulnerabilidadMs: number;
    radioColision: number;
    altoSpritePantalla: number;
    duracionAvisoControlMs: number;
  };
  bocadillos: {
    retrasoInicialMs: number;
    intervaloMinMs: number;
    intervaloMaxMs: number;
    duracionBaseMs: number;
  };
  joystick: {
    radioExterior: number;
    radioInterior: number;
    zonaMuerta: number;
  };
  progresion: {
    xpBase: number;
    xpIncrementoNivel: number;
    opcionesPorNivel: number;
    radioRecogida: number;
    nivelEspecial: number;
  };
  oleadas: DatosOleada[];
  maxEnemigosEnPantalla: number;
  margenFueraDeVista: number;
  excelGiganteEnS: number[];
  jefeFinal: DatosJefeFinal;
  secundarios: DatosSecundarios;
  gantt: DatosGantt;
  interrupcionesJefes: DatosInterrupcionesJefes;
  actualizaciones: DatosActualizaciones;
  elefante: DatosElefante;
  feedback: {
    duracionGolpeEnemigoMs: number;
    empujeGolpe: number;
    duracionSacudidaCamaraMs: number;
    intensidadSacudida: number;
  };
}

export type TipoArma =
  | 'disparo'
  | 'area'
  | 'area_aleatoria'
  | 'orbita'
  | 'rebote'
  | 'apoyo'
  | 'rastro';

export interface DatosArma {
  nombre: string;
  tipo: TipoArma;
  dano: number;
  recarga_s: number;
  velocidadProyectil: number;
  alcance: number;
}

export interface EspecialNivel5 {
  nombre: string;
  efecto: string;
}

export interface DatosPersonaje {
  id: string;
  nombre: string;
  inicial: string;
  sprite: string;
  color: string;
  colorSecundario: string;
  vida: number;
  velocidad: number;
  posicionInicio: Vector2D;
  arma: DatosArma;
  especialNivel5: EspecialNivel5;
  frases: string[];
}

export interface DatosEnemigo {
  id: string;
  nombre: string;
  vida: number;
  velocidad: number;
  dano: number;
  xp: number;
  radioColision: number;
  color: string;
}

export interface DatosMejora {
  id: 'cafe' | 'refactor' | 'zapatillas' | 'backup' | 'iman' | 'pantalla' | 'revert' | 'cerveza';
  nombre: string;
  efecto: string;
  max: number;
  color: string;
}

export interface RectanguloColision {
  id: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface DatosOficina {
  ancho: number;
  alto: number;
  imagenFondo: string;
  colisiones: RectanguloColision[];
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

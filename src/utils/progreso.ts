/** Persistencia local de récords personales, iniciales y partidas en localStorage */

export interface PartidaPersonal {
  iniciales: string;
  personajeId: string;
  tiempoS: number;
  incidencias: number;
  victoria: boolean;
  fecha: string;
}

export interface ProgresoLocal {
  mejorTiempoS: number;
  mejoresBajas: number;
  victorias: number;
  partidasJugadas: number;
  ultimoPersonajeId: string;
  ocultarIntro: boolean;
  ultimasIniciales: string;
  victoriasPorPersonaje: Record<string, number>;
  mejoresPartidas: PartidaPersonal[];
}

const CLAVE_STORAGE = 'la_actualizacion_progreso_v1';

const PROGRESO_DEFECTO: ProgresoLocal = {
  mejorTiempoS: 0,
  mejoresBajas: 0,
  victorias: 0,
  partidasJugadas: 0,
  ultimoPersonajeId: 'ruben',
  ocultarIntro: false,
  ultimasIniciales: 'IDI',
  victoriasPorPersonaje: {},
  mejoresPartidas: [],
};

export function cargarProgreso(): ProgresoLocal {
  try {
    const raw = window.localStorage.getItem(CLAVE_STORAGE);
    if (!raw) return { ...PROGRESO_DEFECTO, victoriasPorPersonaje: {}, mejoresPartidas: [] };
    const parsed = JSON.parse(raw) as Partial<ProgresoLocal>;
    return {
      mejorTiempoS: Number(parsed.mejorTiempoS) || 0,
      mejoresBajas: Number(parsed.mejoresBajas) || 0,
      victorias: Number(parsed.victorias) || 0,
      partidasJugadas: Number(parsed.partidasJugadas) || 0,
      ultimoPersonajeId:
        typeof parsed.ultimoPersonajeId === 'string' && parsed.ultimoPersonajeId
          ? parsed.ultimoPersonajeId
          : 'ruben',
      ocultarIntro: Boolean(parsed.ocultarIntro),
      ultimasIniciales:
        typeof parsed.ultimasIniciales === 'string' && parsed.ultimasIniciales.length === 3
          ? parsed.ultimasIniciales.toUpperCase()
          : 'IDI',
      victoriasPorPersonaje:
        parsed.victoriasPorPersonaje && typeof parsed.victoriasPorPersonaje === 'object'
          ? { ...parsed.victoriasPorPersonaje }
          : {},
      mejoresPartidas: Array.isArray(parsed.mejoresPartidas)
        ? parsed.mejoresPartidas.slice(0, 5)
        : [],
    };
  } catch {
    return { ...PROGRESO_DEFECTO, victoriasPorPersonaje: {}, mejoresPartidas: [] };
  }
}

export function guardarUltimoPersonaje(personajeId: string): void {
  const actual = cargarProgreso();
  actual.ultimoPersonajeId = personajeId;
  guardarProgreso(actual);
}

export function guardarOcultarIntro(ocultar: boolean): void {
  const actual = cargarProgreso();
  actual.ocultarIntro = ocultar;
  guardarProgreso(actual);
}

export function guardarUltimasIniciales(iniciales: string): void {
  const actual = cargarProgreso();
  actual.ultimasIniciales = iniciales.toUpperCase().slice(0, 3).padEnd(3, 'A');
  guardarProgreso(actual);
}

export function guardarPartidaPersonal(entrada: Omit<PartidaPersonal, 'fecha'>): ProgresoLocal {
  const actual = cargarProgreso();
  actual.ultimasIniciales = entrada.iniciales.toUpperCase().slice(0, 3).padEnd(3, 'A');

  const nueva: PartidaPersonal = {
    ...entrada,
    iniciales: actual.ultimasIniciales,
    fecha: new Date().toISOString(),
  };

  actual.mejoresPartidas = [...actual.mejoresPartidas, nueva]
    .sort((a, b) => {
      if (a.victoria !== b.victoria) return a.victoria ? -1 : 1;
      if (b.tiempoS !== a.tiempoS) return b.tiempoS - a.tiempoS;
      return b.incidencias - a.incidencias;
    })
    .slice(0, 5);

  guardarProgreso(actual);
  return actual;
}

export function registrarResultadoPartida(
  personajeId: string,
  tiempoS: number,
  bajas: number,
  victoria: boolean
): { progreso: ProgresoLocal; esNuevoRecordTiempo: boolean } {
  const actual = cargarProgreso();
  const esNuevoRecordTiempo = tiempoS > actual.mejorTiempoS;

  actual.partidasJugadas += 1;
  actual.ultimoPersonajeId = personajeId;
  if (tiempoS > actual.mejorTiempoS) actual.mejorTiempoS = tiempoS;
  if (bajas > actual.mejoresBajas) actual.mejoresBajas = bajas;
  if (victoria) {
    actual.victorias += 1;
    actual.victoriasPorPersonaje[personajeId] =
      (actual.victoriasPorPersonaje[personajeId] ?? 0) + 1;
  }

  guardarProgreso(actual);
  return { progreso: actual, esNuevoRecordTiempo };
}

function guardarProgreso(progreso: ProgresoLocal): void {
  try {
    window.localStorage.setItem(CLAVE_STORAGE, JSON.stringify(progreso));
  } catch {
    // Ignorar si el navegador bloquea almacenamiento local
  }
}

export function formatearTiempo(segundosTotales: number): string {
  const s = Math.max(0, Math.floor(segundosTotales));
  const min = Math.floor(s / 60);
  const seg = s % 60;
  return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
}

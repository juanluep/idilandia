/** Cliente de la API global de Ranking (/api/ranking) con respaldo en caché local */

export interface RegistroRanking {
  id: string;
  iniciales: string;
  personajeId: string;
  tiempoS: number;
  incidencias: number;
  victoria: boolean;
  fecha: string;
}

export interface RespuestaRanking {
  top5: RegistroRanking[];
  totalPartidas: number;
  desdeCache?: boolean;
}

export interface RespuestaEnvioRanking {
  ok: boolean;
  posicionGlobal?: number;
  entroEnTop5?: boolean;
  top5?: RegistroRanking[];
  error?: string;
}

const CLAVE_CACHE_GLOBAL = 'la_actualizacion_ranking_global_cache_v1';

export const ALFABETO_INICIALES = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÑ0123456789';

export function sanearInicialesCliente(raw: string): string {
  const limpio = raw
    .toUpperCase()
    .replace(/[^A-ZÑ0-9]/g, '')
    .slice(0, 3);
  return limpio.padEnd(3, 'A');
}

function leerCacheGlobal(): RegistroRanking[] {
  try {
    const raw = window.localStorage.getItem(CLAVE_CACHE_GLOBAL);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegistroRanking[]) : [];
  } catch {
    return [];
  }
}

function guardarCacheGlobal(top5: RegistroRanking[]): void {
  try {
    window.localStorage.setItem(CLAVE_CACHE_GLOBAL, JSON.stringify(top5.slice(0, 5)));
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export async function obtenerRankingGlobal(): Promise<RespuestaRanking> {
  try {
    const res = await fetch('./api/ranking', {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const datos = (await res.json()) as { top5?: RegistroRanking[]; totalPartidas?: number };
    const top5 = Array.isArray(datos.top5) ? datos.top5.slice(0, 5) : [];
    guardarCacheGlobal(top5);
    return {
      top5,
      totalPartidas: Number(datos.totalPartidas) || top5.length,
      desdeCache: false,
    };
  } catch {
    const cache = leerCacheGlobal();
    return {
      top5: cache,
      totalPartidas: cache.length,
      desdeCache: true,
    };
  }
}

export async function enviarPuntuacionGlobal(payload: {
  iniciales: string;
  personajeId: string;
  tiempoS: number;
  incidencias: number;
  victoria: boolean;
}): Promise<RespuestaEnvioRanking> {
  try {
    const res = await fetch('./api/ranking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        ...payload,
        iniciales: sanearInicialesCliente(payload.iniciales),
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const datos = (await res.json()) as RespuestaEnvioRanking;
    if (Array.isArray(datos.top5)) {
      guardarCacheGlobal(datos.top5);
    }
    return { ...datos, ok: true };
  } catch {
    return { ok: false, error: 'Sin conexión con el servidor' };
  }
}

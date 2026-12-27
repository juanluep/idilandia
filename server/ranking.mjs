import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';

/**
 * Micro-servicio sin dependencias para el ranking global de «La Actualización».
 * Persiste los registros en JSON con escritura atómica (tmp + rename) en /data/ranking.json.
 * Se usa tanto en producción dentro del contenedor Docker (127.0.0.1:3001 tras nginx)
 * como en desarrollo local como middleware de Vite (/api/ranking).
 */

const MAX_REGISTROS_GUARDADOS = 200;

export function sanearIniciales(raw) {
  const limpio = String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-ZÑ0-9]/g, '')
    .slice(0, 3);
  return limpio.padEnd(3, 'A');
}

export function compararRegistros(a, b) {
  // Las victorias van por encima de las derrotas; después manda el mayor tiempo y las incidencias
  if (Boolean(a.victoria) !== Boolean(b.victoria)) {
    return a.victoria ? -1 : 1;
  }
  if (b.tiempoS !== a.tiempoS) return b.tiempoS - a.tiempoS;
  if (b.incidencias !== a.incidencias) return b.incidencias - a.incidencias;
  return String(a.fecha ?? '').localeCompare(String(b.fecha ?? ''));
}

export function crearAlmacenRanking(rutaArchivo) {
  let colaEscritura = Promise.resolve();

  async function leerDatos() {
    try {
      const contenido = await fs.readFile(rutaArchivo, 'utf8');
      const parsed = JSON.parse(contenido);
      const registros = Array.isArray(parsed?.registros) ? parsed.registros : [];
      return { registros };
    } catch {
      return { registros: [] };
    }
  }

  async function guardarDatos(datos) {
    const dir = path.dirname(rutaArchivo);
    await fs.mkdir(dir, { recursive: true });
    const tmp = `${rutaArchivo}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(datos, null, 2), 'utf8');
    await fs.rename(tmp, rutaArchivo);
  }

  async function obtenerResumen() {
    const datos = await leerDatos();
    const ordenados = [...datos.registros].sort(compararRegistros);
    return {
      top5: ordenados.slice(0, 5),
      totalPartidas: ordenados.length,
    };
  }

  function registrarPartida(entrada) {
    const tarea = colaEscritura.then(async () => {
      const datos = await leerDatos();
      const iniciales = sanearIniciales(entrada?.iniciales);
      const personajeId = String(entrada?.personajeId ?? 'ruben')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 24) || 'ruben';
      const tiempoS = Math.max(0, Math.min(3600, Math.floor(Number(entrada?.tiempoS) || 0)));
      const incidencias = Math.max(0, Math.min(50000, Math.floor(Number(entrada?.incidencias) || 0)));
      const victoria = Boolean(entrada?.victoria);

      const registro = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        iniciales,
        personajeId,
        tiempoS,
        incidencias,
        victoria,
        fecha: new Date().toISOString(),
      };

      const combinados = [...datos.registros, registro].sort(compararRegistros);
      const posicionGlobal = combinados.findIndex((r) => r.id === registro.id) + 1;
      const recortados = combinados.slice(0, MAX_REGISTROS_GUARDADOS);

      await guardarDatos({ registros: recortados });

      return {
        ok: true,
        registro,
        posicionGlobal,
        entroEnTop5: posicionGlobal > 0 && posicionGlobal <= 5,
        top5: recortados.slice(0, 5),
        totalPartidas: recortados.length,
      };
    });

    colaEscritura = tarea.catch(() => {});
    return tarea;
  }

  return { obtenerResumen, registrarPartida };
}

function leerCuerpoJson(req, maxBytes = 8192) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const trozos = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Cuerpo demasiado grande'));
        req.destroy();
        return;
      }
      trozos.push(chunk);
    });
    req.on('end', () => {
      try {
        const texto = Buffer.concat(trozos).toString('utf8');
        resolve(texto ? JSON.parse(texto) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function crearManejadorHttpRanking(rutaArchivo) {
  const almacen = crearAlmacenRanking(rutaArchivo);

  return async function manejarPeticion(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    try {
      if (req.method === 'GET') {
        const resumen = await almacen.obtenerResumen();
        res.statusCode = 200;
        res.end(JSON.stringify(resumen));
        return;
      }

      if (req.method === 'POST') {
        const cuerpo = await leerCuerpoJson(req);
        const resultado = await almacen.registrarPartida(cuerpo);
        res.statusCode = 201;
        res.end(JSON.stringify(resultado));
        return;
      }

      res.statusCode = 405;
      res.end(JSON.stringify({ error: 'Método no permitido' }));
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Petición no válida' }));
    }
  };
}

// Arranque autónomo cuando se ejecuta directamente en Docker: `node /app/server/ranking.mjs`
const esEntradaDirecta =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (esEntradaDirecta) {
  const puerto = Number(process.env.RANKING_PORT || 3001);
  const ruta = process.env.RANKING_FILE || '/data/ranking.json';
  const manejar = crearManejadorHttpRanking(ruta);

  const servidor = http.createServer((req, res) => {
    const url = (req.url || '/').split('?')[0];
    if (url === '/api/ranking' || url === '/ranking') {
      void manejar(req, res);
      return;
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'No encontrado' }));
  });

  servidor.listen(puerto, '127.0.0.1', () => {
    console.log(`API Ranking escuchando en http://127.0.0.1:${puerto} (${ruta})`);
  });
}

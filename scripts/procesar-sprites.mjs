import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const DIR_ORIGINALES = path.resolve('assets/originales');
const DIR_SALIDA_SPRITES = path.resolve('public/sprites');
const DIR_SALIDA_MAPA = path.resolve('public/mapa');
const ALTO_OBJETIVO = 128;

const EXTENSIONES_VALIDAS = new Set(['.png', '.jpg', '.jpeg']);

/** Mapa explícito para nombres especiales en assets/originales */
const ALIAS_ARCHIVOS = {
  'robot juanlu': 'juanlu_robot',
  'don_javier': 'don_javier',
  'dani_urgente': 'dani_urgente',
};

/** Archivos de originales que no son sprites de personajes */
const IGNORAR_SPRITES = new Set(['oficina', 'image']);

function normalizarId(nombreArchivo) {
  const base = path.parse(nombreArchivo).name.trim().toLowerCase();
  if (ALIAS_ARCHIVOS[base]) return ALIAS_ARCHIVOS[base];
  return base.replace(/\s+/g, '_');
}

function esMagentaFuerte(r, g, b) {
  return r >= 165 && b >= 165 && g <= 125 && Math.min(r, b) - g >= 70 && Math.abs(r - b) <= 65;
}

function esMagentaBorde(r, g, b) {
  return r >= 125 && b >= 125 && g <= 150 && Math.min(r, b) - g >= 34 && Math.abs(r - b) <= 75;
}

function quitarMagenta(data, ancho, alto) {
  const total = ancho * alto;
  const visitado = new Uint8Array(total);
  const cola = new Int32Array(total);
  let inicio = 0;
  let fin = 0;

  const intentarEncolar = (idx) => {
    if (visitado[idx]) return;
    const off = idx * 4;
    if (esMagentaBorde(data[off], data[off + 1], data[off + 2])) {
      visitado[idx] = 1;
      cola[fin++] = idx;
    }
  };

  // Semillas desde los 4 bordes exteriores
  for (let x = 0; x < ancho; x++) {
    intentarEncolar(x);
    intentarEncolar((alto - 1) * ancho + x);
  }
  for (let y = 1; y < alto - 1; y++) {
    intentarEncolar(y * ancho);
    intentarEncolar(y * ancho + (ancho - 1));
  }

  // Flood-fill 4-conectado del fondo magenta
  while (inicio < fin) {
    const idx = cola[inicio++];
    data[idx * 4 + 3] = 0;

    const x = idx % ancho;
    const y = (idx - x) / ancho;

    if (x > 0) intentarEncolar(idx - 1);
    if (x + 1 < ancho) intentarEncolar(idx + 1);
    if (y > 0) intentarEncolar(idx - ancho);
    if (y + 1 < alto) intentarEncolar(idx + ancho);
  }

  // Segunda pasada: eliminar huecos cerrados de magenta puro (p. ej. correa de la pala)
  for (let i = 0; i < total; i++) {
    const off = i * 4;
    if (data[off + 3] === 0) continue;
    if (esMagentaFuerte(data[off], data[off + 1], data[off + 2])) {
      data[off + 3] = 0;
    }
  }

  // Tercera pasada (2 iteraciones): limpiar halo rosado del borde por compresión JPEG
  for (let pasada = 0; pasada < 2; pasada++) {
    const aBorrar = [];
    for (let y = 0; y < alto; y++) {
      for (let x = 0; x < ancho; x++) {
        const idx = y * ancho + x;
        const off = idx * 4;
        if (data[off + 3] === 0) continue;

        const tocaTransparente =
          (x > 0 && data[(idx - 1) * 4 + 3] === 0) ||
          (x + 1 < ancho && data[(idx + 1) * 4 + 3] === 0) ||
          (y > 0 && data[(idx - ancho) * 4 + 3] === 0) ||
          (y + 1 < alto && data[(idx + ancho) * 4 + 3] === 0);

        if (!tocaTransparente) continue;

        const r = data[off];
        const g = data[off + 1];
        const b = data[off + 2];
        const excesoMagenta = Math.min(r, b) - g;

        if (excesoMagenta >= 22 && Math.abs(r - b) <= 75 && r + b >= 200 && g <= 165) {
          aBorrar.push(idx);
        } else if (excesoMagenta >= 14 && Math.abs(r - b) <= 65) {
          // Neutralizar leve tinte magenta en píxeles de contorno oscuro
          const limite = Math.min(255, g + 8);
          data[off] = Math.min(r, limite);
          data[off + 2] = Math.min(b, limite);
        }
      }
    }
    for (const idx of aBorrar) {
      data[idx * 4 + 3] = 0;
    }
  }
}

function calcularRecorte(data, ancho, alto) {
  let minX = ancho;
  let minY = alto;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const alpha = data[(y * ancho + x) * 4 + 3];
      if (alpha > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return null;
  }

  return {
    left: minX,
    top: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

async function procesarSprite(rutaEntrada, rutaSalida) {
  const { data, info } = await sharp(rutaEntrada)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const buffer = Buffer.from(data);
  quitarMagenta(buffer, info.width, info.height);

  const recorte = calcularRecorte(buffer, info.width, info.height);
  if (!recorte) {
    throw new Error(`No quedaron píxeles visibles tras limpiar magenta en ${rutaEntrada}`);
  }

  const anchoEscalado = Math.max(1, Math.round((recorte.width / recorte.height) * ALTO_OBJETIVO));

  await sharp(buffer, {
    raw: {
      width: info.width,
      height: info.height,
      channels: 4,
    },
  })
    .extract(recorte)
    .resize(anchoEscalado, ALTO_OBJETIVO, {
      kernel: sharp.kernel.nearest,
      fit: 'fill',
    })
    .png({ compressionLevel: 9 })
    .toFile(rutaSalida);

  return { ancho: anchoEscalado, alto: ALTO_OBJETIVO };
}

async function main() {
  await fs.mkdir(DIR_SALIDA_SPRITES, { recursive: true });
  await fs.mkdir(DIR_SALIDA_MAPA, { recursive: true });

  const archivos = await fs.readdir(DIR_ORIGINALES);
  let procesados = 0;

  for (const archivo of archivos) {
    const ext = path.extname(archivo).toLowerCase();
    if (!EXTENSIONES_VALIDAS.has(ext)) continue;

    const rutaOrigen = path.join(DIR_ORIGINALES, archivo);
    const id = normalizarId(archivo);

    if (id === 'oficina') {
      // Copiar el plano real Oficina.jpeg tal cual (ya trae los puestos y distribución reales)
      await fs.copyFile(rutaOrigen, path.join(DIR_SALIDA_MAPA, 'oficina.jpeg'));
      console.log(`Mapa copiado tal cual: ${archivo} -> public/mapa/oficina.jpeg`);
      continue;
    }

    if (IGNORAR_SPRITES.has(id)) {
      console.log(`Omitido: ${archivo}`);
      continue;
    }

    const rutaDestino = path.join(DIR_SALIDA_SPRITES, `${id}.png`);
    const dims = await procesarSprite(rutaOrigen, rutaDestino);
    console.log(`Sprite listo: ${archivo} -> public/sprites/${id}.png (${dims.ancho}x${dims.alto})`);
    procesados++;
  }

  console.log(`\nTotal sprites procesados: ${procesados}`);
}

main().catch((err) => {
  console.error('Error procesando sprites:', err);
  process.exit(1);
});

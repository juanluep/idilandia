import Phaser from 'phaser';
import type { DatosPersonaje } from '../tipos';

/**
 * Genera texturas pixelart cuidadas por código:
 * - Proyectil/arma única pixelart para los 10 personajes
 * - Los 5 enemigos comunes (bug, correo, ticket, cron caído, Excel gigante)
 * - Gemas de XP pixelart por valor
 * - Iconos pixelart del marcador (corazón, reloj, mini bug)
 * - Sombra de pies, partícula y respaldo provisional si faltara algún sprite
 */
export function crearTexturasPixelArt(
  escena: Phaser.Scene,
  personaje: DatosPersonaje,
  tamanoCuadricula: number
): void {
  crearTexturaSueloRespaldo(escena, tamanoCuadricula);
  crearTexturaJugadorRespaldo(escena, personaje);
  crearTexturaBaleroRespaldo(escena);
  crearTexturaSombraPies(escena);
  crearTexturasEnemigos(escena);
  crearTexturasProyectilesPersonajes(escena);
  crearTexturasGemasXP(escena);
  crearTexturasFase3(escena);
  crearTexturaIconoCorazon(escena);
  crearTexturaIconoReloj(escena);
  crearTexturaIconoBugMini(escena);
  crearTexturaParticula(escena);
}

/** Pinta un mapa ASCII en píxeles nítidos */
function pintarMatrizPixel(
  ctx: CanvasRenderingContext2D,
  filas: string[],
  paleta: Record<string, string>,
  escala = 1
): void {
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < filas.length; y++) {
    const fila = filas[y];
    for (let x = 0; x < fila.length; x++) {
      const clave = fila[x];
      const color = paleta[clave];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * escala, y * escala, escala, escala);
    }
  }
}

function crearDesdeMatriz(
  escena: Phaser.Scene,
  clave: string,
  filas: string[],
  paleta: Record<string, string>,
  escala = 2
): void {
  if (escena.textures.exists(clave)) return;
  const ancho = filas[0].length * escala;
  const alto = filas.length * escala;
  const canvasTex = escena.textures.createCanvas(clave, ancho, alto);
  if (!canvasTex) return;
  pintarMatrizPixel(canvasTex.getContext(), filas, paleta, escala);
  canvasTex.refresh();
}

function crearTexturaSueloRespaldo(escena: Phaser.Scene, tamano: number): void {
  const clave = 'suelo_cuadricula';
  if (escena.textures.exists(clave)) return;
  const canvasTex = escena.textures.createCanvas(clave, tamano, tamano);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, tamano, tamano);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, tamano, 1);
  ctx.fillRect(0, 0, 1, tamano);
  canvasTex.refresh();
}

function crearTexturaJugadorRespaldo(escena: Phaser.Scene, personaje: DatosPersonaje): void {
  const clave = `jugador_${personaje.id}`;
  if (escena.textures.exists(clave)) return;

  const ancho = 54;
  const alto = 96;
  const canvasTex = escena.textures.createCanvas(clave, ancho, alto);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(11, 8, 32, 40);
  ctx.fillStyle = '#fed7aa';
  ctx.fillRect(14, 11, 26, 34);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(11, 48, 32, 34);
  ctx.fillStyle = personaje.color;
  ctx.fillRect(14, 51, 26, 28);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(14, 82, 9, 12);
  ctx.fillRect(31, 82, 9, 12);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(personaje.inicial.toUpperCase(), 27, 28);
  canvasTex.refresh();
}

function crearTexturaBaleroRespaldo(escena: Phaser.Scene): void {
  const clave = 'jefe_balero_respaldo';
  if (escena.textures.exists(clave)) return;
  const canvasTex = escena.textures.createCanvas(clave, 84, 128);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(10, 10, 64, 108);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(16, 16, 52, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', 42, 64);
  canvasTex.refresh();
}

function crearTexturaSombraPies(escena: Phaser.Scene): void {
  crearDesdeMatriz(
    escena,
    'sombra_pies',
    [
      '....XXXXXXXX....',
      '..XXXXXXXXXXXX..',
      '.XXXXXXXXXXXXXX.',
      '.XXXXXXXXXXXXXX.',
      '..XXXXXXXXXXXX..',
      '....XXXXXXXX....',
    ],
    { X: 'rgba(15, 23, 42, 0.44)' },
    2
  );
}

/** Los 5 enemigos comunes con pixelart cuidado y siluetas muy reconocibles */
function crearTexturasEnemigos(escena: Phaser.Scene): void {
  // 1. Bug — ciber-escarabajo rojo (36x36)
  crearDesdeMatriz(
    escena,
    'enemigo_bug',
    [
      '....c........c....',
      '.....k......k.....',
      '......k....k......',
      '....k..kkkk..k....',
      '...k..kddddk..k...',
      '..k..kdYddYdk..k..',
      '.....kdkddkdk.....',
      '..kk.khhhhhhk.kk..',
      '.k..khHRRRRHhk..k.',
      '....kRRkRRkRRk....',
      '..kk.kRRkRRk.kk...',
      '.k..kRRRkRRRk..k..',
      '....kRRdkdRRk.....',
      '..kk.kRdkdRk.kk...',
      '.k..k.kdkdk.k..k..',
      '....k..kkk..k.....',
      '....ssssssssss....',
      '.....ssssssss.....',
    ],
    {
      k: '#0f172a',
      d: '#7f1d1d',
      R: '#ef4444',
      h: '#f87171',
      H: '#fecaca',
      Y: '#fde047',
      c: '#38bdf8',
      s: 'rgba(15, 23, 42, 0.34)',
    },
    2
  );

  // 2. Correo — sobre volador urgente con sello rojo (34x26)
  crearDesdeMatriz(
    escena,
    'enemigo_correo',
    [
      '..kkkkkkkkkkkkk..',
      '.kwwwwwwwwwwwwwk.',
      '.kwkwwwwwwwwwkwk.',
      '.kwwkwwwwwwwkwwk.',
      'kwwwwkwwRwwkwwwwk',
      'kwwwwwkRRRkwwwwwk',
      'kwwwwkwwRwwkwwwwk',
      '.kwwkwwkdkwwkwwk.',
      '.kwkwwwwwwwwwwwk.',
      '.kbbbbbbbbbbbbbk.',
      '..kkkkkkkkkkkkk..',
      '....sssssssss....',
    ],
    {
      k: '#0f172a',
      w: '#f8fafc',
      b: '#bfdbfe',
      R: '#ef4444',
      d: '#991b1b',
      s: 'rgba(15, 23, 42, 0.30)',
    },
    2
  );

  // 3. Ticket — ticket naranja/amarillo de soporte enfadado (36x34)
  crearDesdeMatriz(
    escena,
    'enemigo_ticket',
    [
      '..kkkkkkkkkkkkkk..',
      '.kYYYYYYYYYYYYYYk.',
      '.kYHHHHHHHHHHHHYk.',
      'kYYkYYkYYYYkYYkYYk',
      'kYYYoYkoYYokYoYYYk',
      'kYYYYYYkkkkYYYYYYk',
      '.kYYYYYYYYYYYYYYk.',
      'kYYooooooooooooYYk',
      'kYYYYkYYYYYYkYYYYk',
      'kYYYYYkYYYYkYYYYYk',
      '.kYYYYkYYYYkYYYYk.',
      '.kYYYYYYYYYYYYYYk.',
      '.kooooooooooooook.',
      '..kkoookkoookokk..',
      '...kk...kk...kk...',
      '....ssssssssss....',
    ],
    {
      k: '#1c1917',
      Y: '#f59e0b',
      H: '#fde68a',
      o: '#b45309',
      s: 'rgba(15, 23, 42, 0.34)',
    },
    2
  );

  // 4. Cron caído — despertador morado-rojo roto echando chispas (38x38)
  crearDesdeMatriz(
    escena,
    'enemigo_cron_caido',
    [
      '..y...kk...kk...y..',
      '...y.kRRk.kRRk.y...',
      '.....kRRkkkRRk.....',
      '....kkpppppppkk....',
      '...kppwwwwwwwppk...',
      '..kppwwkwwkwkwwpk..',
      '..kpwwwkwwkwkwwpk..',
      '..kpwwkwkwkwwkwpk..',
      '..kpwwwRwwwRwwwpk..',
      '..kpwwwwRRRwwwwpk..',
      '..kppwwRwwwRwwppk..',
      '...kppwwwwwwwppk...',
      '....kkpppppppkk....',
      '.....kdk...kdk.....',
      '....kddk...kddk....',
      '....kkk.....kkk....',
      '.....sssssssss.....',
    ],
    {
      k: '#0f172a',
      p: '#7e22ce',
      d: '#4c1d95',
      w: '#f3e8ff',
      R: '#ef4444',
      y: '#facc15',
      s: 'rgba(15, 23, 42, 0.36)',
    },
    2
  );

  // 5. Excel gigante — monstruosa hoja de cálculo verde furiosa (66x66)
  crearDesdeMatriz(
    escena,
    'enemigo_excel_gigante',
    [
      '..kkkkkkkkkkkkkkkkkk..',
      '.kGGGGGGGGGGGGGGGGGGk.',
      '.kGHHHHHHHHHHHHHHHHGk.',
      '.kGggggggkggggggggGGk.',
      '.kGgkkkkggkkkkggggGGk.',
      '.kGgkkYYkkYYkkggggGGk.',
      '.kGggggggkggggggggGGk.',
      '.kGkkkkkkkkkkkkkkkkGk.',
      '.kGwwkwwwkwwwkwwwkGGk.',
      '.kGwkwwwwkwwwkwwwkGGk.',
      '.kGkkkkkkkkkkkkkkkkGk.',
      '.kGwwkXXwkXXwkwwwkGGk.',
      '.kGwwwXXwXXwwkwwwkGGk.',
      '.kGwwwwXXXwwwkwwwkGGk.',
      '.kGwwwXXwXXwwkwwwkGGk.',
      '.kGwwkXXwkXXwkwwwkGGk.',
      '.kGkkkkkkkkkkkkkkkkGk.',
      '.kGddddddddddddddddGk.',
      '.kddddddddddddddddddk.',
      '..kkkkkkkkkkkkkkkkkk..',
      '...ssssssssssssssss...',
    ],
    {
      k: '#052e16',
      G: '#16a34a',
      g: '#22c55e',
      H: '#86efac',
      d: '#14532d',
      w: '#f0fdf4',
      X: '#15803d',
      Y: '#fde047',
      s: 'rgba(15, 23, 42, 0.38)',
    },
    3
  );
}

/** Gemas de XP pixelart diferenciadas por valor */
function crearTexturasGemasXP(escena: Phaser.Scene): void {
  const crearGema = (clave: string, borde: string, cuerpo: string, brillo: string, escala = 2) => {
    crearDesdeMatriz(
      escena,
      clave,
      [
        '...kk...',
        '..kHHk..',
        '.kHccck.',
        'kHccccck',
        'kcccccck',
        '.kcccck.',
        '..kcck..',
        '...kk...',
      ],
      { k: borde, c: cuerpo, H: brillo },
      escala
    );
  };

  crearGema('gema_xp_1', '#0c4a6e', '#38bdf8', '#e0f2fe', 2);
  crearGema('gema_xp_2', '#14532d', '#22c55e', '#dcfce7', 2);
  crearGema('gema_xp_3', '#78350f', '#facc15', '#fef9c3', 2);
  crearGema('gema_xp_10', '#581c87', '#e879f9', '#fdf4ff', 3);
}

/** Crea un proyectil pixelart característico para cada uno de los 10 personajes */
function crearTexturasProyectilesPersonajes(escena: Phaser.Scene): void {
  // 1. Rubén — Pala de pádel
  crearDesdeMatriz(
    escena,
    'proyectil_ruben',
    [
      '.....kkkkkk.....',
      '...kkbbbbbbkk...',
      '..kbbkbYYbkbkk..',
      '.kbbbbbYYkbbbbk.',
      '.kbkbYYYYYYkbkk.',
      '.kbbbkbYYkbbbbk.',
      '..kbbkbYYbkbbk..',
      '...kbbkbbkbbk...',
      '....kkbbbbkk....',
      '.....kddddk.....',
      '......kwwk......',
      '......kwwk......',
      '......kggk......',
      '......kwwk......',
      '......kkkk......',
    ],
    {
      k: '#0f172a',
      b: '#1e40af',
      d: '#1d4ed8',
      Y: '#facc15',
      w: '#f8fafc',
      g: '#94a3b8',
    },
    2
  );

  // 2. Mike — Consultas SQL Server
  crearDesdeMatriz(
    escena,
    'proyectil_mike',
    [
      '...kkkkkkkkkk...',
      '..kHccccccccHk..',
      '.kccHHHHHHHHcck.',
      '..kkkkkkkkkkkk..',
      '.kbbBBBBBBBBbbk.',
      '.kbBccBBBBccBbk.',
      '.kbbBBBBBBBBbbk.',
      '..kkkkkkkkkkkk..',
      '.kddbbbbbbbbddk.',
      '.kdbccbbbbccdbk.',
      '.kddbbbbbbbbddk.',
      '..kddddddddddk..',
      '...kkkkkkkkkk...',
    ],
    {
      k: '#0f172a',
      H: '#e0f2fe',
      c: '#38bdf8',
      B: '#0284c7',
      b: '#0369a1',
      d: '#1e3a8a',
    },
    2
  );

  // 3. Juan — Montadito andaluz
  crearDesdeMatriz(
    escena,
    'proyectil_juan',
    [
      '...kkkkkkkkkk...',
      '..kHppHppHpppk..',
      '.kppppDppDppppk.',
      '.kppppppppppppk.',
      'kGggGgGGgGgGggGk',
      'kGttjtttjjtttGGk',
      '.kqqjqqqjjqqqqk.',
      '.kbbbbbbbbbbbbk.',
      '..kbbDDDDDDbbk..',
      '...kkkkkkkkkk...',
      '....ssssssss....',
    ],
    {
      k: '#1c1917',
      H: '#fef3c7',
      p: '#f59e0b',
      D: '#b45309',
      G: '#16a34a',
      g: '#4ade80',
      t: '#ef4444',
      j: '#fda4af',
      q: '#fde047',
      b: '#d97706',
      s: 'rgba(15, 23, 42, 0.28)',
    },
    2
  );

  // 4. Eduardo — Zapatilla de Sprint
  crearDesdeMatriz(
    escena,
    'proyectil_eduardo',
    [
      '......kkkkk.....',
      '.....kbbbbkk....',
      '..cc.kbwwbbbk...',
      '....kbbbbbbbwk..',
      '.cc.kbbYbbbwbbk.',
      '....kbbYYbbbbbkk',
      '..cckbbbbbbbbbbk',
      '....kwwwwwwwwwwk',
      '....kggggggggggk',
      '.....kkkkkkkkkk.',
    ],
    {
      k: '#0f172a',
      b: '#2563eb',
      w: '#f8fafc',
      Y: '#a3e635',
      g: '#22c55e',
      c: '#38bdf8',
    },
    2
  );

  // 5. Enrique — Aceituna de Dos Hermanas
  crearDesdeMatriz(
    escena,
    'proyectil_enrique',
    [
      '....kkkkkk....',
      '..kkggggggkk..',
      '.kggHHggggggk.',
      '.kgHggggggggk.',
      'kgggggkkgggggk',
      'kggggkRRkggggk',
      'kggggkRrkggggk',
      'kgggggkkgggggk',
      '.kggddddddggk.',
      '.kddddddddddk.',
      '..kkddddddkk..',
      '....kkkkkk....',
    ],
    {
      k: '#14532d',
      H: '#ecfccb',
      g: '#84cc16',
      d: '#4d7c0f',
      R: '#ef4444',
      r: '#b91c1c',
    },
    2
  );

  // 6. Vicky — Espumillón navideño
  crearDesdeMatriz(
    escena,
    'proyectil_vicky',
    [
      '......kYk......',
      '..w...kGk...w..',
      '...k.kGgGk.k...',
      '..kGkGwgwGkGk..',
      '.kGgGGRwRGgGGk.',
      'kYGgGGRRRGgGGYk',
      '.kGgGGwGwGgGGk.',
      '..kGkGgggGkGk..',
      '...k.kGYGk.k...',
      '..w...kGk...w..',
      '......kYk......',
    ],
    {
      k: '#052e16',
      G: '#16a34a',
      g: '#4ade80',
      w: '#ffffff',
      R: '#ef4444',
      Y: '#facc15',
    },
    2
  );

  // 7. Juanlu — Disparo láser del robot de automatización
  crearDesdeMatriz(
    escena,
    'proyectil_juanlu',
    [
      '....kkkkkk....',
      '..kkcccccckk..',
      '.kcCCCCCCCCck.',
      'kccCwwwwwwCcck',
      'kccCwwwwwwCcck',
      '.kcCCCCCCCCck.',
      '..kkcccccckk..',
      '....kkkkkk....',
    ],
    {
      k: '#0f172a',
      c: '#0284c7',
      C: '#38bdf8',
      w: '#f0f9ff',
    },
    2
  );

  // 8. Pablo — Balón de fútbol
  crearDesdeMatriz(
    escena,
    'proyectil_pablo',
    [
      '....kkkkkk....',
      '..kkwwkkwwkk..',
      '.kwwwwkkwwwwk.',
      '.kwwkwwwwkwwk.',
      'kwwkkwwwwkkwwk',
      'kwwwwkKKkwwwwk',
      'kwwwwkKKkwwwwk',
      'kggwwkKKkwwggk',
      '.kggkwwwwkggk.',
      '.kggggkkggggk.',
      '..kkggkkggkk..',
      '....kkkkkk....',
    ],
    {
      k: '#0f172a',
      K: '#1e293b',
      w: '#ffffff',
      g: '#cbd5e1',
    },
    2
  );

  // 9. Oliver — Diagrama de Gantt
  crearDesdeMatriz(
    escena,
    'proyectil_oliver',
    [
      '.kkkkkkkkkkkkkk.',
      'kbbbbbbbbbbbbbbk',
      'kwwwwwwwwwwwwwwk',
      'kwGGGGwwgwwwwwwk',
      'kwwwwwwwwwwwwwwk',
      'kwwwwCCCCCCCwwwk',
      'kwwwwwwwwwwwwwwk',
      'kwwwwwwRRRRRwwwk',
      'kwwwwwwwwwwwwwwk',
      'kwwwwwwwwwYYYYwk',
      'kwwwwwwwwwwwwwwk',
      '.kkkkkkkkkkkkkk.',
    ],
    {
      k: '#0f172a',
      b: '#334155',
      w: '#f8fafc',
      g: '#cbd5e1',
      G: '#22c55e',
      C: '#38bdf8',
      R: '#ef4444',
      Y: '#f59e0b',
    },
    2
  );

  // 10. César — Nube de Vapper
  crearDesdeMatriz(
    escena,
    'proyectil_cesar',
    [
      '....kkkkkk......',
      '..kkwwwwwwkk....',
      '.kwwWWWWWWWWkk..',
      'kwwWWppppWWWWwk.',
      'kwWWppppppWWwwk.',
      'kwWppCCCCppWwwk.',
      '.kwwppppppwwwk..',
      '..kkddddddddkk..',
      '....kkkkkkkk....',
    ],
    {
      k: '#334155',
      W: '#f8fafc',
      w: '#e2e8f0',
      p: '#c084fc',
      C: '#67e8f9',
      d: '#94a3b8',
    },
    2
  );
}

function crearTexturaIconoCorazon(escena: Phaser.Scene): void {
  crearDesdeMatriz(
    escena,
    'icono_corazon',
    [
      '..kk...kk..',
      '.kRRk.kRRk.',
      'kRHRRkRRRRk',
      'kHRRRRRRRRk',
      'kRRRRRRRRdk',
      '.kRRRRRRdk.',
      '..kRRRRdk..',
      '...kRRdk...',
      '....kdk....',
      '.....k.....',
    ],
    { k: '#0f172a', R: '#ef4444', H: '#fecaca', d: '#991b1b' },
    1
  );
}

function crearTexturaIconoReloj(escena: Phaser.Scene): void {
  crearDesdeMatriz(
    escena,
    'icono_reloj',
    [
      '....kkkk....',
      '..kksssskk..',
      '.ksccccccsk.',
      '.kscwkkwcsk.',
      'kscwwkwwwcsk',
      'kscwwkkkwcsk',
      'kscwwwwwwcsk',
      '.kscwwwwcsk.',
      '.ksccccccsk.',
      '..kksssskk..',
      '....kkkk....',
    ],
    { k: '#0f172a', s: '#94a3b8', c: '#e2e8f0', w: '#f8fafc' },
    1
  );
}

function crearTexturaIconoBugMini(escena: Phaser.Scene): void {
  crearDesdeMatriz(
    escena,
    'icono_bug_mini',
    [
      '..c......c..',
      '...k.kk.k...',
      '..k.kddk.k..',
      '.k.kdYYdk.k.',
      '...kHRRHk...',
      '.kk.kRkR.kk.',
      '...kRRkRR...',
      '.kk.kdkd.kk.',
      '....k..k....',
    ],
    { k: '#0f172a', d: '#7f1d1d', R: '#ef4444', H: '#fecaca', Y: '#fde047', c: '#38bdf8' },
    1
  );
}

function crearTexturaParticula(escena: Phaser.Scene): void {
  const clave = 'particula_pixel';
  if (escena.textures.exists(clave)) return;
  const canvasTex = escena.textures.createCanvas(clave, 4, 4);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 4, 4);
  canvasTex.refresh();
}

/** Texturas pixelart de Fase 3: reloj de horas imputadas, Quino, Álex Cruzado y llamada */
function crearTexturasFase3(escena: Phaser.Scene): void {
  // Reloj dorado de "horas imputadas" para avanzar el Gantt (14x14 @ x2 = 28x28)
  crearDesdeMatriz(
    escena,
    'reloj_imputacion',
    [
      '....kkkkkk....',
      '..kkYYYYYYkk..',
      '.kYYHHHHHHYYk.',
      '.kYHwwwwwwHYk.',
      'kYHwkkwwwwHYk.',
      'kYHwwkwwwwHYk.',
      'kYHwwkkkkwHYk.',
      'kYHwwwwwwwHYk.',
      '.kYHwwwwwwHYk.',
      '.kYYooooooYYk.',
      '..kkYYYYYYkk..',
      '....kkkkkk....',
      '....ssssss....',
    ],
    {
      k: '#451a03',
      Y: '#f59e0b',
      H: '#fef08a',
      o: '#b45309',
      w: '#fffbeb',
      s: 'rgba(15, 23, 42, 0.34)',
    },
    2
  );

  // Respaldo pixelart para Quino (aliado curador con taza verde/cruz) si no hay PNG propio
  if (!escena.textures.exists('secundario_quino_respaldo')) {
    const canvasTex = escena.textures.createCanvas('secundario_quino_respaldo', 56, 92);
    if (canvasTex) {
      const ctx = canvasTex.getContext();
      ctx.imageSmoothingEnabled = false;
      // Cabeza simpática
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, 6, 36, 38);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(13, 8, 30, 10);
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(13, 16, 30, 26);
      // Ojos y sonrisa
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(19, 24, 4, 4);
      ctx.fillRect(33, 24, 4, 4);
      ctx.fillRect(22, 34, 12, 3);
      // Camisa verde curación + cruz blanca
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(11, 44, 34, 30);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(14, 47, 28, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(25, 51, 6, 16);
      ctx.fillRect(20, 56, 16, 6);
      // Piernas
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(15, 74, 10, 14);
      ctx.fillRect(31, 74, 10, 14);
      canvasTex.refresh();
    }
  }

  // Respaldo pixelart para Álex Cruzado (enemigo con escudo azul) si no hay PNG propio
  if (!escena.textures.exists('secundario_alex_respaldo')) {
    const canvasTex = escena.textures.createCanvas('secundario_alex_respaldo', 64, 92);
    if (canvasTex) {
      const ctx = canvasTex.getContext();
      ctx.imageSmoothingEnabled = false;
      // Cabeza
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(12, 6, 36, 38);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(15, 8, 30, 10);
      ctx.fillStyle = '#fdba74';
      ctx.fillRect(15, 16, 30, 26);
      // Gafas/ojos serios
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(18, 23, 10, 6);
      ctx.fillRect(32, 23, 10, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(20, 25, 6, 2);
      ctx.fillRect(34, 25, 6, 2);
      // Chaqueta oscura
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(12, 44, 36, 30);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(15, 47, 30, 24);
      // Escudo azul brillante en el brazo derecho
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(42, 42, 20, 28);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(45, 45, 14, 22);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(48, 48, 8, 6);
      // Piernas
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(16, 74, 10, 14);
      ctx.fillRect(32, 74, 10, 14);
      canvasTex.refresh();
    }
  }

  crearTexturasMuerte(escena);
}

/**
 * Tres sprites pixelart aleatorios que aparecen cuando muere un personaje:
 * 1) La Canina sevillana (esqueleto con guadaña y reloj de arena sobre el orbe).
 * 2) Lápida clásica con calavera y flor.
 * 3) Camilla / ambulancia de rescate de I+D+i.
 */
export function crearTexturasMuerte(escena: Phaser.Scene): void {
  // 1. La Canina sevillana — 72x72
  crearDesdeMatriz(
    escena,
    'muerte_canina',
    [
      '............kkkkkk......',
      '..........kkSSSSSSkk....',
      '.........kSSwwwwwwkMk...',
      '........kSSk......kMk...',
      '........kk..kkkkk..kMk..',
      '...........kwwwwwk.kMk..',
      '..........kwwkwwkwkkMk..',
      '..........kwwkwwkwkkMk..',
      '..........kwwwkwwwkkMk..',
      '...........kwwwwwk.kMk..',
      '........kk..kdkdk..kMk..',
      '.......kggk.kwwwk.kkMk..',
      '.......kggkkwkwwkwwkMk..',
      '........kk..kdkdk..kMk..',
      '...........kwwwwwk.kMk..',
      '..........kwwk.kwwkkMk..',
      '.........kbbbbbbbbbkMk..',
      '........kbbGbbbbbGbbk...',
      '.......kbbbbGGbGGbbbbk..',
      '.......kbbbbbbGbbbbbbk..',
      '......kkGGGGGGGGGGGGkk..',
      '.....kGGGGYYYYYYYYGGGGk.',
      '.....kddddddddddddddddk.',
      '......kkkkkkkkkkkkkkkk..',
    ],
    {
      k: '#0f172a',
      w: '#f8fafc',
      d: '#94a3b8',
      S: '#cbd5e1',
      M: '#92400e',
      b: '#1d4ed8',
      G: '#d97706',
      Y: '#fde047',
      g: '#f59e0b',
    },
    3
  );

  // 2. Lápida clásica + calavera y flor — 72x72
  crearDesdeMatriz(
    escena,
    'muerte_lapida',
    [
      '........................',
      '.......kkkkkkkkkk.......',
      '.....kkGGGGGGGGGGkk.....',
      '....kGGHHHHHHHHHHGGk....',
      '....kGHGGGGGGGGGGHGk....',
      '....kGHGkGkkGGkGGHGk....',
      '....kGHGkGGkGkGkGHGk....',
      '....kGHGkGkkGGkGGHGk....',
      '....kGHGkGkGGGkGGHGk....',
      '....kGHGGGGGGGGGGHGk....',
      '....kGGddddddddddGGk....',
      '....kGddddddddddddGk....',
      '....kGdddkkkkkdddddGk...',
      '...kGGddkwwwwwkddGGk....',
      '...kGGdkwwkwwkwkdGGk....',
      '...kGGdkwwwkwwwkdGGk....',
      '...kGGddkwwwwwkddGGk....',
      '..kkGGGddkdkdkddGGGkk...',
      '.kGGGGGGddddddddGGGGGGk.',
      '.kddRRddddddddddddggggk.',
      '.kggRRggggggggggggggggk.',
      '.kggggggggggggggggggggk.',
      '..kkkkkkkkkkkkkkkkkkkk..',
      '....ssssssssssssssss....',
    ],
    {
      k: '#0f172a',
      G: '#64748b',
      H: '#cbd5e1',
      d: '#475569',
      w: '#f8fafc',
      g: '#22c55e',
      R: '#ef4444',
      s: 'rgba(15, 23, 42, 0.35)',
    },
    3
  );

  // 3. Camilla / ambulancia de rescate — 72x72
  crearDesdeMatriz(
    escena,
    'muerte_camilla',
    [
      '........................',
      '........................',
      '.........kkkkkk.........',
      '........kBBwwRRk........',
      '.......kkkkkkkkkk.......',
      '....kkkkwwwwwwwwkkkk....',
      '...kwwwwwwwwwwwwwwwwk...',
      '..kwwwwwwRRwwwwcccccck..',
      '..kwwwwwwRRwwwwcCCCCck..',
      '..kwwwwRRRRRRwwcCCCCck..',
      '..kwwwwRRRRRRwwcCCCCck..',
      '..kwwwwwwRRwwwwcccccck..',
      '..kwwwwwwRRwwwwwwwwwwk..',
      '..kRRRRRRRRRRRRRRRRRRk..',
      '..kwwwwwwwwwwwwwwwwwwk..',
      '..kddddddddddddddddddk..',
      '..kkkdddddddddddddYYkk..',
      '..kddkkkkdddddppppkkkk..',
      '....kkggkk...kkggkk.....',
      '....kggggk...kggggk.....',
      '....kkggkk...kkggkk.....',
      '.....kkkk.....kkkk......',
      '....ssssssssssssssss....',
      '........................',
    ],
    {
      k: '#0f172a',
      w: '#f8fafc',
      R: '#ef4444',
      B: '#38bdf8',
      c: '#0284c7',
      C: '#bae6fd',
      d: '#cbd5e1',
      Y: '#fde047',
      p: '#94a3b8',
      g: '#334155',
      s: 'rgba(15, 23, 42, 0.35)',
    },
    3
  );
}

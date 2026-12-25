import Phaser from 'phaser';

function pintarMatriz(
  ctx: CanvasRenderingContext2D,
  filas: string[],
  paleta: Record<string, string>,
  escala = 2
): void {
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < filas.length; y++) {
    const fila = filas[y];
    for (let x = 0; x < fila.length; x++) {
      const color = paleta[fila[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * escala, y * escala, escala, escala);
    }
  }
}

function crearSpriteMatriz(
  escena: Phaser.Scene,
  clave: string,
  filas: string[],
  paleta: Record<string, string>,
  escala = 2
): void {
  if (escena.textures.exists(clave)) return;
  const w = filas[0].length * escala;
  const h = filas.length * escala;
  const tex = escena.textures.createCanvas(clave, w, h);
  if (!tex) return;
  pintarMatriz(tex.getContext(), filas, paleta, escala);
  tex.refresh();
}

/**
 * Crea y coloca sobre la oficina los detalles de ambiente reales del departamento:
 * - Papá Noel pegado en el cristal
 * - Reno en la puerta del baño
 * - Cafetera roja en la cocina
 * - Perchero con sombrero y chalecos reflectantes amarillos junto a la entrada
 * - Camión de juguete sobre una mesa
 * - Pizarra con garabatos ilegibles en la pared superior
 */
export function colocarDecoracionOficina(escena: Phaser.Scene): void {
  crearTexturasDecoracion(escena);

  // Pizarra blanca con garabatos ilegibles en la pared superior izquierda (entre luces y armarios)
  escena.add.image(236, 98, 'decor_pizarra').setOrigin(0.5, 0.5).setDepth(3);

  // Cafetera roja en la encimera de la cocina
  escena.add.image(66, 362, 'decor_cafetera_roja').setOrigin(0.5, 0.5).setDepth(3);

  // Perchero con sombrero y chalecos reflectantes amarillos junto a la puerta de entrada
  escena.add.image(132, 558, 'decor_perchero_sombrero').setOrigin(0.5, 0.9).setDepth(4);
  escena.add.image(176, 552, 'decor_chaleco').setOrigin(0.5, 0.9).setDepth(4);

  // Camión de juguete sobre una mesa de trabajo superior
  escena.add.image(706, 394, 'decor_camion_juguete').setOrigin(0.5, 0.5).setDepth(4);

  // Reno navideño en la pared/puerta del baño
  escena.add.image(1313, 250, 'decor_reno').setOrigin(0.5, 0.5).setDepth(4);

  // Papá Noel pegado en la mampara de cristal del despacho de Oliver
  escena.add.image(1313, 420, 'decor_papa_noel').setOrigin(0.5, 0.5).setDepth(4);
}

function crearTexturasDecoracion(escena: Phaser.Scene): void {
  // 1. Papá Noel pegado en el cristal
  crearSpriteMatriz(
    escena,
    'decor_papa_noel',
    [
      '....kkkk....',
      '...kRRRRk...',
      '..kRRRRRRk..',
      '.kwwwwwwwwk.',
      '.kwppppppwk.',
      '.kwpkppkpwk.',
      '.kwppRRppwk.',
      '..kwwwwwwk..',
      '..kwwwwwwk..',
      '...kwwwwk...',
      '....kkkk....',
    ],
    {
      k: '#0f172a',
      R: '#ef4444',
      w: '#f8fafc',
      p: '#fed7aa',
    },
    3
  );

  // 2. Reno en la puerta del baño
  crearSpriteMatriz(
    escena,
    'decor_reno',
    [
      'k..k....k..k',
      '.kk.k..k.kk.',
      '..kk....kk..',
      '...kkkkkk...',
      '..kbbbbbbk..',
      '.kbbkbbkbbk.',
      '.kbbbbbbbbk.',
      '..kbbRRbbk..',
      '..kbbRRbbk..',
      '...kbbbbk...',
      '....kkkk....',
    ],
    {
      k: '#3f1d0b',
      b: '#b45309',
      R: '#ef4444',
    },
    3
  );

  // 3. Cafetera roja en cocina
  crearSpriteMatriz(
    escena,
    'decor_cafetera_roja',
    [
      '..kkkkkkkk..',
      '.kRRRRRRRRk.',
      '.kRHRRRRRRk.',
      '.kRRRRRRRRk.',
      '.kRRkkkkRRk.',
      '.kRRkddkRRk.',
      '.kRRkcckRRk.',
      '.kRRkcckRRk.',
      '.kRRkkkkRRk.',
      'kRRRRRRRRRRk',
      'kkkkkkkkkkkk',
    ],
    {
      k: '#1c1917',
      R: '#dc2626',
      H: '#fca5a5',
      d: '#475569',
      c: '#451a03',
    },
    3
  );

  // 4. Perchero con sombrero
  crearSpriteMatriz(
    escena,
    'decor_perchero_sombrero',
    [
      '....kkkk....',
      '...kddddk...',
      '..kddddddk..',
      'kkkkkkkkkkkk',
      '....kbbk....',
      '...kkbbkk...',
      '....kbbk....',
      '....kbbk....',
      '....kbbk....',
      '....kbbk....',
      '...kbbbbk...',
      '..kbb..bbk..',
      '.kkk....kkk.',
    ],
    {
      k: '#0f172a',
      d: '#334155',
      b: '#92400e',
    },
    3
  );

  // 5. Chalecos reflectantes amarillos
  crearSpriteMatriz(
    escena,
    'decor_chaleco',
    [
      '..kk....kk..',
      '.kYYk..kYYk.',
      'kYYYYkkYYYYk',
      'kYYYYYYYYYYk',
      'kssssssssssk',
      'kYYYYYYYYYYk',
      'kssssssssssk',
      'kYYYYYYYYYYk',
      '.kkkkkkkkkk.',
    ],
    {
      k: '#1c1917',
      Y: '#facc15',
      s: '#e2e8f0',
    },
    3
  );

  // 6. Camión de juguete sobre una mesa
  crearSpriteMatriz(
    escena,
    'decor_camion_juguete',
    [
      '.kkkkkkkk.......',
      'kYYYYYYYYk.kkkk.',
      'kYHHHHHYYkkRRRRk',
      'kYYYYYYYYkRRccRk',
      'kYYYYYYYYkRRRRRk',
      'kkkkkkkkkkkkkkkk',
      '.kkwwkk....kkwwk',
      '..kkkk......kkk.',
    ],
    {
      k: '#0f172a',
      Y: '#f59e0b',
      H: '#fef08a',
      R: '#ef4444',
      c: '#bae6fd',
      w: '#94a3b8',
    },
    3
  );

  // 7. Pizarra con garabatos ilegibles
  if (!escena.textures.exists('decor_pizarra')) {
    const w = 138;
    const h = 72;
    const tex = escena.textures.createCanvas('decor_pizarra', w, h);
    if (tex) {
      const ctx = tex.getContext();
      ctx.imageSmoothingEnabled = false;
      // Marco metálico gris oscuro + sombra
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(4, 4, w - 4, h - 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w - 4, h - 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(2, 2, w - 8, h - 8);
      // Superficie blanca
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(5, 5, w - 14, h - 16);

      // Garabatos ilegibles de arquitectura I+D+i (cajas, flechas y ondas en azul, rojo y verde)
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(12, 12, 26, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 14, 22, 10);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(16, 17, 16, 2);
      ctx.fillRect(38, 18, 16, 2);
      ctx.fillRect(52, 16, 2, 6);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(58, 12, 30, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(60, 14, 26, 12);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(63, 18, 18, 2);
      ctx.fillRect(66, 22, 12, 2);

      // Línea garabateada ilegible inferior
      ctx.fillStyle = '#16a34a';
      for (let x = 14; x < 114; x += 4) {
        const dy = Math.round(Math.sin(x * 0.45) * 3);
        ctx.fillRect(x, 38 + dy, 3, 2);
      }
      ctx.fillStyle = '#0f172a';
      for (let x = 18; x < 92; x += 6) {
        ctx.fillRect(x, 48 + ((x / 6) % 2) * 2, 4, 2);
      }
      // Interrogación y flecha caótica en rojo
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(98, 14, 22, 2);
      ctx.fillRect(118, 14, 2, 28);
      ctx.fillRect(96, 42, 24, 2);

      // Bandeja inferior con rotuladores
      ctx.fillStyle = '#475569';
      ctx.fillRect(32, h - 10, 68, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(38, h - 11, 14, 3);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(56, h - 11, 14, 3);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(74, h - 11, 14, 3);

      tex.refresh();
    }
  }
}

/**
 * Dibuja en pixelart la fachada real de la oficina para la pantalla de inicio:
 * edificio bajo de una sola planta con paneles cuadrados negros, blancos y grises,
 * dos ventanas laterales, puerta de entrada en medio, suelo subiendo justo bajo
 * las ventanas y aparatos de aire acondicionado en el tejado.
 */
export function crearTexturaFachadaOficina(escena: Phaser.Scene): void {
  const clave = 'fachada_oficina';
  if (escena.textures.exists(clave)) return;

  const w = 360;
  const h = 196;
  const tex = escena.textures.createCanvas(clave, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;

  ctx.clearRect(0, 0, w, h);

  // Dimensiones del edificio bajo de UNA sola planta (3 filas de paneles de 27x27 = 81 px + cornisa)
  const bx = 18;
  const bw = 324;
  const by = 64;
  const tamPanel = 27;
  const filasPaneles = 3;
  const altoEdificio = 6 + filasPaneles * tamPanel; // 87 px
  const ySuelo = by + altoEdificio; // 151 px (el suelo sube justo por debajo de las ventanas)

  // Aparatos de aire acondicionado en el tejado (3 unidades bajas sobre la cornisa)
  const airesX = [56, 159, 262];
  for (const ax of airesX) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax + 5, by - 8, 4, 6);
    ctx.fillRect(ax + 33, by - 8, 4, 6);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax, by - 32, 42, 26);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ax + 2, by - 30, 38, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ax + 2, by - 14, 38, 6);

    // Rejilla del ventilador
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ax + 6, by - 26, 14, 14);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ax + 8, by - 24, 10, 10);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax + 12, by - 24, 2, 10);
    ctx.fillRect(ax + 8, by - 20, 10, 2);

    ctx.fillStyle = '#64748b';
    for (let ry = by - 25; ry <= by - 15; ry += 3) {
      ctx.fillRect(ax + 25, ry, 11, 1);
    }
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(ax + 34, by - 28, 2, 2);
  }

  // Contorno y cornisa del edificio de una planta
  ctx.fillStyle = '#020617';
  ctx.fillRect(bx - 4, by - 4, bw + 8, altoEdificio + 6);
  ctx.fillStyle = '#334155';
  ctx.fillRect(bx - 2, by - 2, bw + 4, 8);

  // Mosaico de paneles cuadrados negros, blancos y grises (12 columnas x 3 filas)
  const patron: string[][] = [
    ['G', 'B', 'W', 'G', 'N', 'W', 'G', 'B', 'W', 'G', 'N', 'G'],
    ['W', 'N', 'G', 'W', 'G', 'B', 'W', 'N', 'G', 'W', 'G', 'W'],
    ['G', 'W', 'N', 'G', 'W', 'G', 'N', 'W', 'G', 'B', 'W', 'N'],
  ];
  const coloresPanel: Record<string, { base: string; luz: string; sombra: string }> = {
    N: { base: '#1e293b', luz: '#334155', sombra: '#0f172a' },
    B: { base: '#334155', luz: '#475569', sombra: '#1e293b' },
    G: { base: '#94a3b8', luz: '#cbd5e1', sombra: '#64748b' },
    W: { base: '#e2e8f0', luz: '#f8fafc', sombra: '#cbd5e1' },
  };

  for (let fila = 0; fila < filasPaneles; fila++) {
    for (let col = 0; col < 12; col++) {
      const px = bx + col * tamPanel;
      const py = by + 6 + fila * tamPanel;
      const pal = coloresPanel[patron[fila][col]];
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px, py, tamPanel, tamPanel);
      ctx.fillStyle = pal.base;
      ctx.fillRect(px + 1, py + 1, tamPanel - 2, tamPanel - 2);
      ctx.fillStyle = pal.luz;
      ctx.fillRect(px + 1, py + 1, tamPanel - 2, 2);
      ctx.fillStyle = pal.sombra;
      ctx.fillRect(px + 1, py + tamPanel - 3, tamPanel - 2, 2);
    }
  }

  // Dos ventanas (izquierda y derecha), con el borde inferior justo un poco por encima del suelo
  const ventanasX = [42, 224];
  const vw = 94;
  const vh = 48;
  const vy = ySuelo - vh - 14; // Solo 14 px de zócalo entre la ventana y el suelo

  for (let i = 0; i < ventanasX.length; i++) {
    const vx = ventanasX[i];

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(vx - 2, vy - 2, vw + 4, vh + 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(vx, vy, vw, vh);

    // Luz interior cálida navideña
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(vx + 4, vy + 4, vw - 8, vh - 8);
    ctx.fillStyle = '#fcd34d';
    ctx.fillRect(vx + 4, vy + 24, vw - 8, vh - 28);

    // Siluetas de mesas/monitores dentro
    ctx.fillStyle = '#92400e';
    ctx.fillRect(vx + 10, vy + 32, 20, 10);
    ctx.fillRect(vx + 54, vy + 32, 22, 10);

    // Arbolito de Navidad en la ventana derecha
    if (i === 1) {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(vx + 68, vy + 20, 14, 22);
      ctx.fillRect(vx + 71, vy + 14, 8, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(vx + 74, vy + 11, 2, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(vx + 72, vy + 22, 2, 2);
      ctx.fillRect(vx + 77, vy + 28, 2, 2);
    }

    // Luces navideñas arriba del cristal
    const colsLuz = ['#ef4444', '#22c55e', '#38bdf8', '#facc15'];
    for (let lx = vx + 8; lx < vx + vw - 10; lx += 10) {
      ctx.fillStyle = colsLuz[((lx - vx) / 10 + i) % colsLuz.length];
      ctx.fillRect(lx, vy + 7, 3, 3);
    }

    // Parteluz central y reflejos
    ctx.fillStyle = '#334155';
    ctx.fillRect(vx + Math.floor(vw / 2) - 1, vy + 3, 3, vh - 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(vx + 8, vy + 10, 6, 20);
    ctx.fillRect(vx + 54, vy + 10, 6, 20);
  }

  // Puerta de entrada en el centro (llegando hasta el suelo)
  const pw = 44;
  const ph = 58;
  const pxPuerta = Math.round((w - pw) / 2);
  const pyPuerta = ySuelo - ph;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(pxPuerta - 2, pyPuerta - 2, pw + 4, ph + 2);
  ctx.fillStyle = '#334155';
  ctx.fillRect(pxPuerta, pyPuerta, pw, ph);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(pxPuerta + 4, pyPuerta + 4, pw - 8, ph - 6);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(pxPuerta + 7, pyPuerta + 8, 7, ph - 16);
  ctx.fillRect(pxPuerta + 25, pyPuerta + 8, 7, ph - 16);
  // Separación de doble hoja y tiradores
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(pxPuerta + Math.floor(pw / 2) - 1, pyPuerta + 3, 2, ph - 3);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(pxPuerta + Math.floor(pw / 2) - 4, pyPuerta + 30, 2, 8);
  ctx.fillRect(pxPuerta + Math.floor(pw / 2) + 2, pyPuerta + 30, 2, 8);

  // Pequeña placa "I+D+i" centrada justo encima de la puerta
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(pxPuerta - 6, by + 9, pw + 12, 14);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(pxPuerta - 4, by + 11, pw + 8, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('I+D+i', Math.round(w / 2), by + 16);

  // Suelo/acera subiendo bien cerca por debajo de las ventanas y extendiéndose hacia abajo
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, ySuelo, w, 4);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, ySuelo + 4, w, 14);
  ctx.fillStyle = '#334155';
  for (let x = 12; x < w; x += 36) {
    ctx.fillRect(x, ySuelo + 4, 2, 14);
  }
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, ySuelo + 18, w, h - (ySuelo + 18));
  // Escalón/entrada frente a la puerta central
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(pxPuerta - 6, ySuelo + 1, pw + 12, 5);

  tex.refresh();
}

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
 * edificio bajo de paneles cuadrados negros, blancos y grises, tres ventanas
 * luminosas y aparatos de aire acondicionado en el tejado.
 */
export function crearTexturaFachadaOficina(escena: Phaser.Scene): void {
  const clave = 'fachada_oficina';
  if (escena.textures.exists(clave)) return;

  const w = 360;
  const h = 230;
  const tex = escena.textures.createCanvas(clave, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;

  // Cielo invernal en franjas pixeladas (arriba transparente para fundirse con la escena)
  ctx.clearRect(0, 0, w, h);

  // Acera y asfalto inferior
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 198, w, 12);
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 196, w, 3);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 210, w, 20);
  // Líneas de aparcamiento / acera
  ctx.fillStyle = '#64748b';
  for (let x = 10; x < w; x += 36) {
    ctx.fillRect(x, 201, 2, 8);
  }

  // Aparatos de aire acondicionado en el tejado (3 unidades industriales con ventilador y tubería)
  const airesX = [56, 152, 258];
  for (const ax of airesX) {
    // Soportes metálicos
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax + 4, 48, 4, 8);
    ctx.fillRect(ax + 34, 48, 4, 8);
    // Carcasa del aparato
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax, 22, 42, 28);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(ax + 2, 24, 38, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ax + 2, 42, 38, 6);
    // Rejilla circular del ventilador
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ax + 6, 28, 16, 16);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ax + 8, 30, 12, 12);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax + 13, 30, 2, 12);
    ctx.fillRect(ax + 8, 35, 12, 2);
    // Rejillas laterales y LED verde
    ctx.fillStyle = '#64748b';
    for (let ry = 29; ry <= 39; ry += 3) {
      ctx.fillRect(ax + 26, ry, 10, 1);
    }
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(ax + 34, 26, 2, 2);
  }

  // Cornisa metálica oscura del edificio bajo
  const bx = 18;
  const bw = 324;
  const by = 54;
  const bh = 144;

  ctx.fillStyle = '#020617';
  ctx.fillRect(bx - 4, by - 4, bw + 8, bh + 4);
  ctx.fillStyle = '#334155';
  ctx.fillRect(bx - 2, by - 2, bw + 4, 8);

  // Mosaico de paneles cuadrados negros, blancos y grises (12 columnas x 5 filas de 27x27 px)
  const tamPanel = 27;
  const patron: string[][] = [
    ['G', 'B', 'W', 'G', 'N', 'W', 'G', 'B', 'W', 'G', 'N', 'G'],
    ['W', 'N', 'G', 'W', 'G', 'B', 'W', 'N', 'G', 'W', 'G', 'W'],
    ['G', 'W', 'N', 'G', 'W', 'G', 'N', 'W', 'G', 'B', 'W', 'N'],
    ['N', 'G', 'W', 'N', 'G', 'W', 'G', 'N', 'W', 'G', 'N', 'G'],
    ['G', 'N', 'G', 'W', 'N', 'G', 'W', 'G', 'N', 'W', 'G', 'N'],
  ];
  const coloresPanel: Record<string, { base: string; luz: string; sombra: string }> = {
    N: { base: '#1e293b', luz: '#334155', sombra: '#0f172a' }, // Panel negro/grafito
    B: { base: '#334155', luz: '#475569', sombra: '#1e293b' }, // Gris oscuro
    G: { base: '#94a3b8', luz: '#cbd5e1', sombra: '#64748b' }, // Panel gris medio
    W: { base: '#e2e8f0', luz: '#f8fafc', sombra: '#cbd5e1' }, // Panel blanco
  };

  for (let fila = 0; fila < 5; fila++) {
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

  // Tres grandes ventanas con marco gris oscuro y luz interior cálida navideña
  const ventanasX = [42, 138, 234];
  for (let i = 0; i < ventanasX.length; i++) {
    const vx = ventanasX[i];
    const vy = 94;
    const vw = 82;
    const vh = 54;

    // Marco gris oscuro
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(vx - 2, vy - 2, vw + 4, vh + 4);
    ctx.fillStyle = '#334155';
    ctx.fillRect(vx, vy, vw, vh);

    // Cristal cálido iluminado desde dentro
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(vx + 4, vy + 4, vw - 8, vh - 8);
    ctx.fillStyle = '#fcd34d';
    ctx.fillRect(vx + 4, vy + 28, vw - 8, vh - 32);

    // Siluetas sutiles dentro de las oficinas (monitores / árbol de Navidad en la 3ª ventana)
    ctx.fillStyle = '#92400e';
    ctx.fillRect(vx + 10, vy + 36, 18, 12);
    ctx.fillRect(vx + 46, vy + 36, 20, 12);
    if (i === 2) {
      // Silueta del arbolito de Navidad en la tercera ventana
      ctx.fillStyle = '#15803d';
      ctx.fillRect(vx + 56, vy + 22, 14, 24);
      ctx.fillRect(vx + 59, vy + 16, 8, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(vx + 62, vy + 13, 2, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(vx + 60, vy + 24, 2, 2);
      ctx.fillRect(vx + 65, vy + 30, 2, 2);
    }

    // Luces navideñas en el borde superior de cada ventana
    const colsLuz = ['#ef4444', '#22c55e', '#38bdf8', '#facc15'];
    for (let lx = vx + 8; lx < vx + vw - 10; lx += 10) {
      ctx.fillStyle = colsLuz[((lx - vx) / 10 + i) % colsLuz.length];
      ctx.fillRect(lx, vy + 7, 3, 3);
    }

    // Parteluz central del cristal y reflejo diagonal
    ctx.fillStyle = '#334155';
    ctx.fillRect(vx + Math.floor(vw / 2) - 1, vy + 3, 3, vh - 6);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(vx + 8, vy + 10, 6, 24);
    ctx.fillRect(vx + 48, vy + 10, 6, 24);
  }

  // Puerta acristalada de entrada abajo a la izquierda + placa I+D+i
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(46, 158, 34, 40);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(49, 161, 28, 34);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(52, 164, 6, 24);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(62, 161, 2, 34);

  // Rótulo "I+D+i" sobre la entrada central
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(142, 66, 76, 18);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(144, 68, 72, 14);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('I+D+i · LAB', 180, 75);

  tex.refresh();
}

import Phaser from 'phaser';
import datosOficinaRaw from '../data/oficina.json';
import datosPersonajesRaw from '../data/personajes.json';
import datosTextosRaw from '../data/textos.json';
import type { DatosOficina, DatosPersonaje } from '../tipos';
import { colocarDecoracionOficina } from '../utils/decoracionOficina';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { cargarProgreso, guardarOcultarIntro } from '../utils/progreso';
import { sonido } from '../utils/sonido';
import { crearTexturasPixelArt } from '../utils/texturasProvisionales';

const oficina = datosOficinaRaw as DatosOficina;
const personajes = datosPersonajesRaw as DatosPersonaje[];

interface DatosTextosIntro {
  intro: string[];
}

const textos = datosTextosRaw as DatosTextosIntro;

interface ActorOficina {
  id: string;
  sprite: Phaser.GameObjects.Image;
  sombra: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  fase: number;
  reaccion?: Phaser.GameObjects.Text;
}

interface VillanoIntro {
  id: string;
  sprite: Phaser.GameObjects.Image;
  aura?: Phaser.GameObjects.Arc;
  baseX: number;
  baseY: number;
  fase: number;
}

interface CaosObjeto {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  vRot: number;
}

interface PasoHistoria {
  duracionMs: number;
  camInicioX: number;
  camInicioY: number;
  camFinX: number;
  camFinY: number;
  corte: boolean;
  fase: 'calma' | 'tension' | 'rack' | 'silencio' | 'boom' | 'tickets' | 'correos' | 'roto';
  colorTexto: string;
  tamanoTexto: string;
}

/**
 * Guion visual de 10 planos sin planos vacíos:
 * - Pasos 1-3 (calma y tensión): aparecen TODOS los buenos (los 10 compañeros + Quino).
 * - Pasos 4-6 (rack y silencio): tensión frente a InNube v2026.13, el equipo y el elefante.
 * - Pasos 7-10 (caos): irrumpen TODOS los malos (Balero, Álex Cruzado, Dani Urgente, Don Javier + Excel gigante y oleada).
 */
const PASOS_HISTORIA: PasoHistoria[] = [
  // 1: Rubén, Mike y Quino en la parte superior
  { duracionMs: 3400, camInicioX: 720, camInicioY: 340, camFinX: 1020, camFinY: 360, corte: true, fase: 'calma', colorTexto: '#f8fafc', tamanoTexto: '12px' },
  // 2: Barrido completo por Enrique, Juan, Vicky, Eduardo, Juanlu y Pablo
  { duracionMs: 4200, camInicioX: 330, camInicioY: 740, camFinX: 870, camFinY: 740, corte: true, fase: 'calma', colorTexto: '#e0f2fe', tamanoTexto: '12px' },
  // 3: Despachos de Oliver y César (ambos completos horizontal y verticalmente)
  { duracionMs: 3400, camInicioX: 1540, camInicioY: 740, camFinX: 1565, camFinY: 740, corte: true, fase: 'tension', colorTexto: '#fde68a', tamanoTexto: '12px' },
  // 4: Rack de InNube v2026.13 con Mike, Quino y el elefante silencioso
  { duracionMs: 3000, camInicioX: 1050, camInicioY: 360, camFinX: 1100, camFinY: 380, corte: true, fase: 'rack', colorTexto: '#fb923c', tamanoTexto: '13px' },
  // 5: El equipo abajo en silencio tenso («y aún no ha pasado nada...»)
  { duracionMs: 2600, camInicioX: 590, camInicioY: 740, camFinX: 820, camFinY: 740, corte: true, fase: 'silencio', colorTexto: '#cbd5e1', tamanoTexto: '13px' },
  // 6: Plano cerrado al rack parpadeando con Mike y Quino («...»)
  { duracionMs: 1500, camInicioX: 1075, camInicioY: 360, camFinX: 1110, camFinY: 360, corte: true, fase: 'silencio', colorTexto: '#94a3b8', tamanoTexto: '18px' },
  // 7: ¡BOOM! Explosión del rack y entrada de Balero
  { duracionMs: 2600, camInicioX: 1110, camInicioY: 360, camFinX: 1075, camFinY: 380, corte: false, fase: 'boom', colorTexto: '#f87171', tamanoTexto: '19px' },
  // 8: Miles de tickets + Álex Cruzado con escudo azul sobre la isla inferior
  { duracionMs: 2900, camInicioX: 460, camInicioY: 740, camFinX: 760, camFinY: 740, corte: true, fase: 'tickets', colorTexto: '#fde047', tamanoTexto: '14px' },
  // 9: Correos y llamadas + Dani Urgente y Don Javier avanzando hacia Oliver
  { duracionMs: 2900, camInicioX: 1020, camInicioY: 540, camFinX: 1340, camFinY: 560, corte: true, fase: 'correos', colorTexto: '#7dd3fc', tamanoTexto: '14px' },
  // 10: Todo se ha roto... gran caos central con los 4 malos y Excel gigante visibles a la vez
  { duracionMs: 3200, camInicioX: 935, camInicioY: 525, camFinX: 985, camFinY: 540, corte: true, fase: 'roto', colorTexto: '#f87171', tamanoTexto: '18px' },
];

/**
 * Cinemática animada de presentación en tiempo real sobre la oficina real:
 * - Muestra a todos los buenos (los 10 compañeros + Quino) antes de que todo se rompa.
 * - Al llegar el ¡BOOM! irrumpen todos los malos (Balero, Álex Cruzado, Dani Urgente, Don Javier y oleada).
 * - Saltable en cualquier momento y con casilla «No volver a mostrar» guardada en localStorage.
 */
export class EscenaIntro extends Phaser.Scene {
  private actores: ActorOficina[] = [];
  private villanos: VillanoIntro[] = [];
  private objetosCaos: CaosObjeto[] = [];
  private particulas!: Phaser.GameObjects.Particles.ParticleEmitter;

  private luzRack!: Phaser.GameObjects.Arc;
  private etiquetaRack!: Phaser.GameObjects.Text;
  private bocadilloMundo?: Phaser.GameObjects.Text;
  private spriteExcel?: Phaser.GameObjects.Image;

  // Estado de cámara por plano (corte limpio + barrido suave)
  private camDesdeX = 720;
  private camDesdeY = 340;
  private camActualX = 720;
  private camActualY = 340;

  // Estado de la secuencia
  private indicePaso = -1;
  private tiempoEnPasoMs = 0;
  private faseActual: PasoHistoria['fase'] = 'calma';
  private estadoGlobalMs = 0;
  private terminando = false;
  private ocultarEnFuturo = false;
  private destinoFinal: 'EscenaSeleccion' | 'EscenaInicio' = 'EscenaSeleccion';

  // Capas de interfaz fija (scrollFactor 0, nivel superior)
  private veloAmbiente!: Phaser.GameObjects.Rectangle;
  private barraSuperior!: Phaser.GameObjects.Rectangle;
  private textoRec!: Phaser.GameObjects.Text;
  private btnSaltar!: Phaser.GameObjects.Rectangle;
  private txtSaltar!: Phaser.GameObjects.Text;

  private barraInferior!: Phaser.GameObjects.Rectangle;
  private bordeNarrador!: Phaser.GameObjects.Rectangle;
  private textoNarrador!: Phaser.GameObjects.Text;
  private textoProgreso!: Phaser.GameObjects.Text;

  private zonaCheck!: Phaser.GameObjects.Rectangle;
  private cajaCheck!: Phaser.GameObjects.Rectangle;
  private marcaCheck!: Phaser.GameObjects.Text;
  private etiquetaCheck!: Phaser.GameObjects.Text;

  constructor() {
    super('EscenaIntro');
  }

  public init(datos?: { destino?: 'EscenaSeleccion' | 'EscenaInicio' }): void {
    this.destinoFinal = datos?.destino ?? 'EscenaSeleccion';
  }

  public preload(): void {
    if (!this.textures.exists('mapa_oficina')) {
      this.load.image('mapa_oficina', oficina.imagenFondo);
    }
    for (const p of personajes) {
      const clave = `sprite_${p.id}`;
      if (!this.textures.exists(clave)) {
        this.load.image(clave, `sprites/${p.sprite}`);
      }
    }
    const extras: Array<[string, string]> = [
      ['sprite_quino', 'sprites/quino.png'],
      ['sprite_balero', 'sprites/balero.png'],
      ['sprite_alex_cruzado', 'sprites/alex_cruzado.png'],
      ['sprite_dani_urgente', 'sprites/dani_urgente.png'],
      ['sprite_don_javier', 'sprites/don_javier.png'],
      ['sprite_elefante', 'sprites/elefante.png'],
      ['sprite_juanlu_robot', 'sprites/juanlu_robot.png'],
    ];
    for (const [clave, ruta] of extras) {
      if (!this.textures.exists(clave)) {
        this.load.image(clave, ruta);
      }
    }
  }

  public create(): void {
    this.actores = [];
    this.villanos = [];
    this.objetosCaos = [];
    this.spriteExcel = undefined;
    this.bocadilloMundo = undefined;
    this.indicePaso = -1;
    this.tiempoEnPasoMs = 0;
    this.estadoGlobalMs = 0;
    this.terminando = false;
    this.ocultarEnFuturo = cargarProgreso().ocultarIntro;

    crearTexturasPixelArt(this, personajes[0], 64);

    this.crearEscenarioOficina();
    this.crearActoresEnSusPuestos();
    this.crearInterfazCinema();

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    this.input.keyboard?.on('keydown-ESC', this.salirAlInicio, this);
    this.input.keyboard?.on('keydown-ENTER', this.salirAlInicio, this);
    this.input.keyboard?.on('keydown-SPACE', this.avanzarPasoManual, this);

    this.actualizarDisposicionUI(this.scale.width, this.scale.height);
    this.entrarPaso(0);
  }

  private crearEscenarioOficina(): void {
    if (this.textures.exists('mapa_oficina')) {
      this.add
        .image(0, 0, 'mapa_oficina')
        .setOrigin(0, 0)
        .setDisplaySize(oficina.ancho, oficina.alto)
        .setDepth(0);
    }
    colocarDecoracionOficina(this);

    // Elefante «Community» semitransparente esperando en silencio en el hueco central
    if (this.textures.exists('sprite_elefante')) {
      const elef = this.add
        .image(1090, 595, 'sprite_elefante')
        .setOrigin(0.5, 0.5)
        .setDepth(5)
        .setAlpha(0.4);
      elef.setScale(106 / elef.height);
    }

    // Luz de alerta sobre el rack de servidores (x=1120, y=152)
    this.luzRack = this.add
      .circle(1120, 152, 26, 0xf97316, 0)
      .setStrokeStyle(3, 0xef4444, 0)
      .setDepth(30);

    this.etiquetaRack = this.add
      .text(1120, 114, 'InNube v2026.13', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fed7aa',
        backgroundColor: '#9a3412ee',
        padding: { left: 6, right: 6, top: 3, bottom: 3 },
      })
      .setOrigin(0.5)
      .setDepth(35)
      .setVisible(false);

    this.particulas = this.add
      .particles(0, 0, 'particula_pixel', {
        speed: { min: 60, max: 220 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.8, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 480,
        emitting: false,
      })
      .setDepth(45);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, oficina.ancho, oficina.alto);
    cam.setRoundPixels(true);
  }

  private crearActoresEnSusPuestos(): void {
    // Los 10 compañeros de I+D+i en sus puestos (fila inferior ligeramente ceñida a la silla para quedar siempre encima de la barra de subtítulos)
    for (const p of personajes) {
      const x = p.posicionInicio.x;
      const y = p.posicionInicio.y > 960 ? (p.id === 'cesar' ? 928 : 950) : p.posicionInicio.y;
      const clave = this.textures.exists(`sprite_${p.id}`) ? `sprite_${p.id}` : `jugador_${p.id}`;
      this.registrarActor(p.id, clave, x, y, 92);
    }

    // Quino (uno de los buenos): junto a la fuente de agua / pasillo superior
    if (this.textures.exists('sprite_quino')) {
      this.registrarActor('quino', 'sprite_quino', 1160, 395, 92);
    }

    // Pequeño guiño: el robot de Juanlu descansando junto a su puesto
    if (this.textures.exists('sprite_juanlu_robot')) {
      const robot = this.add
        .image(790, 945, 'sprite_juanlu_robot')
        .setOrigin(0.5, 0.96)
        .setDepth(21);
      robot.setScale(44 / robot.height);
    }
  }

  private registrarActor(
    id: string,
    clave: string,
    x: number,
    y: number,
    altoObjetivo: number
  ): void {
    const sombra = this.add.image(x, y - 2, 'sombra_pies').setScale(1.15).setDepth(18);
    const sprite = this.add.image(x, y, clave).setOrigin(0.5, 0.96).setDepth(22);
    sprite.setScale(altoObjetivo / sprite.height);

    this.actores.push({
      id,
      sprite,
      sombra,
      baseX: x,
      baseY: y,
      fase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    });
  }

  private aparecerVillano(
    id: string,
    clave: string,
    x: number,
    y: number,
    altoObjetivo: number,
    colorAura?: number
  ): VillanoIntro | undefined {
    const existente = this.villanos.find((v) => v.id === id);
    if (existente) {
      existente.baseX = x;
      existente.baseY = y;
      existente.sprite.setPosition(x, y).setVisible(true);
      existente.aura?.setPosition(x, y - altoObjetivo * 0.45).setVisible(true);
      return existente;
    }

    if (!this.textures.exists(clave)) return undefined;

    let aura: Phaser.GameObjects.Arc | undefined;
    if (colorAura !== undefined) {
      aura = this.add
        .circle(x, y - altoObjetivo * 0.45, 52, colorAura, 0.16)
        .setStrokeStyle(3, colorAura, 0.85)
        .setDepth(30);
    }

    const sprite = this.add
      .image(x, y, clave)
      .setOrigin(0.5, 0.94)
      .setDepth(32);
    const escalaFinal = altoObjetivo / sprite.height;
    sprite.setScale(escalaFinal * 0.25);
    this.tweens.add({
      targets: sprite,
      scale: escalaFinal,
      duration: 280,
      ease: 'Back.Out',
    });

    const v: VillanoIntro = {
      id,
      sprite,
      aura,
      baseX: x,
      baseY: y,
      fase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    };
    this.villanos.push(v);
    return v;
  }

  private crearInterfazCinema(): void {
    // Velo de ambiente/alerta (oscurece en tensión, rojo en caos)
    this.veloAmbiente = this.add
      .rectangle(0, 0, 360, 640, 0x020617, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(160);

    // Barra superior estilo cine
    this.barraSuperior = this.add
      .rectangle(0, 0, 360, 44, 0x020617, 0.88)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(170);

    this.textoRec = this.add
      .text(0, 0, '● VIERNES 14:55 · IDILANDIA', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(172);

    this.btnSaltar = this.add
      .rectangle(0, 0, 88, 28, 0x1e293b, 0.96)
      .setStrokeStyle(2, 0x38bdf8, 1)
      .setScrollFactor(0)
      .setDepth(180)
      .setInteractive({ useHandCursor: true });

    this.txtSaltar = this.add
      .text(0, 0, 'SALTAR ▶', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(181);

    this.btnSaltar.on('pointerdown', () => this.salirAlInicio());

    // Banda inferior compacta del narrador + casilla "No volver a mostrar"
    this.barraInferior = this.add
      .rectangle(0, 0, 360, 104, 0x020617, 0.92)
      .setOrigin(0, 1)
      .setScrollFactor(0)
      .setDepth(170);

    this.bordeNarrador = this.add
      .rectangle(0, 0, 360, 2, 0x38bdf8, 0.85)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(171);

    this.textoNarrador = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
        wordWrap: { width: 324 },
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(172);

    this.textoProgreso = this.add
      .text(0, 0, `1/${PASOS_HISTORIA.length}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#64748b',
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(172);

    // Casilla "No volver a mostrar" (directa en escena con scrollFactor 0)
    this.zonaCheck = this.add
      .rectangle(0, 0, 196, 28, 0x000000, 0)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(182)
      .setInteractive({ useHandCursor: true });

    this.cajaCheck = this.add
      .rectangle(0, 0, 16, 16, 0x0f172a, 1)
      .setStrokeStyle(2, 0x94a3b8, 1)
      .setScrollFactor(0)
      .setDepth(180);

    this.marcaCheck = this.add
      .text(0, 0, this.ocultarEnFuturo ? '✓' : '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#4ade80',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(181);

    this.etiquetaCheck = this.add
      .text(0, 0, 'No volver a mostrar', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#cbd5e1',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(180);

    this.zonaCheck.on('pointerdown', () => {
      this.ocultarEnFuturo = !this.ocultarEnFuturo;
      guardarOcultarIntro(this.ocultarEnFuturo);
      this.marcaCheck.setText(this.ocultarEnFuturo ? '✓' : '');
      this.cajaCheck.setStrokeStyle(2, this.ocultarEnFuturo ? 0x4ade80 : 0x94a3b8, 1);
    });
  }

  private actualizarDisposicionUI(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const cx = Math.round(ancho / 2);

    this.veloAmbiente.setSize(ancho, alto);

    const hSup = margenes.arriba + 44;
    const yCentroSup = margenes.arriba + 22;
    this.barraSuperior.setPosition(0, 0).setSize(ancho, hSup);
    this.textoRec.setPosition(12, yCentroSup);
    this.btnSaltar.setPosition(ancho - 54, yCentroSup);
    this.txtSaltar.setPosition(ancho - 54, yCentroSup);

    const hInf = margenes.abajo + 102;
    const yTopInf = alto - hInf;
    this.barraInferior.setPosition(0, alto).setSize(ancho, hInf);
    this.bordeNarrador.setPosition(0, yTopInf).setSize(ancho, 2);
    this.textoNarrador.setPosition(cx, yTopInf + 38);

    const yControlesInf = alto - margenes.abajo - 18;
    this.zonaCheck.setPosition(12, yControlesInf);
    this.cajaCheck.setPosition(22, yControlesInf);
    this.marcaCheck.setPosition(22, yControlesInf);
    this.etiquetaCheck.setPosition(36, yControlesInf);
    this.textoProgreso.setPosition(ancho - 14, yControlesInf);
  }

  private entrarPaso(indice: number): void {
    if (indice >= PASOS_HISTORIA.length) {
      this.salirAlInicio();
      return;
    }

    this.indicePaso = indice;
    this.tiempoEnPasoMs = 0;

    const paso = PASOS_HISTORIA[indice];
    const textoLinea = textos.intro[indice] ?? '';
    this.faseActual = paso.fase;

    if (paso.corte) {
      this.camDesdeX = paso.camInicioX;
      this.camDesdeY = paso.camInicioY;
      this.camActualX = paso.camInicioX;
      this.camActualY = paso.camInicioY;
      this.cameras.main.centerOn(this.camActualX, this.camActualY);
    } else {
      this.camDesdeX = this.camActualX;
      this.camDesdeY = this.camActualY;
    }

    this.textoNarrador
      .setText(textoLinea)
      .setColor(paso.colorTexto)
      .setFontSize(paso.tamanoTexto)
      .setAlpha(0);

    this.tweens.killTweensOf(this.textoNarrador);
    this.tweens.add({
      targets: this.textoNarrador,
      alpha: 1,
      duration: 240,
    });

    this.textoProgreso.setText(`${indice + 1}/${PASOS_HISTORIA.length}`);
    this.ejecutarAccionPaso(indice, paso.fase);
  }

  private ejecutarAccionPaso(indice: number, fase: PasoHistoria['fase']): void {
    this.bocadilloMundo?.destroy();
    this.bocadilloMundo = undefined;

    if (indice === 0) {
      // Rubén, Mike y Quino en calma
      this.mostrarBocadilloSobreActor('ruben', 'Todo bien :)', '#fef3c7');
      this.ponerReaccionesActores(['mike', 'quino'], '♪', '#86efac');
    } else if (indice === 1) {
      // Isla inferior al completo: Enrique, Juan, Vicky, Eduardo, Juanlu y Pablo
      this.mostrarBocadilloSobreActor('juan', 'Me voy al Rocío', '#fef3c7');
      this.ponerReaccionesActores(['enrique', 'vicky', 'eduardo', 'juanlu', 'pablo'], '♪', '#86efac');
    } else if (fase === 'tension') {
      // Despachos de Oliver y César
      this.limpiarReaccionesActores();
      this.bordeNarrador.setFillStyle(0xf59e0b, 0.9);
      this.mostrarBocadilloSobreActor('oliver', '¿Está el Gantt?', '#fde68a');
      this.ponerReaccionesActores(['oliver', 'cesar', 'mike', 'quino'], '?', '#fde047');
      sonido.tic();
    } else if (fase === 'rack') {
      // Rack de InNube v2026.13 + Mike + Quino
      this.etiquetaRack.setVisible(true);
      this.bordeNarrador.setFillStyle(0xf97316, 0.95);
      this.mostrarBocadilloSobreActor('quino', 'Uy... qué mala pinta', '#ffedd5');
      this.ponerReaccionesActores(['mike', 'quino'], '?', '#fb923c');
      sonido.alerta();
    } else if (indice === 4) {
      // Silencio tenso con Juan, Vicky, Eduardo, Juanlu y Pablo
      this.mostrarBocadilloSobreActor('juanlu', 'Demasiado tranquilo...', '#e2e8f0');
      this.ponerReaccionesActores(['enrique', 'juan', 'vicky', 'eduardo', 'juanlu', 'pablo'], '...', '#cbd5e1');
      sonido.tic();
    } else if (indice === 5) {
      // Silencio final sobre el rack antes del ¡BOOM!
      this.ponerReaccionesActores(['mike', 'quino'], '...', '#cbd5e1');
      sonido.tic();
    } else if (fase === 'boom') {
      // ¡BOOM! Explosión del rack y aparición de Balero
      this.bordeNarrador.setFillStyle(0xef4444, 1);
      this.textoRec.setText('⚠ ALERTA CRÍTICA · PRODUCCIÓN CAÍDA').setColor('#f87171');
      sonido.explosion();
      this.cameras.main.flash(360, 255, 220, 180);
      this.cameras.main.shake(480, 0.018);

      this.particulas.setParticleTint(0xf97316);
      this.particulas.explode(36, 1120, 175);
      this.particulas.setParticleTint(0xfde047);
      this.particulas.explode(24, 1120, 175);

      this.ponerReaccionesActores(
        this.actores.map((a) => a.id),
        '¡!',
        '#f87171'
      );

      this.aparecerVillano('balero', 'sprite_balero', 1110, 290, 104);
      this.mostrarBocadilloEnPunto(1110, 180, '¡Entro a cuchillo y lo arreglo!', '#fee2e2');
      this.generarEnjambreCaos(['enemigo_bug', 'enemigo_ticket'], 16, 1080, 320, 260);
    } else if (fase === 'tickets') {
      // Miles de tickets + aparición de Álex Cruzado con su escudo azul
      sonido.alerta();
      this.cameras.main.shake(220, 0.01);
      this.aparecerVillano('alex_cruzado', 'sprite_alex_cruzado', 615, 620, 96, 0x38bdf8);
      this.mostrarBocadilloEnPunto(615, 514, '¡Esto está blindado!', '#e0f2fe');
      this.generarEnjambreCaos(['enemigo_ticket', 'enemigo_bug'], 26, 615, 760, 320);
    } else if (fase === 'correos') {
      // Correos y llamadas + aparición de Dani Urgente y Don Javier
      sonido.alerta();
      this.aparecerVillano('dani_urgente', 'sprite_dani_urgente', 1055, 560, 96);
      this.aparecerVillano('don_javier', 'sprite_don_javier', 1255, 585, 102, 0xef4444);
      this.mostrarBocadilloEnPunto(1055, 454, '¡ESTO ES URGENTE!', '#ffedd5');
      this.generarEnjambreCaos(['enemigo_correo', 'enemigo_cron_caido'], 24, 1150, 560, 300);
    } else if (fase === 'roto') {
      // Gran caos final: los 4 malos juntos + Excel gigante + lluvia total de incidencias
      sonido.explosion();
      this.cameras.main.shake(320, 0.014);

      this.aparecerVillano('balero', 'sprite_balero', 915, 458, 100);
      this.aparecerVillano('don_javier', 'sprite_don_javier', 1045, 466, 98, 0xef4444);
      this.aparecerVillano('alex_cruzado', 'sprite_alex_cruzado', 855, 616, 92, 0x38bdf8);
      this.aparecerVillano('dani_urgente', 'sprite_dani_urgente', 1055, 616, 94);

      if (this.textures.exists('enemigo_excel_gigante') && !this.spriteExcel) {
        this.spriteExcel = this.add
          .image(960, 535, 'enemigo_excel_gigante')
          .setDepth(31)
          .setScale(0.2);
        this.tweens.add({ targets: this.spriteExcel, scale: 1.25, duration: 280, ease: 'Back.Out' });
      }

      this.mostrarBocadilloSobreActor('vicky', '¡Hay señor Jesús!', '#fee2e2');
      this.generarEnjambreCaos(
        ['enemigo_ticket', 'enemigo_correo', 'enemigo_bug', 'enemigo_cron_caido'],
        26,
        950,
        540,
        340
      );
    }
  }

  private mostrarBocadilloSobreActor(id: string, texto: string, colorFondo: string): void {
    const actor = this.actores.find((a) => a.id === id);
    if (!actor) return;
    this.mostrarBocadilloEnPunto(actor.baseX, actor.baseY - 102, texto, colorFondo);
  }

  private mostrarBocadilloEnPunto(x: number, y: number, texto: string, colorFondo: string): void {
    this.bocadilloMundo?.destroy();
    this.bocadilloMundo = this.add
      .text(x, y, texto, {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#0f172a',
        backgroundColor: colorFondo,
        padding: { left: 7, right: 7, top: 4, bottom: 4 },
      })
      .setOrigin(0.5)
      .setDepth(60);
  }

  private ponerReaccionesActores(ids: string[], simbolo: string, color: string): void {
    for (const actor of this.actores) {
      if (!ids.includes(actor.id)) continue;
      actor.reaccion?.destroy();
      actor.reaccion = this.add
        .text(actor.baseX, actor.baseY - 96, simbolo, {
          fontFamily: 'monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color,
          stroke: '#0f172a',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(40);
    }
  }

  private limpiarReaccionesActores(): void {
    for (const actor of this.actores) {
      actor.reaccion?.destroy();
      actor.reaccion = undefined;
    }
  }

  private generarEnjambreCaos(
    claves: string[],
    cantidad: number,
    cx: number,
    cy: number,
    radio: number
  ): void {
    for (let i = 0; i < cantidad; i++) {
      const clave = Phaser.Utils.Array.GetRandom(claves);
      if (!this.textures.exists(clave)) continue;
      const x = Phaser.Math.Clamp(cx + Phaser.Math.Between(-radio, radio), 50, oficina.ancho - 50);
      const y = Phaser.Math.Clamp(cy + Phaser.Math.Between(-radio, radio), 180, oficina.alto - 50);
      const sp = this.add.image(x, y, clave).setDepth(28).setScale(0.2);
      this.tweens.add({ targets: sp, scale: 1, duration: 220, ease: 'Back.Out' });

      this.objetosCaos.push({
        sprite: sp,
        vx: Phaser.Math.FloatBetween(-60, 60),
        vy: Phaser.Math.FloatBetween(-50, 50),
        vRot: Phaser.Math.FloatBetween(-3, 3),
      });
    }
  }

  public update(_tiempo: number, delta: number): void {
    if (this.terminando) return;
    const deltaSeguro = Math.min(delta, 50);
    const dt = deltaSeguro / 1000;
    this.estadoGlobalMs += deltaSeguro;
    this.tiempoEnPasoMs += deltaSeguro;

    const pasoActual = PASOS_HISTORIA[this.indicePaso];
    if (pasoActual) {
      const t = Phaser.Math.Clamp(this.tiempoEnPasoMs / pasoActual.duracionMs, 0, 1);
      const suave = Phaser.Math.Easing.Sine.InOut(t);
      this.camActualX = Phaser.Math.Linear(this.camDesdeX, pasoActual.camFinX, suave);
      this.camActualY = Phaser.Math.Linear(this.camDesdeY, pasoActual.camFinY, suave);
      this.cameras.main.centerOn(this.camActualX, this.camActualY);
    }

    // Animar reacciones de todos los buenos según la fase de la historia
    const esCaos =
      this.faseActual === 'boom' ||
      this.faseActual === 'tickets' ||
      this.faseActual === 'correos' ||
      this.faseActual === 'roto';

    for (const a of this.actores) {
      a.fase += dt * (esCaos ? 16 : this.faseActual === 'calma' ? 4 : 2);
      if (this.faseActual === 'calma') {
        a.sprite.setPosition(a.baseX, a.baseY + Math.sin(a.fase) * 2.5);
        a.sprite.setRotation(Math.sin(a.fase * 0.7) * 0.04);
      } else if (this.faseActual === 'tension' || this.faseActual === 'rack' || this.faseActual === 'silencio') {
        a.sprite.setPosition(a.baseX, a.baseY);
        a.sprite.setRotation(0);
        a.sprite.setFlipX(Math.floor(this.estadoGlobalMs / 750 + a.fase) % 2 === 0);
      } else {
        const salto = Math.abs(Math.sin(a.fase)) * 7;
        const temblorX = Math.sin(a.fase * 1.9) * 4;
        a.sprite.setPosition(a.baseX + temblorX, a.baseY - salto);
        a.sprite.setRotation(Math.sin(a.fase) * 0.14);
        a.reaccion?.setPosition(a.baseX + temblorX, a.baseY - 98 - salto);
      }
    }

    // Animar villanos amenazantes en las fases de caos
    for (const v of this.villanos) {
      v.fase += dt * 9;
      const pasoY = Math.sin(v.fase) * 3.5;
      v.sprite.setPosition(v.baseX, v.baseY + pasoY);
      v.sprite.setRotation(Math.sin(v.fase * 0.8) * 0.06);
      v.aura?.setScale(1 + Math.sin(v.fase) * 0.08);
    }

    if (this.spriteExcel) {
      this.spriteExcel.setRotation(Math.sin(this.estadoGlobalMs * 0.008) * 0.1);
    }

    // Parpadeo del rack en tensión / silencio / boom
    if (this.faseActual === 'rack' || this.faseActual === 'silencio' || esCaos) {
      const rap = this.faseActual === 'rack' ? 220 : 100;
      const enc = Math.floor(this.estadoGlobalMs / rap) % 2 === 0;
      this.luzRack.setFillStyle(esCaos ? 0xef4444 : 0xf97316, enc ? 0.52 : 0.12);
      this.luzRack.setStrokeStyle(3, 0xef4444, enc ? 0.95 : 0.25);
    }

    // Velo de ambiente / luz de emergencia roja al final
    if (this.faseActual === 'tension' || this.faseActual === 'rack' || this.faseActual === 'silencio') {
      this.veloAmbiente.setFillStyle(0x020617, 0.24);
    } else if (this.faseActual === 'roto') {
      const pulsoRojo = 0.16 + Math.abs(Math.sin(this.estadoGlobalMs * 0.008)) * 0.22;
      this.veloAmbiente.setFillStyle(0x991b1b, pulsoRojo);
    } else if (esCaos) {
      this.veloAmbiente.setFillStyle(0x7f1d1d, 0.14);
    } else {
      this.veloAmbiente.setFillStyle(0x020617, 0);
    }

    // Mover enjambre de tickets, correos, bugs y crons
    for (const c of this.objetosCaos) {
      c.sprite.x += c.vx * dt;
      c.sprite.y += c.vy * dt;
      c.sprite.rotation += c.vRot * dt;
    }

    // Avanzar al siguiente paso según su duración
    if (pasoActual && this.tiempoEnPasoMs >= pasoActual.duracionMs) {
      this.entrarPaso(this.indicePaso + 1);
    }
  }

  private avanzarPasoManual(): void {
    if (this.terminando) return;
    this.entrarPaso(this.indicePaso + 1);
  }

  private salirAlInicio(): void {
    if (this.terminando) return;
    this.terminando = true;
    if (this.destinoFinal === 'EscenaInicio') {
      this.scene.start('EscenaInicio');
      return;
    }
    const progreso = cargarProgreso();
    this.scene.start('EscenaSeleccion', {
      personajeId: progreso.ultimoPersonajeId,
    });
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicionUI(gameSize.width, gameSize.height);
  }

  private alCerrarEscena(): void {
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.keyboard?.off('keydown-ESC', this.salirAlInicio, this);
    this.input.keyboard?.off('keydown-ENTER', this.salirAlInicio, this);
    this.input.keyboard?.off('keydown-SPACE', this.avanzarPasoManual, this);
    this.bocadilloMundo?.destroy();
    this.spriteExcel?.destroy();
  }
}

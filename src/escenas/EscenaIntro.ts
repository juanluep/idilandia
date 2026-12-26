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
  personaje: DatosPersonaje;
  sprite: Phaser.GameObjects.Image;
  sombra: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  escalaBase: number;
  fase: number;
  reaccion?: Phaser.GameObjects.Text;
}

interface CaosObjeto {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  vRot: number;
}

interface PasoHistoria {
  duracionMs: number;
  camX: number;
  camY: number;
  fase: 'calma' | 'tension' | 'rack' | 'silencio' | 'boom' | 'tickets' | 'correos' | 'roto';
  colorTexto: string;
  tamanoTexto: string;
}

const PASOS_HISTORIA: PasoHistoria[] = [
  { duracionMs: 3200, camX: 830, camY: 320, fase: 'calma', colorTexto: '#f8fafc', tamanoTexto: '12px' },
  { duracionMs: 3200, camX: 615, camY: 855, fase: 'calma', colorTexto: '#e0f2fe', tamanoTexto: '12px' },
  { duracionMs: 3100, camX: 1210, camY: 640, fase: 'tension', colorTexto: '#fde68a', tamanoTexto: '12px' },
  { duracionMs: 2800, camX: 1120, camY: 220, fase: 'rack', colorTexto: '#fb923c', tamanoTexto: '13px' },
  { duracionMs: 2500, camX: 980, camY: 500, fase: 'silencio', colorTexto: '#cbd5e1', tamanoTexto: '13px' },
  { duracionMs: 1400, camX: 1120, camY: 220, fase: 'silencio', colorTexto: '#94a3b8', tamanoTexto: '18px' },
  { duracionMs: 2000, camX: 1090, camY: 320, fase: 'boom', colorTexto: '#f87171', tamanoTexto: '19px' },
  { duracionMs: 2400, camX: 660, camY: 740, fase: 'tickets', colorTexto: '#fde047', tamanoTexto: '14px' },
  { duracionMs: 2400, camX: 960, camY: 580, fase: 'correos', colorTexto: '#7dd3fc', tamanoTexto: '14px' },
  { duracionMs: 2600, camX: 780, camY: 540, fase: 'roto', colorTexto: '#f87171', tamanoTexto: '18px' },
];

/**
 * Cinemática animada de presentación en tiempo real sobre la oficina real:
 * - La cámara recorre los puestos de los 10 compañeros, el elefante y el rack.
 * - Muestra las reacciones del equipo desde la calma del viernes 14:55 hasta el caos del ¡BOOM!
 * - Saltable en cualquier momento y con casilla «No volver a mostrar» guardada en localStorage.
 */
export class EscenaIntro extends Phaser.Scene {
  private actores: ActorOficina[] = [];
  private objetosCaos: CaosObjeto[] = [];
  private particulas!: Phaser.GameObjects.Particles.ParticleEmitter;

  private luzRack!: Phaser.GameObjects.Arc;
  private etiquetaRack!: Phaser.GameObjects.Text;
  private spriteBalero?: Phaser.GameObjects.Image;
  private spriteDani?: Phaser.GameObjects.Image;
  private bocadilloMundo?: Phaser.GameObjects.Text;

  // Cámara cinemática (punto de enfoque que sigue la cámara con suavidad)
  private focoCamara!: Phaser.GameObjects.Zone;
  private camDestinoX = 830;
  private camDestinoY = 320;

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
      ['sprite_balero', 'sprites/balero.png'],
      ['sprite_dani_urgente', 'sprites/dani_urgente.png'],
      ['sprite_elefante', 'sprites/elefante.png'],
    ];
    for (const [clave, ruta] of extras) {
      if (!this.textures.exists(clave)) {
        this.load.image(clave, ruta);
      }
    }
  }

  public create(): void {
    this.actores = [];
    this.objetosCaos = [];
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

    // Elefante «Community» semitransparente ya esperando en silencio en el hueco central
    if (this.textures.exists('sprite_elefante')) {
      const elef = this.add
        .image(1090, 628, 'sprite_elefante')
        .setOrigin(0.5, 0.5)
        .setDepth(5)
        .setAlpha(0.38);
      elef.setScale(105 / elef.height);
    }

    // Luz de alerta sobre el rack de servidores (x=1120, y=170)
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

    this.focoCamara = this.add.zone(830, 320, 10, 10);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, oficina.ancho, oficina.alto);
    cam.startFollow(this.focoCamara, true, 0.08, 0.08);
    cam.centerOn(830, 320);
    cam.setRoundPixels(true);
  }

  private crearActoresEnSusPuestos(): void {
    for (const p of personajes) {
      const { x, y } = p.posicionInicio;
      const clave = this.textures.exists(`sprite_${p.id}`) ? `sprite_${p.id}` : `jugador_${p.id}`;

      const sombra = this.add.image(x, y - 2, 'sombra_pies').setScale(1.15).setDepth(18);
      const sprite = this.add.image(x, y, clave).setOrigin(0.5, 0.96).setDepth(22);
      const escalaBase = 92 / sprite.height;
      sprite.setScale(escalaBase);

      this.actores.push({
        personaje: p,
        sprite,
        sombra,
        baseX: x,
        baseY: y,
        escalaBase,
        fase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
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
      .rectangle(0, 0, 360, 48, 0x020617, 0.88)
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

    // Banda inferior del narrador + casilla "No volver a mostrar"
    this.barraInferior = this.add
      .rectangle(0, 0, 360, 134, 0x020617, 0.92)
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
      .text(0, 0, '1/10', {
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

    const hInf = margenes.abajo + 124;
    const yTopInf = alto - hInf;
    this.barraInferior.setPosition(0, alto).setSize(ancho, hInf);
    this.bordeNarrador.setPosition(0, yTopInf).setSize(ancho, 2);
    this.textoNarrador.setPosition(cx, yTopInf + 48);

    const yControlesInf = alto - margenes.abajo - 22;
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
    this.camDestinoX = paso.camX;
    this.camDestinoY = paso.camY;

    this.textoNarrador
      .setText(textoLinea)
      .setColor(paso.colorTexto)
      .setFontSize(paso.tamanoTexto)
      .setAlpha(0);

    this.tweens.killTweensOf(this.textoNarrador);
    this.tweens.add({
      targets: this.textoNarrador,
      alpha: 1,
      duration: 280,
    });

    this.textoProgreso.setText(`${indice + 1}/${PASOS_HISTORIA.length}`);
    this.ejecutarAccionPaso(indice, paso.fase);
  }

  private ejecutarAccionPaso(indice: number, fase: PasoHistoria['fase']): void {
    // Limpiar bocadillo temporal anterior
    this.bocadilloMundo?.destroy();
    this.bocadilloMundo = undefined;

    if (indice === 0) {
      this.mostrarBocadilloSobreActor('ruben', 'Todo bien :)', '#fef3c7');
    } else if (indice === 1) {
      this.mostrarBocadilloSobreActor('juan', 'Me voy al Rocío', '#fef3c7');
      this.ponerReaccionesActores(['vicky', 'pablo', 'eduardo'], '♪', '#86efac');
    } else if (fase === 'tension') {
      this.limpiarReaccionesActores();
      this.bordeNarrador.setFillStyle(0xf59e0b, 0.9);
      this.mostrarBocadilloSobreActor('oliver', '¿Está el Gantt?', '#fde68a');
      this.ponerReaccionesActores(['oliver', 'cesar', 'mike', 'juanlu'], '?', '#fde047');
      sonido.tic();
    } else if (fase === 'rack') {
      this.etiquetaRack.setVisible(true);
      this.bordeNarrador.setFillStyle(0xf97316, 0.95);
      sonido.alerta();
    } else if (fase === 'silencio') {
      this.ponerReaccionesActores(['ruben', 'mike', 'juanlu'], '...', '#cbd5e1');
      sonido.tic();
    } else if (fase === 'boom') {
      // ¡BOOM! Explosión del rack, flash, sacudida y aparición de Balero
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
        personajes.map((p) => p.id),
        '¡!',
        '#f87171'
      );

      if (this.textures.exists('sprite_balero')) {
        this.spriteBalero = this.add
          .image(1120, 290, 'sprite_balero')
          .setOrigin(0.5, 0.92)
          .setDepth(32);
        this.spriteBalero.setScale(106 / this.spriteBalero.height);
      }
      this.mostrarBocadilloEnPunto(1120, 180, '¡Entro a cuchillo y lo arreglo!', '#fee2e2');
      this.generarEnjambreCaos(['enemigo_bug', 'enemigo_ticket'], 14, 1080, 320, 260);
    } else if (fase === 'tickets') {
      sonido.alerta();
      this.cameras.main.shake(220, 0.01);
      this.generarEnjambreCaos(['enemigo_ticket', 'enemigo_bug'], 26, 660, 740, 340);
      this.mostrarBocadilloSobreActor('vicky', '¡Hay señor Jesús!', '#fee2e2');
    } else if (fase === 'correos') {
      sonido.alerta();
      if (this.textures.exists('sprite_dani_urgente')) {
        this.spriteDani = this.add
          .image(960, 560, 'sprite_dani_urgente')
          .setOrigin(0.5, 0.94)
          .setDepth(32);
        this.spriteDani.setScale(98 / this.spriteDani.height);
        this.mostrarBocadilloEnPunto(960, 452, '¡ESTO ES URGENTE!', '#ffedd5');
      }
      this.generarEnjambreCaos(['enemigo_correo', 'enemigo_cron_caido'], 24, 960, 580, 320);
    } else if (fase === 'roto') {
      sonido.explosion();
      this.cameras.main.shake(320, 0.014);
      this.generarEnjambreCaos(
        ['enemigo_ticket', 'enemigo_correo', 'enemigo_bug', 'enemigo_cron_caido'],
        22,
        780,
        540,
        360
      );
    }
  }

  private mostrarBocadilloSobreActor(id: string, texto: string, colorFondo: string): void {
    const actor = this.actores.find((a) => a.personaje.id === id);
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
      if (!ids.includes(actor.personaje.id)) continue;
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
        vx: Phaser.Math.FloatBetween(-65, 65),
        vy: Phaser.Math.FloatBetween(-55, 55),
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

    // Desplazar suavemente el foco de cámara por la oficina
    this.focoCamara.x = Phaser.Math.Linear(this.focoCamara.x, this.camDestinoX, 0.045);
    this.focoCamara.y = Phaser.Math.Linear(this.focoCamara.y, this.camDestinoY, 0.045);

    // Animar reacciones de todos los compañeros según la fase de la historia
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
        // Mirar de un lado a otro con nerviosismo
        if (Math.floor(this.estadoGlobalMs / 750 + a.fase) % 2 === 0) {
          a.sprite.setFlipX(true);
        } else {
          a.sprite.setFlipX(false);
        }
      } else {
        // Pánico y saltitos caóticos tras el ¡BOOM!
        const salto = Math.abs(Math.sin(a.fase)) * 7;
        const temblorX = Math.sin(a.fase * 1.9) * 4;
        a.sprite.setPosition(a.baseX + temblorX, a.baseY - salto);
        a.sprite.setRotation(Math.sin(a.fase) * 0.14);
        a.reaccion?.setPosition(a.baseX + temblorX, a.baseY - 98 - salto);
      }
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
    const pasoActual = PASOS_HISTORIA[this.indicePaso];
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
    this.spriteBalero?.destroy();
    this.spriteDani?.destroy();
    this.bocadilloMundo?.destroy();
  }
}

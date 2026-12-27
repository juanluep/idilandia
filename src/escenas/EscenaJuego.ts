import Phaser from 'phaser';
import datosEquilibrioRaw from '../data/equilibrio.json';
import datosPersonajesRaw from '../data/personajes.json';
import datosEnemigosRaw from '../data/enemigos.json';
import datosMejorasRaw from '../data/mejoras.json';
import datosOficinaRaw from '../data/oficina.json';
import datosTextosRaw from '../data/textos.json';
import type {
  DatosEnemigo,
  DatosEquilibrio,
  DatosMejora,
  DatosOficina,
  DatosOleada,
  DatosPersonaje,
  MargenesSeguros,
} from '../tipos';
import { JoystickVirtual } from '../controles/JoystickVirtual';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { crearTexturasPixelArt } from '../utils/texturasProvisionales';
import { colocarDecoracionOficina } from '../utils/decoracionOficina';
import {
  guardarPartidaPersonal,
  guardarUltimasIniciales,
  registrarResultadoPartida,
} from '../utils/progreso';
import {
  ALFABETO_INICIALES,
  enviarPuntuacionGlobal,
  sanearInicialesCliente,
} from '../utils/ranking';
import { compartirResultado } from '../utils/compartir';
import { PanelConfiguracion } from '../utils/panelConfiguracion';
import { sonido } from '../utils/sonido';
import { SistemaArmas, type ObjetivoCombate } from '../sistemas/SistemaArmas';
import { SistemaSabor } from '../sistemas/SistemaSabor';

const equilibrio = datosEquilibrioRaw as DatosEquilibrio;
const personajes = datosPersonajesRaw as DatosPersonaje[];
const enemigosLista = datosEnemigosRaw as DatosEnemigo[];
const mejorasLista = datosMejorasRaw as DatosMejora[];
const oficina = datosOficinaRaw as DatosOficina;

interface DatosTextosJuego {
  victoria: {
    titulo: string;
    mensaje: string;
    ganchoCapitulo2: string;
  };
  frasesDerrota: string[];
  veredictosOliver: Array<{ minTareas: number; texto: string }>;
}

const textos = datosTextosRaw as DatosTextosJuego;

const mapaEnemigos = new Map<string, DatosEnemigo>(enemigosLista.map((e) => [e.id, e]));

interface EnemigoSprite extends ObjetivoCombate {
  tipoId: string;
  danoContacto: number;
  velocidadBase: number;
  xpValor: number;
  empujeHasta: number;
  confundidoHasta: number;
  anguloConfusion: number;
  faseAnimacion: number;
}

interface GemaXP {
  sprite: Phaser.GameObjects.Image;
  valor: number;
  atrayendo: boolean;
}

interface SecundarioEnemigoEstado {
  id: 'dani_urgente' | 'alex_cruzado' | 'don_javier';
  sprite: EnemigoSprite;
  sombra: Phaser.GameObjects.Image;
  barraFondo: Phaser.GameObjects.Rectangle;
  barraRelleno: Phaser.GameObjects.Rectangle;
  escudoGraficos?: Phaser.GameObjects.Graphics;
  bocadilloCont: Phaser.GameObjects.Container;
  bocadilloHasta: number;
  proximoAtaqueMs: number;
  altoVisual: number;
}

interface JefeEstado {
  sprite: EnemigoSprite;
  sombra: Phaser.GameObjects.Image;
  escalaBase: number;
  proximaEmbestidaMs: number;
  embestidaPreparandoHasta: number;
  embestidaActivaHasta: number;
  embestidaVx: number;
  embestidaVy: number;
  proximaConfusionMs: number;
  hitosInvocacionDisparados: Set<number>;
  bocadilloContenedor: Phaser.GameObjects.Container;
  bocadilloFondo: Phaser.GameObjects.Graphics;
  bocadilloTexto: Phaser.GameObjects.Text;
  bocadilloHasta: number;
}

/**
 * Escena principal de juego (Fases 1, 2 y 3):
 * - Mapa oficina.jpeg (1920x1080) con colisiones, sprites reales (~96 px) y sonido retro.
 * - 5 comportamientos de arma, especiales de nivel 5, gemas de XP, mejoras, oleadas y jefe Balero.
 * - Sabor de Fase 3: actualizaciones de InNube Solutions, Gantt + relojes, interrupciones de
 *   Oliver/César, secundarios (Quino, Dani Urgente, Álex Cruzado, Don Javier) y el elefante.
 */
export class EscenaJuego extends Phaser.Scene {
  private personajeActual!: DatosPersonaje;
  private personajeIdInicial = 'ruben';

  private jugador!: Phaser.Physics.Arcade.Sprite;
  private sombraJugador!: Phaser.GameObjects.Image;
  private escalaBaseJugador = 1;
  private joystick!: JoystickVirtual;
  private sistemaArmas!: SistemaArmas;
  private sistemaSabor!: SistemaSabor;

  private grupoColisiones!: Phaser.Physics.Arcade.StaticGroup;
  private grupoEnemigos!: Phaser.Physics.Arcade.Group;
  private emisorParticulas!: Phaser.GameObjects.Particles.ParticleEmitter;
  private gemasXP: GemaXP[] = [];
  private secundariosEnemigos: SecundarioEnemigoEstado[] = [];

  // Estado de la partida y progresión
  private vidaActual = 100;
  private vidaMaxima = 100;
  private nivel = 1;
  private xpActual = 0;
  private xpSiguiente = 5;
  private especialNivel5Activo = false;
  private nivelesMejoras: Record<string, number> = {};
  private revertUsado = false;
  private acumuladorCuracionCervezaMs = 0;

  private invulnerableHasta = 0;
  private controlesInvertidosHasta = 0;
  private velocidadDobleHasta = 0;
  private enemigosRalentizadosHasta = 0;

  private tiempoSobrevividoMs = 0;
  private enemigosEliminados = 0;
  private acumuladorAparicionMs = 0;
  private faseCaminarJugador = 0;
  private partidaTerminada = false;
  private pausadoPorMejora = false;
  private pausadoPorConfig = false;
  private excelDisparados = new Set<number>();

  // Jefe final Balero
  private jefe?: JefeEstado;
  private jefeAparecido = false;

  // Bocadillos de frases del jugador
  private bocadilloContenedor!: Phaser.GameObjects.Container;
  private bocadilloFondo!: Phaser.GameObjects.Graphics;
  private bocadilloTexto!: Phaser.GameObjects.Text;
  private bocadilloVisibleHasta = 0;
  private proximoBocadilloEnMs = 1100;
  private ultimoIndiceFrase = -1;
  private anchoBocadilloActual = 120;

  // Aviso de estado temporal sobre el jugador (controles invertidos / sprint / atasco)
  private textoEstadoJugador!: Phaser.GameObjects.Text;

  // Elementos del HUD pixelart (nivel superior con scrollFactor(0))
  private hudMarcos!: Phaser.GameObjects.Graphics;
  private iconoCorazon!: Phaser.GameObjects.Image;
  private etiquetaNombre!: Phaser.GameObjects.Text;
  private barraVidaRelleno!: Phaser.GameObjects.Rectangle;
  private barraVidaBrillo!: Phaser.GameObjects.Rectangle;
  private textoVida!: Phaser.GameObjects.Text;

  private iconoReloj!: Phaser.GameObjects.Image;
  private textoTiempo!: Phaser.GameObjects.Text;

  private iconoBugMini!: Phaser.GameObjects.Image;
  private textoBajas!: Phaser.GameObjects.Text;

  // Botón de configuración (música 8-bit, efectos e intro)
  private btnConfig!: Phaser.GameObjects.Rectangle;
  private txtConfig!: Phaser.GameObjects.Text;
  private panelConfig!: PanelConfiguracion;

  // Barra de XP y nivel
  private barraXpRelleno!: Phaser.GameObjects.Rectangle;
  private textoNivel!: Phaser.GameObjects.Text;
  private anchoMaxBarraXp = 290;

  // Barra de Gantt (siempre visible en Fase 3)
  private barraGanttRelleno!: Phaser.GameObjects.Rectangle;
  private textoGantt!: Phaser.GameObjects.Text;
  private anchoMaxBarraGantt = 220;

  // Banda de actualización activa de InNube Solutions
  private bandaInNube!: Phaser.GameObjects.Rectangle;
  private textoInNube!: Phaser.GameObjects.Text;

  // Barra de vida del jefe final Balero
  private hudJefeMarco!: Phaser.GameObjects.Graphics;
  private hudJefeRelleno!: Phaser.GameObjects.Rectangle;
  private hudJefeTexto!: Phaser.GameObjects.Text;
  private anchoMaxBarraJefe = 300;

  // Banner central de alertas
  private bannerAlerta!: Phaser.GameObjects.Text;
  private textoAyuda!: Phaser.GameObjects.Text;
  private ayudaOculta = false;

  // Modal de subida de nivel / mejora gratis del Gantt
  private fondoMejora?: Phaser.GameObjects.Rectangle;
  private elementosMejora: Array<{
    objeto: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
    offsetY: number;
  }> = [];
  private atajosMejora?: (evento: KeyboardEvent) => void;

  // Pantalla de fin de partida / victoria (soporta desplazamiento X e Y desde el centro)
  private fondoFinPartida?: Phaser.GameObjects.Rectangle;
  private elementosFinPartida: Array<{
    objeto: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;
    offsetX?: number;
    offsetY: number;
  }> = [];
  private handlerTeclasIniciales?: (ev: KeyboardEvent) => void;

  // Modo de prueba (?debug=1)
  private modoDebug = false;
  private invencibleDebug = false;
  private indiceSecundarioDebug = 0;
  private btnDebugInvencible?: Phaser.GameObjects.Rectangle;
  private txtDebugInvencible?: Phaser.GameObjects.Text;
  private btnDebugJefe?: Phaser.GameObjects.Rectangle;
  private txtDebugJefe?: Phaser.GameObjects.Text;
  private btnDebugNivel?: Phaser.GameObjects.Rectangle;
  private txtDebugNivel?: Phaser.GameObjects.Text;
  private handlerTeclasDebug?: (evento: KeyboardEvent) => void;

  private anchoMaxBarraVida = 104;

  constructor() {
    super('EscenaJuego');
  }

  public init(datos?: { personajeId?: string }): void {
    if (datos?.personajeId) {
      this.personajeIdInicial = datos.personajeId;
    }
  }

  public preload(): void {
    if (!this.textures.exists('mapa_oficina')) {
      this.load.image('mapa_oficina', oficina.imagenFondo);
    }

    const personaje = personajes.find((p) => p.id === this.personajeIdInicial) ?? personajes[0];
    const clavesSprites: Array<[string, string]> = [
      [`sprite_${personaje.id}`, `sprites/${personaje.sprite}`],
      ['sprite_oliver', 'sprites/oliver.png'],
      ['sprite_cesar', 'sprites/cesar.png'],
      ['sprite_juanlu_robot', 'sprites/juanlu_robot.png'],
      ['sprite_balero', `sprites/${equilibrio.jefeFinal.sprite}`],
      ['sprite_dani_urgente', `sprites/${equilibrio.secundarios.dani_urgente.sprite}`],
      ['sprite_don_javier', `sprites/${equilibrio.secundarios.don_javier.sprite}`],
      ['sprite_elefante', `sprites/${equilibrio.elefante.sprite}`],
      ['sprite_quino', `sprites/${equilibrio.secundarios.quino.sprite}`],
      ['sprite_alex_cruzado', `sprites/${equilibrio.secundarios.alex_cruzado.sprite}`],
    ];

    for (const [clave, ruta] of clavesSprites) {
      if (!this.textures.exists(clave)) {
        this.load.image(clave, ruta);
      }
    }
  }

  public create(): void {
    this.personajeActual =
      personajes.find((p) => p.id === this.personajeIdInicial) ?? personajes[0];

    this.reiniciarEstado();

    crearTexturasPixelArt(this, this.personajeActual, equilibrio.mundo.tamanoCuadricula);

    this.crearOficinaYColisiones();
    this.crearJugador();
    this.crearBocadillo();
    this.crearGruposYColisiones();
    this.crearSistemaArmas();
    this.crearSistemaSabor();
    this.crearHUD();

    this.joystick = new JoystickVirtual(this, equilibrio.joystick);

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    const params = new URLSearchParams(window.location.search);
    this.modoDebug = params.get('debug') === '1';
    if (this.modoDebug) {
      this.crearBarraDebug();
    }

    this.actualizarDisposicionUI(this.scale.width, this.scale.height);
    this.acumuladorAparicionMs = 450;

    // Parámetro opcional ?t=SEGUNDOS para pruebas rápidas
    const tiempoInicialS = Number.parseInt(params.get('t') ?? '', 10);
    if (Number.isFinite(tiempoInicialS) && tiempoInicialS > 0 && tiempoInicialS <= 209) {
      this.tiempoSobrevividoMs = tiempoInicialS * 1000;
      for (const s of equilibrio.excelGiganteEnS) {
        if (s < tiempoInicialS) this.excelDisparados.add(s);
      }
      this.sistemaSabor.sincronizarTiempoInicial(tiempoInicialS);
    }
  }

  private reiniciarEstado(): void {
    this.vidaMaxima = this.personajeActual.vida;
    this.vidaActual = this.vidaMaxima;
    this.nivel = 1;
    this.xpActual = 0;
    this.xpSiguiente = this.calcularXpNecesaria(1);
    this.especialNivel5Activo = false;
    this.nivelesMejoras = {};
    this.revertUsado = false;
    this.acumuladorCuracionCervezaMs = 0;

    this.invulnerableHasta = 0;
    this.controlesInvertidosHasta = 0;
    this.velocidadDobleHasta = 0;
    this.enemigosRalentizadosHasta = 0;

    this.tiempoSobrevividoMs = 0;
    this.enemigosEliminados = 0;
    this.acumuladorAparicionMs = 0;
    this.faseCaminarJugador = 0;
    this.partidaTerminada = false;
    this.pausadoPorMejora = false;
    this.pausadoPorConfig = false;
    this.ayudaOculta = false;
    this.excelDisparados = new Set<number>();
    this.gemasXP = [];
    this.secundariosEnemigos = [];

    this.jefe = undefined;
    this.jefeAparecido = false;

    this.bocadilloVisibleHasta = 0;
    this.proximoBocadilloEnMs = equilibrio.bocadillos.retrasoInicialMs;
    this.ultimoIndiceFrase = -1;

    this.fondoMejora = undefined;
    this.elementosMejora = [];
    this.atajosMejora = undefined;
    this.fondoFinPartida = undefined;
    this.elementosFinPartida = [];

    this.invencibleDebug = false;
    this.indiceSecundarioDebug = 0;
    this.btnDebugInvencible = undefined;
    this.txtDebugInvencible = undefined;
    this.btnDebugJefe = undefined;
    this.txtDebugJefe = undefined;
    this.btnDebugNivel = undefined;
    this.txtDebugNivel = undefined;
    this.handlerTeclasDebug = undefined;
  }

  private calcularXpNecesaria(nivelActual: number): number {
    return (
      equilibrio.progresion.xpBase +
      equilibrio.progresion.xpIncrementoNivel * (nivelActual - 1)
    );
  }

  private obtenerRadioRecogidaActual(): number {
    return equilibrio.progresion.radioRecogida * Math.pow(1.3, this.nivelesMejoras['iman'] ?? 0);
  }

  private crearOficinaYColisiones(): void {
    const { ancho, alto } = oficina;
    this.physics.world.setBounds(0, 0, ancho, alto);

    if (this.textures.exists('mapa_oficina')) {
      this.add
        .image(0, 0, 'mapa_oficina')
        .setOrigin(0, 0)
        .setDisplaySize(ancho, alto)
        .setDepth(0);
    } else {
      this.add.tileSprite(0, 0, ancho, alto, 'suelo_cuadricula').setOrigin(0, 0).setDepth(0);
    }

    // Detalles de ambiente del departamento sobre el plano (Fase 4)
    colocarDecoracionOficina(this);

    this.grupoColisiones = this.physics.add.staticGroup();
    for (const rect of oficina.colisiones) {
      const zona = this.add.zone(
        rect.x + rect.ancho / 2,
        rect.y + rect.alto / 2,
        rect.ancho,
        rect.alto
      );
      this.physics.add.existing(zona, true);
      this.grupoColisiones.add(zona);
    }
  }

  private crearJugador(): void {
    const { x: inicioX, y: inicioY } = this.personajeActual.posicionInicio;
    const claveReal = `sprite_${this.personajeActual.id}`;
    const textura = this.textures.exists(claveReal)
      ? claveReal
      : `jugador_${this.personajeActual.id}`;

    this.sombraJugador = this.add
      .image(inicioX, inicioY - 2, 'sombra_pies')
      .setOrigin(0.5, 0.5)
      .setScale(1.2)
      .setDepth(19);

    this.jugador = this.physics.add
      .sprite(inicioX, inicioY, textura)
      .setOrigin(0.5, 0.96)
      .setDepth(25)
      .setCollideWorldBounds(true);

    this.escalaBaseJugador = equilibrio.jugador.altoSpritePantalla / this.jugador.height;
    this.jugador.setScale(this.escalaBaseJugador);

    const radioMundo = equilibrio.jugador.radioColision;
    const radioTextura = Math.max(8, Math.round(radioMundo / this.escalaBaseJugador));
    const cuerpo = this.jugador.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(
      radioTextura,
      Math.round(this.jugador.width / 2 - radioTextura),
      Math.round(this.jugador.height - radioTextura * 1.85)
    );

    this.textoEstadoJugador = this.add
      .text(inicioX, inicioY - 108, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(78)
      .setVisible(false);

    const camara = this.cameras.main;
    camara.setBounds(0, 0, oficina.ancho, oficina.alto);
    camara.startFollow(this.jugador, true, 0.15, 0.15);
    camara.centerOn(inicioX, inicioY - 28);
    camara.setRoundPixels(true);
  }

  private crearBocadillo(): void {
    this.bocadilloFondo = this.add.graphics();
    this.bocadilloTexto = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#0f172a',
        align: 'center',
        wordWrap: { width: 174 },
      })
      .setOrigin(0.5, 0.5);

    this.bocadilloContenedor = this.add
      .container(this.jugador.x, this.jugador.y - 106, [this.bocadilloFondo, this.bocadilloTexto])
      .setDepth(75)
      .setVisible(false);
  }

  private dibujarBocadillo(
    fondo: Phaser.GameObjects.Graphics,
    textoObj: Phaser.GameObjects.Text,
    frase: string,
    colorFondo = 0xfffbeb
  ): number {
    textoObj.setText(frase);
    const bounds = textoObj.getBounds();
    const w = Math.max(76, Math.ceil(bounds.width) + 20);
    const h = Math.max(24, Math.ceil(bounds.height) + 12);
    const x = -Math.round(w / 2);
    const y = -h - 7;

    fondo.clear();
    fondo.fillStyle(0x020617, 0.45);
    fondo.fillRect(x + 2, y + 2, w, h);
    fondo.fillStyle(0x0f172a, 1);
    fondo.fillRect(x, y, w, h);
    fondo.fillStyle(colorFondo, 1);
    fondo.fillRect(x + 2, y + 2, w - 4, h - 4);
    fondo.fillStyle(0x0f172a, 1);
    fondo.fillRect(-6, -7, 12, 3);
    fondo.fillRect(-4, -4, 8, 3);
    fondo.fillRect(-2, -1, 4, 2);
    fondo.fillStyle(colorFondo, 1);
    fondo.fillRect(-4, -9, 8, 4);
    fondo.fillRect(-2, -5, 4, 3);

    textoObj.setPosition(0, y + Math.round(h / 2));
    return w;
  }

  private mostrarBocadillo(frase: string): void {
    if (!frase || this.partidaTerminada) return;
    this.anchoBocadilloActual = this.dibujarBocadillo(this.bocadilloFondo, this.bocadilloTexto, frase);
    const extraLectura = Math.min(2200, frase.length * 38);
    this.bocadilloVisibleHasta =
      this.tiempoSobrevividoMs + equilibrio.bocadillos.duracionBaseMs + extraLectura;

    this.actualizarPosicionBocadillo();
    this.bocadilloContenedor.setVisible(true).setAlpha(1).setScale(0.75);
    this.tweens.killTweensOf(this.bocadilloContenedor);
    this.tweens.add({
      targets: this.bocadilloContenedor,
      scaleX: 1,
      scaleY: 1,
      duration: 160,
      ease: 'Back.Out',
    });
  }

  private actualizarPosicionBocadillo(): void {
    const vista = this.cameras.main.worldView;
    const mitadW = this.anchoBocadilloActual / 2 + 8;
    const xObjetivo = Phaser.Math.Clamp(this.jugador.x, vista.left + mitadW, vista.right - mitadW);
    const yObjetivo = Math.max(
      vista.top + 114,
      this.jugador.y - equilibrio.jugador.altoSpritePantalla - 6
    );
    this.bocadilloContenedor.setPosition(Math.round(xObjetivo), Math.round(yObjetivo));
  }

  private actualizarBocadillos(): void {
    if (this.bocadilloContenedor.visible) {
      this.actualizarPosicionBocadillo();
      if (this.tiempoSobrevividoMs >= this.bocadilloVisibleHasta) {
        this.bocadilloContenedor.setVisible(false);
      }
      return;
    }

    if (this.tiempoSobrevividoMs < this.proximoBocadilloEnMs) return;
    const frases = this.personajeActual.frases;
    if (!frases || frases.length === 0) return;

    let idx = Phaser.Math.Between(0, frases.length - 1);
    if (frases.length > 1 && idx === this.ultimoIndiceFrase) {
      idx = (idx + 1) % frases.length;
    }
    this.ultimoIndiceFrase = idx;

    this.mostrarBocadillo(frases[idx]);
    this.proximoBocadilloEnMs =
      this.bocadilloVisibleHasta +
      Phaser.Math.Between(equilibrio.bocadillos.intervaloMinMs, equilibrio.bocadillos.intervaloMaxMs);
  }

  private crearGruposYColisiones(): void {
    this.grupoEnemigos = this.physics.add.group({
      maxSize: equilibrio.maxEnemigosEnPantalla + 20,
    });

    this.emisorParticulas = this.add
      .particles(0, 0, 'particula_pixel', {
        speed: { min: 45, max: 145 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.3, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 240,
        emitting: false,
      })
      .setDepth(42);

    this.physics.add.collider(this.jugador, this.grupoColisiones);

    this.physics.add.overlap(
      this.jugador,
      this.grupoEnemigos,
      this.alTocarEnemigo,
      undefined,
      this
    );
  }

  private crearSistemaArmas(): void {
    this.sistemaArmas = new SistemaArmas({
      escena: this,
      personaje: this.personajeActual,
      anchoMundo: oficina.ancho,
      altoMundo: oficina.alto,
      obtenerJugador: () => this.jugador,
      obtenerEnemigosActivos: () => this.obtenerObjetivosActivos(),
      obtenerEstadisticas: () => ({
        dano: this.personajeActual.arma.dano * (1 + 0.2 * (this.nivelesMejoras['refactor'] ?? 0)),
        recargaMs: Math.max(
          140,
          this.personajeActual.arma.recarga_s *
            1000 *
            Math.pow(0.88, this.nivelesMejoras['cafe'] ?? 0)
        ),
        escalaAtaque: 1 + 0.15 * (this.nivelesMejoras['pantalla'] ?? 0),
        especialActivo: this.especialNivel5Activo,
      }),
      danarObjetivo: (obj, dano, ox, oy, empuje) => this.danarObjetivo(obj, dano, ox, oy, empuje),
      confundirCercanos: (radio, duracionMs) => this.confundirEnemigosCercanos(radio, duracionMs),
      ralentizarTodos: (duracionMs) => {
        this.enemigosRalentizadosHasta = Math.max(
          this.enemigosRalentizadosHasta,
          this.tiempoSobrevividoMs + duracionMs
        );
        this.mostrarAlertaBanner('★ ¡YA ES NAVIDAD! Enemigos ralentizados', '#fde047');
      },
      activarVelocidadDoble: (duracionMs) => {
        this.velocidadDobleHasta = Math.max(
          this.velocidadDobleHasta,
          this.tiempoSobrevividoMs + duracionMs
        );
        this.mostrarAlertaBanner('★ LA ÚLTIMA: ¡Velocidad x2!', '#4ade80');
      },
    });
  }

  private crearSistemaSabor(): void {
    this.sistemaSabor = new SistemaSabor({
      escena: this,
      equilibrio,
      oficina,
      personajeJugadorId: this.personajeActual.id,
      obtenerJugador: () => this.jugador,
      obtenerRadioRecogida: () => this.obtenerRadioRecogidaActual(),
      mostrarAlerta: (texto, color, duracionMs) => this.mostrarAlertaBanner(texto, color, duracionMs),
      curarJugador: (cantidad) => this.curarJugador(cantidad),
      danarJugadorDirecto: (cantidad) => this.aplicarDanoDirectoJugador(cantidad),
      sumarXP: (cantidad) => this.sumarXP(cantidad),
      otorgarMejoraGratis: () => {
        if (!this.partidaTerminada && !this.pausadoPorMejora) {
          sonido.subirNivel();
          this.abrirSelectorMejoras(false, '¡GANTT AL DÍA! MEJORA GRATIS');
        }
      },
      invocarEnemigoEspecial: (id) => this.invocarSecundarioEnemigo(id),
      dibujarBocadillo: (f, t, frase, col) => this.dibujarBocadillo(f, t, frase, col),
    });
  }

  private obtenerObjetivosActivos(): ObjetivoCombate[] {
    const lista: ObjetivoCombate[] = [];
    for (const hijo of this.grupoEnemigos.getChildren()) {
      const e = hijo as EnemigoSprite;
      if (e.active) lista.push(e);
    }
    for (const sec of this.secundariosEnemigos) {
      if (sec.sprite.active) lista.push(sec.sprite);
    }
    if (this.jefe && this.jefe.sprite.active) {
      lista.push(this.jefe.sprite);
    }
    return lista;
  }

  private crearHUD(): void {
    this.hudMarcos = this.add.graphics().setScrollFactor(0).setDepth(100);

    // Vida (arriba izquierda)
    this.iconoCorazon = this.add
      .image(0, 0, 'icono_corazon')
      .setOrigin(0, 0.5)
      .setScale(1.35)
      .setScrollFactor(0)
      .setDepth(103);

    this.etiquetaNombre = this.add
      .text(0, 0, this.personajeActual.nombre.toUpperCase(), {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(103);

    this.barraVidaRelleno = this.add
      .rectangle(0, 0, this.anchoMaxBarraVida, 10, 0x22c55e, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(102);

    this.barraVidaBrillo = this.add
      .rectangle(0, 0, this.anchoMaxBarraVida, 3, 0x86efac, 0.7)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(103);

    this.textoVida = this.add
      .text(0, 0, `${this.vidaActual}/${this.vidaMaxima}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(104);

    // Cronómetro
    this.iconoReloj = this.add
      .image(0, 0, 'icono_reloj')
      .setOrigin(0, 0.5)
      .setScale(1.2)
      .setScrollFactor(0)
      .setDepth(103);

    this.textoTiempo = this.add
      .text(0, 0, '00:00', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Bajas
    this.iconoBugMini = this.add
      .image(0, 0, 'enemigo_bug')
      .setOrigin(0, 0.5)
      .setScale(0.52)
      .setScrollFactor(0)
      .setDepth(103);

    this.textoBajas = this.add
      .text(0, 0, '0', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fca5a5',
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Botón de configuración (arriba derecha: música 8-bit, efectos e intro)
    this.panelConfig = new PanelConfiguracion(this, (abierto) => {
      this.pausadoPorConfig = abierto;
      if (abierto) {
        this.joystick?.establecerHabilitado(false);
        this.physics.pause();
      } else if (!this.partidaTerminada && !this.pausadoPorMejora) {
        this.physics.resume();
        this.joystick?.establecerHabilitado(true);
      }
    });

    this.btnConfig = this.add
      .rectangle(0, 0, 28, 32, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0x475569, 1)
      .setScrollFactor(0)
      .setDepth(104)
      .setInteractive({ useHandCursor: true });

    this.txtConfig = this.add
      .text(0, 0, '⚙', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(105);

    this.btnConfig.on('pointerdown', () => {
      if (this.partidaTerminada || this.pausadoPorMejora) return;
      this.panelConfig.alternar();
    });

    // Barra de XP
    this.barraXpRelleno = this.add
      .rectangle(0, 0, 0, 6, 0x38bdf8, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(102);

    this.textoNivel = this.add
      .text(0, 0, 'NV. 1', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Barra de Gantt (siempre visible)
    this.barraGanttRelleno = this.add
      .rectangle(0, 0, this.anchoMaxBarraGantt, 6, 0x22c55e, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(102);

    this.textoGantt = this.add
      .text(0, 0, 'GANTT 0/6', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef08a',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Banda activa de Actualización InNube Solutions
    this.bandaInNube = this.add
      .rectangle(0, 0, 324, 18, 0x9a3412, 0.94)
      .setStrokeStyle(1, 0xfb923c, 1)
      .setScrollFactor(0)
      .setDepth(104)
      .setVisible(false);

    this.textoInNube = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#ffedd5',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(105)
      .setVisible(false);

    // Barra de vida de Balero
    this.hudJefeMarco = this.add.graphics().setScrollFactor(0).setDepth(105).setVisible(false);
    this.hudJefeRelleno = this.add
      .rectangle(0, 0, this.anchoMaxBarraJefe, 10, 0xef4444, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(106)
      .setVisible(false);
    this.hudJefeTexto = this.add
      .text(0, 0, 'BALERO · LA GRAN ACTUALIZACIÓN', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#0f172a',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(107)
      .setVisible(false);

    // Banner de alertas temporales
    this.bannerAlerta = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047',
        align: 'center',
        backgroundColor: '#0f172aeb',
        padding: { left: 10, right: 10, top: 5, bottom: 5 },
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(120)
      .setVisible(false);

    // Aviso de control (desaparece al moverse o a los 4 s)
    this.textoAyuda = this.add
      .text(0, 0, 'Arrastra para moverte · Disparo automático', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f8fafc',
        backgroundColor: '#0f172ae0',
        padding: { left: 10, right: 10, top: 6, bottom: 6 },
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(101);
  }

  private dibujarMarcoHudPixel(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    borde: number
  ): void {
    g.fillStyle(0x020617, 0.65);
    g.fillRect(x + 2, y + 2, w, h);
    g.fillStyle(0x020617, 1);
    g.fillRect(x, y, w, h);
    g.fillStyle(borde, 1);
    g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle(0x0f172a, 0.92);
    g.fillRect(x + 3, y + 3, w - 6, h - 6);
    g.fillStyle(0xffffff, 0.14);
    g.fillRect(x + 3, y + 3, w - 6, 2);
  }

  private actualizarDisposicionUI(ancho: number, alto: number): void {
    const margenes: MargenesSeguros = obtenerMargenesSeguros(ancho, this.game.canvas);
    const padX = 8;
    const padY = 8;

    const ySuperior = margenes.arriba + padY;
    const xIzq = margenes.izquierda + padX;
    const xDer = ancho - margenes.derecha - padX;
    const yInferior = alto - margenes.abajo - 14;
    const centroX = Math.round(ancho / 2);

    const g = this.hudMarcos;
    g.clear();

    // 1. Fila superior: Vida (140) + Crono (78) + Bajas (64) + Silencio (28)
    const wVida = 140;
    const hVida = 38;
    this.dibujarMarcoHudPixel(g, xIzq, ySuperior, wVida, hVida, 0x475569);

    const xBarra = xIzq + 26;
    const yBarra = ySuperior + 20;
    this.anchoMaxBarraVida = 104;
    g.fillStyle(0x020617, 1);
    g.fillRect(xBarra - 2, yBarra - 2, this.anchoMaxBarraVida + 4, 14);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(xBarra, yBarra, this.anchoMaxBarraVida, 10);

    this.iconoCorazon.setPosition(xIzq + 7, ySuperior + 22);
    this.etiquetaNombre.setPosition(xBarra, ySuperior + 6);
    this.barraVidaRelleno.setPosition(xBarra, yBarra);
    this.barraVidaBrillo.setPosition(xBarra, yBarra);
    this.textoVida.setPosition(xBarra + this.anchoMaxBarraVida / 2, yBarra + 5);
    this.actualizarBarraVida();

    const hMini = 32;
    const wConfig = 28;
    const xConfigCentro = xDer - wConfig / 2;
    this.btnConfig.setPosition(xConfigCentro, ySuperior + hMini / 2);
    this.txtConfig.setPosition(xConfigCentro, ySuperior + hMini / 2);

    const wBajas = 64;
    const xBajas = xDer - wConfig - 4 - wBajas;
    this.dibujarMarcoHudPixel(g, xBajas, ySuperior, wBajas, hMini, 0xef4444);
    this.iconoBugMini.setPosition(xBajas + 6, ySuperior + hMini / 2 + 1);
    this.textoBajas.setPosition(xBajas + wBajas - 8, ySuperior + hMini / 2);

    const wTiempo = 78;
    const xTiempo = Math.round((xIzq + wVida + xBajas) / 2 - wTiempo / 2);
    this.dibujarMarcoHudPixel(g, xTiempo, ySuperior, wTiempo, hMini, 0x38bdf8);
    this.iconoReloj.setPosition(xTiempo + 7, ySuperior + hMini / 2);
    this.textoTiempo.setPosition(xTiempo + 24, ySuperior + hMini / 2);

    // 2. Barra de XP
    const yXp = ySuperior + hVida + 4;
    const wTotal = xDer - xIzq;
    this.dibujarMarcoHudPixel(g, xIzq, yXp, wTotal, 14, 0x0284c7);
    this.textoNivel.setPosition(xIzq + 6, yXp + 7);
    const xRellenoXp = xIzq + 68;
    this.anchoMaxBarraXp = Math.max(80, wTotal - 74);
    g.fillStyle(0x020617, 1);
    g.fillRect(xRellenoXp - 1, yXp + 3, this.anchoMaxBarraXp + 2, 8);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(xRellenoXp, yXp + 4, this.anchoMaxBarraXp, 6);
    this.barraXpRelleno.setPosition(xRellenoXp, yXp + 4);
    this.actualizarBarraXP();

    // 3. Barra de Gantt (siempre visible)
    const yGantt = yXp + 16;
    this.dibujarMarcoHudPixel(g, xIzq, yGantt, wTotal, 14, 0xd97706);
    this.textoGantt.setPosition(xIzq + 6, yGantt + 7);
    const xRellenoGantt = xIzq + 96;
    this.anchoMaxBarraGantt = Math.max(80, wTotal - 102);
    g.fillStyle(0x020617, 1);
    g.fillRect(xRellenoGantt - 1, yGantt + 3, this.anchoMaxBarraGantt + 2, 8);
    g.fillStyle(0x1e293b, 1);
    g.fillRect(xRellenoGantt, yGantt + 4, this.anchoMaxBarraGantt, 6);
    this.barraGanttRelleno.setPosition(xRellenoGantt, yGantt + 4);

    // 4. Banda de InNube Solutions
    const yInNube = yGantt + 25;
    this.bandaInNube.setPosition(centroX, yInNube).setSize(wTotal, 18);
    this.textoInNube.setPosition(centroX, yInNube);

    // 5. Barra de jefe Balero
    const yJefe = yInNube + 14;
    const wJefe = Math.min(324, wTotal);
    const xJefe = Math.round(centroX - wJefe / 2);
    this.anchoMaxBarraJefe = wJefe - 12;
    this.hudJefeMarco.clear();
    this.dibujarMarcoHudPixel(this.hudJefeMarco, xJefe, yJefe, wJefe, 24, 0xef4444);
    this.hudJefeMarco.fillStyle(0x1e293b, 1);
    this.hudJefeMarco.fillRect(xJefe + 6, yJefe + 10, this.anchoMaxBarraJefe, 10);
    this.hudJefeRelleno.setPosition(xJefe + 6, yJefe + 10);
    this.hudJefeTexto.setPosition(centroX, yJefe + 7);
    this.actualizarBarraJefe();

    // 6. Banner alerta y ayuda inferior
    this.bannerAlerta.setPosition(centroX, yJefe + 28);
    this.textoAyuda.setPosition(centroX, this.modoDebug ? yInferior - 36 : yInferior);

    // 6b. Barra debug (?debug=1)
    if (
      this.modoDebug &&
      this.btnDebugInvencible &&
      this.txtDebugInvencible &&
      this.btnDebugJefe &&
      this.txtDebugJefe &&
      this.btnDebugNivel &&
      this.txtDebugNivel
    ) {
      const yDbg = alto - margenes.abajo - 20;
      const xInv = xIzq + 56;
      const xJefeBtn = centroX + 8;
      const xNivBtn = xDer - 36;
      this.btnDebugInvencible.setPosition(xInv, yDbg);
      this.txtDebugInvencible.setPosition(xInv, yDbg);
      this.btnDebugJefe.setPosition(xJefeBtn, yDbg);
      this.txtDebugJefe.setPosition(xJefeBtn, yDbg);
      this.btnDebugNivel.setPosition(xNivBtn, yDbg);
      this.txtDebugNivel.setPosition(xNivBtn, yDbg);
    }

    // 7. Reajustar modales si están abiertos
    const cy = Math.round(alto / 2);
    if (this.fondoMejora) {
      this.fondoMejora.setPosition(centroX, cy).setSize(ancho, alto);
      for (const item of this.elementosMejora) {
        item.objeto.setPosition(centroX, cy + item.offsetY);
      }
    }
    if (this.fondoFinPartida) {
      this.fondoFinPartida.setPosition(centroX, cy).setSize(ancho, alto);
      for (const item of this.elementosFinPartida) {
        item.objeto.setPosition(centroX + (item.offsetX ?? 0), cy + item.offsetY);
      }
    }
    this.panelConfig?.actualizarDisposicion(ancho, alto);
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    const ancho = gameSize.width;
    const alto = gameSize.height;
    this.cameras.main.setViewport(0, 0, ancho, alto);
    this.actualizarDisposicionUI(ancho, alto);
  }

  public update(tiempo: number, delta: number): void {
    if (this.partidaTerminada || this.pausadoPorMejora || this.pausadoPorConfig) {
      return;
    }

    const deltaSeguro = Math.min(delta, 50);

    this.tiempoSobrevividoMs += deltaSeguro;
    this.actualizarTextoTiempo();

    this.actualizarCuracionPasiva(deltaSeguro);
    this.actualizarJugador(tiempo, deltaSeguro);
    this.actualizarBocadillos();
    this.actualizarOleadasYJefe(deltaSeguro);
    this.actualizarEnemigos(tiempo, deltaSeguro);
    this.actualizarSecundariosEnemigos(tiempo, deltaSeguro);
    this.actualizarJefe(deltaSeguro);

    this.sistemaSabor.actualizar(this.tiempoSobrevividoMs, deltaSeguro);
    this.actualizarHUDFase3();

    // Durante "Actualizado RRHH" el arma se atasca a ratos
    if (!this.sistemaSabor.estaArmaAtascada()) {
      this.sistemaArmas.actualizar(deltaSeguro);
    }

    this.actualizarGemasXP(deltaSeguro);

    if (
      !this.ayudaOculta &&
      (this.joystick.obtenerHaMovido() ||
        this.tiempoSobrevividoMs >= equilibrio.jugador.duracionAvisoControlMs)
    ) {
      this.ayudaOculta = true;
      this.tweens.add({
        targets: this.textoAyuda,
        alpha: 0,
        duration: 450,
        onComplete: () => this.textoAyuda.setVisible(false),
      });
    }
  }

  private actualizarHUDFase3(): void {
    const renombrado = this.sistemaSabor.estanCamposRenombrados();
    const gantt = this.sistemaSabor.obtenerEstadoGantt();
    const act = this.sistemaSabor.obtenerEstadoActualizacion(this.tiempoSobrevividoMs);

    // Etiquetas absurdas durante "Campos renombrados"
    this.etiquetaNombre.setText(
      renombrado ? 'x_studio_user_01' : this.personajeActual.nombre.toUpperCase()
    );
    this.textoNivel.setText(renombrado ? `x_studio_lv${this.nivel}` : `NV. ${this.nivel}`);
    this.textoVida.setText(
      renombrado ? 'x_studio_campo_1' : `${Math.ceil(this.vidaActual)}/${this.vidaMaxima}`
    );
    this.textoGantt.setText(
      renombrado ? 'x_studio_gantt_2' : `GANTT ${gantt.recogidos}/${gantt.objetivo}`
    );

    // Barra de Gantt (tiempo restante + color verde/ámbar/rojo si retrasado)
    this.barraGanttRelleno.width = Math.max(
      0,
      Math.round(this.anchoMaxBarraGantt * gantt.proporcionTiempo)
    );
    if (gantt.retrasado) {
      const parpadeo = Math.floor(this.tiempoSobrevividoMs / 240) % 2 === 0;
      this.barraGanttRelleno.setFillStyle(parpadeo ? 0xef4444 : 0x991b1b, 1);
      this.textoGantt.setColor('#fca5a5');
    } else if (gantt.proporcionTiempo < 0.55) {
      this.barraGanttRelleno.setFillStyle(0xf59e0b, 1);
      this.textoGantt.setColor('#fde68a');
    } else {
      this.barraGanttRelleno.setFillStyle(0x22c55e, 1);
      this.textoGantt.setColor('#fef08a');
    }

    // Banda activa de InNube Solutions
    if (act.activa) {
      this.bandaInNube.setVisible(true);
      this.textoInNube
        .setText(`⚠ InNube: ${act.titulo} (${act.restanteS}s)`)
        .setVisible(true);
    } else {
      this.bandaInNube.setVisible(false);
      this.textoInNube.setVisible(false);
    }
  }

  private actualizarCuracionPasiva(deltaMs: number): void {
    const nivelCerveza = this.nivelesMejoras['cerveza'] ?? 0;
    if (nivelCerveza <= 0 || this.vidaActual >= this.vidaMaxima) return;

    this.acumuladorCuracionCervezaMs += deltaMs;
    if (this.acumuladorCuracionCervezaMs >= 3000) {
      this.acumuladorCuracionCervezaMs -= 3000;
      this.vidaActual = Math.min(this.vidaMaxima, this.vidaActual + nivelCerveza);
      this.actualizarBarraVida();
    }
  }

  private actualizarJugador(tiempo: number, delta: number): void {
    const dirBase = this.joystick.obtenerDireccion();
    const invertido = this.tiempoSobrevividoMs < this.controlesInvertidosHasta;
    const dir = invertido ? { x: -dirBase.x, y: -dirBase.y } : dirBase;

    const bonusVelocidad = 1 + 0.1 * (this.nivelesMejoras['zapatillas'] ?? 0);
    const multSprint = this.tiempoSobrevividoMs < this.velocidadDobleHasta ? 2 : 1;
    const velocidad =
      this.personajeActual.velocidad *
      equilibrio.mundo.escalaVelocidadMapa *
      bonusVelocidad *
      multSprint;

    const cuerpo = this.jugador.body as Phaser.Physics.Arcade.Body;
    cuerpo.setVelocity(dir.x * velocidad, dir.y * velocidad);
    this.sombraJugador.setPosition(this.jugador.x, this.jugador.y - 2);

    const atascada = this.sistemaSabor?.estaArmaAtascada() ?? false;
    if (invertido) {
      this.textoEstadoJugador
        .setText('¡CONTROLES INVERTIDOS!')
        .setColor('#e879f9')
        .setPosition(this.jugador.x, this.jugador.y - equilibrio.jugador.altoSpritePantalla - 4)
        .setVisible(true);
    } else if (atascada) {
      this.textoEstadoJugador
        .setText('¡ARMA ATASCADA! (RRHH)')
        .setColor('#fb923c')
        .setPosition(this.jugador.x, this.jugador.y - equilibrio.jugador.altoSpritePantalla - 4)
        .setVisible(true);
    } else if (multSprint > 1) {
      this.textoEstadoJugador
        .setText('¡SPRINT x2!')
        .setColor('#4ade80')
        .setPosition(this.jugador.x, this.jugador.y - equilibrio.jugador.altoSpritePantalla - 4)
        .setVisible(true);
    } else {
      this.textoEstadoJugador.setVisible(false);
    }

    const magnitud = Math.hypot(dir.x, dir.y);
    if (magnitud > 0.05) {
      if (Math.abs(dir.x) > 0.08) {
        this.jugador.setFlipX(dir.x < 0);
      }

      this.faseCaminarJugador +=
        (delta / 1000) * 14 * Math.max(0.5, magnitud) * (multSprint > 1 ? 1.4 : 1);
      const balanceo = Math.sin(this.faseCaminarJugador);
      const rebote = Math.abs(Math.cos(this.faseCaminarJugador));
      this.jugador.setRotation(balanceo * 0.08);
      this.jugador.setScale(
        this.escalaBaseJugador * (1 + rebote * 0.035),
        this.escalaBaseJugador * (1 - rebote * 0.045)
      );
    } else {
      this.jugador.setRotation(Phaser.Math.Linear(this.jugador.rotation, 0, 0.2));
      this.jugador.setScale(
        Phaser.Math.Linear(this.jugador.scaleX, this.escalaBaseJugador, 0.2),
        Phaser.Math.Linear(this.jugador.scaleY, this.escalaBaseJugador, 0.2)
      );
    }

    if (tiempo < this.invulnerableHasta) {
      this.jugador.setAlpha(Math.floor(tiempo / 65) % 2 === 0 ? 0.42 : 1);
    } else {
      this.jugador.setAlpha(1);
    }
  }

  private obtenerOleadaActual(): DatosOleada {
    const segundos = this.tiempoSobrevividoMs / 1000;
    let activa = equilibrio.oleadas[0];
    for (const oleada of equilibrio.oleadas) {
      if (segundos >= oleada.desde_s) {
        activa = oleada;
      }
    }
    return activa;
  }

  private actualizarOleadasYJefe(deltaMs: number): void {
    const segundos = this.tiempoSobrevividoMs / 1000;

    for (const sExcel of equilibrio.excelGiganteEnS) {
      if (segundos >= sExcel && !this.excelDisparados.has(sExcel)) {
        this.excelDisparados.add(sExcel);
        this.generarEnemigoFueraDeVista('excel_gigante');
        sonido.alerta();
        this.mostrarAlertaBanner('¡ALERTA! Excel gigante sin guardar', '#4ade80');
      }
    }

    if (!this.jefeAparecido && segundos >= equilibrio.jefeFinal.aparece_s) {
      this.invocarJefeBalero();
    }

    const oleada = this.obtenerOleadaActual();
    const intervaloMs = (this.jefeAparecido ? oleada.cada_s * 2.35 : oleada.cada_s) * 1000;
    this.acumuladorAparicionMs += deltaMs;
    if (this.acumuladorAparicionMs < intervaloMs) return;
    this.acumuladorAparicionMs -= intervaloMs;

    const maxActivos = this.jefeAparecido
      ? 14
      : Math.min(26, equilibrio.maxEnemigosEnPantalla);
    const activos = this.grupoEnemigos.countActive(true);
    if (activos >= maxActivos) return;

    const cantidad = Math.min(oleada.cantidad, maxActivos - activos);
    for (let i = 0; i < cantidad; i++) {
      const tipo = Phaser.Utils.Array.GetRandom(oleada.tipos);
      this.generarEnemigoFueraDeVista(tipo);
    }
  }

  private calcularPosicionFueraDeVista(): { x: number; y: number } {
    const vista = this.cameras.main.worldView;
    const margen = equilibrio.margenFueraDeVista;
    const { ancho: anchoMundo, alto: altoMundo } = oficina;
    const bordeSeguro = 24;

    const bordesValidos: Array<'arriba' | 'abajo' | 'izquierda' | 'derecha'> = [];
    if (vista.top - margen >= bordeSeguro) bordesValidos.push('arriba');
    if (vista.bottom + margen <= altoMundo - bordeSeguro) bordesValidos.push('abajo');
    if (vista.left - margen >= bordeSeguro) bordesValidos.push('izquierda');
    if (vista.right + margen <= anchoMundo - bordeSeguro) bordesValidos.push('derecha');

    const borde = bordesValidos.length > 0 ? Phaser.Utils.Array.GetRandom(bordesValidos) : 'abajo';
    const minX = Math.max(bordeSeguro, vista.left - margen);
    const maxX = Math.min(anchoMundo - bordeSeguro, vista.right + margen);
    const minY = Math.max(bordeSeguro, vista.top - margen);
    const maxY = Math.min(altoMundo - bordeSeguro, vista.bottom + margen);

    switch (borde) {
      case 'arriba':
        return {
          x: Phaser.Math.Between(Math.round(minX), Math.round(maxX)),
          y: Math.max(bordeSeguro, vista.top - margen),
        };
      case 'abajo':
        return {
          x: Phaser.Math.Between(Math.round(minX), Math.round(maxX)),
          y: Math.min(altoMundo - bordeSeguro, vista.bottom + margen),
        };
      case 'izquierda':
        return {
          x: Math.max(bordeSeguro, vista.left - margen),
          y: Phaser.Math.Between(Math.round(minY), Math.round(maxY)),
        };
      case 'derecha':
      default:
        return {
          x: Math.min(anchoMundo - bordeSeguro, vista.right + margen),
          y: Phaser.Math.Between(Math.round(minY), Math.round(maxY)),
        };
    }
  }

  private generarEnemigoEnPosicion(tipoId: string, x: number, y: number): void {
    const datos = mapaEnemigos.get(tipoId) ?? enemigosLista[0];
    const textura = this.textures.exists(`enemigo_${datos.id}`)
      ? `enemigo_${datos.id}`
      : 'enemigo_bug';

    const enemigo = this.grupoEnemigos.get(x, y, textura) as EnemigoSprite | null;
    if (!enemigo) return;

    enemigo.enableBody(true, x, y, true, true);
    enemigo.setTexture(textura);
    enemigo.setDepth(datos.id === 'excel_gigante' ? 24 : 22);
    enemigo.setOrigin(0.5, 0.5);
    enemigo.clearTint();
    enemigo.setScale(1, 1);
    enemigo.setRotation(0);

    const radio = datos.radioColision;
    const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(
      radio,
      Math.round(enemigo.width / 2 - radio),
      Math.round(enemigo.height / 2 - radio)
    );

    enemigo.tipoId = datos.id;
    enemigo.esJefe = false;
    enemigo.vidaMaxima = datos.vida;
    enemigo.vidaActual = datos.vida;
    enemigo.danoContacto = datos.dano;
    enemigo.velocidadBase = datos.velocidad * equilibrio.mundo.escalaVelocidadMapa;
    enemigo.xpValor = datos.xp;
    enemigo.empujeHasta = 0;
    enemigo.confundidoHasta = 0;
    enemigo.anguloConfusion = 0;
    enemigo.faseAnimacion = Phaser.Math.FloatBetween(0, Math.PI * 2);
  }

  private generarEnemigoFueraDeVista(tipoId: string): void {
    const pos = this.calcularPosicionFueraDeVista();
    this.generarEnemigoEnPosicion(tipoId, pos.x, pos.y);
  }

  /** Invoca a los enemigos secundarios paródicos: Dani Urgente, Álex Cruzado o Don Javier */
  private invocarSecundarioEnemigo(id: 'dani_urgente' | 'alex_cruzado' | 'don_javier'): void {
    const cfg = equilibrio.secundarios;
    const pos = this.calcularPosicionFueraDeVista();

    let claveTextura = 'enemigo_bug';
    let vida = 200;
    let velocidad = 36;
    let dano = 12;
    let altoVisual = 96;
    let xpValor = 10;
    let frase = '';
    let banner = '';
    let colorBanner = '#fb923c';

    if (id === 'dani_urgente') {
      claveTextura = this.textures.exists('sprite_dani_urgente')
        ? 'sprite_dani_urgente'
        : 'enemigo_ticket';
      vida = cfg.dani_urgente.vida;
      velocidad = 38;
      dano = 10;
      altoVisual = 96;
      frase = '¡ESTO ES URGENTE!';
      banner = '⚠️ ¡Aparece Dani Urgente! Lanza tickets y correos';
      colorBanner = '#fb923c';
    } else if (id === 'alex_cruzado') {
      claveTextura = this.textures.exists('sprite_alex_cruzado')
        ? 'sprite_alex_cruzado'
        : 'secundario_alex_respaldo';
      vida = cfg.alex_cruzado.vida;
      velocidad = 34;
      dano = 12;
      altoVisual = 94;
      frase = 'Escudo activo (-30% daño)';
      banner = '🛡️ ¡Aparece Álex Cruzado! Reduce tu daño en su zona';
      colorBanner = '#38bdf8';
    } else {
      claveTextura = this.textures.exists('sprite_don_javier')
        ? 'sprite_don_javier'
        : 'enemigo_excel_gigante';
      vida = cfg.don_javier.vida;
      velocidad = cfg.don_javier.velocidad;
      dano = cfg.don_javier.dano;
      altoVisual = 108;
      xpValor = 15;
      frase = '¿A quién puedo echar?';
      banner = '👔 ÉLITE: ¡Don Javier ronda la oficina!';
      colorBanner = '#f87171';
    }

    const sombra = this.add.image(pos.x, pos.y - 2, 'sombra_pies').setScale(1.4).setDepth(21);
    const sprite = this.physics.add
      .sprite(pos.x, pos.y, claveTextura)
      .setOrigin(0.5, 0.94)
      .setDepth(24) as EnemigoSprite;

    const escala = altoVisual / sprite.height;
    sprite.setScale(escala);

    const radioMundo = 22;
    const radioTextura = Math.max(10, Math.round(radioMundo / escala));
    const cuerpo = sprite.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(
      radioTextura,
      Math.round(sprite.width / 2 - radioTextura),
      Math.round(sprite.height - radioTextura * 1.9)
    );

    sprite.tipoId = id;
    sprite.esJefe = false;
    sprite.vidaMaxima = vida;
    sprite.vidaActual = vida;
    sprite.danoContacto = dano;
    sprite.velocidadBase = velocidad * equilibrio.mundo.escalaVelocidadMapa;
    sprite.xpValor = xpValor;
    sprite.empujeHasta = 0;
    sprite.confundidoHasta = 0;
    sprite.anguloConfusion = 0;
    sprite.faseAnimacion = 0;

    this.physics.add.overlap(this.jugador, sprite, this.alTocarEnemigo, undefined, this);

    // Mini barra de vida debajo del secundario
    const barraFondo = this.add.rectangle(pos.x, pos.y + 8, 52, 6, 0x0f172a, 0.9).setDepth(26);
    const barraRelleno = this.add
      .rectangle(pos.x - 25, pos.y + 8, 50, 4, id === 'alex_cruzado' ? 0x38bdf8 : 0xf97316, 1)
      .setOrigin(0, 0.5)
      .setDepth(27);

    let escudoGraficos: Phaser.GameObjects.Graphics | undefined;
    if (id === 'alex_cruzado') {
      escudoGraficos = this.add.graphics().setDepth(12);
    }

    const bFondo = this.add.graphics();
    const bTexto = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#0f172a',
        align: 'center',
      })
      .setOrigin(0.5);
    this.dibujarBocadillo(bFondo, bTexto, frase, id === 'alex_cruzado' ? 0xe0f2fe : 0xffedd5);
    const bocadilloCont = this.add
      .container(pos.x, pos.y - altoVisual - 6, [bFondo, bTexto])
      .setDepth(76);

    sonido.alerta();
    this.mostrarAlertaBanner(banner, colorBanner, 3000);

    this.secundariosEnemigos.push({
      id,
      sprite,
      sombra,
      barraFondo,
      barraRelleno,
      escudoGraficos,
      bocadilloCont,
      bocadilloHasta: this.tiempoSobrevividoMs + 4200,
      proximoAtaqueMs: this.tiempoSobrevividoMs + 2500,
      altoVisual,
    });
  }

  private actualizarSecundariosEnemigos(tiempo: number, deltaMs: number): void {
    const ahora = this.tiempoSobrevividoMs;
    const factorLento = ahora < this.enemigosRalentizadosHasta ? 0.5 : 1;

    for (let i = this.secundariosEnemigos.length - 1; i >= 0; i--) {
      const sec = this.secundariosEnemigos[i];
      const sp = sec.sprite;

      if (!sp.active || sp.vidaActual <= 0) {
        sec.sombra.destroy();
        sec.barraFondo.destroy();
        sec.barraRelleno.destroy();
        sec.escudoGraficos?.destroy();
        sec.bocadilloCont.destroy();
        this.secundariosEnemigos.splice(i, 1);
        continue;
      }

      const cuerpo = sp.body as Phaser.Physics.Arcade.Body;
      const dx = this.jugador.x - sp.x;
      const dy = this.jugador.y - 16 - sp.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (tiempo >= sp.empujeHasta) {
        const vel = sp.velocidadBase * factorLento;
        let vx = 0;
        let vy = 0;
        // Dani Urgente mantiene media distancia lanzando oleadas de tickets y correos
        if (sec.id === 'dani_urgente' && dist < 135) {
          vx = -(dx / dist) * vel * 0.65;
          vy = -(dy / dist) * vel * 0.65;
        } else {
          vx = (dx / dist) * vel;
          vy = (dy / dist) * vel;
        }

        // Separación suave entre secundarios y respecto a Balero para que no se solapen encima
        const sep = this.calcularSeparacion(sp.x, sp.y, sp, 84, 96);
        cuerpo.setVelocity(vx + sep.x * 78, vy + sep.y * 78);
      }

      sp.setFlipX(dx < 0);
      sp.faseAnimacion += (deltaMs / 1000) * 9 * factorLento;
      sp.setRotation(Math.sin(sp.faseAnimacion) * 0.06);

      sec.sombra.setPosition(sp.x, sp.y - 2);
      sec.barraFondo.setPosition(sp.x, sp.y + 8);
      const prop = Phaser.Math.Clamp(sp.vidaActual / sp.vidaMaxima, 0, 1);
      sec.barraRelleno.setPosition(sp.x - 25, sp.y + 8);
      sec.barraRelleno.width = Math.max(0, Math.round(50 * prop));

      // Escudo visible de Álex Cruzado (radio 120 px)
      if (sec.escudoGraficos) {
        const rad = equilibrio.secundarios.alex_cruzado.radio;
        sec.escudoGraficos.clear();
        sec.escudoGraficos.fillStyle(0x38bdf8, 0.14);
        sec.escudoGraficos.fillCircle(sp.x, sp.y - 34, rad);
        sec.escudoGraficos.lineStyle(2, 0x38bdf8, 0.72);
        sec.escudoGraficos.strokeCircle(sp.x, sp.y - 34, rad);
      }

      // Ataque de Dani Urgente cada 3 s: lanza ticket o correo respetando el tope de pantalla
      if (sec.id === 'dani_urgente' && ahora >= sec.proximoAtaqueMs) {
        sec.proximoAtaqueMs = ahora + equilibrio.secundarios.dani_urgente.lanza_tickets_cada_s * 1000;
        const maxEnemigos = this.jefeAparecido ? 16 : 26;
        if (this.grupoEnemigos.countActive(true) < maxEnemigos) {
          this.generarEnemigoEnPosicion('ticket', sp.x + 34, sp.y - 24);
          if (this.grupoEnemigos.countActive(true) < maxEnemigos) {
            this.generarEnemigoEnPosicion('correo', sp.x - 34, sp.y - 24);
          }
        }
      }

      if (sec.bocadilloCont.visible) {
        if (ahora >= sec.bocadilloHasta) {
          sec.bocadilloCont.setVisible(false);
        } else {
          const vista = this.cameras.main.worldView;
          const bx = Phaser.Math.Clamp(sp.x, vista.left + 88, vista.right - 88);
          const by = Math.max(vista.top + 114, sp.y - sec.altoVisual - 6);
          sec.bocadilloCont.setPosition(Math.round(bx), Math.round(by));
        }
      }
    }
  }

  private estaProtegidoPorAlexCruzado(x: number, y: number): boolean {
    const rad = equilibrio.secundarios.alex_cruzado.radio;
    for (const sec of this.secundariosEnemigos) {
      if (sec.id !== 'alex_cruzado' || !sec.sprite.active) continue;
      const d = Phaser.Math.Distance.Between(x, y, sec.sprite.x, sec.sprite.y - 34);
      if (d <= rad) return true;
    }
    return false;
  }

  private invocarJefeBalero(): void {
    this.jefeAparecido = true;
    const cfg = equilibrio.jefeFinal;
    const pos = this.calcularPosicionFueraDeVista();
    const textura = this.textures.exists('sprite_balero') ? 'sprite_balero' : 'jefe_balero_respaldo';

    const sombra = this.add.image(pos.x, pos.y - 2, 'sombra_pies').setScale(1.6).setDepth(21);

    const sprite = this.physics.add
      .sprite(pos.x, pos.y, textura)
      .setOrigin(0.5, 0.92)
      .setDepth(26) as EnemigoSprite;

    const escalaBase = cfg.altoSpritePantalla / sprite.height;
    sprite.setScale(escalaBase);

    const radioMundo = 25;
    const radioTextura = Math.max(12, Math.round(radioMundo / escalaBase));
    const cuerpo = sprite.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(
      radioTextura,
      Math.round(sprite.width / 2 - radioTextura),
      Math.round(sprite.height - radioTextura * 1.9)
    );

    sprite.tipoId = cfg.id;
    sprite.esJefe = true;
    sprite.vidaMaxima = cfg.vida;
    sprite.vidaActual = cfg.vida;
    sprite.danoContacto = cfg.dano;
    sprite.velocidadBase = cfg.velocidad * equilibrio.mundo.escalaVelocidadMapa;
    sprite.xpValor = 0;
    sprite.empujeHasta = 0;
    sprite.confundidoHasta = 0;
    sprite.anguloConfusion = 0;
    sprite.faseAnimacion = 0;

    this.physics.add.overlap(this.jugador, sprite, this.alTocarEnemigo, undefined, this);

    const bocadilloFondo = this.add.graphics();
    const bocadilloTexto = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#450a0a',
        align: 'center',
        wordWrap: { width: 176 },
      })
      .setOrigin(0.5, 0.5);
    const bocadilloContenedor = this.add
      .container(pos.x, pos.y - cfg.altoSpritePantalla - 8, [bocadilloFondo, bocadilloTexto])
      .setDepth(76)
      .setVisible(false);

    this.jefe = {
      sprite,
      sombra,
      escalaBase,
      proximaEmbestidaMs: this.tiempoSobrevividoMs + 7000,
      embestidaPreparandoHasta: 0,
      embestidaActivaHasta: 0,
      embestidaVx: 0,
      embestidaVy: 0,
      proximaConfusionMs: this.tiempoSobrevividoMs + 22000,
      hitosInvocacionDisparados: new Set<number>(),
      bocadilloContenedor,
      bocadilloFondo,
      bocadilloTexto,
      bocadilloHasta: 0,
    };

    this.hudJefeMarco.setVisible(true);
    this.hudJefeRelleno.setVisible(true);
    this.hudJefeTexto.setVisible(true);
    this.actualizarBarraJefe();

    sonido.alerta();
    this.mostrarAlertaBanner('⚠️ ¡LA GRAN ACTUALIZACIÓN! — BALERO', '#f87171', 3600);
    this.mostrarBocadilloJefe(Phaser.Utils.Array.GetRandom(cfg.frasesEntrada));
    this.cameras.main.shake(260, 0.012);
  }

  private mostrarBocadilloJefe(frase: string): void {
    if (!this.jefe) return;
    this.dibujarBocadillo(this.jefe.bocadilloFondo, this.jefe.bocadilloTexto, frase, 0xfee2e2);
    this.jefe.bocadilloHasta = this.tiempoSobrevividoMs + 3200;
    this.jefe.bocadilloContenedor.setVisible(true);
  }

  private actualizarJefe(deltaMs: number): void {
    if (!this.jefe || !this.jefe.sprite.active) return;

    const jefe = this.jefe;
    const sprite = jefe.sprite;
    const cuerpo = sprite.body as Phaser.Physics.Arcade.Body;
    const ahora = this.tiempoSobrevividoMs;
    const factorLento = ahora < this.enemigosRalentizadosHasta ? 0.5 : 1;

    jefe.sombra.setPosition(sprite.x, sprite.y - 2);

    const pctVida = (sprite.vidaActual / sprite.vidaMaxima) * 100;
    const ataqueInvocar = equilibrio.jefeFinal.ataques.find((a) => a.tipo === 'invoca_10_bugs');
    if (ataqueInvocar?.al_vida_pct) {
      for (const hito of ataqueInvocar.al_vida_pct) {
        if (pctVida <= hito && !jefe.hitosInvocacionDisparados.has(hito)) {
          jefe.hitosInvocacionDisparados.add(hito);
          this.mostrarBocadilloJefe(ataqueInvocar.frase);
          this.mostrarAlertaBanner('¡Balero invoca bugs de la actualización!', '#fca5a5');
          const espacioLibre = Math.max(0, 20 - this.grupoEnemigos.countActive(true));
          const cantidadBugs = Math.min(6, Math.max(3, espacioLibre));
          for (let i = 0; i < cantidadBugs; i++) {
            this.generarEnemigoFueraDeVista('bug');
          }
        }
      }
    }

    const ataqueConfunde = equilibrio.jefeFinal.ataques.find(
      (a) => a.tipo === 'confunde_controles_2s'
    );
    if (ataqueConfunde && ahora >= jefe.proximaConfusionMs) {
      jefe.proximaConfusionMs = ahora + (ataqueConfunde.cada_s ?? 25) * 1000;
      this.controlesInvertidosHasta = ahora + 2000;
      this.mostrarBocadilloJefe(ataqueConfunde.frase);
    }

    const ataqueEmbestida = equilibrio.jefeFinal.ataques.find((a) => a.tipo === 'embestida');
    if (
      ataqueEmbestida &&
      ahora >= jefe.proximaEmbestidaMs &&
      ahora >= jefe.embestidaActivaHasta &&
      ahora >= jefe.embestidaPreparandoHasta
    ) {
      jefe.proximaEmbestidaMs = ahora + (ataqueEmbestida.cada_s ?? 8) * 1000;
      jefe.embestidaPreparandoHasta = ahora + 720;
      jefe.embestidaActivaHasta = ahora + 720 + 680;
      const ang = Phaser.Math.Angle.Between(sprite.x, sprite.y, this.jugador.x, this.jugador.y);
      const velEmbestida = sprite.velocidadBase * 3.8;
      jefe.embestidaVx = Math.cos(ang) * velEmbestida;
      jefe.embestidaVy = Math.sin(ang) * velEmbestida;
      this.mostrarBocadilloJefe(ataqueEmbestida.frase);
    }

    if (ahora < jefe.embestidaPreparandoHasta) {
      cuerpo.setVelocity(0, 0);
      sprite.setTint(Math.floor(ahora / 70) % 2 === 0 ? 0xf87171 : 0xffffff);
    } else if (ahora < jefe.embestidaActivaHasta) {
      cuerpo.setVelocity(jefe.embestidaVx * factorLento, jefe.embestidaVy * factorLento);
      sprite.setTint(0xfca5a5);
    } else {
      sprite.clearTint();
      const dx = this.jugador.x - sprite.x;
      const dy = this.jugador.y - 16 - sprite.y;
      const dist = Math.hypot(dx, dy) || 1;
      const vel = sprite.velocidadBase * factorLento;
      cuerpo.setVelocity((dx / dist) * vel, (dy / dist) * vel);
      sprite.setFlipX(dx < 0);
      sprite.faseAnimacion += (deltaMs / 1000) * 8;
      sprite.setRotation(Math.sin(sprite.faseAnimacion) * 0.06);
    }

    if (jefe.bocadilloContenedor.visible) {
      if (ahora >= jefe.bocadilloHasta) {
        jefe.bocadilloContenedor.setVisible(false);
      } else {
        const vista = this.cameras.main.worldView;
        const bx = Phaser.Math.Clamp(sprite.x, vista.left + 95, vista.right - 95);
        const by = Math.max(vista.top + 114, sprite.y - equilibrio.jefeFinal.altoSpritePantalla - 6);
        jefe.bocadilloContenedor.setPosition(Math.round(bx), Math.round(by));
      }
    }
  }

  private actualizarBarraJefe(): void {
    if (!this.jefe || !this.jefe.sprite.active) return;
    const prop = Phaser.Math.Clamp(this.jefe.sprite.vidaActual / this.jefe.sprite.vidaMaxima, 0, 1);
    this.hudJefeRelleno.width = Math.max(0, Math.round(this.anchoMaxBarraJefe * prop));
  }

  private calcularSeparacion(
    x: number,
    y: number,
    propio: EnemigoSprite,
    radioVecino: number,
    radioJefes: number
  ): { x: number; y: number } {
    let sx = 0;
    let sy = 0;

    // Separación de secundarios (Álex, Dani, Don Javier)
    for (const sec of this.secundariosEnemigos) {
      if (!sec.sprite.active || sec.sprite === propio) continue;
      const dx = x - sec.sprite.x;
      const dy = y - sec.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < radioVecino) {
        const fuerza = (radioVecino - d) / radioVecino;
        sx += (dx / d) * fuerza;
        sy += (dy / d) * fuerza;
      }
    }

    // Separación respecto al jefe Balero
    if (this.jefe && this.jefe.sprite.active && this.jefe.sprite !== propio) {
      const dx = x - this.jefe.sprite.x;
      const dy = y - this.jefe.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < radioJefes) {
        const fuerza = ((radioJefes - d) / radioJefes) * 1.35;
        sx += (dx / d) * fuerza;
        sy += (dy / d) * fuerza;
      }
    }

    return { x: sx, y: sy };
  }

  private actualizarEnemigos(tiempo: number, delta: number): void {
    const objetivoX = this.jugador.x;
    const objetivoY = this.jugador.y - 22;
    const factorLento = this.tiempoSobrevividoMs < this.enemigosRalentizadosHasta ? 0.5 : 1;

    const activos: EnemigoSprite[] = [];
    for (const hijo of this.grupoEnemigos.getChildren()) {
      const e = hijo as EnemigoSprite;
      if (e.active) activos.push(e);
    }

    for (let i = 0; i < activos.length; i++) {
      const enemigo = activos[i];
      const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
      const dx = objetivoX - enemigo.x;
      const dy = objetivoY - enemigo.y;

      if (tiempo >= enemigo.empujeHasta) {
        const vel = enemigo.velocidadBase * factorLento;
        let vx = 0;
        let vy = 0;

        if (this.tiempoSobrevividoMs < enemigo.confundidoHasta) {
          vx = Math.cos(enemigo.anguloConfusion) * vel * 0.85;
          vy = Math.sin(enemigo.anguloConfusion) * vel * 0.85;
        } else {
          const distancia = Math.hypot(dx, dy) || 1;
          vx = (dx / distancia) * vel;
          vy = (dy / distancia) * vel;
        }

        // Separación suave entre enemigos comunes para evitar apelotonamiento
        const radioMin = enemigo.tipoId === 'excel_gigante' ? 54 : 38;
        let sepX = 0;
        let sepY = 0;
        for (let j = 0; j < activos.length; j++) {
          if (i === j) continue;
          const otro = activos[j];
          const ox = enemigo.x - otro.x;
          const oy = enemigo.y - otro.y;
          const d = Math.hypot(ox, oy);
          if (d > 0.01 && d < radioMin) {
            const f = (radioMin - d) / radioMin;
            sepX += (ox / d) * f;
            sepY += (oy / d) * f;
          }
        }

        // También mantener distancia limpia respecto a Álex/Dani/Don Javier y Balero
        const sepJefes = this.calcularSeparacion(enemigo.x, enemigo.y, enemigo, 64, 78);
        sepX += sepJefes.x;
        sepY += sepJefes.y;

        cuerpo.setVelocity(vx + sepX * 68, vy + sepY * 68);
      }

      enemigo.setFlipX(dx < 0);
      enemigo.faseAnimacion += (delta / 1000) * 11 * factorLento;
      enemigo.setRotation(Math.sin(enemigo.faseAnimacion) * 0.12);
    }
  }

  private confundirEnemigosCercanos(radio: number, duracionMs: number): void {
    const radioSq = radio * radio;
    for (const hijo of this.grupoEnemigos.getChildren()) {
      const e = hijo as EnemigoSprite;
      if (!e.active) continue;
      const dx = e.x - this.jugador.x;
      const dy = e.y - this.jugador.y;
      if (dx * dx + dy * dy <= radioSq) {
        e.confundidoHasta = this.tiempoSobrevividoMs + duracionMs;
        e.anguloConfusion = Phaser.Math.FloatBetween(0, Math.PI * 2);
      }
    }
    this.mostrarAlertaBanner('★ ¡Enemigos despistados!', '#c084fc');
  }

  private danarObjetivo(
    objetivo: ObjetivoCombate,
    dano: number,
    origenX: number,
    origenY: number,
    empuje = equilibrio.feedback.empujeGolpe
  ): void {
    if (!objetivo.active || this.partidaTerminada) return;
    const enemigo = objetivo as EnemigoSprite;

    // Escudo de Álex Cruzado reduce el daño un 30% dentro de su radio de 120 px
    const protegido = this.estaProtegidoPorAlexCruzado(enemigo.x, enemigo.y);
    const factorEscudo = protegido
      ? 1 - equilibrio.secundarios.alex_cruzado.reduce_dano_pct / 100
      : 1;
    const danoReal = dano * factorEscudo;

    enemigo.vidaActual -= danoReal;
    sonido.impacto();

    enemigo.setTint(protegido ? 0x38bdf8 : 0xffffff);
    enemigo.tintMode = Phaser.TintModes.FILL;
    this.time.delayedCall(equilibrio.feedback.duracionGolpeEnemigoMs, () => {
      if (enemigo.active) enemigo.clearTint();
    });

    if (!enemigo.esJefe && empuje > 0) {
      const anguloEmpuje = Phaser.Math.Angle.Between(origenX, origenY, enemigo.x, enemigo.y);
      const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
      cuerpo.setVelocity(Math.cos(anguloEmpuje) * empuje, Math.sin(anguloEmpuje) * empuje);
      enemigo.empujeHasta = this.time.now + equilibrio.feedback.duracionGolpeEnemigoMs;
    }

    this.emisorParticulas.setParticleTint(protegido ? 0x38bdf8 : 0xfde68a);
    this.emisorParticulas.explode(4, enemigo.x, enemigo.y);

    if (enemigo.esJefe) {
      this.actualizarBarraJefe();
      if (enemigo.vidaActual <= 0) {
        this.alDerrotarJefe();
      }
      return;
    }

    if (enemigo.vidaActual <= 0) {
      this.emisorParticulas.setParticleTint(0xef4444);
      this.emisorParticulas.explode(10, enemigo.x, enemigo.y);
      this.soltarGemaXP(enemigo.x, enemigo.y, enemigo.xpValor);
      if (enemigo.tipoId === 'don_javier') {
        this.curarJugador(20);
        this.mostrarAlertaBanner('¡Don Javier derrotado! +20 vida', '#4ade80', 2200);
      }
      enemigo.disableBody(true, true);
      this.enemigosEliminados += 1;
      this.textoBajas.setText(String(this.enemigosEliminados));
    }
  }

  private soltarGemaXP(x: number, y: number, valor: number): void {
    const clave =
      valor >= 10
        ? 'gema_xp_10'
        : valor >= 3
          ? 'gema_xp_3'
          : valor >= 2
            ? 'gema_xp_2'
            : 'gema_xp_1';
    const sprite = this.add.image(x, y, clave).setDepth(16).setOrigin(0.5, 0.5);
    this.gemasXP.push({ sprite, valor, atrayendo: false });
  }

  private actualizarGemasXP(deltaMs: number): void {
    const dt = deltaMs / 1000;
    const radioRecogida = this.obtenerRadioRecogidaActual();
    const jx = this.jugador.x;
    const jy = this.jugador.y - 26;

    for (let i = this.gemasXP.length - 1; i >= 0; i--) {
      const gema = this.gemasXP[i];
      const dx = jx - gema.sprite.x;
      const dy = jy - gema.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= radioRecogida) {
        gema.atrayendo = true;
      }

      if (gema.atrayendo) {
        const velAtraccion = 340;
        const paso = velAtraccion * dt;
        if (dist <= paso + 14) {
          gema.sprite.destroy();
          this.gemasXP.splice(i, 1);
          sonido.xp();
          this.sumarXP(gema.valor);
          continue;
        }
        gema.sprite.x += (dx / dist) * paso;
        gema.sprite.y += (dy / dist) * paso;
      }
    }
  }

  private sumarXP(cantidad: number): void {
    this.xpActual += cantidad;
    this.actualizarBarraXP();

    if (this.xpActual >= this.xpSiguiente && !this.pausadoPorMejora && !this.partidaTerminada) {
      this.subirDeNivel();
    }
  }

  private actualizarBarraXP(): void {
    const prop = Phaser.Math.Clamp(this.xpActual / Math.max(1, this.xpSiguiente), 0, 1);
    this.barraXpRelleno.width = Math.round(this.anchoMaxBarraXp * prop);
    if (!this.sistemaSabor?.estanCamposRenombrados()) {
      this.textoNivel.setText(`NV. ${this.nivel}`);
    }
  }

  private subirDeNivel(): void {
    this.xpActual -= this.xpSiguiente;
    this.nivel += 1;
    this.xpSiguiente = this.calcularXpNecesaria(this.nivel);

    let desbloqueoEspecial = false;
    if (this.nivel === equilibrio.progresion.nivelEspecial && !this.especialNivel5Activo) {
      this.especialNivel5Activo = true;
      desbloqueoEspecial = true;
    }

    sonido.subirNivel();
    this.actualizarBarraXP();
    this.abrirSelectorMejoras(desbloqueoEspecial);
  }

  private abrirSelectorMejoras(desbloqueoEspecial: boolean, tituloPersonalizado?: string): void {
    this.pausadoPorMejora = true;
    this.physics.pause();
    this.joystick.establecerHabilitado(false);

    const disponibles = mejorasLista.filter((m) => (this.nivelesMejoras[m.id] ?? 0) < m.max);
    const barajadas = Phaser.Utils.Array.Shuffle([...disponibles]);
    const opciones = barajadas.slice(0, equilibrio.progresion.opcionesPorNivel);

    if (opciones.length === 0) {
      this.curarJugador(35);
      this.cerrarSelectorMejoras();
      return;
    }

    const ancho = this.scale.width;
    const alto = this.scale.height;
    const cx = Math.round(ancho / 2);
    const cy = Math.round(alto / 2);

    this.fondoMejora = this.add
      .rectangle(cx, cy, ancho, alto, 0x020617, 0.78)
      .setScrollFactor(0)
      .setDepth(208);

    const altoPanel = desbloqueoEspecial ? 378 : 326;
    const marco = this.add
      .rectangle(cx, cy, 316, altoPanel, 0x0f172a, 0.97)
      .setStrokeStyle(3, 0xfde047, 1)
      .setScrollFactor(0)
      .setDepth(209);

    const yTitulo = -Math.round(altoPanel / 2) + 28;
    const titulo = this.add
      .text(cx, cy + yTitulo, tituloPersonalizado ?? `¡NIVEL ${this.nivel}! ELIGE MEJORA`, {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(210);

    this.elementosMejora = [
      { objeto: marco, offsetY: 0 },
      { objeto: titulo, offsetY: yTitulo },
    ];

    let yInicioTarjetas = yTitulo + 52;

    if (desbloqueoEspecial) {
      const esp = this.personajeActual.especialNivel5;
      const cajaEsp = this.add
        .rectangle(cx, cy + yTitulo + 42, 286, 44, 0x422006, 1)
        .setStrokeStyle(2, 0xfacc15, 1)
        .setScrollFactor(0)
        .setDepth(210);
      const textoEsp = this.add
        .text(cx, cy + yTitulo + 42, `★ ESPECIAL NV.5: ${esp.nombre}\n${esp.efecto}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fef08a',
          align: 'center',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(211);

      this.elementosMejora.push(
        { objeto: cajaEsp, offsetY: yTitulo + 42 },
        { objeto: textoEsp, offsetY: yTitulo + 42 }
      );
      yInicioTarjetas = yTitulo + 104;
    }

    const elecciones: Array<() => void> = [];
    const pasoTarjeta = 82;

    opciones.forEach((mejora, idx) => {
      const offsetY = yInicioTarjetas + idx * pasoTarjeta;
      const nivelActual = this.nivelesMejoras[mejora.id] ?? 0;
      const colorBorde = Phaser.Display.Color.HexStringToColor(mejora.color).color;

      const boton = this.add
        .rectangle(cx, cy + offsetY, 286, 68, 0x1e293b, 1)
        .setStrokeStyle(2, colorBorde, 1)
        .setScrollFactor(0)
        .setDepth(212)
        .setInteractive({ useHandCursor: true });

      const textoNombre = this.add
        .text(
          cx,
          cy + offsetY - 13,
          `[${idx + 1}] ${mejora.nombre.toUpperCase()} (${nivelActual + 1}/${mejora.max})`,
          {
            fontFamily: 'monospace',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ffffff',
          }
        )
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(213);

      const textoEfecto = this.add
        .text(cx, cy + offsetY + 12, mejora.efecto, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(213);

      const elegir = () => {
        if (!this.pausadoPorMejora) return;
        this.aplicarMejora(mejora);
        this.cerrarSelectorMejoras();
      };
      elecciones.push(elegir);

      boton.on('pointerover', () => boton.setFillStyle(0x334155, 1));
      boton.on('pointerout', () => boton.setFillStyle(0x1e293b, 1));
      boton.on('pointerdown', elegir);

      this.elementosMejora.push(
        { objeto: boton, offsetY },
        { objeto: textoNombre, offsetY: offsetY - 13 },
        { objeto: textoEfecto, offsetY: offsetY + 12 }
      );
    });

    if (this.input.keyboard) {
      this.atajosMejora = (evento: KeyboardEvent) => {
        if (!this.pausadoPorMejora) return;
        const idx = Number.parseInt(evento.key, 10) - 1;
        if (idx >= 0 && idx < elecciones.length) {
          elecciones[idx]();
        }
      };
      this.input.keyboard.on('keydown', this.atajosMejora);
    }
  }

  private aplicarMejora(mejora: DatosMejora): void {
    this.nivelesMejoras[mejora.id] = (this.nivelesMejoras[mejora.id] ?? 0) + 1;

    if (mejora.id === 'backup') {
      this.vidaMaxima += 20;
      this.vidaActual = Math.min(this.vidaMaxima, this.vidaActual + 30);
      this.actualizarBarraVida();
    }
  }

  private cerrarSelectorMejoras(): void {
    if (this.atajosMejora) {
      this.input.keyboard?.off('keydown', this.atajosMejora);
      this.atajosMejora = undefined;
    }

    this.fondoMejora?.destroy();
    this.fondoMejora = undefined;
    for (const item of this.elementosMejora) {
      item.objeto.destroy();
    }
    this.elementosMejora = [];

    this.pausadoPorMejora = false;
    this.physics.resume();
    this.joystick.establecerHabilitado(true);

    if (this.xpActual >= this.xpSiguiente && !this.partidaTerminada) {
      this.subirDeNivel();
    }
  }

  private curarJugador(cantidad: number): void {
    this.vidaActual = Math.min(this.vidaMaxima, this.vidaActual + cantidad);
    this.actualizarBarraVida();
    this.emisorParticulas.setParticleTint(0x4ade80);
    this.emisorParticulas.explode(10, this.jugador.x, this.jugador.y - 36);
  }

  private aplicarDanoDirectoJugador(cantidad: number): void {
    if (this.partidaTerminada || this.invencibleDebug) return;
    this.vidaActual = Math.max(0, this.vidaActual - cantidad);
    this.actualizarBarraVida();
    this.cameras.main.shake(180, 0.01);
    this.comprobarMuerteORevert();
  }

  private comprobarMuerteORevert(): void {
    if (this.vidaActual > 0) return;

    if ((this.nivelesMejoras['revert'] ?? 0) > 0 && !this.revertUsado) {
      this.revertUsado = true;
      this.vidaActual = Math.round(this.vidaMaxima * 0.5);
      this.invulnerableHasta = this.time.now + 1800;
      this.actualizarBarraVida();
      sonido.curacion();
      this.mostrarAlertaBanner('git revert HEAD! Revivido con 50% vida', '#f472b6', 2800);
      this.emisorParticulas.setParticleTint(0xf472b6);
      this.emisorParticulas.explode(20, this.jugador.x, this.jugador.y - 30);
      for (const hijo of this.grupoEnemigos.getChildren()) {
        const e = hijo as EnemigoSprite;
        if (!e.active) continue;
        const dist = Phaser.Math.Distance.Between(this.jugador.x, this.jugador.y, e.x, e.y);
        if (dist < 180) {
          const ang = Phaser.Math.Angle.Between(this.jugador.x, this.jugador.y, e.x, e.y);
          (e.body as Phaser.Physics.Arcade.Body).setVelocity(Math.cos(ang) * 260, Math.sin(ang) * 260);
          e.empujeHasta = this.time.now + 350;
        }
      }
      return;
    }

    this.finalizarPartida(false);
  }

  private crearBarraDebug(): void {
    const estiloBtn: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#ffffff',
    };

    this.btnDebugInvencible = this.add
      .rectangle(0, 0, 112, 26, 0x1e293b, 0.94)
      .setStrokeStyle(2, 0xfacc15, 1)
      .setScrollFactor(0)
      .setDepth(190)
      .setInteractive({ useHandCursor: true });

    this.txtDebugInvencible = this.add
      .text(0, 0, 'INVENCIBLE: OFF', estiloBtn)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(191);

    this.btnDebugInvencible.on('pointerdown', () => this.alternarInvencibleDebug());

    this.btnDebugJefe = this.add
      .rectangle(0, 0, 100, 26, 0x7f1d1d, 0.94)
      .setStrokeStyle(2, 0xf87171, 1)
      .setScrollFactor(0)
      .setDepth(190)
      .setInteractive({ useHandCursor: true });

    this.txtDebugJefe = this.add
      .text(0, 0, 'IR A BALERO', estiloBtn)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(191);

    this.btnDebugJefe.on('pointerdown', () => this.saltarAJefeDebug());

    this.btnDebugNivel = this.add
      .rectangle(0, 0, 72, 26, 0x0c4a6e, 0.94)
      .setStrokeStyle(2, 0x38bdf8, 1)
      .setScrollFactor(0)
      .setDepth(190)
      .setInteractive({ useHandCursor: true });

    this.txtDebugNivel = this.add
      .text(0, 0, '+1 NIVEL', estiloBtn)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(191);

    this.btnDebugNivel.on('pointerdown', () => {
      if (!this.partidaTerminada && !this.pausadoPorMejora) {
        this.sumarXP(this.xpSiguiente);
      }
    });

    // Atajos en modo debug: I (invencible), B (Balero), L (+1 nivel), V (vista victoria),
    // U (actualización InNube), J (interrupción jefe), Q (Quino), D (secundario enemigo)
    if (this.input.keyboard) {
      this.handlerTeclasDebug = (ev: KeyboardEvent) => {
        const k = ev.key.toLowerCase();
        if (k === 'c' && !this.partidaTerminada && !this.pausadoPorMejora) {
          this.panelConfig.alternar();
          return;
        }
        if (this.partidaTerminada || this.pausadoPorMejora || this.pausadoPorConfig) return;
        if (k === 'i') this.alternarInvencibleDebug();
        else if (k === 'b') this.saltarAJefeDebug();
        else if (k === 'l') this.sumarXP(this.xpSiguiente);
        else if (k === 'v') this.finalizarPartida(true);
        else if (k === 'k') this.finalizarPartida(false);
        else if (k === 'u') this.sistemaSabor.dispararActualizacion(this.tiempoSobrevividoMs);
        else if (k === 'j') this.sistemaSabor.iniciarInterrupcionJefe(this.tiempoSobrevividoMs);
        else if (k === 'q') this.sistemaSabor.invocarQuino(this.tiempoSobrevividoMs);
        else if (k === 'd') {
          const lista: Array<'dani_urgente' | 'alex_cruzado' | 'don_javier'> = [
            'dani_urgente',
            'alex_cruzado',
            'don_javier',
          ];
          this.invocarSecundarioEnemigo(lista[this.indiceSecundarioDebug % lista.length]);
          this.indiceSecundarioDebug++;
        }
      };
      this.input.keyboard.on('keydown', this.handlerTeclasDebug);
    }
  }

  private alternarInvencibleDebug(): void {
    this.invencibleDebug = !this.invencibleDebug;
    if (this.btnDebugInvencible && this.txtDebugInvencible) {
      this.btnDebugInvencible.setFillStyle(this.invencibleDebug ? 0x15803d : 0x1e293b, 0.96);
      this.txtDebugInvencible.setText(this.invencibleDebug ? 'INVENCIBLE: ON' : 'INVENCIBLE: OFF');
    }
    this.mostrarAlertaBanner(
      this.invencibleDebug ? 'DEBUG: Modo invencible ACTIVADO' : 'DEBUG: Modo invencible DESACTIVADO',
      this.invencibleDebug ? '#4ade80' : '#cbd5e1',
      1600
    );
  }

  private saltarAJefeDebug(): void {
    if (this.partidaTerminada || this.pausadoPorMejora) return;
    if (this.jefeAparecido) {
      this.mostrarAlertaBanner('Balero ya está en la oficina', '#fca5a5', 1400);
      return;
    }
    this.tiempoSobrevividoMs = equilibrio.jefeFinal.aparece_s * 1000;
    for (const s of equilibrio.excelGiganteEnS) {
      this.excelDisparados.add(s);
    }
    this.sistemaSabor.sincronizarTiempoInicial(equilibrio.jefeFinal.aparece_s);
    this.actualizarTextoTiempo();
    this.invocarJefeBalero();
  }

  private alTocarEnemigo(
    _objetoJugador:
      | Phaser.Types.Physics.Arcade.GameObjectWithBody
      | Phaser.Physics.Arcade.Body
      | Phaser.Physics.Arcade.StaticBody
      | Phaser.Tilemaps.Tile,
    objetoEnemigo:
      | Phaser.Types.Physics.Arcade.GameObjectWithBody
      | Phaser.Physics.Arcade.Body
      | Phaser.Physics.Arcade.StaticBody
      | Phaser.Tilemaps.Tile
  ): void {
    if (this.partidaTerminada || this.pausadoPorMejora || this.invencibleDebug) return;
    const enemigo = objetoEnemigo as EnemigoSprite;
    if (!enemigo.active) return;

    const ahora = this.time.now;
    if (ahora < this.invulnerableHasta) return;

    this.invulnerableHasta = ahora + equilibrio.jugador.invulnerabilidadMs;
    this.vidaActual = Math.max(0, this.vidaActual - enemigo.danoContacto);
    this.actualizarBarraVida();
    sonido.dano();

    this.jugador.setTint(0xf87171);
    this.time.delayedCall(150, () => {
      if (this.jugador.active && !this.partidaTerminada) {
        this.jugador.clearTint();
      }
    });

    this.cameras.main.shake(
      equilibrio.feedback.duracionSacudidaCamaraMs,
      equilibrio.feedback.intensidadSacudida
    );

    if (!enemigo.esJefe) {
      const angulo = Phaser.Math.Angle.Between(
        this.jugador.x,
        this.jugador.y - 20,
        enemigo.x,
        enemigo.y
      );
      const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
      cuerpo.setVelocity(Math.cos(angulo) * 145, Math.sin(angulo) * 145);
      enemigo.empujeHasta = ahora + 160;
    }

    this.comprobarMuerteORevert();
  }

  private alDerrotarJefe(): void {
    if (!this.jefe) return;
    const { x, y } = this.jefe.sprite;
    sonido.victoria();
    this.emisorParticulas.setParticleTint(0xfde047);
    this.emisorParticulas.explode(32, x, y - 40);
    this.jefe.sprite.disableBody(true, true);
    this.jefe.sombra.destroy();
    this.jefe.bocadilloContenedor.destroy();
    this.hudJefeMarco.setVisible(false);
    this.hudJefeRelleno.setVisible(false);
    this.hudJefeTexto.setVisible(false);
    this.finalizarPartida(true);
  }

  private mostrarAlertaBanner(texto: string, color = '#fde047', duracionMs = 2400): void {
    this.bannerAlerta.setText(texto).setColor(color).setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.bannerAlerta);
    this.tweens.add({
      targets: this.bannerAlerta,
      alpha: 0,
      delay: duracionMs,
      duration: 450,
      onComplete: () => this.bannerAlerta.setVisible(false),
    });
  }

  private actualizarBarraVida(): void {
    const proporcion = Phaser.Math.Clamp(this.vidaActual / this.vidaMaxima, 0, 1);
    const anchoBarra = Math.max(0, Math.round(this.anchoMaxBarraVida * proporcion));
    this.barraVidaRelleno.width = anchoBarra;
    this.barraVidaBrillo.width = anchoBarra;

    if (proporcion > 0.5) {
      this.barraVidaRelleno.setFillStyle(0x22c55e, 1);
      this.barraVidaBrillo.setFillStyle(0x86efac, 0.75);
    } else if (proporcion > 0.25) {
      this.barraVidaRelleno.setFillStyle(0xf59e0b, 1);
      this.barraVidaBrillo.setFillStyle(0xfde68a, 0.75);
    } else {
      this.barraVidaRelleno.setFillStyle(0xef4444, 1);
      this.barraVidaBrillo.setFillStyle(0xfca5a5, 0.75);
    }

    if (!this.sistemaSabor?.estanCamposRenombrados()) {
      this.textoVida.setText(`${Math.ceil(this.vidaActual)}/${this.vidaMaxima}`);
    }
  }

  private actualizarTextoTiempo(): void {
    const segundosTotales = Math.floor(this.tiempoSobrevividoMs / 1000);
    const minutos = Math.floor(segundosTotales / 60);
    const segundos = segundosTotales % 60;
    const texto = `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
    if (this.textoTiempo.text !== texto) {
      this.textoTiempo.setText(texto);
    }
  }

  private obtenerVeredictoOliver(tareasGantt: number): string {
    const ordenados = [...textos.veredictosOliver].sort((a, b) => a.minTareas - b.minTareas);
    let elegido = ordenados[0]?.texto ?? '¿Está el Gantt?';
    for (const v of ordenados) {
      if (tareasGantt >= v.minTareas) {
        elegido = v.texto;
      }
    }
    return elegido;
  }

  private finalizarPartida(victoria: boolean): void {
    this.partidaTerminada = true;
    this.joystick.establecerHabilitado(false);
    this.bocadilloContenedor.setVisible(false);
    this.textoEstadoJugador.setVisible(false);

    this.physics.pause();

    // En derrota, elegir aleatoriamente entre La Canina, lápida con calavera o camilla/ambulancia
    const opcionesMuerte = [
      { textura: 'muerte_canina', etiqueta: 'La Canina vino a por ti' },
      { textura: 'muerte_lapida', etiqueta: 'R.I.P. · Caído en producción' },
      { textura: 'muerte_camilla', etiqueta: '¡Evacuado en camilla de I+D+i!' },
    ];
    const muerteElegida = Phaser.Utils.Array.GetRandom(opcionesMuerte);

    if (!victoria) {
      sonido.derrota();
      this.jugador.setTint(0x94a3b8).setAlpha(0.28);
      if (this.textures.exists(muerteElegida.textura)) {
        const spMuerte = this.add
          .image(this.jugador.x, this.jugador.y - 4, muerteElegida.textura)
          .setOrigin(0.5, 0.92)
          .setDepth(35)
          .setScale(0.2);
        this.tweens.add({
          targets: spMuerte,
          scale: 1.15,
          duration: 280,
          ease: 'Back.Out',
        });
      }
      this.emisorParticulas.setParticleTint(0xef4444);
      this.emisorParticulas.explode(18, this.jugador.x, this.jugador.y - 24);
    }

    const segundosPartida = Math.floor(this.tiempoSobrevividoMs / 1000);
    const { progreso, esNuevoRecordTiempo } = registrarResultadoPartida(
      this.personajeActual.id,
      segundosPartida,
      this.enemigosEliminados,
      victoria
    );

    const tareasGantt = this.sistemaSabor.obtenerTareasGanttCompletadas();
    const veredictoOliver = this.obtenerVeredictoOliver(tareasGantt);
    const totalMejoras = Object.values(this.nivelesMejoras).reduce((a, b) => a + b, 0);

    const textoCompartir = [
      '🎮 La Actualización (I+D+i)',
      victoria
        ? `🏆 ¡VICTORIA! con ${this.personajeActual.nombre} (Nv. ${this.nivel})`
        : `💥 Aguanté ${this.textoTiempo.text} con ${this.personajeActual.nombre} (Nv. ${this.nivel})`,
      `⏱️ ${this.textoTiempo.text} · 🐛 ${this.enemigosEliminados} incidencias · 📊 Gantt: ${tareasGantt}`,
      `📋 Oliver dice: «${veredictoOliver}»`,
    ].join('\n');

    const ancho = this.scale.width;
    const alto = this.scale.height;
    const cx = Math.round(ancho / 2);
    const cy = Math.round(alto / 2);

    this.fondoFinPartida = this.add
      .rectangle(cx, cy, ancho, alto, 0x020617, 0.84)
      .setScrollFactor(0)
      .setDepth(200);

    const altoTarjeta = 568;
    const colorBorde = victoria ? 0x22c55e : 0xef4444;
    const tarjeta = this.add
      .rectangle(cx, cy, 326, altoTarjeta, 0x0f172a, 0.97)
      .setStrokeStyle(3, colorBorde, 0.98)
      .setScrollFactor(0)
      .setDepth(201);

    const yTop = -Math.round(altoTarjeta / 2);

    const titulo = this.add
      .text(cx, cy + yTop + 22, victoria ? textos.victoria.titulo : 'FIN DE PARTIDA', {
        fontFamily: 'monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: victoria ? '#4ade80' : '#f87171',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(202);

    const mensajeEditable = victoria
      ? textos.victoria.mensaje
      : Phaser.Utils.Array.GetRandom(textos.frasesDerrota);

    const subtitulo = this.add
      .text(cx, cy + yTop + 46, mensajeEditable, {
        fontFamily: 'monospace',
        fontSize: '8.5px',
        fontStyle: 'bold',
        color: victoria ? '#fef08a' : '#94a3b8',
        align: 'center',
        wordWrap: { width: 298 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(202);

    this.elementosFinPartida = [
      { objeto: tarjeta, offsetY: 0 },
      { objeto: titulo, offsetY: yTop + 22 },
      { objeto: subtitulo, offsetY: yTop + 46 },
    ];

    // Retrato del personaje (+ el elefante en victoria o sprite de muerte aleatorio en derrota)
    const claveSprite = `sprite_${this.personajeActual.id}`;
    const texturaRetrato = this.textures.exists(claveSprite)
      ? claveSprite
      : `jugador_${this.personajeActual.id}`;

    const yRetrato = yTop + 102;
    if (victoria && this.textures.exists('sprite_elefante')) {
      const retrato = this.add
        .image(cx - 56, cy + yRetrato, texturaRetrato)
        .setOrigin(0.5, 0.5)
        .setScrollFactor(0)
        .setDepth(202);
      retrato.setScale(68 / retrato.height);

      const elefanteVic = this.add
        .image(cx + 56, cy + yRetrato, 'sprite_elefante')
        .setOrigin(0.5, 0.5)
        .setScrollFactor(0)
        .setDepth(202);
      elefanteVic.setScale(70 / elefanteVic.height);

      const ganchoCap2 = this.add
        .text(cx, cy + yTop + 148, textos.victoria.ganchoCapitulo2, {
          fontFamily: 'monospace',
          fontSize: '9.5px',
          fontStyle: 'bold',
          color: '#e879f9',
          backgroundColor: '#2e1065',
          padding: { left: 8, right: 8, top: 3, bottom: 3 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(202);

      this.elementosFinPartida.push(
        { objeto: retrato, offsetX: -56, offsetY: yRetrato },
        { objeto: elefanteVic, offsetX: 56, offsetY: yRetrato },
        { objeto: ganchoCap2, offsetY: yTop + 148 }
      );
    } else {
      const retrato = this.add
        .image(cx - 56, cy + yRetrato, texturaRetrato)
        .setOrigin(0.5, 0.5)
        .setScrollFactor(0)
        .setDepth(202)
        .setTint(0xcbd5e1);
      retrato.setScale(68 / retrato.height);

      if (this.textures.exists(muerteElegida.textura)) {
        const imgMuerte = this.add
          .image(cx + 56, cy + yRetrato, muerteElegida.textura)
          .setOrigin(0.5, 0.5)
          .setScrollFactor(0)
          .setDepth(202);
        imgMuerte.setScale(70 / imgMuerte.height);
        this.elementosFinPartida.push({ objeto: imgMuerte, offsetX: 56, offsetY: yRetrato });
      }

      const etiquetaMuerte = this.add
        .text(cx, cy + yTop + 148, muerteElegida.etiqueta, {
          fontFamily: 'monospace',
          fontSize: '9.5px',
          fontStyle: 'bold',
          color: '#fecaca',
          backgroundColor: '#7f1d1d',
          padding: { left: 8, right: 8, top: 3, bottom: 3 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(202);

      this.elementosFinPartida.push(
        { objeto: retrato, offsetX: -56, offsetY: yRetrato },
        { objeto: etiquetaMuerte, offsetY: yTop + 148 }
      );
    }

    const yBloque = yTop + 174;

    // Veredicto de Oliver según tareas del Gantt cumplidas
    const cajaOliver = this.add
      .rectangle(cx, cy + yBloque + 16, 298, 40, 0x1e293b, 0.96)
      .setStrokeStyle(1, 0xf59e0b, 0.95)
      .setScrollFactor(0)
      .setDepth(202);

    const textoOliver = this.add
      .text(
        cx,
        cy + yBloque + 16,
        `VEREDICTO DE OLIVER (Gantt: ${tareasGantt})\n«${veredictoOliver}»`,
        {
          fontFamily: 'monospace',
          fontSize: '8.5px',
          fontStyle: 'bold',
          color: '#fde68a',
          align: 'center',
          wordWrap: { width: 282 },
          lineSpacing: 2,
        }
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(203);

    const resumen = this.add
      .text(
        cx,
        cy + yBloque + 54,
        `${esNuevoRecordTiempo ? '★ ¡NUEVO RÉCORD! · ' : ''}${this.personajeActual.nombre} (Nv.${this.nivel} · ${totalMejoras} mej.)\nTiempo: ${this.textoTiempo.text} · Incidencias: ${this.enemigosEliminados}`,
        {
          fontFamily: 'monospace',
          fontSize: '9.5px',
          fontStyle: 'bold',
          color: esNuevoRecordTiempo ? '#fde047' : '#f8fafc',
          align: 'center',
          lineSpacing: 3,
        }
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(202);

    // === BLOQUE DE INICIALES ARCADE Y ENVÍO AL RANKING GLOBAL ===
    const yRankBox = yBloque + 118;
    const cajaRanking = this.add
      .rectangle(cx, cy + yRankBox, 298, 88, 0x111c33, 0.96)
      .setStrokeStyle(2, 0xf59e0b, 0.95)
      .setScrollFactor(0)
      .setDepth(202);

    const tituloRankingBox = this.add
      .text(cx, cy + yRankBox - 34, 'ELIGE TUS INICIALES · RANKING GLOBAL', {
        fontFamily: 'monospace',
        fontSize: '8.5px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(203);

    this.elementosFinPartida.push(
      { objeto: cajaOliver, offsetY: yBloque + 16 },
      { objeto: textoOliver, offsetY: yBloque + 16 },
      { objeto: resumen, offsetY: yBloque + 54 },
      { objeto: cajaRanking, offsetY: yRankBox },
      { objeto: tituloRankingBox, offsetY: yRankBox - 34 }
    );

    const letras = sanearInicialesCliente(progreso.ultimasIniciales).split('');
    let cursorLetra = 0;
    let yaGuardado = false;
    let enviando = false;

    const cajasLetra: Phaser.GameObjects.Rectangle[] = [];
    const textosLetra: Phaser.GameObjects.Text[] = [];
    const offsetsLetraX = [-116, -78, -40];

    const refrescarLetras = (): void => {
      for (let i = 0; i < 3; i++) {
        textosLetra[i].setText(letras[i]);
        const activa = !yaGuardado && i === cursorLetra;
        cajasLetra[i]
          .setFillStyle(yaGuardado ? 0x14532d : 0x0f172a, 1)
          .setStrokeStyle(2, yaGuardado ? 0x4ade80 : activa ? 0xfde047 : 0x475569, 1);
        textosLetra[i].setColor(yaGuardado ? '#86efac' : activa ? '#fde047' : '#ffffff');
      }
    };

    const cambiarLetra = (indice: number, delta: number): void => {
      if (yaGuardado || enviando) return;
      cursorLetra = indice;
      const posActual = Math.max(0, ALFABETO_INICIALES.indexOf(letras[indice]));
      const nuevaPos = (posActual + delta + ALFABETO_INICIALES.length) % ALFABETO_INICIALES.length;
      letras[indice] = ALFABETO_INICIALES[nuevaPos];
      guardarUltimasIniciales(letras.join(''));
      sonido.tic();
      refrescarLetras();
    };

    for (let i = 0; i < 3; i++) {
      const ox = offsetsLetraX[i];

      const btnArr = this.add
        .rectangle(cx + ox, cy + yRankBox - 16, 30, 16, 0x1e293b, 1)
        .setStrokeStyle(1, 0x64748b, 1)
        .setScrollFactor(0)
        .setDepth(204)
        .setInteractive({ useHandCursor: true });
      const txtArr = this.add
        .text(cx + ox, cy + yRankBox - 16, '▲', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(205);
      btnArr.on('pointerdown', () => cambiarLetra(i, 1));

      const cajaL = this.add
        .rectangle(cx + ox, cy + yRankBox + 7, 30, 26, 0x0f172a, 1)
        .setStrokeStyle(2, i === 0 ? 0xfde047 : 0x475569, 1)
        .setScrollFactor(0)
        .setDepth(204)
        .setInteractive({ useHandCursor: true });
      const txtL = this.add
        .text(cx + ox, cy + yRankBox + 7, letras[i], {
          fontFamily: 'monospace',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(205);
      cajaL.on('pointerdown', () => {
        if (yaGuardado) return;
        cursorLetra = i;
        refrescarLetras();
      });

      const btnAbj = this.add
        .rectangle(cx + ox, cy + yRankBox + 30, 30, 16, 0x1e293b, 1)
        .setStrokeStyle(1, 0x64748b, 1)
        .setScrollFactor(0)
        .setDepth(204)
        .setInteractive({ useHandCursor: true });
      const txtAbj = this.add
        .text(cx + ox, cy + yRankBox + 30, '▼', {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(205);
      btnAbj.on('pointerdown', () => cambiarLetra(i, -1));

      cajasLetra.push(cajaL);
      textosLetra.push(txtL);

      this.elementosFinPartida.push(
        { objeto: btnArr, offsetX: ox, offsetY: yRankBox - 16 },
        { objeto: txtArr, offsetX: ox, offsetY: yRankBox - 16 },
        { objeto: cajaL, offsetX: ox, offsetY: yRankBox + 7 },
        { objeto: txtL, offsetX: ox, offsetY: yRankBox + 7 },
        { objeto: btnAbj, offsetX: ox, offsetY: yRankBox + 30 },
        { objeto: txtAbj, offsetX: ox, offsetY: yRankBox + 30 }
      );
    }

    const btnGuardarRank = this.add
      .rectangle(cx + 68, cy + yRankBox + 2, 132, 34, 0xd97706, 1)
      .setStrokeStyle(2, 0xfde047, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const txtGuardarRank = this.add
      .text(cx + 68, cy + yRankBox + 2, 'GUARDAR MARCA', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    const estadoGuardarRank = this.add
      .text(cx + 68, cy + yRankBox + 28, 'Sube al Top 5 global', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(203);

    const guardarEnRanking = async (): Promise<void> => {
      if (yaGuardado || enviando) return;
      enviando = true;
      const inicialesFinales = sanearInicialesCliente(letras.join(''));
      txtGuardarRank.setText('GUARDANDO...');
      btnGuardarRank.setFillStyle(0x475569, 1);

      // Guardar siempre en tus mejores datos personales locales
      guardarPartidaPersonal({
        iniciales: inicialesFinales,
        personajeId: this.personajeActual.id,
        tiempoS: segundosPartida,
        incidencias: this.enemigosEliminados,
        victoria,
      });

      const res = await enviarPuntuacionGlobal({
        iniciales: inicialesFinales,
        personajeId: this.personajeActual.id,
        tiempoS: segundosPartida,
        incidencias: this.enemigosEliminados,
        victoria,
      });

      if (!txtGuardarRank.active) return;
      enviando = false;
      yaGuardado = true;
      refrescarLetras();

      if (res.ok) {
        sonido.subirNivel();
        btnGuardarRank.setFillStyle(0x15803d, 1).setStrokeStyle(2, 0x86efac, 1);
        txtGuardarRank.setText(
          res.entroEnTop5 ? `🏆 ¡#${res.posicionGlobal} TOP 5!` : `✓ GUARDADO (#${res.posicionGlobal})`
        );
        estadoGuardarRank
          .setText(`Iniciales: ${inicialesFinales}`)
          .setColor(res.entroEnTop5 ? '#fde047' : '#86efac');
      } else {
        btnGuardarRank.setFillStyle(0x1e3a5f, 1).setStrokeStyle(2, 0x38bdf8, 1);
        txtGuardarRank.setText('✓ GUARDADO LOCAL');
        estadoGuardarRank.setText('Sin servidor (guardado aquí)').setColor('#fb923c');
      }
    };

    btnGuardarRank.on('pointerdown', () => {
      void guardarEnRanking();
    });

    // Teclado en PC para teclear iniciales directamente y pulsar Enter para guardar
    this.handlerTeclasIniciales = (ev: KeyboardEvent) => {
      if (!this.partidaTerminada) return;
      if (yaGuardado) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          this.reiniciarPartida();
        }
        return;
      }
      if (ev.key === 'Enter') {
        void guardarEnRanking();
        return;
      }
      if (ev.key === 'Backspace') {
        cursorLetra = Math.max(0, cursorLetra - 1);
        refrescarLetras();
        return;
      }
      const ch = ev.key.toUpperCase();
      if (ch.length === 1 && ALFABETO_INICIALES.includes(ch)) {
        letras[cursorLetra] = ch;
        guardarUltimasIniciales(letras.join(''));
        cursorLetra = Math.min(2, cursorLetra + 1);
        sonido.tic();
        refrescarLetras();
      }
    };
    this.input.keyboard?.on('keydown', this.handlerTeclasIniciales);

    const yBotones = yRankBox + 68;

    // Fila 1: VER RANKING + COMPARTIR
    const botonVerRanking = this.add
      .rectangle(cx - 76, cy + yBotones, 144, 32, 0xb45309, 1)
      .setStrokeStyle(2, 0xfde047, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const textoVerRanking = this.add
      .text(cx - 76, cy + yBotones, '🏆 RANKING', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    botonVerRanking.on('pointerdown', () => {
      this.scene.start('EscenaRanking', {
        inicialesDestacadas: sanearInicialesCliente(letras.join('')),
      });
    });

    const botonCompartir = this.add
      .rectangle(cx + 76, cy + yBotones, 144, 32, 0x0284c7, 1)
      .setStrokeStyle(2, 0x7dd3fc, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const textoCompartirBtn = this.add
      .text(cx + 76, cy + yBotones, 'COMPARTIR', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    botonCompartir.on('pointerover', () => botonCompartir.setFillStyle(0x0369a1, 1));
    botonCompartir.on('pointerout', () => botonCompartir.setFillStyle(0x0284c7, 1));
    botonCompartir.on('pointerdown', () => {
      void compartirResultado(textoCompartir).then((res) => {
        if (!textoCompartirBtn.active) return;
        if (res === 'copiado') textoCompartirBtn.setText('✓ COPIADO');
        else if (res === 'compartido') textoCompartirBtn.setText('✓ ENVIADO');
        this.time.delayedCall(2000, () => {
          if (textoCompartirBtn.active) textoCompartirBtn.setText('COMPARTIR');
        });
      });
    });

    const botonReintentar = this.add
      .rectangle(cx, cy + yBotones + 42, 296, 36, 0x16a34a, 1)
      .setStrokeStyle(2, 0x86efac, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const textoReintentar = this.add
      .text(cx, cy + yBotones + 42, victoria ? 'JUGAR DE NUEVO' : 'REINTENTAR', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    botonReintentar.on('pointerover', () => botonReintentar.setFillStyle(0x15803d, 1));
    botonReintentar.on('pointerout', () => botonReintentar.setFillStyle(0x16a34a, 1));
    botonReintentar.on('pointerdown', () => {
      botonReintentar.setFillStyle(0x22c55e, 1);
      this.reiniciarPartida();
    });

    const botonPersonajes = this.add
      .rectangle(cx - 76, cy + yBotones + 80, 144, 28, 0x1e293b, 1)
      .setStrokeStyle(1, 0x64748b, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const textoPersonajes = this.add
      .text(cx - 76, cy + yBotones + 80, 'PERSONAJES', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    botonPersonajes.on('pointerdown', () => this.irASeleccion());

    const botonInicio = this.add
      .rectangle(cx + 76, cy + yBotones + 80, 144, 28, 0x0f172a, 1)
      .setStrokeStyle(1, 0x475569, 1)
      .setScrollFactor(0)
      .setDepth(204)
      .setInteractive({ useHandCursor: true });

    const textoInicio = this.add
      .text(cx + 76, cy + yBotones + 80, 'INICIO', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(205);

    botonInicio.on('pointerdown', () => {
      if (this.partidaTerminada) this.scene.start('EscenaInicio');
    });

    this.elementosFinPartida.push(
      { objeto: btnGuardarRank, offsetX: 68, offsetY: yRankBox + 2 },
      { objeto: txtGuardarRank, offsetX: 68, offsetY: yRankBox + 2 },
      { objeto: estadoGuardarRank, offsetX: 68, offsetY: yRankBox + 28 },
      { objeto: botonVerRanking, offsetX: -76, offsetY: yBotones },
      { objeto: textoVerRanking, offsetX: -76, offsetY: yBotones },
      { objeto: botonCompartir, offsetX: 76, offsetY: yBotones },
      { objeto: textoCompartirBtn, offsetX: 76, offsetY: yBotones },
      { objeto: botonReintentar, offsetY: yBotones + 42 },
      { objeto: textoReintentar, offsetY: yBotones + 42 },
      { objeto: botonPersonajes, offsetX: -76, offsetY: yBotones + 80 },
      { objeto: textoPersonajes, offsetX: -76, offsetY: yBotones + 80 },
      { objeto: botonInicio, offsetX: 76, offsetY: yBotones + 80 },
      { objeto: textoInicio, offsetX: 76, offsetY: yBotones + 80 }
    );
  }

  private reiniciarPartida(): void {
    if (!this.partidaTerminada) return;
    this.scene.restart({ personajeId: this.personajeActual.id });
  }

  private irASeleccion(): void {
    if (!this.partidaTerminada) return;
    this.scene.start('EscenaSeleccion', { personajeId: this.personajeActual.id });
  }

  private alCerrarEscena(): void {
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.keyboard?.off('keydown-SPACE', this.reiniciarPartida, this);
    this.input.keyboard?.off('keydown-ENTER', this.reiniciarPartida, this);
    if (this.atajosMejora) {
      this.input.keyboard?.off('keydown', this.atajosMejora);
      this.atajosMejora = undefined;
    }
    if (this.handlerTeclasDebug) {
      this.input.keyboard?.off('keydown', this.handlerTeclasDebug);
      this.handlerTeclasDebug = undefined;
    }
    if (this.handlerTeclasIniciales) {
      this.input.keyboard?.off('keydown', this.handlerTeclasIniciales);
      this.handlerTeclasIniciales = undefined;
    }
    this.panelConfig?.destruir();
    this.sistemaArmas?.destruir();
    this.sistemaSabor?.destruir();
    this.joystick?.destruir();
    for (const g of this.gemasXP) g.sprite.destroy();
    this.gemasXP = [];
    for (const sec of this.secundariosEnemigos) {
      sec.sombra.destroy();
      sec.barraFondo.destroy();
      sec.barraRelleno.destroy();
      sec.escudoGraficos?.destroy();
      sec.bocadilloCont.destroy();
    }
    this.secundariosEnemigos = [];
  }
}

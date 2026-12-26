import Phaser from 'phaser';
import datosCatalogoRaw from '../data/catalogo.json';
import datosEnemigosRaw from '../data/enemigos.json';
import datosEquilibrioRaw from '../data/equilibrio.json';
import datosOficinaRaw from '../data/oficina.json';
import datosPersonajesRaw from '../data/personajes.json';
import type { DatosEnemigo, DatosEquilibrio, DatosOficina, DatosPersonaje } from '../tipos';
import { PanelConfiguracion } from '../utils/panelConfiguracion';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { sonido } from '../utils/sonido';
import { crearTexturasPixelArt } from '../utils/texturasProvisionales';

const personajes = datosPersonajesRaw as DatosPersonaje[];
const enemigosLista = datosEnemigosRaw as DatosEnemigo[];
const equilibrio = datosEquilibrioRaw as DatosEquilibrio;
const oficina = datosOficinaRaw as DatosOficina;

interface MetaBueno {
  nombre?: string;
  rol: string;
  color?: string;
  descripcion: string;
  frases?: string[];
}

interface MetaMalo {
  id: string;
  nombre: string;
  rol: string;
  sprite: string;
  color: string;
  descripcion: string;
  habilidad: string;
  aparicion: string;
  frases: string[];
}

interface DatosCatalogoJson {
  buenos: Record<string, MetaBueno>;
  malos: MetaMalo[];
}

const datosCatalogo = datosCatalogoRaw as DatosCatalogoJson;

interface BarraStat {
  etiqueta: string;
  valorTexto: string;
  ratio: number;
  color: number;
}

interface FichaCatalogo {
  id: string;
  bando: 'buenos' | 'malos';
  nombre: string;
  rol: string;
  textura: string;
  colorHex: string;
  descripcion: string;
  frases: string[];
  barras: BarraStat[];
  detalle1: string;
  detalle2: string;
}

interface CeldaMini {
  ficha: FichaCatalogo;
  indice: number;
  marco: Phaser.GameObjects.Graphics;
  zona: Phaser.GameObjects.Rectangle;
  imagen?: Phaser.GameObjects.Image;
  etiqueta: Phaser.GameObjects.Text;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/**
 * Catálogo completo de personajes (Los Buenos y Los Malos):
 * - Accesible desde la portada.
 * - Muestra retrato animado, descripción, ficha técnica con barras de estadísticas reales del juego
 *   y frases rotando en directo en un bocadillo mientras está en pantalla (también al tocar el retrato).
 */
export class EscenaCatalogo extends Phaser.Scene {
  private fichasBuenos: FichaCatalogo[] = [];
  private fichasMalos: FichaCatalogo[] = [];
  private bandoActivo: 'buenos' | 'malos' = 'buenos';
  private indiceActivo = 0;

  private indiceFrase = 0;
  private tiempoFraseMs = 0;
  private faseAnim = 0;

  // Fondo y cabecera
  private fondoOficina?: Phaser.GameObjects.Image;
  private veloFondo!: Phaser.GameObjects.Rectangle;
  private marcoCabecera!: Phaser.GameObjects.Graphics;
  private textoTitulo!: Phaser.GameObjects.Text;
  private btnVolver!: Phaser.GameObjects.Rectangle;
  private txtVolver!: Phaser.GameObjects.Text;
  private btnConfig!: Phaser.GameObjects.Rectangle;
  private txtConfig!: Phaser.GameObjects.Text;
  private panelConfig!: PanelConfiguracion;

  // Pestañas Buenos / Malos
  private tabBuenosBtn!: Phaser.GameObjects.Rectangle;
  private tabBuenosTxt!: Phaser.GameObjects.Text;
  private tabMalosBtn!: Phaser.GameObjects.Rectangle;
  private tabMalosTxt!: Phaser.GameObjects.Text;

  // Tarjeta principal del personaje
  private marcoTarjeta!: Phaser.GameObjects.Graphics;
  private bocadilloBg!: Phaser.GameObjects.Graphics;
  private bocadilloTxt!: Phaser.GameObjects.Text;
  private haloRetrato!: Phaser.GameObjects.Ellipse;
  private retrato?: Phaser.GameObjects.Image;
  private zonaRetrato!: Phaser.GameObjects.Rectangle;
  private btnAnterior!: Phaser.GameObjects.Rectangle;
  private txtAnterior!: Phaser.GameObjects.Text;
  private btnSiguiente!: Phaser.GameObjects.Rectangle;
  private txtSiguiente!: Phaser.GameObjects.Text;

  private textoNombre!: Phaser.GameObjects.Text;
  private textoRol!: Phaser.GameObjects.Text;
  private textoContador!: Phaser.GameObjects.Text;
  private cajaDesc!: Phaser.GameObjects.Graphics;
  private textoDesc!: Phaser.GameObjects.Text;

  // Ficha técnica (3 barras + 2 líneas de detalles)
  private cajaFicha!: Phaser.GameObjects.Graphics;
  private tituloFicha!: Phaser.GameObjects.Text;
  private barrasGraficos!: Phaser.GameObjects.Graphics;
  private barrasEtiq: Phaser.GameObjects.Text[] = [];
  private barrasVal: Phaser.GameObjects.Text[] = [];
  private textoDetalle1!: Phaser.GameObjects.Text;
  private textoDetalle2!: Phaser.GameObjects.Text;

  // Parrilla inferior de miniaturas (2 filas x 6 columnas)
  private celdas: CeldaMini[] = [];

  // Coordenadas dinámicas para animar el retrato y bocadillo
  private retratoBaseY = 230;
  private altoRetratoActual = 104;
  private yBocadilloCentro = 120;
  private xFichaIzq = 24;
  private yFichaTop = 360;
  private wFicha = 312;

  constructor() {
    super('EscenaCatalogo');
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
      ['sprite_dani_urgente', 'sprites/dani_urgente.png'],
      ['sprite_alex_cruzado', 'sprites/alex_cruzado.png'],
      ['sprite_don_javier', 'sprites/don_javier.png'],
      ['sprite_elefante', 'sprites/elefante.png'],
    ];
    for (const [clave, ruta] of extras) {
      if (!this.textures.exists(clave)) {
        this.load.image(clave, ruta);
      }
    }
  }

  public create(): void {
    crearTexturasPixelArt(this, personajes[0], 64);

    this.bandoActivo = 'buenos';
    this.indiceActivo = 0;
    this.indiceFrase = 0;
    this.tiempoFraseMs = 0;
    this.faseAnim = 0;

    this.construirFichas();
    this.crearFondoYCabecera();
    this.crearPestanas();
    this.crearTarjetaFicha();
    this.reconstruirParrilla();
    this.configurarTeclado();

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    this.actualizarDisposicion(this.scale.width, this.scale.height);
    this.mostrarFicha(0, false);
  }

  private construirFichas(): void {
    // 1. LOS BUENOS: los 10 jugables (datos en vivo de personajes.json) + Quino
    this.fichasBuenos = personajes.map((p) => {
      const meta = datosCatalogo.buenos[p.id];
      return {
        id: p.id,
        bando: 'buenos',
        nombre: p.nombre,
        rol: meta?.rol ?? 'JUGABLE',
        textura: this.textures.exists(`sprite_${p.id}`) ? `sprite_${p.id}` : `jugador_${p.id}`,
        colorHex: p.color,
        descripcion: meta?.descripcion ?? `Compañero de I+D+i armado con ${p.arma.nombre}.`,
        frases: p.frases.length > 0 ? p.frases : ['¡Vamos equipo!'],
        barras: [
          {
            etiqueta: 'VIDA',
            valorTexto: `${p.vida}`,
            ratio: Phaser.Math.Clamp(p.vida / 130, 0.15, 1),
            color: 0x22c55e,
          },
          {
            etiqueta: 'VEL.',
            valorTexto: `${p.velocidad}`,
            ratio: Phaser.Math.Clamp(p.velocidad / 120, 0.15, 1),
            color: 0x38bdf8,
          },
          {
            etiqueta: 'DAÑO',
            valorTexto: `${p.arma.dano}`,
            ratio: Phaser.Math.Clamp(p.arma.dano / 18, 0.15, 1),
            color: 0xf59e0b,
          },
        ],
        detalle1: `Arma: ${p.arma.nombre} (recarga ${p.arma.recarga_s} s)`,
        detalle2: `Nv.5 ${p.especialNivel5.nombre}: ${p.especialNivel5.efecto}`,
      };
    });

    const metaQuino = datosCatalogo.buenos['quino'];
    if (metaQuino) {
      const cfgQ = equilibrio.secundarios.quino;
      const momentos = cfgQ.aparece_s.map((s) => this.formatearMinSeg(s)).join(' y ');
      this.fichasBuenos.push({
        id: 'quino',
        bando: 'buenos',
        nombre: metaQuino.nombre ?? 'Quino',
        rol: metaQuino.rol,
        textura: this.textures.exists('sprite_quino') ? 'sprite_quino' : 'secundario_quino_respaldo',
        colorHex: metaQuino.color ?? '#22c55e',
        descripcion: metaQuino.descripcion,
        frases: metaQuino.frases ?? ['¡Ánimo equipo!'],
        barras: [
          { etiqueta: 'CURA', valorTexto: `+${cfgQ.cura} PV`, ratio: 0.9, color: 0x22c55e },
          { etiqueta: 'APOYO', valorTexto: '100%', ratio: 1, color: 0x38bdf8 },
          { etiqueta: 'RIESGO', valorTexto: '0', ratio: 0.08, color: 0x64748b },
        ],
        detalle1: `Efecto: cura +${cfgQ.cura} de vida al acercarte`,
        detalle2: `Aparición: ${momentos}`,
      });
    }

    // 2. LOS MALOS: jefe final, secundarios, elefante y los 5 enemigos comunes
    const mapaEnemigos = new Map(enemigosLista.map((e) => [e.id, e]));

    this.fichasMalos = datosCatalogo.malos.map((m) => {
      let barras: BarraStat[];
      if (m.id === 'balero') {
        const j = equilibrio.jefeFinal;
        barras = [
          { etiqueta: 'VIDA', valorTexto: `${j.vida}`, ratio: 1, color: 0xef4444 },
          { etiqueta: 'VEL.', valorTexto: `${j.velocidad}`, ratio: 0.65, color: 0xf97316 },
          { etiqueta: 'DAÑO', valorTexto: `${j.dano}`, ratio: 0.6, color: 0xf59e0b },
        ];
      } else if (m.id === 'dani_urgente') {
        const d = equilibrio.secundarios.dani_urgente;
        barras = [
          { etiqueta: 'VIDA', valorTexto: `${d.vida}`, ratio: 0.5, color: 0xef4444 },
          { etiqueta: 'CADENCIA', valorTexto: `/${d.lanza_tickets_cada_s}s`, ratio: 0.85, color: 0xf97316 },
          { etiqueta: 'CAOS', valorTexto: 'ALTO', ratio: 0.85, color: 0xf59e0b },
        ];
      } else if (m.id === 'alex_cruzado') {
        const a = equilibrio.secundarios.alex_cruzado;
        barras = [
          { etiqueta: 'VIDA', valorTexto: `${a.vida}`, ratio: 0.55, color: 0xef4444 },
          { etiqueta: 'ESCUDO', valorTexto: `-${a.reduce_dano_pct}%`, ratio: 0.85, color: 0x38bdf8 },
          { etiqueta: 'RADIO', valorTexto: `${a.radio}px`, ratio: 0.78, color: 0x60a5fa },
        ];
      } else if (m.id === 'don_javier') {
        const dj = equilibrio.secundarios.don_javier;
        barras = [
          { etiqueta: 'VIDA', valorTexto: `${dj.vida}`, ratio: 0.85, color: 0xef4444 },
          { etiqueta: 'VEL.', valorTexto: `${dj.velocidad}`, ratio: 0.5, color: 0xf97316 },
          { etiqueta: 'DAÑO', valorTexto: `${dj.dano}`, ratio: 1, color: 0xdc2626 },
        ];
      } else if (m.id === 'elefante') {
        barras = [
          { etiqueta: 'SILENCIO', valorTexto: '100%', ratio: 1, color: 0xc084fc },
          { etiqueta: 'TAMAÑO', valorTexto: 'x2.4', ratio: 0.82, color: 0xa855f7 },
          { etiqueta: 'DAÑO', valorTexto: '0', ratio: 0.08, color: 0x64748b },
        ];
      } else {
        const e = mapaEnemigos.get(m.id);
        const vida = e?.vida ?? 15;
        const vel = e?.velocidad ?? 35;
        const dano = e?.dano ?? 5;
        barras = [
          {
            etiqueta: 'VIDA',
            valorTexto: `${vida}`,
            ratio: Phaser.Math.Clamp(vida / 165, 0.14, 1),
            color: 0xef4444,
          },
          {
            etiqueta: 'VEL.',
            valorTexto: `${vel}`,
            ratio: Phaser.Math.Clamp(vel / 60, 0.2, 1),
            color: 0x38bdf8,
          },
          {
            etiqueta: 'DAÑO',
            valorTexto: `${dano}`,
            ratio: Phaser.Math.Clamp(dano / 20, 0.18, 1),
            color: 0xf59e0b,
          },
        ];
      }

      return {
        id: m.id,
        bando: 'malos',
        nombre: m.nombre,
        rol: m.rol,
        textura: m.sprite,
        colorHex: m.color,
        descripcion: m.descripcion,
        frases: m.frases,
        barras,
        detalle1: `Habilidad: ${m.habilidad}`,
        detalle2: `Aparición: ${m.aparicion}`,
      };
    });
  }

  private formatearMinSeg(seg: number): string {
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  private obtenerListaActiva(): FichaCatalogo[] {
    return this.bandoActivo === 'buenos' ? this.fichasBuenos : this.fichasMalos;
  }

  private crearFondoYCabecera(): void {
    if (this.textures.exists('mapa_oficina')) {
      this.fondoOficina = this.add.image(0, 0, 'mapa_oficina').setOrigin(0.5, 0.5).setDepth(0);
    }
    this.veloFondo = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x0b1220, 0.88)
      .setOrigin(0, 0)
      .setDepth(1);

    this.marcoCabecera = this.add.graphics().setDepth(10);
    this.textoTitulo = this.add
      .text(0, 0, 'CATÁLOGO DE I+D+i', {
        fontFamily: 'monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.btnVolver = this.add
      .rectangle(0, 0, 30, 28, 0x1e293b, 0.96)
      .setStrokeStyle(1, 0x64748b, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.txtVolver = this.add
      .text(0, 0, '◀', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnVolver.on('pointerdown', () => this.volverAPortada());

    this.panelConfig = new PanelConfiguracion(this);
    this.btnConfig = this.add
      .rectangle(0, 0, 30, 28, 0x1e293b, 0.96)
      .setStrokeStyle(1, 0x64748b, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.txtConfig = this.add
      .text(0, 0, '⚙', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnConfig.on('pointerdown', () => this.panelConfig.alternar());
  }

  private crearPestanas(): void {
    this.tabBuenosBtn = this.add
      .rectangle(0, 0, 162, 28, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0x38bdf8, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.tabBuenosTxt = this.add
      .text(0, 0, `LOS BUENOS (${this.fichasBuenos.length})`, {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.tabBuenosBtn.on('pointerdown', () => this.cambiarBando('buenos'));

    this.tabMalosBtn = this.add
      .rectangle(0, 0, 162, 28, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0x475569, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.tabMalosTxt = this.add
      .text(0, 0, `LOS MALOS (${this.fichasMalos.length})`, {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.tabMalosBtn.on('pointerdown', () => this.cambiarBando('malos'));
  }

  private crearTarjetaFicha(): void {
    this.marcoTarjeta = this.add.graphics().setDepth(10);

    // Bocadillo en directo que va rotando frases mientras el personaje está en pantalla
    this.bocadilloBg = this.add.graphics().setDepth(16);
    this.bocadilloTxt = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#0f172a',
        align: 'center',
        wordWrap: { width: 276 },
      })
      .setOrigin(0.5)
      .setDepth(17);

    this.haloRetrato = this.add.ellipse(0, 0, 108, 22, 0x020617, 0.55).setDepth(12);

    this.zonaRetrato = this.add
      .rectangle(0, 0, 168, 124, 0x000000, 0)
      .setDepth(18)
      .setInteractive({ useHandCursor: true });

    this.zonaRetrato.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto()) return;
      this.mostrarSiguienteFrase(true);
    });

    // Flechas laterales (directas en escena, sin Container)
    this.btnAnterior = this.add
      .rectangle(0, 0, 32, 38, 0x1e293b, 0.94)
      .setStrokeStyle(2, 0x64748b, 1)
      .setDepth(18)
      .setInteractive({ useHandCursor: true });
    this.txtAnterior = this.add
      .text(0, 0, '◀', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(19);
    this.btnAnterior.on('pointerdown', () => this.moverSeleccion(-1));

    this.btnSiguiente = this.add
      .rectangle(0, 0, 32, 38, 0x1e293b, 0.94)
      .setStrokeStyle(2, 0x64748b, 1)
      .setDepth(18)
      .setInteractive({ useHandCursor: true });
    this.txtSiguiente = this.add
      .text(0, 0, '▶', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(19);
    this.btnSiguiente.on('pointerdown', () => this.moverSeleccion(1));

    // Nombre, rol y contador
    this.textoNombre = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#020617',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.textoRol = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.textoContador = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(1, 0.5)
      .setDepth(15);

    // Caja de descripción
    this.cajaDesc = this.add.graphics().setDepth(12);
    this.textoDesc = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9.5px',
        color: '#e2e8f0',
        align: 'center',
        wordWrap: { width: 300 },
        lineSpacing: 3,
      })
      .setOrigin(0.5)
      .setDepth(15);

    // Caja de Ficha Técnica
    this.cajaFicha = this.add.graphics().setDepth(12);
    this.tituloFicha = this.add
      .text(0, 0, 'FICHA TÉCNICA', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.barrasGraficos = this.add.graphics().setDepth(14);
    this.barrasEtiq = [];
    this.barrasVal = [];
    for (let i = 0; i < 3; i++) {
      this.barrasEtiq.push(
        this.add
          .text(0, 0, '', {
            fontFamily: 'monospace',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#cbd5e1',
          })
          .setOrigin(0, 0.5)
          .setDepth(15)
      );
      this.barrasVal.push(
        this.add
          .text(0, 0, '', {
            fontFamily: 'monospace',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#f8fafc',
          })
          .setOrigin(1, 0.5)
          .setDepth(15)
      );
    }

    this.textoDetalle1 = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#7dd3fc',
        align: 'center',
        wordWrap: { width: 296 },
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.textoDetalle2 = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#fde68a',
        align: 'center',
        wordWrap: { width: 296 },
      })
      .setOrigin(0.5)
      .setDepth(15);
  }

  private reconstruirParrilla(): void {
    for (const c of this.celdas) {
      c.marco.destroy();
      c.zona.destroy();
      c.imagen?.destroy();
      c.etiqueta.destroy();
    }
    this.celdas = [];

    const lista = this.obtenerListaActiva();
    lista.forEach((ficha, indice) => {
      const marco = this.add.graphics().setDepth(11);
      const zona = this.add
        .rectangle(0, 0, 50, 44, 0x000000, 0)
        .setDepth(16)
        .setInteractive({ useHandCursor: true });

      let imagen: Phaser.GameObjects.Image | undefined;
      if (this.textures.exists(ficha.textura)) {
        imagen = this.add.image(0, 0, ficha.textura).setOrigin(0.5, 0.5).setDepth(13);
        const escala = Math.min(34 / imagen.width, 28 / imagen.height);
        imagen.setScale(escala);
      }

      const nombreCorto =
        ficha.nombre.length > 8 ? `${ficha.nombre.slice(0, 7)}.` : ficha.nombre;
      const etiqueta = this.add
        .text(0, 0, nombreCorto, {
          fontFamily: 'monospace',
          fontSize: '8px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
        .setDepth(14);

      zona.on('pointerdown', () => {
        if (this.panelConfig.estaAbierto()) return;
        this.mostrarFicha(indice, true);
      });

      this.celdas.push({
        ficha,
        indice,
        marco,
        zona,
        imagen,
        etiqueta,
        cx: 0,
        cy: 0,
        w: 50,
        h: 44,
      });
    });

    this.posicionarParrilla(this.scale.width, this.scale.height);
  }

  private cambiarBando(nuevo: 'buenos' | 'malos'): void {
    if (this.panelConfig.estaAbierto()) return;
    if (this.bandoActivo === nuevo) return;
    this.bandoActivo = nuevo;
    this.indiceActivo = 0;
    sonido.tic();
    this.reconstruirParrilla();
    this.actualizarDisposicion(this.scale.width, this.scale.height);
    this.mostrarFicha(0, false);
  }

  private actualizarEstiloPestanas(): void {
    const esBuenos = this.bandoActivo === 'buenos';
    this.tabBuenosBtn
      .setFillStyle(esBuenos ? 0x0369a1 : 0x0f172a, 0.96)
      .setStrokeStyle(2, esBuenos ? 0x7dd3fc : 0x334155, 1);
    this.tabBuenosTxt.setColor(esBuenos ? '#ffffff' : '#94a3b8');

    this.tabMalosBtn
      .setFillStyle(!esBuenos ? 0x991b1b : 0x0f172a, 0.96)
      .setStrokeStyle(2, !esBuenos ? 0xfca5a5 : 0x334155, 1);
    this.tabMalosTxt.setColor(!esBuenos ? '#ffffff' : '#94a3b8');
  }

  private moverSeleccion(delta: number): void {
    if (this.panelConfig.estaAbierto()) return;
    const lista = this.obtenerListaActiva();
    const siguiente = (this.indiceActivo + delta + lista.length) % lista.length;
    this.mostrarFicha(siguiente, true);
  }

  private mostrarFicha(indice: number, reproducirSfx: boolean): void {
    const lista = this.obtenerListaActiva();
    this.indiceActivo = Phaser.Math.Clamp(indice, 0, lista.length - 1);
    const ficha = lista[this.indiceActivo];

    if (reproducirSfx) sonido.tic();

    this.indiceFrase = 0;
    this.tiempoFraseMs = 0;

    // Retrato grande animado
    this.retrato?.destroy();
    this.retrato = undefined;
    if (this.textures.exists(ficha.textura)) {
      this.retrato = this.add
        .image(Math.round(this.scale.width / 2), this.retratoBaseY, ficha.textura)
        .setOrigin(0.5, 1)
        .setDepth(14);
      const escala = Math.min(
        168 / this.retrato.width,
        this.altoRetratoActual / this.retrato.height
      );
      this.retrato.setScale(escala * 0.82);
      this.tweens.add({
        targets: this.retrato,
        scale: escala,
        duration: 180,
        ease: 'Back.Out',
      });
    }

    const colorNum = Phaser.Display.Color.HexStringToColor(ficha.colorHex).color;
    this.haloRetrato.setFillStyle(colorNum, 0.28);

    this.textoNombre.setText(ficha.nombre.toUpperCase()).setColor('#ffffff');
    this.textoRol.setText(ficha.rol).setColor(ficha.colorHex);
    this.textoContador.setText(`${this.indiceActivo + 1}/${lista.length}`);
    this.textoDesc.setText(ficha.descripcion);
    this.textoDetalle1.setText(ficha.detalle1);
    this.textoDetalle2.setText(ficha.detalle2);

    this.dibujarBarrasFicha(ficha);
    this.dibujarBocadilloActual(false);
    this.redibujarParrillaActiva();
  }

  private mostrarSiguienteFrase(conSfx: boolean): void {
    const ficha = this.obtenerListaActiva()[this.indiceActivo];
    if (!ficha || ficha.frases.length === 0) return;
    this.indiceFrase = (this.indiceFrase + 1) % ficha.frases.length;
    this.tiempoFraseMs = 0;
    if (conSfx) sonido.tic();
    this.dibujarBocadilloActual(true);
  }

  private dibujarBocadilloActual(animar: boolean): void {
    const ficha = this.obtenerListaActiva()[this.indiceActivo];
    if (!ficha) return;
    const frase = ficha.frases[this.indiceFrase % ficha.frases.length] ?? '';
    const cx = Math.round(this.scale.width / 2);

    this.bocadilloTxt.setText(`«${frase}»`).setPosition(cx, this.yBocadilloCentro);

    const w = Math.min(294, Math.max(130, Math.ceil(this.bocadilloTxt.width) + 20));
    const h = Math.max(24, Math.ceil(this.bocadilloTxt.height) + 10);
    const x = Math.round(cx - w / 2);
    const y = Math.round(this.yBocadilloCentro - h / 2);

    const colorBorde = ficha.bando === 'buenos' ? 0x38bdf8 : 0xef4444;
    const colorFondo = ficha.bando === 'buenos' ? 0xfef9c3 : 0xfee2e2;

    this.bocadilloBg.clear();
    this.bocadilloBg.fillStyle(0x020617, 0.65);
    this.bocadilloBg.fillRect(x + 2, y + 2, w, h);
    this.bocadilloBg.fillStyle(colorBorde, 1);
    this.bocadilloBg.fillRect(x, y, w, h);
    this.bocadilloBg.fillStyle(colorFondo, 1);
    this.bocadilloBg.fillRect(x + 2, y + 2, w - 4, h - 4);
    // Rabito del bocadillo apuntando hacia el personaje
    this.bocadilloBg.fillStyle(colorBorde, 1);
    this.bocadilloBg.fillTriangle(cx - 6, y + h, cx + 6, y + h, cx, y + h + 6);
    this.bocadilloBg.fillStyle(colorFondo, 1);
    this.bocadilloBg.fillTriangle(cx - 4, y + h - 1, cx + 4, y + h - 1, cx, y + h + 4);

    if (animar) {
      this.bocadilloTxt.setAlpha(0.25);
      this.tweens.killTweensOf(this.bocadilloTxt);
      this.tweens.add({ targets: this.bocadilloTxt, alpha: 1, duration: 220 });
    }
  }

  private dibujarBarrasFicha(ficha: FichaCatalogo): void {
    this.barrasGraficos.clear();
    const xBar = this.xFichaIzq + 64;
    const wBar = Math.max(100, this.wFicha - 118);

    ficha.barras.forEach((b, i) => {
      const yFila = this.yFichaTop + 26 + i * 18;
      this.barrasEtiq[i].setText(b.etiqueta).setPosition(this.xFichaIzq + 10, yFila);
      this.barrasVal[i].setText(b.valorTexto).setPosition(this.xFichaIzq + this.wFicha - 10, yFila);

      // Fondo barra pixelart
      this.barrasGraficos.fillStyle(0x020617, 1);
      this.barrasGraficos.fillRect(xBar - 1, yFila - 5, wBar + 2, 10);
      this.barrasGraficos.fillStyle(0x1e293b, 1);
      this.barrasGraficos.fillRect(xBar, yFila - 4, wBar, 8);
      const anchoRelleno = Math.max(4, Math.round(wBar * b.ratio));
      this.barrasGraficos.fillStyle(b.color, 1);
      this.barrasGraficos.fillRect(xBar, yFila - 4, anchoRelleno, 8);
      this.barrasGraficos.fillStyle(0xffffff, 0.28);
      this.barrasGraficos.fillRect(xBar, yFila - 4, anchoRelleno, 2);
    });
  }

  private dibujarPanelPixel(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    relleno: number,
    borde: number
  ): void {
    g.clear();
    g.fillStyle(0x020617, 0.72);
    g.fillRect(x + 2, y + 2, w, h);
    g.fillStyle(borde, 1);
    g.fillRect(x, y, w, h);
    g.fillStyle(relleno, 0.94);
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
  }

  private actualizarDisposicion(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const cx = Math.round(ancho / 2);

    if (this.fondoOficina) {
      const escFondo = Math.max(ancho / this.fondoOficina.width, alto / this.fondoOficina.height);
      this.fondoOficina.setPosition(cx, Math.round(alto / 2)).setScale(escFondo);
    }
    this.veloFondo.setSize(ancho, alto);

    const yTop = margenes.arriba + 8;
    const yBottom = alto - margenes.abajo - 8;

    // Cabecera
    const hCab = 38;
    this.dibujarPanelPixel(this.marcoCabecera, 10, yTop, ancho - 20, hCab, 0x0f172a, 0x38bdf8);
    this.textoTitulo.setPosition(cx, yTop + hCab / 2);
    this.btnVolver.setPosition(28, yTop + hCab / 2);
    this.txtVolver.setPosition(28, yTop + hCab / 2);
    this.btnConfig.setPosition(ancho - 28, yTop + hCab / 2);
    this.txtConfig.setPosition(ancho - 28, yTop + hCab / 2);
    this.panelConfig.actualizarDisposicion(ancho, alto);

    // Pestañas
    const yTabs = yTop + hCab + 20;
    const wTab = Math.round((ancho - 28) / 2);
    this.tabBuenosBtn.setPosition(10 + wTab / 2, yTabs).setSize(wTab, 28);
    this.tabBuenosTxt.setPosition(10 + wTab / 2, yTabs);
    this.tabMalosBtn.setPosition(ancho - 10 - wTab / 2, yTabs).setSize(wTab, 28);
    this.tabMalosTxt.setPosition(ancho - 10 - wTab / 2, yTabs);
    this.actualizarEstiloPestanas();

    // Parrilla inferior (2 filas x 6 columnas)
    const hParrilla = 94;
    const yParrillaTop = yBottom - hParrilla;

    // Tarjeta central entre pestañas y parrilla
    const yTarjeta = yTabs + 20;
    const hTarjeta = Math.max(330, yParrillaTop - yTarjeta - 8);
    const bordeTarjeta = this.bandoActivo === 'buenos' ? 0x38bdf8 : 0xef4444;
    this.dibujarPanelPixel(this.marcoTarjeta, 10, yTarjeta, ancho - 20, hTarjeta, 0x0f172a, bordeTarjeta);

    // Bloques internos de abajo arriba para aprovechar bien pantallas altas y pequeñas
    const hFicha = 114;
    const hDesc = 50;
    this.wFicha = ancho - 36;
    this.xFichaIzq = 18;
    this.yFichaTop = yTarjeta + hTarjeta - hFicha - 8;

    this.dibujarPanelPixel(
      this.cajaFicha,
      this.xFichaIzq,
      this.yFichaTop,
      this.wFicha,
      hFicha,
      0x1e293b,
      0x475569
    );
    this.tituloFicha.setPosition(cx, this.yFichaTop + 10);
    this.textoDetalle1.setPosition(cx, this.yFichaTop + 82);
    this.textoDetalle2.setPosition(cx, this.yFichaTop + 100);

    const yDescTop = this.yFichaTop - hDesc - 6;
    this.dibujarPanelPixel(this.cajaDesc, this.xFichaIzq, yDescTop, this.wFicha, hDesc, 0x111c33, 0x334155);
    this.textoDesc.setPosition(cx, yDescTop + hDesc / 2);

    const yRol = yDescTop - 10;
    const yNombre = yRol - 18;
    this.textoRol.setPosition(cx, yRol);
    this.textoNombre.setPosition(cx, yNombre);
    this.textoContador.setPosition(ancho - 20, yTarjeta + 12);

    // Escenario superior de la tarjeta: retrato grande y bocadillo pegado justo sobre la cabeza
    const yBaseZonaRetrato = yNombre - 16;
    const espacioTotalSuperior = Math.max(118, yBaseZonaRetrato - (yTarjeta + 12));
    this.altoRetratoActual = Math.min(178, Math.max(80, espacioTotalSuperior - 46));
    this.retratoBaseY = yBaseZonaRetrato;
    this.yBocadilloCentro = Math.max(
      yTarjeta + 28,
      Math.round(this.retratoBaseY - this.altoRetratoActual - 24)
    );

    this.haloRetrato.setPosition(cx, this.retratoBaseY - 4);
    this.zonaRetrato.setPosition(cx, this.retratoBaseY - this.altoRetratoActual / 2);

    const yFlechas = Math.round(this.retratoBaseY - this.altoRetratoActual / 2);
    this.btnAnterior.setPosition(34, yFlechas);
    this.txtAnterior.setPosition(34, yFlechas);
    this.btnSiguiente.setPosition(ancho - 34, yFlechas);
    this.txtSiguiente.setPosition(ancho - 34, yFlechas);

    const fichaActual = this.obtenerListaActiva()[this.indiceActivo];
    if (fichaActual) {
      if (this.retrato) {
        const esc = Math.min(168 / this.retrato.width, this.altoRetratoActual / this.retrato.height);
        this.retrato.setPosition(cx, this.retratoBaseY).setScale(esc);
      }
      this.dibujarBarrasFicha(fichaActual);
      this.dibujarBocadilloActual(false);
    }

    this.posicionarParrilla(ancho, alto);
  }

  private posicionarParrilla(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const yBottom = alto - margenes.abajo - 8;
    const cols = 6;
    const gap = 4;
    const wCelda = Math.floor((ancho - 20 - gap * (cols - 1)) / cols);
    const hCelda = 44;
    const yInicio = yBottom - (hCelda * 2 + gap);

    this.celdas.forEach((c, idx) => {
      const fila = Math.floor(idx / cols);
      const col = idx % cols;
      const x = 10 + col * (wCelda + gap);
      const y = yInicio + fila * (hCelda + gap);
      c.cx = Math.round(x + wCelda / 2);
      c.cy = Math.round(y + hCelda / 2);
      c.w = wCelda;
      c.h = hCelda;

      c.zona.setPosition(c.cx, c.cy).setSize(wCelda, hCelda);
      c.imagen?.setPosition(c.cx, c.cy - 5);
      c.etiqueta.setPosition(c.cx, c.cy + 14);
    });

    this.redibujarParrillaActiva();
  }

  private redibujarParrillaActiva(): void {
    for (const c of this.celdas) {
      const sel = c.indice === this.indiceActivo;
      const borde = sel
        ? Phaser.Display.Color.HexStringToColor(c.ficha.colorHex).color
        : 0x334155;
      const fondo = sel ? 0x1e293b : 0x0f172a;
      this.dibujarPanelPixel(
        c.marco,
        Math.round(c.cx - c.w / 2),
        Math.round(c.cy - c.h / 2),
        c.w,
        c.h,
        fondo,
        borde
      );
      c.etiqueta.setColor(sel ? '#fde047' : '#94a3b8');
    }
  }

  private configurarTeclado(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown-LEFT', this.alIzquierda, this);
    kb.on('keydown-A', this.alIzquierda, this);
    kb.on('keydown-RIGHT', this.alDerecha, this);
    kb.on('keydown-D', this.alDerecha, this);
    kb.on('keydown-TAB', this.alTab, this);
    kb.on('keydown-ESC', this.alEsc, this);
  }

  private alIzquierda(): void {
    this.moverSeleccion(-1);
  }

  private alDerecha(): void {
    this.moverSeleccion(1);
  }

  private alTab(ev: KeyboardEvent): void {
    ev.preventDefault();
    this.cambiarBando(this.bandoActivo === 'buenos' ? 'malos' : 'buenos');
  }

  private alEsc(): void {
    if (this.panelConfig.estaAbierto()) return;
    this.volverAPortada();
  }

  private volverAPortada(): void {
    this.scene.start('EscenaInicio');
  }

  public update(_tiempo: number, delta: number): void {
    const deltaSeguro = Math.min(delta, 50);
    this.faseAnim += (deltaSeguro / 1000) * 3.6;

    if (this.retrato) {
      this.retrato.y = this.retratoBaseY + Math.sin(this.faseAnim) * 2.5;
    }

    // Rotar automáticamente las frases del personaje mientras está en pantalla cada 3,4 s
    if (!this.panelConfig.estaAbierto()) {
      this.tiempoFraseMs += deltaSeguro;
      if (this.tiempoFraseMs >= 3400) {
        this.mostrarSiguienteFrase(false);
      }
    }
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicion(gameSize.width, gameSize.height);
  }

  private alCerrarEscena(): void {
    this.panelConfig.destruir();
    this.scale.off('resize', this.alRedimensionar, this);
    const kb = this.input.keyboard;
    if (kb) {
      kb.off('keydown-LEFT', this.alIzquierda, this);
      kb.off('keydown-A', this.alIzquierda, this);
      kb.off('keydown-RIGHT', this.alDerecha, this);
      kb.off('keydown-D', this.alDerecha, this);
      kb.off('keydown-TAB', this.alTab, this);
      kb.off('keydown-ESC', this.alEsc, this);
    }
  }
}

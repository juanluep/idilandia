import Phaser from 'phaser';
import datosOficinaRaw from '../data/oficina.json';
import datosPersonajesRaw from '../data/personajes.json';
import type { DatosOficina, DatosPersonaje } from '../tipos';
import { PanelConfiguracion } from '../utils/panelConfiguracion';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { cargarProgreso, formatearTiempo, type PartidaPersonal } from '../utils/progreso';
import { obtenerRankingGlobal, type RegistroRanking } from '../utils/ranking';
import { sonido } from '../utils/sonido';

const oficina = datosOficinaRaw as DatosOficina;
const personajes = datosPersonajesRaw as DatosPersonaje[];
const mapaPersonajes = new Map(personajes.map((p) => [p.id, p]));

/**
 * Pantalla de Ranking:
 * - Arriba: Top 5 Global compartido por todos los jugadores (iniciales, personaje, tiempo e incidencias).
 * - Abajo: «Tus mejores datos» (récords personales y tus mejores partidas guardadas en este dispositivo).
 */
export class EscenaRanking extends Phaser.Scene {
  private fondoOficina?: Phaser.GameObjects.Image;
  private veloFondo!: Phaser.GameObjects.Rectangle;
  private marcoCabecera!: Phaser.GameObjects.Graphics;
  private textoTitulo!: Phaser.GameObjects.Text;
  private btnVolver!: Phaser.GameObjects.Rectangle;
  private txtVolver!: Phaser.GameObjects.Text;
  private btnRefrescar!: Phaser.GameObjects.Rectangle;
  private txtRefrescar!: Phaser.GameObjects.Text;
  private btnConfig!: Phaser.GameObjects.Rectangle;
  private txtConfig!: Phaser.GameObjects.Text;
  private panelConfig!: PanelConfiguracion;

  // Bloque Top 5 Global
  private marcoGlobal!: Phaser.GameObjects.Graphics;
  private tituloGlobal!: Phaser.GameObjects.Text;
  private colsCabeceraGlobal: Phaser.GameObjects.Text[] = [];
  private estadoGlobal!: Phaser.GameObjects.Text;
  private objetosFilasGlobal: Phaser.GameObjects.GameObject[] = [];

  // Bloque Tus mejores datos
  private marcoPersonal!: Phaser.GameObjects.Graphics;
  private tituloPersonal!: Phaser.GameObjects.Text;
  private resumenPersonal!: Phaser.GameObjects.Text;
  private colsCabeceraPersonal: Phaser.GameObjects.Text[] = [];
  private objetosFilasPersonal: Phaser.GameObjects.GameObject[] = [];

  // Botón inferior
  private btnJugar!: Phaser.GameObjects.Rectangle;
  private txtJugar!: Phaser.GameObjects.Text;

  // Datos actuales para redibujar al redimensionar
  private top5Global: RegistroRanking[] = [];
  private totalGlobal = 0;
  private cargandoGlobal = true;
  private desdeCache = false;
  private inicialesDestacadas?: string;

  // Coordenadas calculadas por layout
  private yGlobalTop = 64;
  private yPersonalTop = 340;

  constructor() {
    super('EscenaRanking');
  }

  public init(datos?: { inicialesDestacadas?: string }): void {
    this.inicialesDestacadas = datos?.inicialesDestacadas;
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
  }

  public create(): void {
    this.objetosFilasGlobal = [];
    this.objetosFilasPersonal = [];
    this.cargandoGlobal = true;

    this.crearFondoYCabecera();
    this.crearBloques();

    this.input.keyboard?.on('keydown-ESC', this.alPulsarEsc, this);
    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    this.actualizarDisposicion(this.scale.width, this.scale.height);
    void this.cargarRanking(false);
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
      .text(0, 0, '🏆 RANKING I+D+i', {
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

    this.btnRefrescar = this.add
      .rectangle(0, 0, 28, 28, 0x1e293b, 0.96)
      .setStrokeStyle(1, 0x38bdf8, 0.9)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.txtRefrescar = this.add
      .text(0, 0, '↻', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnRefrescar.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto()) return;
      sonido.tic();
      void this.cargarRanking(true);
    });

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

  private crearBloques(): void {
    // Bloque 1: TOP 5 GLOBAL
    this.marcoGlobal = this.add.graphics().setDepth(10);
    this.tituloGlobal = this.add
      .text(0, 0, 'TOP 5 GLOBAL · TODOS LOS JUGADORES', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setDepth(12);

    const estiloCol: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '8.5px',
      fontStyle: 'bold',
      color: '#94a3b8',
    };

    this.colsCabeceraGlobal = [
      this.add.text(0, 0, '#', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'INI', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'PERSONAJE', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'TIEMPO', estiloCol).setOrigin(1, 0.5).setDepth(12),
      this.add.text(0, 0, 'INC.', estiloCol).setOrigin(1, 0.5).setDepth(12),
    ];

    this.estadoGlobal = this.add
      .text(0, 0, 'Cargando clasificación global...', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(12);

    // Bloque 2: TUS MEJORES DATOS
    this.marcoPersonal = this.add.graphics().setDepth(10);
    this.tituloPersonal = this.add
      .text(0, 0, '★ TUS MEJORES DATOS (ESTE DISPOSITIVO)', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#4ade80',
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.resumenPersonal = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.colsCabeceraPersonal = [
      this.add.text(0, 0, '#', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'INI', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'PERSONAJE', estiloCol).setOrigin(0, 0.5).setDepth(12),
      this.add.text(0, 0, 'TIEMPO', estiloCol).setOrigin(1, 0.5).setDepth(12),
      this.add.text(0, 0, 'INC.', estiloCol).setOrigin(1, 0.5).setDepth(12),
    ];

    // Botón inferior
    this.btnJugar = this.add
      .rectangle(0, 0, 224, 38, 0x16a34a, 1)
      .setStrokeStyle(2, 0x86efac, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.txtJugar = this.add
      .text(0, 0, '¡ENTRAR A JUGAR!', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnJugar.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto()) return;
      const progreso = cargarProgreso();
      this.scene.start('EscenaSeleccion', { personajeId: progreso.ultimoPersonajeId });
    });
  }

  private async cargarRanking(forzar: boolean): Promise<void> {
    this.cargandoGlobal = true;
    if (forzar && this.estadoGlobal.active) {
      this.estadoGlobal.setText('Actualizando...').setColor('#7dd3fc');
    }
    const res = await obtenerRankingGlobal();
    if (!this.scene.isActive('EscenaRanking')) return;

    this.top5Global = res.top5;
    this.totalGlobal = res.totalPartidas;
    this.desdeCache = Boolean(res.desdeCache);
    this.cargandoGlobal = false;

    this.redibujarFilasGlobal();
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

  private obtenerColumnasTabla(ancho: number): {
    xPos: number;
    xIni: number;
    xIcono: number;
    xNombre: number;
    xTiempo: number;
    xInc: number;
  } {
    return {
      xPos: 26,
      xIni: 56,
      xIcono: 102,
      xNombre: 118,
      xTiempo: ancho - 74,
      xInc: ancho - 24,
    };
  }

  private posicionarCabeceraColumnas(
    columnas: Phaser.GameObjects.Text[],
    ancho: number,
    y: number
  ): void {
    const c = this.obtenerColumnasTabla(ancho);
    columnas[0]?.setPosition(c.xPos, y);
    columnas[1]?.setPosition(c.xIni, y);
    columnas[2]?.setPosition(c.xIcono - 6, y);
    columnas[3]?.setPosition(c.xTiempo, y);
    columnas[4]?.setPosition(c.xInc, y);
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
    const yBottom = alto - margenes.abajo - 10;

    // Cabecera
    const hCab = 38;
    this.dibujarPanelPixel(this.marcoCabecera, 10, yTop, ancho - 20, hCab, 0x0f172a, 0xfde047);
    this.textoTitulo.setPosition(cx - 8, yTop + hCab / 2);
    this.btnVolver.setPosition(28, yTop + hCab / 2);
    this.txtVolver.setPosition(28, yTop + hCab / 2);
    this.btnRefrescar.setPosition(ancho - 62, yTop + hCab / 2);
    this.txtRefrescar.setPosition(ancho - 62, yTop + hCab / 2);
    this.btnConfig.setPosition(ancho - 28, yTop + hCab / 2);
    this.txtConfig.setPosition(ancho - 28, yTop + hCab / 2);
    this.panelConfig.actualizarDisposicion(ancho, alto);

    // Botón inferior
    const yBtn = yBottom - 20;
    this.btnJugar.setPosition(cx, yBtn);
    this.txtJugar.setPosition(cx, yBtn);

    // Bloques centrales: Top 5 Global + Tus mejores datos
    const yInicioContenido = yTop + hCab + 10;
    const yFinContenido = yBtn - 28;
    const altoDisponible = Math.max(440, yFinContenido - yInicioContenido);

    const hGlobal = Math.min(256, Math.max(226, Math.round(altoDisponible * 0.52)));
    const hPersonal = Math.max(198, yFinContenido - (yInicioContenido + hGlobal + 10));

    this.yGlobalTop = yInicioContenido;
    this.dibujarPanelPixel(
      this.marcoGlobal,
      10,
      this.yGlobalTop,
      ancho - 20,
      hGlobal,
      0x0f172a,
      0xf59e0b
    );
    this.tituloGlobal.setPosition(cx, this.yGlobalTop + 16);
    this.posicionarCabeceraColumnas(this.colsCabeceraGlobal, ancho, this.yGlobalTop + 34);
    this.estadoGlobal.setPosition(cx, this.yGlobalTop + hGlobal - 14);

    this.yPersonalTop = this.yGlobalTop + hGlobal + 10;
    this.dibujarPanelPixel(
      this.marcoPersonal,
      10,
      this.yPersonalTop,
      ancho - 20,
      hPersonal,
      0x0f172a,
      0x22c55e
    );
    this.tituloPersonal.setPosition(cx, this.yPersonalTop + 16);
    this.resumenPersonal.setPosition(cx, this.yPersonalTop + 44);
    this.posicionarCabeceraColumnas(this.colsCabeceraPersonal, ancho, this.yPersonalTop + 72);

    this.redibujarFilasGlobal();
    this.redibujarFilasPersonal();
  }

  private redibujarFilasGlobal(): void {
    for (const o of this.objetosFilasGlobal) o.destroy();
    this.objetosFilasGlobal = [];

    const ancho = this.scale.width;
    const cx = Math.round(ancho / 2);

    if (this.cargandoGlobal) {
      this.estadoGlobal.setText('Cargando clasificación global...').setColor('#7dd3fc');
      return;
    }

    if (this.top5Global.length === 0) {
      const vacio = this.add
        .text(cx, this.yGlobalTop + 114, 'Todavía no hay marcas registradas.\n¡Sé el primero en entrar al Top 5!', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#cbd5e1',
          align: 'center',
          lineSpacing: 5,
        })
        .setOrigin(0.5)
        .setDepth(13);
      this.objetosFilasGlobal.push(vacio);
      this.estadoGlobal
        .setText(this.desdeCache ? 'Modo sin conexión (caché local)' : '0 partidas en el ranking global')
        .setColor(this.desdeCache ? '#fb923c' : '#64748b');
      return;
    }

    const coloresMedalla = ['#fde047', '#e2e8f0', '#fb923c', '#7dd3fc', '#94a3b8'];
    const cols = this.obtenerColumnasTabla(ancho);

    this.top5Global.slice(0, 5).forEach((reg, idx) => {
      const yFila = this.yGlobalTop + 60 + idx * 32;
      const destacado =
        Boolean(this.inicialesDestacadas) && reg.iniciales === this.inicialesDestacadas;

      const fondoFila = this.add
        .rectangle(cx, yFila, ancho - 36, 28, destacado ? 0x1e3a5f : 0x1e293b, 0.92)
        .setStrokeStyle(1, destacado ? 0x38bdf8 : idx === 0 ? 0xf59e0b : 0x334155, 1)
        .setDepth(12);

      const medalla = `${idx + 1}º`;
      const txtPos = this.add
        .text(cols.xPos, yFila, medalla, {
          fontFamily: 'monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: coloresMedalla[idx] ?? '#94a3b8',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const txtIni = this.add
        .text(cols.xIni, yFila, reg.iniciales, {
          fontFamily: 'monospace',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const p = mapaPersonajes.get(reg.personajeId);
      const claveTex = `sprite_${reg.personajeId}`;
      if (this.textures.exists(claveTex)) {
        const mini = this.add.image(cols.xIcono, yFila, claveTex).setOrigin(0.5).setDepth(13);
        mini.setScale(22 / mini.height);
        this.objetosFilasGlobal.push(mini);
      }

      const nombreComp = (p?.nombre ?? reg.personajeId).slice(0, 8);
      const txtComp = this.add
        .text(cols.xNombre, yFila, nombreComp, {
          fontFamily: 'monospace',
          fontSize: '9.5px',
          color: '#e2e8f0',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const tiempoTxt = `${reg.victoria ? '★' : ''}${formatearTiempo(reg.tiempoS)}`;
      const txtTiempo = this.add
        .text(cols.xTiempo, yFila, tiempoTxt, {
          fontFamily: 'monospace',
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: reg.victoria ? '#4ade80' : '#7dd3fc',
        })
        .setOrigin(1, 0.5)
        .setDepth(13);

      const txtInc = this.add
        .text(cols.xInc, yFila, `${reg.incidencias}`, {
          fontFamily: 'monospace',
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#fca5a5',
        })
        .setOrigin(1, 0.5)
        .setDepth(13);

      this.objetosFilasGlobal.push(fondoFila, txtPos, txtIni, txtComp, txtTiempo, txtInc);
    });

    this.estadoGlobal
      .setText(
        this.desdeCache
          ? 'Mostrando última clasificación en caché (sin conexión)'
          : `★ = Victoria sobre Balero · ${this.totalGlobal} partidas registradas`
      )
      .setColor(this.desdeCache ? '#fb923c' : '#94a3b8');
  }

  private redibujarFilasPersonal(): void {
    for (const o of this.objetosFilasPersonal) o.destroy();
    this.objetosFilasPersonal = [];

    const ancho = this.scale.width;
    const cx = Math.round(ancho / 2);
    const progreso = cargarProgreso();

    this.resumenPersonal.setText(
      `Mejor tiempo: ${formatearTiempo(progreso.mejorTiempoS)} · Más incidencias: ${progreso.mejoresBajas}\nVictorias: ${progreso.victorias} · Partidas: ${progreso.partidasJugadas} · Iniciales: ${progreso.ultimasIniciales}`
    );

    const lista: PartidaPersonal[] = progreso.mejoresPartidas.slice(0, 4);
    if (lista.length === 0) {
      const vacio = this.add
        .text(
          cx,
          this.yPersonalTop + 114,
          'Guarda tus iniciales al acabar una partida\npara ver aquí tus mejores marcas.',
          {
            fontFamily: 'monospace',
            fontSize: '9.5px',
            color: '#94a3b8',
            align: 'center',
            lineSpacing: 4,
          }
        )
        .setOrigin(0.5)
        .setDepth(13);
      this.objetosFilasPersonal.push(vacio);
      return;
    }

    const cols = this.obtenerColumnasTabla(ancho);

    lista.forEach((item, idx) => {
      const yFila = this.yPersonalTop + 96 + idx * 27;
      const fondo = this.add
        .rectangle(cx, yFila, ancho - 36, 24, 0x1e293b, 0.88)
        .setStrokeStyle(1, 0x334155, 1)
        .setDepth(12);

      const p = mapaPersonajes.get(item.personajeId);
      const nom = (p?.nombre ?? item.personajeId).slice(0, 8);

      const txtPos = this.add
        .text(cols.xPos, yFila, `${idx + 1}º`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: idx === 0 ? '#4ade80' : '#94a3b8',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const txtIni = this.add
        .text(cols.xIni, yFila, item.iniciales, {
          fontFamily: 'monospace',
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#fde047',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const claveTex = `sprite_${item.personajeId}`;
      if (this.textures.exists(claveTex)) {
        const mini = this.add.image(cols.xIcono, yFila, claveTex).setOrigin(0.5).setDepth(13);
        mini.setScale(19 / mini.height);
        this.objetosFilasPersonal.push(mini);
      }

      const txtComp = this.add
        .text(cols.xNombre, yFila, nom, {
          fontFamily: 'monospace',
          fontSize: '9.5px',
          color: '#e2e8f0',
        })
        .setOrigin(0, 0.5)
        .setDepth(13);

      const txtTiempo = this.add
        .text(cols.xTiempo, yFila, `${item.victoria ? '★' : ''}${formatearTiempo(item.tiempoS)}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: item.victoria ? '#4ade80' : '#7dd3fc',
        })
        .setOrigin(1, 0.5)
        .setDepth(13);

      const txtInc = this.add
        .text(cols.xInc, yFila, `${item.incidencias}`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#fca5a5',
        })
        .setOrigin(1, 0.5)
        .setDepth(13);

      this.objetosFilasPersonal.push(fondo, txtPos, txtIni, txtComp, txtTiempo, txtInc);
    });
  }

  private alPulsarEsc(): void {
    if (this.panelConfig.estaAbierto()) return;
    this.volverAPortada();
  }

  private volverAPortada(): void {
    this.scene.start('EscenaInicio');
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicion(gameSize.width, gameSize.height);
  }

  private alCerrarEscena(): void {
    this.panelConfig.destruir();
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.keyboard?.off('keydown-ESC', this.alPulsarEsc, this);
  }
}

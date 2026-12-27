import Phaser from 'phaser';
import { crearTexturaFachadaOficina } from '../utils/decoracionOficina';
import { PanelConfiguracion } from '../utils/panelConfiguracion';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { cargarProgreso, formatearTiempo } from '../utils/progreso';
import { abrirReproductorTrailer, estaReproductorTrailerAbierto } from '../utils/reproductorTrailer';

interface CopoNieve {
  obj: Phaser.GameObjects.Rectangle;
  vy: number;
  vx: number;
  fase: number;
}

/**
 * Pantalla de inicio (Fase 4):
 * - Fachada pixelart real de la oficina (paneles negros, blancos y grises, 3 ventanas y aires en el tejado).
 * - Nieve suave invernal, título animado, mejor marca local y botón de silencio.
 */
export class EscenaInicio extends Phaser.Scene {
  private cielo!: Phaser.GameObjects.Graphics;
  private fachada!: Phaser.GameObjects.Image;
  private copos: CopoNieve[] = [];

  private marcoTitulo!: Phaser.GameObjects.Graphics;
  private textoTitulo!: Phaser.GameObjects.Text;
  private textoSubtitulo!: Phaser.GameObjects.Text;
  private textoEtiqueta!: Phaser.GameObjects.Text;

  private marcoRecord!: Phaser.GameObjects.Graphics;
  private textoRecord!: Phaser.GameObjects.Text;

  private btnJugarMarco!: Phaser.GameObjects.Graphics;
  private btnJugarZona!: Phaser.GameObjects.Rectangle;
  private btnJugarTexto!: Phaser.GameObjects.Text;

  private btnConfig!: Phaser.GameObjects.Rectangle;
  private txtConfig!: Phaser.GameObjects.Text;
  private panelConfig!: PanelConfiguracion;
  private btnVerIntro!: Phaser.GameObjects.Rectangle;
  private txtVerIntro!: Phaser.GameObjects.Text;
  private btnCatalogo!: Phaser.GameObjects.Rectangle;
  private txtCatalogo!: Phaser.GameObjects.Text;
  private btnRanking!: Phaser.GameObjects.Rectangle;
  private txtRanking!: Phaser.GameObjects.Text;
  private btnTrailer!: Phaser.GameObjects.Rectangle;
  private txtTrailer!: Phaser.GameObjects.Text;

  private textoPie!: Phaser.GameObjects.Text;
  private faseAnim = 0;

  constructor() {
    super('EscenaInicio');
  }

  public create(): void {
    crearTexturaFachadaOficina(this);

    this.cielo = this.add.graphics().setDepth(0);
    this.crearNieve();

    this.fachada = this.add.image(0, 0, 'fachada_oficina').setOrigin(0.5, 1).setDepth(5);

    // Cabecera de título
    this.marcoTitulo = this.add.graphics().setDepth(10);
    this.textoTitulo = this.add
      .text(0, 0, 'LA ACTUALIZACIÓN', {
        fontFamily: 'monospace',
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.textoSubtitulo = this.add
      .text(0, 0, 'SUPERVIVENCIA EN I+D+i', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.textoEtiqueta = this.add
      .text(0, 0, 'Edición Navidad · Departamento I+D+i', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5)
      .setDepth(11);

    // Botón ver vídeo de intro arriba izquierda
    this.btnVerIntro = this.add
      .rectangle(0, 0, 68, 28, 0x0f172a, 0.9)
      .setStrokeStyle(2, 0x38bdf8, 0.9)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.txtVerIntro = this.add
      .text(0, 0, '▶ INTRO', {
        fontFamily: 'monospace',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.btnVerIntro.on('pointerdown', () => {
      this.scene.start('EscenaIntro', { destino: 'EscenaInicio' });
    });

    // Botón Catálogo de personajes arriba
    this.btnCatalogo = this.add
      .rectangle(0, 0, 96, 28, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0xfde047, 0.95)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.txtCatalogo = this.add
      .text(0, 0, '📖 CATÁLOGO', {
        fontFamily: 'monospace',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.btnCatalogo.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto()) return;
      this.scene.start('EscenaCatalogo');
    });

    // Botón Ranking Top 5 Global arriba
    this.btnRanking = this.add
      .rectangle(0, 0, 96, 28, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0x4ade80, 0.95)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.txtRanking = this.add
      .text(0, 0, '🏆 RANKING', {
        fontFamily: 'monospace',
        fontSize: '9.5px',
        fontStyle: 'bold',
        color: '#86efac',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.btnRanking.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
      this.scene.start('EscenaRanking');
    });

    // Botón Tráiler oficial (MP4 de presentación y descarga para WhatsApp)
    this.btnTrailer = this.add
      .rectangle(0, 0, 168, 28, 0x7f1d1d, 0.94)
      .setStrokeStyle(2, 0xfde047, 0.95)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.txtTrailer = this.add
      .text(0, 0, '🎬 VER TRÁILER MP4', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fef08a',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.btnTrailer.on('pointerdown', () => {
      if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
      abrirReproductorTrailer();
    });

    // Botón configuración arriba derecha (música 8-bit, efectos e intro)
    this.panelConfig = new PanelConfiguracion(this);

    this.btnConfig = this.add
      .rectangle(0, 0, 32, 32, 0x0f172a, 0.9)
      .setStrokeStyle(2, 0x475569, 1)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.txtConfig = this.add
      .text(0, 0, '⚙', {
        fontFamily: 'monospace',
        fontSize: '15px',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(21);

    this.btnConfig.on('pointerdown', () => {
      this.panelConfig.alternar();
    });

    // Tarjeta de mejor marca local
    const progreso = cargarProgreso();
    this.marcoRecord = this.add.graphics().setDepth(12);
    const resumenRecord =
      progreso.partidasJugadas > 0
        ? `RÉCORD: ${formatearTiempo(progreso.mejorTiempoS)} · ${progreso.mejoresBajas} bajas · Victorias: ${progreso.victorias}`
        : 'Sobrevive 3:30 y derrota a La Gran Actualización';

    this.textoRecord = this.add
      .text(0, 0, resumenRecord, {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: progreso.victorias > 0 ? '#fde047' : '#e2e8f0',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(13);

    // Botón principal JUGAR
    this.btnJugarMarco = this.add.graphics().setDepth(14);
    this.btnJugarZona = this.add
      .rectangle(0, 0, 238, 48, 0x000000, 0)
      .setDepth(16)
      .setInteractive({ useHandCursor: true });

    this.btnJugarTexto = this.add
      .text(0, 0, '¡ENTRAR A LA OFICINA!', {
        fontFamily: 'monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#064e3b',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnJugarZona.on('pointerdown', () => this.irASeleccion());

    this.textoPie = this.add
      .text(0, 0, 'Un pulgar para moverte · Ataque automático', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setDepth(12);

    this.input.keyboard?.on('keydown-ENTER', this.irASeleccion, this);
    this.input.keyboard?.on('keydown-SPACE', this.irASeleccion, this);
    this.input.keyboard?.on('keydown-C', this.irACatalogo, this);
    this.input.keyboard?.on('keydown-R', this.irARanking, this);
    this.input.keyboard?.on('keydown-T', this.abrirTrailer, this);

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    this.actualizarDisposicion(this.scale.width, this.scale.height);
  }

  private crearNieve(): void {
    this.copos = [];
    for (let i = 0; i < 28; i++) {
      const tam = i % 3 === 0 ? 3 : 2;
      const obj = this.add
        .rectangle(
          Phaser.Math.Between(0, 360),
          Phaser.Math.Between(0, 820),
          tam,
          tam,
          0xf8fafc,
          Phaser.Math.FloatBetween(0.35, 0.85)
        )
        .setDepth(3);
      this.copos.push({
        obj,
        vy: Phaser.Math.FloatBetween(18, 44),
        vx: Phaser.Math.FloatBetween(-8, 8),
        fase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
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
    g.fillStyle(0xffffff, 0.2);
    g.fillRect(x + 2, y + 2, w - 4, 2);
  }

  private actualizarDisposicion(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const centroX = Math.round(ancho / 2);

    // Cielo invernal en franjas pixelart
    this.cielo.clear();
    const bandas = [0x070d1a, 0x0b1529, 0x10203b, 0x172b4d, 0x1e3a5f];
    const hBanda = Math.ceil(alto / bandas.length);
    bandas.forEach((col, i) => {
      this.cielo.fillStyle(col, 1);
      this.cielo.fillRect(0, i * hBanda, ancho, hBanda + 2);
    });

    const yTop = margenes.arriba + 14;
    const yBottom = alto - margenes.abajo - 16;

    // Barra superior: ▶ INTRO | 📖 CATÁLOGO | 🏆 RANKING | ⚙
    const xIzq = margenes.izquierda + 10;
    const xDer = ancho - margenes.derecha - 10;
    const yBarra = yTop + 16;

    this.btnVerIntro.setPosition(xIzq + 34, yBarra);
    this.txtVerIntro.setPosition(xIzq + 34, yBarra);

    this.btnCatalogo.setPosition(xIzq + 122, yBarra);
    this.txtCatalogo.setPosition(xIzq + 122, yBarra);

    this.btnRanking.setPosition(xIzq + 226, yBarra);
    this.txtRanking.setPosition(xIzq + 226, yBarra);

    this.btnConfig.setPosition(xDer - 16, yBarra);
    this.txtConfig.setPosition(xDer - 16, yBarra);
    this.panelConfig.actualizarDisposicion(ancho, alto);

    // Título principal
    const yTituloPanel = yTop + 44;
    const wTitulo = ancho - 28;
    const hTitulo = 84;
    this.dibujarPanelPixel(this.marcoTitulo, 14, yTituloPanel, wTitulo, hTitulo, 0x0f172a, 0x38bdf8);
    this.textoTitulo.setPosition(centroX, yTituloPanel + 26);
    this.textoSubtitulo.setPosition(centroX, yTituloPanel + 52);
    this.textoEtiqueta.setPosition(centroX, yTituloPanel + 70);

    // Botón Tráiler MP4 bajo el título sobre el cielo nocturno
    const yTrailer = yTituloPanel + hTitulo + 24;
    this.btnTrailer.setPosition(centroX, yTrailer);
    this.txtTrailer.setPosition(centroX, yTrailer);

    // Pie y botón JUGAR abajo
    this.textoPie.setPosition(centroX, yBottom - 4);
    const hBtn = 48;
    const yBtnTop = yBottom - 20 - hBtn;
    const wBtn = 244;
    this.dibujarPanelPixel(
      this.btnJugarMarco,
      Math.round(centroX - wBtn / 2),
      yBtnTop,
      wBtn,
      hBtn,
      0x16a34a,
      0x86efac
    );
    this.btnJugarZona.setPosition(centroX, yBtnTop + hBtn / 2);
    this.btnJugarTexto.setPosition(centroX, yBtnTop + hBtn / 2);

    // Caja de récord justo encima del botón
    const hRec = 28;
    const yRecTop = yBtnTop - hRec - 12;
    this.dibujarPanelPixel(this.marcoRecord, 16, yRecTop, ancho - 32, hRec, 0x0f172a, 0x475569);
    this.textoRecord.setPosition(centroX, yRecTop + hRec / 2);

    // Fachada de la oficina centrada entre el título y la caja de récord
    const yFachadaBase = Math.round(yRecTop - 14);
    const escalaFachada = Math.min(1, (ancho - 8) / 360);
    this.fachada.setPosition(centroX, yFachadaBase).setScale(escalaFachada);
  }

  public update(_tiempo: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.faseAnim += dt * 3;
    this.btnJugarTexto.setScale(1 + Math.sin(this.faseAnim) * 0.025);

    const w = this.scale.width;
    const h = this.scale.height;
    for (const c of this.copos) {
      c.fase += dt * 2;
      c.obj.y += c.vy * dt;
      c.obj.x += (c.vx + Math.sin(c.fase) * 8) * dt;
      if (c.obj.y > h + 6) {
        c.obj.y = -6;
        c.obj.x = Phaser.Math.Between(0, w);
      }
      if (c.obj.x < -6) c.obj.x = w + 4;
      if (c.obj.x > w + 6) c.obj.x = -4;
    }
  }

  private abrirTrailer(): void {
    if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
    abrirReproductorTrailer();
  }

  private irACatalogo(): void {
    if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
    this.scene.start('EscenaCatalogo');
  }

  private irARanking(): void {
    if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
    this.scene.start('EscenaRanking');
  }

  private irASeleccion(): void {
    if (this.panelConfig.estaAbierto() || estaReproductorTrailerAbierto()) return;
    const progreso = cargarProgreso();
    if (!progreso.ocultarIntro) {
      this.scene.start('EscenaIntro', { destino: 'EscenaSeleccion' });
      return;
    }
    this.scene.start('EscenaSeleccion', {
      personajeId: progreso.ultimoPersonajeId,
    });
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicion(gameSize.width, gameSize.height);
  }

  private alCerrarEscena(): void {
    this.panelConfig.destruir();
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.keyboard?.off('keydown-ENTER', this.irASeleccion, this);
    this.input.keyboard?.off('keydown-SPACE', this.irASeleccion, this);
    this.input.keyboard?.off('keydown-C', this.irACatalogo, this);
    this.input.keyboard?.off('keydown-R', this.irARanking, this);
    this.input.keyboard?.off('keydown-T', this.abrirTrailer, this);
  }
}

import Phaser from 'phaser';
import { cargarProgreso, guardarOcultarIntro } from './progreso';
import { sonido } from './sonido';

interface ElementoModal {
  objeto: Phaser.GameObjects.GameObject & { setPosition(x: number, y: number): unknown };
  offsetX?: number;
  offsetY: number;
}

/**
 * Modal pixelart reutilizable de Configuración (Música 8-bit, Efectos de sonido e Intro al entrar).
 * Todos los botones se colocan directamente en la escena con scrollFactor(0) (nunca dentro de Container)
 * para garantizar hit-testing exacto en Phaser 4 incluso cuando la cámara se desplaza.
 */
export class PanelConfiguracion {
  private escena: Phaser.Scene;
  private alCambiarEstado?: (abierto: boolean) => void;
  private abierto = false;

  private fondo?: Phaser.GameObjects.Rectangle;
  private elementos: ElementoModal[] = [];

  private btnMusica?: Phaser.GameObjects.Rectangle;
  private txtMusica?: Phaser.GameObjects.Text;
  private btnSonido?: Phaser.GameObjects.Rectangle;
  private txtSonido?: Phaser.GameObjects.Text;
  private btnIntro?: Phaser.GameObjects.Rectangle;
  private txtIntro?: Phaser.GameObjects.Text;

  constructor(escena: Phaser.Scene, alCambiarEstado?: (abierto: boolean) => void) {
    this.escena = escena;
    this.alCambiarEstado = alCambiarEstado;
  }

  public estaAbierto(): boolean {
    return this.abierto;
  }

  public alternar(): void {
    if (this.abierto) {
      this.cerrar();
    } else {
      this.abrir();
    }
  }

  public abrir(): void {
    if (this.abierto) return;
    this.abierto = true;
    this.alCambiarEstado?.(true);

    const w = this.escena.scale.width;
    const h = this.escena.scale.height;
    const cx = Math.round(w / 2);
    const cy = Math.round(h / 2);

    this.fondo = this.escena.add
      .rectangle(cx, cy, w, h, 0x020617, 0.78)
      .setScrollFactor(0)
      .setDepth(260)
      .setInteractive();

    this.fondo.on('pointerdown', () => this.cerrar());

    const tarjeta = this.escena.add
      .rectangle(cx, cy, 304, 278, 0x0f172a, 0.98)
      .setStrokeStyle(3, 0x38bdf8, 1)
      .setScrollFactor(0)
      .setDepth(261)
      .setInteractive();

    // Evitar que tocar dentro de la tarjeta cierre el modal
    tarjeta.on('pointerdown', (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });

    const titulo = this.escena.add
      .text(cx, cy - 106, '⚙ CONFIGURACIÓN', {
        fontFamily: 'monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fde047',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(262);

    const subtitulo = this.escena.add
      .text(cx, cy - 84, 'Audio 8-bit y preferencias', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(262);

    this.elementos = [
      { objeto: tarjeta, offsetY: 0 },
      { objeto: titulo, offsetY: -106 },
      { objeto: subtitulo, offsetY: -84 },
    ];

    // Fila 1: Música 8-bit (Burrito Sabanero)
    const f1 = this.crearFilaInterruptor(cx, cy, -36, '♫ MÚSICA 8-BIT', () => {
      sonido.alternarMusica();
      this.refrescarEstados();
    });
    this.btnMusica = f1.btn;
    this.txtMusica = f1.txt;

    // Fila 2: Efectos de sonido
    const f2 = this.crearFilaInterruptor(cx, cy, 12, '🔊 EFECTOS SONIDO', () => {
      sonido.alternarSonido();
      this.refrescarEstados();
    });
    this.btnSonido = f2.btn;
    this.txtSonido = f2.txt;

    // Fila 3: Intro al pulsar Entrar
    const f3 = this.crearFilaInterruptor(cx, cy, 60, '▶ INTRO AL ENTRAR', () => {
      const actualOcultar = cargarProgreso().ocultarIntro;
      guardarOcultarIntro(!actualOcultar);
      this.refrescarEstados();
    });
    this.btnIntro = f3.btn;
    this.txtIntro = f3.txt;

    // Botón CERRAR
    const btnCerrar = this.escena.add
      .rectangle(cx, cy + 108, 164, 34, 0x1e293b, 1)
      .setStrokeStyle(2, 0x38bdf8, 1)
      .setScrollFactor(0)
      .setDepth(263)
      .setInteractive({ useHandCursor: true });

    const txtCerrar = this.escena.add
      .text(cx, cy + 108, 'CERRAR', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#e0f2fe',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(264);

    btnCerrar.on('pointerdown', (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.cerrar();
    });

    this.elementos.push(
      { objeto: btnCerrar, offsetY: 108 },
      { objeto: txtCerrar, offsetY: 108 }
    );

    this.refrescarEstados();
    this.escena.input.keyboard?.on('keydown-ESC', this.alPulsarEsc, this);
  }

  private crearFilaInterruptor(
    cx: number,
    cy: number,
    offsetY: number,
    etiqueta: string,
    alPulsar: () => void
  ): { btn: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text } {
    const caja = this.escena.add
      .rectangle(cx, cy + offsetY, 272, 38, 0x1e293b, 0.92)
      .setStrokeStyle(1, 0x334155, 1)
      .setScrollFactor(0)
      .setDepth(262);

    const textoEtiq = this.escena.add
      .text(cx - 124, cy + offsetY, etiqueta, {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(263);

    const btn = this.escena.add
      .rectangle(cx + 90, cy + offsetY, 74, 26, 0x16a34a, 1)
      .setStrokeStyle(2, 0x86efac, 1)
      .setScrollFactor(0)
      .setDepth(264)
      .setInteractive({ useHandCursor: true });

    const txt = this.escena.add
      .text(cx + 90, cy + offsetY, 'ON', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(265);

    btn.on('pointerdown', (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      alPulsar();
    });

    this.elementos.push(
      { objeto: caja, offsetY },
      { objeto: textoEtiq, offsetX: -124, offsetY },
      { objeto: btn, offsetX: 90, offsetY },
      { objeto: txt, offsetX: 90, offsetY }
    );

    return { btn, txt };
  }

  private refrescarEstados(): void {
    const musica = sonido.estaMusicaActiva();
    this.btnMusica
      ?.setFillStyle(musica ? 0x16a34a : 0x334155, 1)
      .setStrokeStyle(2, musica ? 0x86efac : 0x64748b, 1);
    this.txtMusica?.setText(musica ? 'ON' : 'OFF').setColor(musica ? '#ffffff' : '#94a3b8');

    const sfx = sonido.estaSonidoActivo();
    this.btnSonido
      ?.setFillStyle(sfx ? 0x16a34a : 0x334155, 1)
      .setStrokeStyle(2, sfx ? 0x86efac : 0x64748b, 1);
    this.txtSonido?.setText(sfx ? 'ON' : 'OFF').setColor(sfx ? '#ffffff' : '#94a3b8');

    const mostrarIntro = !cargarProgreso().ocultarIntro;
    this.btnIntro
      ?.setFillStyle(mostrarIntro ? 0x0284c7 : 0x334155, 1)
      .setStrokeStyle(2, mostrarIntro ? 0x7dd3fc : 0x64748b, 1);
    this.txtIntro
      ?.setText(mostrarIntro ? 'SÍ' : 'NO')
      .setColor(mostrarIntro ? '#ffffff' : '#94a3b8');
  }

  public cerrar(): void {
    if (!this.abierto) return;
    this.abierto = false;
    this.escena.input.keyboard?.off('keydown-ESC', this.alPulsarEsc, this);

    this.fondo?.destroy();
    this.fondo = undefined;
    for (const e of this.elementos) {
      e.objeto.destroy();
    }
    this.elementos = [];
    this.btnMusica = undefined;
    this.txtMusica = undefined;
    this.btnSonido = undefined;
    this.txtSonido = undefined;
    this.btnIntro = undefined;
    this.txtIntro = undefined;

    this.alCambiarEstado?.(false);
  }

  public actualizarDisposicion(ancho: number, alto: number): void {
    if (!this.abierto || !this.fondo) return;
    const cx = Math.round(ancho / 2);
    const cy = Math.round(alto / 2);
    this.fondo.setPosition(cx, cy).setSize(ancho, alto);
    for (const e of this.elementos) {
      e.objeto.setPosition(cx + (e.offsetX ?? 0), cy + e.offsetY);
    }
  }

  public destruir(): void {
    this.cerrar();
  }

  private alPulsarEsc(): void {
    this.cerrar();
  }
}

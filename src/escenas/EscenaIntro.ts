import Phaser from 'phaser';
import datosTextosRaw from '../data/textos.json';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { cargarProgreso } from '../utils/progreso';
import { sonido } from '../utils/sonido';

interface DatosTextosIntro {
  intro: string[];
}

const textos = datosTextosRaw as DatosTextosIntro;

/**
 * Intro breve y saltable antes de elegir personaje:
 * "InNube ha anunciado una actualización. Es viernes. Son las 14:55."
 * Un toque en cualquier parte o pulsar tecla avanza/salta al instante.
 */
export class EscenaIntro extends Phaser.Scene {
  private fondo!: Phaser.GameObjects.Rectangle;
  private marcoAlerta!: Phaser.GameObjects.Graphics;
  private iconoAlerta!: Phaser.GameObjects.Text;
  private lineasTexto: Phaser.GameObjects.Text[] = [];
  private textoSaltar!: Phaser.GameObjects.Text;
  private eventosTemporizados: Phaser.Time.TimerEvent[] = [];
  private saltando = false;

  constructor() {
    super('EscenaIntro');
  }

  public create(): void {
    this.saltando = false;
    this.lineasTexto = [];
    this.eventosTemporizados = [];

    const ancho = this.scale.width;
    const alto = this.scale.height;

    this.fondo = this.add.rectangle(0, 0, ancho, alto, 0x050914, 1).setOrigin(0, 0).setDepth(0);
    this.marcoAlerta = this.add.graphics().setDepth(5);

    this.iconoAlerta = this.add
      .text(0, 0, '⚠ AVISO DE SISTEMA', {
        fontFamily: 'monospace',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fb923c',
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setAlpha(0);

    const colores = ['#f8fafc', '#fde047', '#f87171'];
    const tamanos = ['15px', '17px', '22px'];

    textos.intro.forEach((linea, idx) => {
      const t = this.add
        .text(0, 0, linea, {
          fontFamily: 'monospace',
          fontSize: tamanos[idx] ?? '15px',
          fontStyle: 'bold',
          color: colores[idx] ?? '#f8fafc',
          align: 'center',
          wordWrap: { width: 296 },
        })
        .setOrigin(0.5)
        .setDepth(6)
        .setAlpha(0);
      this.lineasTexto.push(t);
    });

    this.textoSaltar = this.add
      .text(0, 0, 'Toca para saltar ▶', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8',
      })
      .setOrigin(0.5, 1)
      .setDepth(10);

    this.actualizarDisposicion(ancho, alto);

    // Secuencia rápida y dramática (~4.4 s total si no se salta)
    this.tweens.add({ targets: this.iconoAlerta, alpha: 1, duration: 260 });

    const retrasos = [350, 1750, 2750];
    this.lineasTexto.forEach((t, idx) => {
      const ev = this.time.delayedCall(retrasos[idx] ?? 500 + idx * 950, () => {
        if (this.saltando) return;
        sonido.alerta();
        this.tweens.add({
          targets: t,
          alpha: 1,
          y: t.y - 4,
          duration: 280,
          ease: 'Cubic.Out',
        });
      });
      this.eventosTemporizados.push(ev);
    });

    // Paso automático a selección tras leer la última línea
    const evFin = this.time.delayedCall(4700, () => this.continuarASeleccion());
    this.eventosTemporizados.push(evFin);

    // Saltable al instante con 1 toque o tecla (tras 180 ms para evitar doble toque accidental desde portada)
    this.time.delayedCall(180, () => {
      if (this.saltando) return;
      this.input.once('pointerdown', this.continuarASeleccion, this);
      this.input.keyboard?.once('keydown-ENTER', this.continuarASeleccion, this);
      this.input.keyboard?.once('keydown-SPACE', this.continuarASeleccion, this);
      this.input.keyboard?.once('keydown-ESC', this.continuarASeleccion, this);
    });

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);
  }

  private actualizarDisposicion(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const cx = Math.round(ancho / 2);
    const cy = Math.round(alto / 2);

    this.fondo.setSize(ancho, alto);

    const wPanel = Math.min(324, ancho - 24);
    const hPanel = 250;
    const xPanel = Math.round(cx - wPanel / 2);
    const yPanel = Math.round(cy - hPanel / 2);

    this.marcoAlerta.clear();
    this.marcoAlerta.fillStyle(0x020617, 0.8);
    this.marcoAlerta.fillRect(xPanel + 3, yPanel + 3, wPanel, hPanel);
    this.marcoAlerta.fillStyle(0xf97316, 1);
    this.marcoAlerta.fillRect(xPanel, yPanel, wPanel, hPanel);
    this.marcoAlerta.fillStyle(0x0f172a, 0.98);
    this.marcoAlerta.fillRect(xPanel + 3, yPanel + 3, wPanel - 6, hPanel - 6);

    this.iconoAlerta.setPosition(cx, yPanel + 30);

    const offsetsY = [-30, 32, 78];
    this.lineasTexto.forEach((t, idx) => {
      t.setPosition(cx, cy + (offsetsY[idx] ?? idx * 45));
    });

    this.textoSaltar.setPosition(cx, alto - margenes.abajo - 24);
  }

  private continuarASeleccion(): void {
    if (this.saltando) return;
    this.saltando = true;
    const progreso = cargarProgreso();
    this.scene.start('EscenaSeleccion', { personajeId: progreso.ultimoPersonajeId });
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicion(gameSize.width, gameSize.height);
  }

  private alCerrarEscena(): void {
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.off('pointerdown', this.continuarASeleccion, this);
    this.input.keyboard?.off('keydown-ENTER', this.continuarASeleccion, this);
    this.input.keyboard?.off('keydown-SPACE', this.continuarASeleccion, this);
    this.input.keyboard?.off('keydown-ESC', this.continuarASeleccion, this);
    for (const ev of this.eventosTemporizados) ev.remove(false);
    this.eventosTemporizados = [];
  }
}

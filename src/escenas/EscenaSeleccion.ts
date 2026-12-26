import Phaser from 'phaser';
import datosPersonajesRaw from '../data/personajes.json';
import datosOficinaRaw from '../data/oficina.json';
import type { DatosOficina, DatosPersonaje } from '../tipos';
import { PanelConfiguracion } from '../utils/panelConfiguracion';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { cargarProgreso, guardarUltimoPersonaje } from '../utils/progreso';

const personajes = datosPersonajesRaw as DatosPersonaje[];
const oficina = datosOficinaRaw as DatosOficina;

interface CeldaPersonaje {
  personaje: DatosPersonaje;
  marco: Phaser.GameObjects.Graphics;
  zona: Phaser.GameObjects.Rectangle;
  retrato?: Phaser.GameObjects.Image;
  inicialTexto?: Phaser.GameObjects.Text;
  etiqueta: Phaser.GameObjects.Text;
  cx: number;
  cy: number;
}

/**
 * Pantalla de selección con los 10 personajes de I+D+i:
 * - Retrato grande pixelart del personaje seleccionado.
 * - Nombre, arma y frase característica en bocadillo/cita.
 * - Parrilla compacta 5x2 con los 10 compañeros seleccionables con un toque.
 */
export class EscenaSeleccion extends Phaser.Scene {
  private indiceSeleccionado = 0;
  private indiceFrase = 0;
  private faseAnimacion = 0;

  // Fondo y cabecera
  private fondoOficina?: Phaser.GameObjects.Image;
  private veloFondo!: Phaser.GameObjects.Rectangle;
  private marcoCabecera!: Phaser.GameObjects.Graphics;
  private textoTitulo!: Phaser.GameObjects.Text;
  private textoSubtitulo!: Phaser.GameObjects.Text;
  private btnVolverInicio!: Phaser.GameObjects.Rectangle;
  private txtVolverInicio!: Phaser.GameObjects.Text;
  private btnConfig!: Phaser.GameObjects.Rectangle;
  private txtConfig!: Phaser.GameObjects.Text;
  private panelConfig!: PanelConfiguracion;

  // Tarjeta principal del retrato grande
  private marcoTarjeta!: Phaser.GameObjects.Graphics;
  private haloRetrato!: Phaser.GameObjects.Ellipse;
  private retratoGrande?: Phaser.GameObjects.Image;
  private inicialGrande?: Phaser.GameObjects.Text;
  private zonaRetrato!: Phaser.GameObjects.Rectangle;
  private textoNombre!: Phaser.GameObjects.Text;
  private textoArma!: Phaser.GameObjects.Text;
  private marcoFrase!: Phaser.GameObjects.Graphics;
  private textoFrase!: Phaser.GameObjects.Text;
  private botonAnterior!: Phaser.GameObjects.Container;
  private botonSiguiente!: Phaser.GameObjects.Container;

  // Parrilla 5x2 de los 10 personajes
  private celdas: CeldaPersonaje[] = [];

  // Botón principal JUGAR
  private botonJugarMarco!: Phaser.GameObjects.Graphics;
  private botonJugarZona!: Phaser.GameObjects.Rectangle;
  private botonJugarTexto!: Phaser.GameObjects.Text;

  // Coordenadas base de retrato grande para animación sutil
  private retratoBaseY = 220;
  private altoRetratoActual = 176;

  constructor() {
    super('EscenaSeleccion');
  }

  public init(datos?: { personajeId?: string }): void {
    if (datos?.personajeId) {
      const idx = personajes.findIndex((p) => p.id === datos.personajeId);
      if (idx >= 0) this.indiceSeleccionado = idx;
    }
    this.indiceFrase = 0;
  }

  public preload(): void {
    // Cargar fondo de oficina y los 10 sprites sin magenta (si falta alguno, no falla)
    if (!this.textures.exists('mapa_oficina')) {
      this.load.image('mapa_oficina', oficina.imagenFondo);
    }

    for (const p of personajes) {
      const clave = `sprite_${p.id}`;
      if (!this.textures.exists(clave)) {
        this.load.image(clave, `sprites/${p.sprite}`);
      }
    }

    // Precargar robot de Juanlu, jefe Balero y sprites de Fase 3/4 disponibles
    const extras: Array<[string, string]> = [
      ['sprite_juanlu_robot', 'sprites/juanlu_robot.png'],
      ['sprite_balero', 'sprites/balero.png'],
      ['sprite_dani_urgente', 'sprites/dani_urgente.png'],
      ['sprite_don_javier', 'sprites/don_javier.png'],
      ['sprite_elefante', 'sprites/elefante.png'],
      ['sprite_quino', 'sprites/quino.png'],
      ['sprite_alex_cruzado', 'sprites/alex_cruzado.png'],
    ];
    for (const [clave, ruta] of extras) {
      if (!this.textures.exists(clave)) {
        this.load.image(clave, ruta);
      }
    }
  }

  public create(): void {
    this.celdas = [];
    this.crearFondo();
    this.crearCabecera();
    this.crearTarjetaHeroe();
    this.crearParrillaPersonajes();
    this.crearBotonJugar();
    this.configurarTeclado();

    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    this.actualizarDisposicion(this.scale.width, this.scale.height);
    this.mostrarPersonaje(this.indiceSeleccionado, false);
  }

  private crearFondo(): void {
    if (this.textures.exists('mapa_oficina')) {
      this.fondoOficina = this.add.image(0, 0, 'mapa_oficina').setOrigin(0.5, 0.5).setDepth(0);
    }
    this.veloFondo = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0x0b1220, 0.84)
      .setOrigin(0, 0)
      .setDepth(1);
  }

  private crearCabecera(): void {
    this.marcoCabecera = this.add.graphics().setDepth(10);

    this.textoTitulo = this.add
      .text(0, 0, 'LA ACTUALIZACIÓN', {
        fontFamily: 'monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fde047',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);

    this.textoSubtitulo = this.add
      .text(0, 0, 'ELIGE A TU COMPI DE I+D+i', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#93c5fd',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(11);

    this.btnVolverInicio = this.add
      .rectangle(0, 0, 30, 30, 0x1e293b, 0.95)
      .setStrokeStyle(1, 0x64748b, 1)
      .setDepth(14)
      .setInteractive({ useHandCursor: true });

    this.txtVolverInicio = this.add
      .text(0, 0, '◀', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5)
      .setDepth(15);

    this.btnVolverInicio.on('pointerdown', () => this.scene.start('EscenaInicio'));

    this.panelConfig = new PanelConfiguracion(this);

    this.btnConfig = this.add
      .rectangle(0, 0, 30, 30, 0x1e293b, 0.95)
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

    this.btnConfig.on('pointerdown', () => {
      this.panelConfig.alternar();
    });
  }

  private crearTarjetaHeroe(): void {
    this.marcoTarjeta = this.add.graphics().setDepth(10);

    this.haloRetrato = this.add
      .ellipse(0, 0, 118, 28, 0x0f172a, 0.55)
      .setDepth(12);

    this.zonaRetrato = this.add
      .rectangle(0, 0, 170, 175, 0x000000, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(16);

    // Tocar el retrato permite leer la siguiente frase del personaje
    this.zonaRetrato.on('pointerdown', () => {
      const personaje = personajes[this.indiceSeleccionado];
      if (personaje.frases.length > 1) {
        this.indiceFrase = (this.indiceFrase + 1) % personaje.frases.length;
        this.actualizarFrase();
      }
    });

    this.textoNombre = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(15);

    this.textoArma = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#7dd3fc',
        backgroundColor: '#0f172a',
        padding: { left: 8, right: 8, top: 3, bottom: 3 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(15);

    this.marcoFrase = this.add.graphics().setDepth(14);
    this.textoFrase = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#0f172a',
        align: 'center',
        wordWrap: { width: 288 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(15);

    this.botonAnterior = this.crearBotonFlecha('◀', -1);
    this.botonSiguiente = this.crearBotonFlecha('▶', 1);
  }

  private crearBotonFlecha(simbolo: string, delta: number): Phaser.GameObjects.Container {
    const fondo = this.add
      .rectangle(0, 0, 32, 46, 0x1e293b, 0.95)
      .setStrokeStyle(2, 0x64748b, 1)
      .setInteractive({ useHandCursor: true });

    const texto = this.add
      .text(0, 0, simbolo, {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#e2e8f0',
      })
      .setOrigin(0.5);

    fondo.on('pointerdown', () => {
      fondo.setFillStyle(0x38bdf8, 1);
      this.cambiarPersonaje(delta);
    });
    fondo.on('pointerup', () => fondo.setFillStyle(0x1e293b, 0.95));
    fondo.on('pointerout', () => fondo.setFillStyle(0x1e293b, 0.95));

    return this.add.container(0, 0, [fondo, texto]).setDepth(18);
  }

  private crearParrillaPersonajes(): void {
    for (let i = 0; i < personajes.length; i++) {
      const p = personajes[i];
      const marco = this.add.graphics().setDepth(12);
      const zona = this.add
        .rectangle(0, 0, 62, 66, 0x000000, 0)
        .setInteractive({ useHandCursor: true })
        .setDepth(16);

      zona.on('pointerdown', () => {
        this.mostrarPersonaje(i, true);
      });

      const clave = `sprite_${p.id}`;
      let retrato: Phaser.GameObjects.Image | undefined;
      let inicialTexto: Phaser.GameObjects.Text | undefined;

      if (this.textures.exists(clave)) {
        retrato = this.add.image(0, 0, clave).setOrigin(0.5, 0.5).setDepth(14);
      } else {
        inicialTexto = this.add
          .text(0, 0, p.inicial, {
            fontFamily: 'monospace',
            fontSize: '18px',
            fontStyle: 'bold',
            color: p.color,
          })
          .setOrigin(0.5)
          .setDepth(14);
      }

      const progreso = cargarProgreso();
      const tieneVictoria = (progreso.victoriasPorPersonaje[p.id] ?? 0) > 0;
      const etiqueta = this.add
        .text(0, 0, tieneVictoria ? `★${p.nombre}` : p.nombre, {
          fontFamily: 'monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#e2e8f0',
          stroke: '#0f172a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(15);

      this.celdas.push({
        personaje: p,
        marco,
        zona,
        retrato,
        inicialTexto,
        etiqueta,
        cx: 0,
        cy: 0,
      });
    }
  }

  private crearBotonJugar(): void {
    this.botonJugarMarco = this.add.graphics().setDepth(14);
    this.botonJugarZona = this.add
      .rectangle(0, 0, 236, 44, 0x000000, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(16);

    this.botonJugarTexto = this.add
      .text(0, 0, '¡A CURRAR!', {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#064e3b',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(15);

    this.botonJugarZona.on('pointerdown', () => {
      this.iniciarPartida();
    });
  }

  private configurarTeclado(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    kb.on('keydown-LEFT', this.alTeclaIzquierda, this);
    kb.on('keydown-A', this.alTeclaIzquierda, this);
    kb.on('keydown-RIGHT', this.alTeclaDerecha, this);
    kb.on('keydown-D', this.alTeclaDerecha, this);
    kb.on('keydown-ENTER', this.iniciarPartida, this);
    kb.on('keydown-SPACE', this.iniciarPartida, this);
  }

  private alTeclaIzquierda(): void {
    this.cambiarPersonaje(-1);
  }

  private alTeclaDerecha(): void {
    this.cambiarPersonaje(1);
  }

  private cambiarPersonaje(delta: number): void {
    const siguiente = (this.indiceSeleccionado + delta + personajes.length) % personajes.length;
    this.mostrarPersonaje(siguiente, true);
  }

  private mostrarPersonaje(indice: number, animar: boolean): void {
    this.indiceSeleccionado = indice;
    this.indiceFrase = 0;
    const personaje = personajes[indice];

    // Destruir retrato previo y mostrar el nuevo en gran formato
    this.retratoGrande?.destroy();
    this.inicialGrande?.destroy();
    this.retratoGrande = undefined;
    this.inicialGrande = undefined;

    const ancho = this.scale.width;
    const centroX = Math.round(ancho / 2);
    const clave = `sprite_${personaje.id}`;
    const altoDisponible = this.altoRetratoActual;

    if (this.textures.exists(clave)) {
      this.retratoGrande = this.add
        .image(centroX, this.retratoBaseY, clave)
        .setOrigin(0.5, 1)
        .setDepth(14);
      const escala = altoDisponible / this.retratoGrande.height;
      this.retratoGrande.setScale(escala);

      if (animar) {
        this.retratoGrande.setScale(escala * 0.86);
        this.tweens.add({
          targets: this.retratoGrande,
          scaleX: escala,
          scaleY: escala,
          duration: 150,
          ease: 'Back.Out',
        });
      }
    } else {
      this.inicialGrande = this.add
        .text(centroX, this.retratoBaseY - 70, personaje.inicial, {
          fontFamily: 'monospace',
          fontSize: '64px',
          fontStyle: 'bold',
          color: personaje.color,
        })
        .setOrigin(0.5)
        .setDepth(14);
    }

    this.textoNombre.setText(personaje.nombre.toUpperCase());
    this.textoArma.setText(`ARMA: ${personaje.arma.nombre.toUpperCase()}`);
    this.actualizarFrase();
    this.redibujarMarcosActivos();
  }

  private actualizarFrase(): void {
    const personaje = personajes[this.indiceSeleccionado];
    const frase = personaje.frases[this.indiceFrase] ?? '';
    this.textoFrase.setText(`«${frase}»`);
  }

  private dibujarPanelPixel(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    relleno: number,
    bordeExterior: number,
    brilloSuperior: number,
    alfa = 0.94
  ): void {
    g.clear();
    // Sombra inferior desplazada estilo retro
    g.fillStyle(0x020617, 0.75);
    g.fillRect(x + 2, y + 2, w, h);
    // Borde exterior
    g.fillStyle(bordeExterior, 1);
    g.fillRect(x, y, w, h);
    // Relleno interior
    g.fillStyle(relleno, alfa);
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
    // Línea de brillo superior interna
    g.fillStyle(brilloSuperior, 0.45);
    g.fillRect(x + 2, y + 2, w - 4, 2);
  }

  private redibujarMarcosActivos(): void {
    const personaje = personajes[this.indiceSeleccionado];
    const colorAcento = Phaser.Display.Color.HexStringToColor(personaje.color).color;

    // Resaltar celdas de la parrilla 5x2
    for (let i = 0; i < this.celdas.length; i++) {
      const celda = this.celdas[i];
      const activa = i === this.indiceSeleccionado;
      const w = 62;
      const h = 66;
      const x = Math.round(celda.cx - w / 2);
      const y = Math.round(celda.cy - h / 2);

      this.dibujarPanelPixel(
        celda.marco,
        x,
        y,
        w,
        h,
        activa ? 0x1e3a5f : 0x0f172a,
        activa ? 0xfde047 : 0x334155,
        activa ? colorAcento : 0x475569,
        activa ? 0.98 : 0.9
      );

      celda.etiqueta.setColor(activa ? '#fde047' : '#cbd5e1');
    }

    // Actualizar color de borde de la tarjeta principal
    const ancho = this.scale.width;
    const xTarjeta = 14;
    const wTarjeta = ancho - 28;
    const yTarjeta = this.yTarjetaActual;
    const hTarjeta = this.hTarjetaActual;
    this.dibujarPanelPixel(
      this.marcoTarjeta,
      xTarjeta,
      yTarjeta,
      wTarjeta,
      hTarjeta,
      0x131e33,
      colorAcento,
      0xffffff,
      0.92
    );
  }

  private yTarjetaActual = 74;
  private hTarjetaActual = 300;

  private actualizarDisposicion(ancho: number, alto: number): void {
    const margenes = obtenerMargenesSeguros(ancho, this.game.canvas);
    const centroX = Math.round(ancho / 2);

    // Fondo de oficina cubriendo todo el alto
    if (this.fondoOficina) {
      const escalaFondo = Math.max(ancho / this.fondoOficina.width, alto / this.fondoOficina.height);
      this.fondoOficina.setPosition(centroX, alto / 2).setScale(escalaFondo);
    }
    this.veloFondo.setSize(ancho, alto);

    const yTop = margenes.arriba + 10;
    const yBottom = alto - margenes.abajo - 12;
    const altoUtil = yBottom - yTop;

    // 1. Cabecera (52 px)
    const hCabecera = 48;
    this.dibujarPanelPixel(
      this.marcoCabecera,
      14,
      yTop,
      ancho - 28,
      hCabecera,
      0x0f172a,
      0x38bdf8,
      0x7dd3fc,
      0.95
    );
    this.textoTitulo.setPosition(centroX, yTop + 17);
    this.textoSubtitulo.setPosition(centroX, yTop + 36);
    this.btnVolverInicio.setPosition(34, yTop + 24);
    this.txtVolverInicio.setPosition(34, yTop + 24);
    this.btnConfig.setPosition(ancho - 34, yTop + 24);
    this.txtConfig.setPosition(ancho - 34, yTop + 24);
    this.panelConfig.actualizarDisposicion(ancho, alto);

    // 2. Botón inferior JUGAR (44 px)
    const hBoton = 44;
    const yBotonTop = yBottom - hBoton;
    const wBoton = 236;
    const xBoton = Math.round(centroX - wBoton / 2);
    this.dibujarPanelPixel(
      this.botonJugarMarco,
      xBoton,
      yBotonTop,
      wBoton,
      hBoton,
      0x16a34a,
      0x86efac,
      0xffffff,
      1
    );
    this.botonJugarZona.setPosition(centroX, yBotonTop + hBoton / 2);
    this.botonJugarTexto.setPosition(centroX, yBotonTop + hBoton / 2);

    // 3. Parrilla 5x2 encima del botón JUGAR (2 filas x 66px + 6px hueco = 138px)
    const altoParrilla = 138;
    const yParrillaTop = yBotonTop - altoParrilla - 12;
    const cols = 5;
    const pasoX = 66;
    const inicioX = centroX - ((cols - 1) * pasoX) / 2;

    for (let i = 0; i < this.celdas.length; i++) {
      const col = i % cols;
      const fila = Math.floor(i / cols);
      const cx = Math.round(inicioX + col * pasoX);
      const cy = Math.round(yParrillaTop + 33 + fila * 72);

      const celda = this.celdas[i];
      celda.cx = cx;
      celda.cy = cy;
      celda.zona.setPosition(cx, cy);
      celda.etiqueta.setPosition(cx, cy + 23);

      if (celda.retrato) {
        const escalaMini = 44 / celda.retrato.height;
        celda.retrato.setScale(escalaMini).setPosition(cx, cy - 6);
      } else if (celda.inicialTexto) {
        celda.inicialTexto.setPosition(cx, cy - 6);
      }
    }

    // 4. Tarjeta central del héroe con altura equilibrada (evita huecos vacíos en móviles muy altos)
    const yTarjetaDisp = yTop + hCabecera + 10;
    const hDisponible = yParrillaTop - yTarjetaDisp - 10;
    const hTarjeta = Math.max(246, Math.min(372, hDisponible));
    const yTarjeta = Math.round(yTarjetaDisp + Math.max(0, (hDisponible - hTarjeta) / 2));
    this.yTarjetaActual = yTarjeta;
    this.hTarjetaActual = hTarjeta;

    // Bocadillo de frase en la parte inferior de la tarjeta
    const hFrase = 50;
    const wFrase = ancho - 52;
    const xFrase = Math.round(centroX - wFrase / 2);
    const yFrase = yTarjeta + hTarjeta - hFrase - 10;
    this.dibujarPanelPixel(
      this.marcoFrase,
      xFrase,
      yFrase,
      wFrase,
      hFrase,
      0xfffbeb,
      0x0f172a,
      0xffffff,
      1
    );
    this.textoFrase.setPosition(centroX, yFrase + hFrase / 2);

    // Nombre y arma encima de la frase
    const yArma = yFrase - 16;
    const yNombre = yArma - 22;
    this.textoArma.setPosition(centroX, yArma);
    this.textoNombre.setPosition(centroX, yNombre);

    // Base del retrato grande ocupando con presencia todo el espacio sobre el nombre
    const espacioRetrato = Math.max(120, yNombre - 16 - (yTarjeta + 12));
    this.altoRetratoActual = Math.max(122, Math.min(228, espacioRetrato - 6));
    this.retratoBaseY = Math.round(yTarjeta + 12 + (espacioRetrato + this.altoRetratoActual) / 2);
    this.haloRetrato.setPosition(centroX, this.retratoBaseY - 4);
    this.zonaRetrato.setPosition(centroX, this.retratoBaseY - Math.round(this.altoRetratoActual / 2));

    if (this.retratoGrande) {
      const escala = this.altoRetratoActual / this.retratoGrande.height;
      this.retratoGrande.setPosition(centroX, this.retratoBaseY).setScale(escala);
    } else if (this.inicialGrande) {
      this.inicialGrande.setPosition(centroX, this.retratoBaseY - 68);
    }

    // Flechas laterales alineadas con el centro vertical del retrato
    const yFlechas = Math.round(this.retratoBaseY - this.altoRetratoActual / 2);
    this.botonAnterior.setPosition(38, yFlechas);
    this.botonSiguiente.setPosition(ancho - 38, yFlechas);

    // Evitar variable no usada manteniendo cálculo limpio
    void altoUtil;

    this.redibujarMarcosActivos();
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    this.cameras.main.setViewport(0, 0, gameSize.width, gameSize.height);
    this.actualizarDisposicion(gameSize.width, gameSize.height);
  }

  public update(_tiempo: number, delta: number): void {
    if (!this.retratoGrande) return;
    this.faseAnimacion += (delta / 1000) * 3.5;
    this.retratoGrande.y = this.retratoBaseY + Math.sin(this.faseAnimacion) * 3;
  }

  private iniciarPartida(): void {
    if (this.panelConfig.estaAbierto()) return;
    const personaje = personajes[this.indiceSeleccionado];
    guardarUltimoPersonaje(personaje.id);
    this.scene.start('EscenaJuego', { personajeId: personaje.id });
  }

  private alCerrarEscena(): void {
    this.panelConfig.destruir();
    this.scale.off('resize', this.alRedimensionar, this);
    const kb = this.input.keyboard;
    if (kb) {
      kb.off('keydown-LEFT', this.alTeclaIzquierda, this);
      kb.off('keydown-A', this.alTeclaIzquierda, this);
      kb.off('keydown-RIGHT', this.alTeclaDerecha, this);
      kb.off('keydown-D', this.alTeclaDerecha, this);
      kb.off('keydown-ENTER', this.iniciarPartida, this);
      kb.off('keydown-SPACE', this.iniciarPartida, this);
    }
  }
}

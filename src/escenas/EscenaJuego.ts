import Phaser from 'phaser';
import datosEquilibrioRaw from '../data/equilibrio.json';
import datosPersonajesRaw from '../data/personajes.json';
import datosEnemigosRaw from '../data/enemigos.json';
import type {
  DatosEnemigo,
  DatosEquilibrio,
  DatosPersonaje,
  MargenesSeguros,
} from '../tipos';
import { JoystickVirtual } from '../controles/JoystickVirtual';
import { obtenerMargenesSeguros } from '../utils/pantalla';
import { crearTexturasProvisionales } from '../utils/texturasProvisionales';

const equilibrio = datosEquilibrioRaw as DatosEquilibrio;
const personajes = datosPersonajesRaw as DatosPersonaje[];
const enemigos = datosEnemigosRaw as DatosEnemigo[];

interface EnemigoSprite extends Phaser.Physics.Arcade.Sprite {
  vidaActual: number;
  vidaMaxima: number;
  danoContacto: number;
  velocidadBase: number;
  empujeHasta: number;
  faseAnimacion: number;
}

interface ProyectilSprite extends Phaser.Physics.Arcade.Sprite {
  dano: number;
  origenX: number;
  origenY: number;
  alcanceMaximo: number;
}

/**
 * Escena principal del núcleo jugable (Fase 1):
 * - Mundo provisional de 1920x1080 con cuadrícula y cámara siguiendo al jugador.
 * - Movimiento con joystick virtual flotante (móvil) y teclado (PC).
 * - Un arma automática de disparo, un enemigo (Bug), vida y fin de partida.
 */
export class EscenaJuego extends Phaser.Scene {
  private personajeActual!: DatosPersonaje;
  private enemigoBase!: DatosEnemigo;

  private jugador!: Phaser.Physics.Arcade.Sprite;
  private joystick!: JoystickVirtual;
  private grupoEnemigos!: Phaser.Physics.Arcade.Group;
  private grupoProyectiles!: Phaser.Physics.Arcade.Group;
  private emisorParticulas!: Phaser.GameObjects.Particles.ParticleEmitter;

  // Estado de la partida
  private vidaActual = 100;
  private vidaMaxima = 100;
  private invulnerableHasta = 0;
  private tiempoSobrevividoMs = 0;
  private enemigosEliminados = 0;
  private acumuladorDisparoMs = 0;
  private acumuladorAparicionMs = 0;
  private faseCaminarJugador = 0;
  private partidaTerminada = false;

  // Elementos del HUD (fijos en pantalla, anclados a bordes + zonas seguras)
  private panelSuperiorIzq!: Phaser.GameObjects.Rectangle;
  private etiquetaVida!: Phaser.GameObjects.Text;
  private barraVidaFondo!: Phaser.GameObjects.Rectangle;
  private barraVidaRelleno!: Phaser.GameObjects.Rectangle;
  private textoVida!: Phaser.GameObjects.Text;

  private panelTiempo!: Phaser.GameObjects.Rectangle;
  private textoTiempo!: Phaser.GameObjects.Text;

  private panelBajas!: Phaser.GameObjects.Rectangle;
  private textoBajas!: Phaser.GameObjects.Text;

  private textoAyuda!: Phaser.GameObjects.Text;
  private ayudaOculta = false;

  // Elementos de la pantalla de fin de partida
  private capaFinPartida?: Phaser.GameObjects.Container;
  private fondoFinPartida?: Phaser.GameObjects.Rectangle;

  constructor() {
    super('EscenaJuego');
  }

  public create(): void {
    this.personajeActual = personajes[0];
    this.enemigoBase = enemigos[0];

    this.reiniciarEstado();

    crearTexturasProvisionales(
      this,
      this.personajeActual,
      this.enemigoBase,
      equilibrio.mundo.tamanoCuadricula
    );

    this.crearMundo();
    this.crearJugador();
    this.crearGruposYColisiones();
    this.crearHUD();

    this.joystick = new JoystickVirtual(this, equilibrio.joystick);

    // Ajustar disposición cuando cambie el tamaño o la orientación del móvil
    this.scale.on('resize', this.alRedimensionar, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.alCerrarEscena, this);

    // Primera disposición del HUD y aparición inicial tras un breve respiro
    this.actualizarDisposicionUI(this.scale.width, this.scale.height);
    this.acumuladorAparicionMs = equilibrio.oleadaInicial.intervaloAparicionMs * 0.65;
  }

  private reiniciarEstado(): void {
    this.vidaMaxima = equilibrio.jugador.vidaMaximaBase;
    this.vidaActual = this.vidaMaxima;
    this.invulnerableHasta = 0;
    this.tiempoSobrevividoMs = 0;
    this.enemigosEliminados = 0;
    this.acumuladorDisparoMs = 0;
    this.acumuladorAparicionMs = 0;
    this.faseCaminarJugador = 0;
    this.partidaTerminada = false;
    this.ayudaOculta = false;
    this.capaFinPartida = undefined;
    this.fondoFinPartida = undefined;
  }

  private crearMundo(): void {
    const { ancho, alto } = equilibrio.mundo;

    this.physics.world.setBounds(0, 0, ancho, alto);

    // Suelo con cuadrícula pixelart repetida
    this.add
      .tileSprite(0, 0, ancho, alto, 'suelo_cuadricula')
      .setOrigin(0, 0)
      .setDepth(0);

    // Borde perimetral visible para marcar los límites de la oficina provisional
    const graficosBorde = this.add.graphics().setDepth(2);
    graficosBorde.lineStyle(6, 0x38bdf8, 0.55);
    graficosBorde.strokeRect(3, 3, ancho - 6, alto - 6);
    graficosBorde.lineStyle(2, 0x94a3b8, 0.35);
    graficosBorde.strokeRect(12, 12, ancho - 24, alto - 24);

    // Referencia sutil del centro del mapa para orientarse en la cuadrícula
    graficosBorde.lineStyle(2, 0x38bdf8, 0.18);
    graficosBorde.strokeCircle(ancho / 2, alto / 2, 42);
  }

  private crearJugador(): void {
    const { ancho, alto } = equilibrio.mundo;
    const inicioX = Math.round(ancho / 2);
    const inicioY = Math.round(alto / 2);

    this.jugador = this.physics.add
      .sprite(inicioX, inicioY, `jugador_${this.personajeActual.id}`)
      .setOrigin(0.5, 0.82)
      .setDepth(20)
      .setCollideWorldBounds(true);

    const radio = equilibrio.jugador.radioColision;
    const cuerpo = this.jugador.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(radio, this.jugador.width / 2 - radio, this.jugador.height * 0.65 - radio);

    // Cámara siguiendo al jugador con suavizado ligero y píxeles redondeados
    const camara = this.cameras.main;
    camara.setBounds(0, 0, ancho, alto);
    camara.startFollow(this.jugador, true, 0.14, 0.14);
    camara.centerOn(inicioX, inicioY);
    camara.setRoundPixels(true);
  }

  private crearGruposYColisiones(): void {
    this.grupoEnemigos = this.physics.add.group({
      maxSize: equilibrio.oleadaInicial.maxEnemigosActivos,
    });

    this.grupoProyectiles = this.physics.add.group({
      maxSize: 64,
    });

    // Emisor reutilizable de partículas pixeladas para golpes y eliminaciones
    this.emisorParticulas = this.add
      .particles(0, 0, 'particula_pixel', {
        speed: { min: 40, max: 130 },
        angle: { min: 0, max: 360 },
        scale: { start: 1.2, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: 240,
        emitting: false,
      })
      .setDepth(35);

    this.physics.add.overlap(
      this.grupoProyectiles,
      this.grupoEnemigos,
      this.alImpactarProyectil,
      undefined,
      this
    );

    this.physics.add.overlap(
      this.jugador,
      this.grupoEnemigos,
      this.alTocarEnemigo,
      undefined,
      this
    );
  }

  private crearHUD(): void {
    const estiloBase: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: '#f8fafc',
      fontStyle: 'bold',
    };

    // Bloque superior izquierdo: barra de vida
    this.panelSuperiorIzq = this.add
      .rectangle(0, 0, 126, 36, 0x0f172a, 0.78)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x334155, 0.9)
      .setScrollFactor(0)
      .setDepth(100);

    this.etiquetaVida = this.add
      .text(0, 0, `${this.personajeActual.nombre.toUpperCase()} · VIDA`, {
        ...estiloBase,
        fontSize: '9px',
        color: '#94a3b8',
      })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(101);

    this.barraVidaFondo = this.add
      .rectangle(0, 0, 110, 12, 0x1e293b, 1)
      .setOrigin(0, 0)
      .setStrokeStyle(1, 0x475569, 1)
      .setScrollFactor(0)
      .setDepth(101);

    this.barraVidaRelleno = this.add
      .rectangle(0, 0, 108, 10, 0x22c55e, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(102);

    this.textoVida = this.add
      .text(0, 0, `${this.vidaActual}/${this.vidaMaxima}`, {
        ...estiloBase,
        fontSize: '9px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(103);

    // Bloque superior centro: cronómetro
    this.panelTiempo = this.add
      .rectangle(0, 0, 68, 28, 0x0f172a, 0.78)
      .setOrigin(0.5, 0)
      .setStrokeStyle(1, 0x334155, 0.9)
      .setScrollFactor(0)
      .setDepth(100);

    this.textoTiempo = this.add
      .text(0, 0, '00:00', {
        ...estiloBase,
        fontSize: '13px',
        color: '#f8fafc',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(101);

    // Bloque superior derecho: contador de bugs eliminados
    this.panelBajas = this.add
      .rectangle(0, 0, 92, 28, 0x0f172a, 0.78)
      .setOrigin(1, 0)
      .setStrokeStyle(1, 0x334155, 0.9)
      .setScrollFactor(0)
      .setDepth(100);

    this.textoBajas = this.add
      .text(0, 0, 'BUGS: 0', {
        ...estiloBase,
        fontSize: '11px',
        color: '#fca5a5',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(101);

    // Aviso sutil inferior para que el control se entienda sin instrucciones
    this.textoAyuda = this.add
      .text(0, 0, 'Arrastra para moverte · Disparo automático', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#cbd5e1',
        backgroundColor: '#0f172acc',
        padding: { left: 8, right: 8, top: 5, bottom: 5 },
      })
      .setOrigin(0.5, 1)
      .setScrollFactor(0)
      .setDepth(100);
  }

  private actualizarDisposicionUI(ancho: number, alto: number): void {
    const margenes: MargenesSeguros = obtenerMargenesSeguros(ancho, this.game.canvas);
    const padX = 10;
    const padY = 10;

    const ySuperior = margenes.arriba + padY;
    const xIzquierda = margenes.izquierda + padX;
    const xDerecha = ancho - margenes.derecha - padX;
    const yInferior = alto - margenes.abajo - 16;

    // Vida (arriba izquierda)
    this.panelSuperiorIzq.setPosition(xIzquierda, ySuperior);
    this.etiquetaVida.setPosition(xIzquierda + 8, ySuperior + 5);
    this.barraVidaFondo.setPosition(xIzquierda + 8, ySuperior + 18);
    this.barraVidaRelleno.setPosition(xIzquierda + 9, ySuperior + 19);
    this.textoVida.setPosition(xIzquierda + 63, ySuperior + 24);

    // Cronómetro (arriba centro)
    const centroX = Math.round(ancho / 2);
    this.panelTiempo.setPosition(centroX + 12, ySuperior);
    this.textoTiempo.setPosition(centroX + 12, ySuperior + 14);

    // Bajas (arriba derecha)
    this.panelBajas.setPosition(xDerecha, ySuperior);
    this.textoBajas.setPosition(xDerecha - 46, ySuperior + 14);

    // Ayuda inferior
    this.textoAyuda.setPosition(centroX, yInferior);

    // Reajustar overlay de fin de partida si está abierto
    if (this.fondoFinPartida && this.capaFinPartida) {
      this.fondoFinPartida.setPosition(ancho / 2, alto / 2).setSize(ancho, alto);
      this.capaFinPartida.setPosition(ancho / 2, alto / 2);
    }
  }

  private alRedimensionar(gameSize: Phaser.Structs.Size): void {
    const ancho = gameSize.width;
    const alto = gameSize.height;
    this.cameras.main.setViewport(0, 0, ancho, alto);
    this.actualizarDisposicionUI(ancho, alto);
  }

  public update(tiempo: number, delta: number): void {
    if (this.partidaTerminada) {
      return;
    }

    // Limitar saltos de delta si el navegador vuelve de segundo plano
    const deltaSeguro = Math.min(delta, 50);

    this.tiempoSobrevividoMs += deltaSeguro;
    this.actualizarTextoTiempo();

    this.actualizarJugador(tiempo, deltaSeguro);
    this.actualizarAparicionEnemigos(deltaSeguro);
    this.actualizarEnemigos(tiempo, deltaSeguro);
    this.actualizarArmaAutomatica(deltaSeguro);
    this.actualizarProyectiles();

    // Ocultar la pista de control en cuanto el jugador se mueva
    if (!this.ayudaOculta && this.joystick.obtenerHaMovido()) {
      this.ayudaOculta = true;
      this.tweens.add({
        targets: this.textoAyuda,
        alpha: 0,
        duration: 500,
        onComplete: () => this.textoAyuda.setVisible(false),
      });
    }
  }

  private actualizarJugador(tiempo: number, delta: number): void {
    const dir = this.joystick.obtenerDireccion();
    const velocidad = equilibrio.jugador.velocidadBase;
    const cuerpo = this.jugador.body as Phaser.Physics.Arcade.Body;

    cuerpo.setVelocity(dir.x * velocidad, dir.y * velocidad);

    const magnitud = Math.hypot(dir.x, dir.y);
    if (magnitud > 0.05) {
      if (Math.abs(dir.x) > 0.08) {
        this.jugador.setFlipX(dir.x < 0);
      }

      // Balanceo y rebote procedural por código (sin animación por fotogramas)
      this.faseCaminarJugador += (delta / 1000) * 14 * Math.max(0.5, magnitud);
      const balanceo = Math.sin(this.faseCaminarJugador);
      const rebote = Math.abs(Math.cos(this.faseCaminarJugador));
      this.jugador.setRotation(balanceo * 0.09);
      this.jugador.setScale(1 + rebote * 0.04, 1 - rebote * 0.05);
    } else {
      this.jugador.setRotation(Phaser.Math.Linear(this.jugador.rotation, 0, 0.2));
      this.jugador.setScale(
        Phaser.Math.Linear(this.jugador.scaleX, 1, 0.2),
        Phaser.Math.Linear(this.jugador.scaleY, 1, 0.2)
      );
    }

    // Parpadeo visual durante la invulnerabilidad tras recibir daño
    if (tiempo < this.invulnerableHasta) {
      this.jugador.setAlpha(Math.floor(tiempo / 70) % 2 === 0 ? 0.45 : 1);
    } else {
      this.jugador.setAlpha(1);
    }
  }

  private actualizarAparicionEnemigos(delta: number): void {
    const cfg = equilibrio.oleadaInicial;
    const minutos = this.tiempoSobrevividoMs / 60000;
    const intervaloActual = Math.max(
      cfg.intervaloMinimoMs,
      cfg.intervaloAparicionMs - minutos * cfg.reduccionPorMinutoMs
    );

    this.acumuladorAparicionMs += delta;
    if (this.acumuladorAparicionMs < intervaloActual) return;

    this.acumuladorAparicionMs -= intervaloActual;

    if (this.grupoEnemigos.countActive(true) >= cfg.maxEnemigosActivos) {
      return;
    }

    this.generarEnemigoFueraDeVista();
  }

  /**
   * Coloca cada enemigo siempre fuera del rectángulo visible de la cámara,
   * eligiendo solo bordes que queden dentro de los límites del mundo (1920x1080).
   */
  private generarEnemigoFueraDeVista(): void {
    const vista = this.cameras.main.worldView;
    const margen = equilibrio.oleadaInicial.margenFueraDeVista;
    const { ancho: anchoMundo, alto: altoMundo } = equilibrio.mundo;
    const bordeSeguro = 18;

    const bordesValidos: Array<'arriba' | 'abajo' | 'izquierda' | 'derecha'> = [];
    if (vista.top - margen >= bordeSeguro) bordesValidos.push('arriba');
    if (vista.bottom + margen <= altoMundo - bordeSeguro) bordesValidos.push('abajo');
    if (vista.left - margen >= bordeSeguro) bordesValidos.push('izquierda');
    if (vista.right + margen <= anchoMundo - bordeSeguro) bordesValidos.push('derecha');

    if (bordesValidos.length === 0) return;

    const borde = Phaser.Utils.Array.GetRandom(bordesValidos);
    let x = this.jugador.x;
    let y = this.jugador.y;

    const minX = Math.max(bordeSeguro, vista.left - margen);
    const maxX = Math.min(anchoMundo - bordeSeguro, vista.right + margen);
    const minY = Math.max(bordeSeguro, vista.top - margen);
    const maxY = Math.min(altoMundo - bordeSeguro, vista.bottom + margen);

    switch (borde) {
      case 'arriba':
        x = Phaser.Math.Between(Math.round(minX), Math.round(maxX));
        y = Math.max(bordeSeguro, vista.top - margen);
        break;
      case 'abajo':
        x = Phaser.Math.Between(Math.round(minX), Math.round(maxX));
        y = Math.min(altoMundo - bordeSeguro, vista.bottom + margen);
        break;
      case 'izquierda':
        x = Math.max(bordeSeguro, vista.left - margen);
        y = Phaser.Math.Between(Math.round(minY), Math.round(maxY));
        break;
      case 'derecha':
        x = Math.min(anchoMundo - bordeSeguro, vista.right + margen);
        y = Phaser.Math.Between(Math.round(minY), Math.round(maxY));
        break;
    }

    const enemigo = this.grupoEnemigos.get(
      x,
      y,
      `enemigo_${this.enemigoBase.id}`
    ) as EnemigoSprite | null;

    if (!enemigo) return;

    enemigo.enableBody(true, x, y, true, true);
    enemigo.setDepth(15);
    enemigo.setOrigin(0.5, 0.5);
    enemigo.clearTint();
    enemigo.setScale(1, 1);
    enemigo.setRotation(0);

    const radio = this.enemigoBase.radioColision;
    const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(radio, enemigo.width / 2 - radio, enemigo.height / 2 - radio);

    enemigo.vidaMaxima = this.enemigoBase.vida;
    enemigo.vidaActual = this.enemigoBase.vida;
    enemigo.danoContacto = this.enemigoBase.danoContacto;
    enemigo.velocidadBase = this.enemigoBase.velocidad;
    enemigo.empujeHasta = 0;
    enemigo.faseAnimacion = Phaser.Math.FloatBetween(0, Math.PI * 2);
  }

  private actualizarEnemigos(tiempo: number, delta: number): void {
    const objetivoX = this.jugador.x;
    const objetivoY = this.jugador.y - 6;

    for (const hijo of this.grupoEnemigos.getChildren()) {
      const enemigo = hijo as EnemigoSprite;
      if (!enemigo.active) continue;

      const cuerpo = enemigo.body as Phaser.Physics.Arcade.Body;
      const dx = objetivoX - enemigo.x;
      const dy = objetivoY - enemigo.y;

      if (tiempo >= enemigo.empujeHasta) {
        const distancia = Math.hypot(dx, dy) || 1;
        cuerpo.setVelocity(
          (dx / distancia) * enemigo.velocidadBase,
          (dy / distancia) * enemigo.velocidadBase
        );
      }

      enemigo.setFlipX(dx < 0);
      enemigo.faseAnimacion += (delta / 1000) * 11;
      enemigo.setRotation(Math.sin(enemigo.faseAnimacion) * 0.12);
    }
  }

  private actualizarArmaAutomatica(delta: number): void {
    const arma = this.personajeActual.arma;
    this.acumuladorDisparoMs += delta;

    if (this.acumuladorDisparoMs < arma.cadenciaMs) return;

    const objetivo = this.buscarEnemigoMasCercano(arma.alcance);
    if (!objetivo) return;

    this.acumuladorDisparoMs = 0;
    this.dispararProyectil(objetivo);
  }

  private buscarEnemigoMasCercano(alcanceMaximo: number): EnemigoSprite | null {
    let masCercano: EnemigoSprite | null = null;
    let distanciaMinSq = alcanceMaximo * alcanceMaximo;

    for (const hijo of this.grupoEnemigos.getChildren()) {
      const enemigo = hijo as EnemigoSprite;
      if (!enemigo.active) continue;

      const dx = enemigo.x - this.jugador.x;
      const dy = enemigo.y - (this.jugador.y - 8);
      const distSq = dx * dx + dy * dy;

      if (distSq <= distanciaMinSq) {
        distanciaMinSq = distSq;
        masCercano = enemigo;
      }
    }

    return masCercano;
  }

  private dispararProyectil(objetivo: EnemigoSprite): void {
    const arma = this.personajeActual.arma;
    const origenX = this.jugador.x;
    const origenY = this.jugador.y - 10;

    const proyectil = this.grupoProyectiles.get(
      origenX,
      origenY,
      'proyectil_disparo'
    ) as ProyectilSprite | null;

    if (!proyectil) return;

    proyectil.enableBody(true, origenX, origenY, true, true);
    proyectil.setDepth(18);
    proyectil.setOrigin(0.5, 0.5);

    const angulo = Phaser.Math.Angle.Between(origenX, origenY, objetivo.x, objetivo.y);
    proyectil.setRotation(angulo);

    const cuerpo = proyectil.body as Phaser.Physics.Arcade.Body;
    cuerpo.setCircle(5, proyectil.width / 2 - 5, proyectil.height / 2 - 5);
    cuerpo.setVelocity(
      Math.cos(angulo) * arma.velocidadProyectil,
      Math.sin(angulo) * arma.velocidadProyectil
    );

    proyectil.dano = arma.dano;
    proyectil.origenX = origenX;
    proyectil.origenY = origenY;
    proyectil.alcanceMaximo = arma.alcance * 1.15;
  }

  private actualizarProyectiles(): void {
    const { ancho, alto } = equilibrio.mundo;

    for (const hijo of this.grupoProyectiles.getChildren()) {
      const proyectil = hijo as ProyectilSprite;
      if (!proyectil.active) continue;

      const recorrido = Phaser.Math.Distance.Between(
        proyectil.origenX,
        proyectil.origenY,
        proyectil.x,
        proyectil.y
      );

      if (
        recorrido >= proyectil.alcanceMaximo ||
        proyectil.x < -20 ||
        proyectil.x > ancho + 20 ||
        proyectil.y < -20 ||
        proyectil.y > alto + 20
      ) {
        proyectil.disableBody(true, true);
      }
    }
  }

  private alImpactarProyectil(
    objetoProyectil:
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
    const proyectil = objetoProyectil as ProyectilSprite;
    const enemigo = objetoEnemigo as EnemigoSprite;

    if (!proyectil.active || !enemigo.active) return;

    proyectil.disableBody(true, true);
    enemigo.vidaActual -= proyectil.dano;

    // Breve destello blanco y pequeño empuje al recibir impacto (API Phaser 4)
    enemigo.setTint(0xffffff);
    enemigo.tintMode = Phaser.TintModes.FILL;
    this.time.delayedCall(equilibrio.feedback.duracionGolpeEnemigoMs, () => {
      if (enemigo.active) enemigo.clearTint();
    });

    const anguloEmpuje = Phaser.Math.Angle.Between(
      this.jugador.x,
      this.jugador.y,
      enemigo.x,
      enemigo.y
    );
    const cuerpoEnemigo = enemigo.body as Phaser.Physics.Arcade.Body;
    cuerpoEnemigo.setVelocity(
      Math.cos(anguloEmpuje) * equilibrio.feedback.empujeGolpe,
      Math.sin(anguloEmpuje) * equilibrio.feedback.empujeGolpe
    );
    enemigo.empujeHasta = this.time.now + equilibrio.feedback.duracionGolpeEnemigoMs;

    this.emisorParticulas.setParticleTint(0xfde68a);
    this.emisorParticulas.explode(4, enemigo.x, enemigo.y);

    if (enemigo.vidaActual <= 0) {
      this.emisorParticulas.setParticleTint(0xef4444);
      this.emisorParticulas.explode(10, enemigo.x, enemigo.y);
      enemigo.disableBody(true, true);
      this.enemigosEliminados += 1;
      this.textoBajas.setText(`BUGS: ${this.enemigosEliminados}`);
    }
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
    if (this.partidaTerminada) return;
    const enemigo = objetoEnemigo as EnemigoSprite;
    if (!enemigo.active) return;

    const ahora = this.time.now;
    if (ahora < this.invulnerableHasta) return;

    this.invulnerableHasta = ahora + equilibrio.jugador.invulnerabilidadMs;
    this.vidaActual = Math.max(0, this.vidaActual - enemigo.danoContacto);
    this.actualizarBarraVida();

    // Feedback visual de daño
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

    // Separar ligeramente al enemigo que ha golpeado
    const angulo = Phaser.Math.Angle.Between(this.jugador.x, this.jugador.y, enemigo.x, enemigo.y);
    const cuerpoEnemigo = enemigo.body as Phaser.Physics.Arcade.Body;
    cuerpoEnemigo.setVelocity(Math.cos(angulo) * 140, Math.sin(angulo) * 140);
    enemigo.empujeHasta = ahora + 160;

    if (this.vidaActual <= 0) {
      this.finalizarPartida();
    }
  }

  private actualizarBarraVida(): void {
    const proporcion = Phaser.Math.Clamp(this.vidaActual / this.vidaMaxima, 0, 1);
    this.barraVidaRelleno.width = Math.max(0, Math.round(108 * proporcion));

    if (proporcion > 0.5) {
      this.barraVidaRelleno.setFillStyle(0x22c55e, 1);
    } else if (proporcion > 0.25) {
      this.barraVidaRelleno.setFillStyle(0xf59e0b, 1);
    } else {
      this.barraVidaRelleno.setFillStyle(0xef4444, 1);
    }

    this.textoVida.setText(`${this.vidaActual}/${this.vidaMaxima}`);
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

  private finalizarPartida(): void {
    this.partidaTerminada = true;
    this.joystick.establecerHabilitado(false);

    // Detener física y movimiento
    this.physics.pause();
    this.jugador.setTint(0xef4444).setAlpha(0.85);

    const ancho = this.scale.width;
    const alto = this.scale.height;

    this.fondoFinPartida = this.add
      .rectangle(ancho / 2, alto / 2, ancho, alto, 0x020617, 0.72)
      .setScrollFactor(0)
      .setDepth(200)
      .setInteractive();

    const tarjeta = this.add
      .rectangle(0, 0, 276, 224, 0x0f172a, 0.96)
      .setStrokeStyle(2, 0xef4444, 0.95);

    const titulo = this.add
      .text(0, -72, 'FIN DE PARTIDA', {
        fontFamily: 'monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#f87171',
      })
      .setOrigin(0.5);

    const subtitulo = this.add
      .text(0, -44, 'Los bugs han tumbado producción', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);

    const resumen = this.add
      .text(
        0,
        -4,
        `Tiempo: ${this.textoTiempo.text}\nBugs resueltos: ${this.enemigosEliminados}`,
        {
          fontFamily: 'monospace',
          fontSize: '13px',
          color: '#f8fafc',
          align: 'center',
          lineSpacing: 6,
        }
      )
      .setOrigin(0.5);

    const botonFondo = this.add
      .rectangle(0, 66, 188, 44, 0x0284c7, 1)
      .setStrokeStyle(2, 0x7dd3fc, 1)
      .setInteractive({ useHandCursor: true });

    const botonTexto = this.add
      .text(0, 66, 'REINTENTAR', {
        fontFamily: 'monospace',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    botonFondo.on('pointerover', () => botonFondo.setFillStyle(0x0369a1, 1));
    botonFondo.on('pointerout', () => botonFondo.setFillStyle(0x0284c7, 1));
    botonFondo.on('pointerdown', () => {
      botonFondo.setFillStyle(0x38bdf8, 1);
      this.reiniciarPartida();
    });

    this.capaFinPartida = this.add
      .container(ancho / 2, alto / 2, [
        tarjeta,
        titulo,
        subtitulo,
        resumen,
        botonFondo,
        botonTexto,
      ])
      .setScrollFactor(0)
      .setDepth(201);

    // Atajos de teclado por evento en PC para reiniciar sin perder pulsaciones rápidas
    if (this.input.keyboard) {
      this.input.keyboard.once('keydown-SPACE', this.reiniciarPartida, this);
      this.input.keyboard.once('keydown-ENTER', this.reiniciarPartida, this);
    }
  }

  private reiniciarPartida(): void {
    if (!this.partidaTerminada) return;
    this.scene.restart();
  }

  private alCerrarEscena(): void {
    this.scale.off('resize', this.alRedimensionar, this);
    this.input.keyboard?.off('keydown-SPACE', this.reiniciarPartida, this);
    this.input.keyboard?.off('keydown-ENTER', this.reiniciarPartida, this);
    this.joystick?.destruir();
  }
}

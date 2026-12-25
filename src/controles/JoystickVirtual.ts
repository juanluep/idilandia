import Phaser from 'phaser';
import type { Vector2D } from '../tipos';

export interface ConfigJoystick {
  radioExterior: number;
  radioInterior: number;
  zonaMuerta: number;
}

/**
 * Joystick virtual flotante para un solo pulgar + respaldo de teclado (WASD / flechas).
 * Aparece exactamente donde el usuario apoya el dedo y desaparece al soltarlo.
 */
export class JoystickVirtual {
  private readonly escena: Phaser.Scene;
  private readonly config: ConfigJoystick;
  private readonly base: Phaser.GameObjects.Arc;
  private readonly palanca: Phaser.GameObjects.Arc;

  private punteroActivo: Phaser.Input.Pointer | null = null;
  private origenX = 0;
  private origenY = 0;
  private direccionTactil: Vector2D = { x: 0, y: 0 };
  private habilitado = true;
  private haMovidoAlgunaVez = false;

  private teclasFlechas?: Phaser.Types.Input.Keyboard.CursorKeys;
  private teclasWasd?: {
    arriba: Phaser.Input.Keyboard.Key;
    abajo: Phaser.Input.Keyboard.Key;
    izquierda: Phaser.Input.Keyboard.Key;
    derecha: Phaser.Input.Keyboard.Key;
  };

  constructor(escena: Phaser.Scene, config: ConfigJoystick) {
    this.escena = escena;
    this.config = config;

    // Círculo exterior del joystick (fijo en pantalla)
    this.base = escena.add
      .circle(0, 0, config.radioExterior, 0xffffff, 0.14)
      .setStrokeStyle(2, 0xffffff, 0.4)
      .setScrollFactor(0)
      .setDepth(150)
      .setVisible(false);

    // Botón interior del joystick
    this.palanca = escena.add
      .circle(0, 0, config.radioInterior, 0x38bdf8, 0.65)
      .setStrokeStyle(2, 0xe0f2fe, 0.9)
      .setScrollFactor(0)
      .setDepth(151)
      .setVisible(false);

    this.configurarTeclado();
    this.configurarPunteros();
  }

  private configurarTeclado(): void {
    const teclado = this.escena.input.keyboard;
    if (!teclado) return;

    this.teclasFlechas = teclado.createCursorKeys();
    this.teclasWasd = {
      arriba: teclado.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      abajo: teclado.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      izquierda: teclado.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      derecha: teclado.addKey(Phaser.Input.Keyboard.KeyCodes.D),
    };
  }

  private configurarPunteros(): void {
    this.escena.input.on('pointerdown', this.alPulsar, this);
    this.escena.input.on('pointermove', this.alMover, this);
    this.escena.input.on('pointerup', this.alSoltar, this);
    this.escena.input.on('pointerupoutside', this.alSoltar, this);
    this.escena.input.on('gameout', this.alSalirDelLienzo, this);
  }

  private alPulsar(
    puntero: Phaser.Input.Pointer,
    objetosBajoPuntero: Phaser.GameObjects.GameObject[]
  ): void {
    if (!this.habilitado) return;
    // No activar el joystick si el usuario pulsó un botón interactivo del HUD
    if (objetosBajoPuntero.length > 0) return;
    if (this.punteroActivo !== null) return;

    this.punteroActivo = puntero;
    this.origenX = puntero.x;
    this.origenY = puntero.y;
    this.direccionTactil = { x: 0, y: 0 };

    this.base.setPosition(this.origenX, this.origenY).setVisible(true);
    this.palanca.setPosition(this.origenX, this.origenY).setVisible(true);
  }

  private alMover(puntero: Phaser.Input.Pointer): void {
    if (!this.habilitado) return;
    if (!this.punteroActivo || this.punteroActivo.id !== puntero.id) return;

    const dx = puntero.x - this.origenX;
    const dy = puntero.y - this.origenY;
    const distancia = Math.hypot(dx, dy);

    if (distancia <= this.config.zonaMuerta) {
      this.direccionTactil = { x: 0, y: 0 };
      this.palanca.setPosition(this.origenX + dx, this.origenY + dy);
      return;
    }

    const radioMax = this.config.radioExterior;
    const distanciaLimitada = Math.min(distancia, radioMax);
    const nx = dx / distancia;
    const ny = dy / distancia;
    const intensidad = Math.min(1, (distanciaLimitada - this.config.zonaMuerta) / (radioMax - this.config.zonaMuerta));

    this.palanca.setPosition(
      this.origenX + nx * distanciaLimitada,
      this.origenY + ny * distanciaLimitada
    );

    this.direccionTactil = {
      x: nx * intensidad,
      y: ny * intensidad,
    };
    this.haMovidoAlgunaVez = true;
  }

  private alSoltar(puntero: Phaser.Input.Pointer): void {
    if (!this.punteroActivo || this.punteroActivo.id !== puntero.id) return;
    this.reiniciarTactil();
  }

  private alSalirDelLienzo(): void {
    // Si el puntero ya no está pulsado al salir o perder foco, evitamos dejarlo atascado
    if (this.punteroActivo && !this.punteroActivo.isDown) {
      this.reiniciarTactil();
    }
  }

  public reiniciarTactil(): void {
    this.punteroActivo = null;
    this.direccionTactil = { x: 0, y: 0 };
    this.base.setVisible(false);
    this.palanca.setVisible(false);
  }

  public establecerHabilitado(valor: boolean): void {
    this.habilitado = valor;
    if (!valor) {
      this.reiniciarTactil();
    }
  }

  public obtenerHaMovido(): boolean {
    return this.haMovidoAlgunaVez;
  }

  /** Devuelve el vector de dirección actual combinando joystick táctil y teclado */
  public obtenerDireccion(): Vector2D {
    if (!this.habilitado) {
      return { x: 0, y: 0 };
    }

    if (this.punteroActivo !== null) {
      // Salvaguarda para gestos del sistema en iOS/Android que cancelen el toque sin pointerup
      if (!this.punteroActivo.isDown) {
        this.reiniciarTactil();
      } else {
        return { ...this.direccionTactil };
      }
    }

    let kx = 0;
    let ky = 0;

    if (this.teclasFlechas?.left.isDown || this.teclasWasd?.izquierda.isDown) kx -= 1;
    if (this.teclasFlechas?.right.isDown || this.teclasWasd?.derecha.isDown) kx += 1;
    if (this.teclasFlechas?.up.isDown || this.teclasWasd?.arriba.isDown) ky -= 1;
    if (this.teclasFlechas?.down.isDown || this.teclasWasd?.abajo.isDown) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const magnitud = Math.hypot(kx, ky);
      this.haMovidoAlgunaVez = true;
      return { x: kx / magnitud, y: ky / magnitud };
    }

    return { x: 0, y: 0 };
  }

  public destruir(): void {
    this.escena.input.off('pointerdown', this.alPulsar, this);
    this.escena.input.off('pointermove', this.alMover, this);
    this.escena.input.off('pointerup', this.alSoltar, this);
    this.escena.input.off('pointerupoutside', this.alSoltar, this);
    this.escena.input.off('gameout', this.alSalirDelLienzo, this);
    this.base.destroy();
    this.palanca.destroy();
  }
}

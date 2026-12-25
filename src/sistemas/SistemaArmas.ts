import Phaser from 'phaser';
import type { DatosPersonaje } from '../tipos';

export interface ObjetivoCombate extends Phaser.Physics.Arcade.Sprite {
  vidaActual: number;
  vidaMaxima: number;
  esJefe?: boolean;
}

export interface EstadisticasArma {
  dano: number;
  recargaMs: number;
  escalaAtaque: number;
  especialActivo: boolean;
}

export interface ContextoArmas {
  escena: Phaser.Scene;
  personaje: DatosPersonaje;
  anchoMundo: number;
  altoMundo: number;
  obtenerJugador: () => Phaser.Physics.Arcade.Sprite;
  obtenerEnemigosActivos: () => ObjetivoCombate[];
  obtenerEstadisticas: () => EstadisticasArma;
  danarObjetivo: (
    objetivo: ObjetivoCombate,
    dano: number,
    origenX: number,
    origenY: number,
    empuje?: number
  ) => void;
  confundirCercanos: (radio: number, duracionMs: number) => void;
  ralentizarTodos: (duracionMs: number) => void;
  activarVelocidadDoble: (duracionMs: number) => void;
}

interface ProyectilActivo {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  dano: number;
  radio: number;
  origenX: number;
  origenY: number;
  alcanceMaximo: number;
  velocidadGiro: number;
  rebotesRestantes: number;
  perforante: boolean;
  golpeados: Set<ObjetivoCombate>;
}

interface ZonaPersistente {
  x: number;
  y: number;
  radio: number;
  dano: number;
  expiraEnMs: number;
  siguienteTickMs: number;
  intervaloTickMs: number;
  graficos: Phaser.GameObjects.Graphics;
  icono?: Phaser.GameObjects.Image;
  color: number;
}

interface RobotApoyo {
  sprite: Phaser.GameObjects.Image;
  offsetX: number;
  offsetY: number;
  acumuladorDisparoMs: number;
  fase: number;
}

/**
 * Implementa los 5 comportamientos de arma del diseño (+ variantes rastro y área aleatoria)
 * junto con las habilidades especiales de nivel 5 de los 10 personajes.
 */
export class SistemaArmas {
  private readonly ctx: ContextoArmas;
  private readonly claveProyectil: string;

  private tiempoMs = 0;
  private acumuladorDisparoMs = 0;
  private acumuladorEspecialMs = 0;

  private proyectiles: ProyectilActivo[] = [];
  private zonas: ZonaPersistente[] = [];
  private orbitas: Phaser.GameObjects.Image[] = [];
  private anguloOrbita = 0;
  private cooldownOrbitaPorObjetivo = new WeakMap<ObjetivoCombate, number>();
  private robots: RobotApoyo[] = [];

  private ultimaPosJugadorX = 0;
  private ultimaPosJugadorY = 0;

  constructor(ctx: ContextoArmas) {
    this.ctx = ctx;
    this.claveProyectil = ctx.escena.textures.exists(`proyectil_${ctx.personaje.id}`)
      ? `proyectil_${ctx.personaje.id}`
      : 'proyectil_juan';

    const jugador = ctx.obtenerJugador();
    this.ultimaPosJugadorX = jugador.x;
    this.ultimaPosJugadorY = jugador.y;

    this.inicializarTipoArma();
  }

  private inicializarTipoArma(): void {
    const tipo = this.ctx.personaje.arma.tipo;
    if (tipo === 'orbita') {
      this.sincronizarOrbitas(2);
    } else if (tipo === 'apoyo') {
      this.crearRobotApoyo(-46, -34);
    }
  }

  private sincronizarOrbitas(cantidadDeseada: number): void {
    while (this.orbitas.length < cantidadDeseada) {
      const orb = this.ctx.escena.add
        .image(0, 0, this.claveProyectil)
        .setDepth(30)
        .setOrigin(0.5, 0.5);
      this.orbitas.push(orb);
    }
  }

  private crearRobotApoyo(offsetX: number, offsetY: number): void {
    const escena = this.ctx.escena;
    const jugador = this.ctx.obtenerJugador();
    const claveRobot = escena.textures.exists('sprite_juanlu_robot')
      ? 'sprite_juanlu_robot'
      : 'proyectil_juanlu';

    const sprite = escena.add
      .image(jugador.x + offsetX, jugador.y + offsetY, claveRobot)
      .setDepth(27)
      .setOrigin(0.5, 0.85);

    if (claveRobot === 'sprite_juanlu_robot') {
      sprite.setScale(52 / sprite.height);
    } else {
      sprite.setScale(1.4);
    }

    this.robots.push({
      sprite,
      offsetX,
      offsetY,
      acumuladorDisparoMs: 0,
      fase: this.robots.length * Math.PI,
    });
  }

  public actualizar(deltaMs: number): void {
    this.tiempoMs += deltaMs;
    const stats = this.ctx.obtenerEstadisticas();
    const tipo = this.ctx.personaje.arma.tipo;

    this.actualizarEspecialPeriodico(deltaMs, stats);

    switch (tipo) {
      case 'disparo':
      case 'rebote':
        this.actualizarDisparoORebote(deltaMs, stats, tipo === 'rebote');
        break;
      case 'area':
        this.actualizarArea(deltaMs, stats);
        break;
      case 'area_aleatoria':
        this.actualizarAreaAleatoria(deltaMs, stats);
        break;
      case 'orbita':
        this.actualizarOrbitas(deltaMs, stats);
        break;
      case 'rastro':
        this.actualizarRastro(deltaMs, stats);
        break;
      case 'apoyo':
        this.actualizarApoyo(deltaMs, stats);
        break;
    }

    this.actualizarProyectiles(deltaMs);
    this.actualizarZonasPersistentes();
  }

  private actualizarEspecialPeriodico(deltaMs: number, stats: EstadisticasArma): void {
    if (!stats.especialActivo) return;
    const id = this.ctx.personaje.id;

    if (id === 'enrique' && this.orbitas.length < 4) {
      this.sincronizarOrbitas(4);
    }
    if (id === 'juanlu' && this.robots.length < 2) {
      this.crearRobotApoyo(46, -34);
    }

    // Habilidades periódicas cada 20 s / 25 s
    if (id === 'eduardo' || id === 'pablo' || id === 'cesar' || id === 'vicky') {
      this.acumuladorEspecialMs += deltaMs;
      const intervalo = id === 'vicky' ? 25000 : 20000;
      if (this.acumuladorEspecialMs < intervalo) return;
      this.acumuladorEspecialMs = 0;

      const jugador = this.ctx.obtenerJugador();
      if (id === 'eduardo') {
        this.ctx.activarVelocidadDoble(5000);
        this.lanzarOndaVisual(jugador.x, jugador.y - 26, 95, 0x22c55e);
      } else if (id === 'pablo') {
        this.ctx.confundirCercanos(185, 3000);
        this.lanzarOndaVisual(jugador.x, jugador.y - 26, 185, 0xef4444);
      } else if (id === 'cesar') {
        this.ctx.confundirCercanos(195, 3000);
        this.lanzarOndaVisual(jugador.x, jugador.y - 26, 195, 0xc084fc);
      } else if (id === 'vicky') {
        this.ctx.ralentizarTodos(4000);
        this.lanzarOndaVisual(jugador.x, jugador.y - 26, 230, 0xfde047);
      }
    }
  }

  private actualizarDisparoORebote(
    deltaMs: number,
    stats: EstadisticasArma,
    esRebote: boolean
  ): void {
    this.acumuladorDisparoMs += deltaMs;
    if (this.acumuladorDisparoMs < stats.recargaMs) return;

    const jugador = this.ctx.obtenerJugador();
    const origenX = jugador.x;
    const origenY = jugador.y - 34;
    const alcance = this.ctx.personaje.arma.alcance * stats.escalaAtaque;
    const objetivo = this.buscarMasCercano(origenX, origenY, alcance);
    if (!objetivo) return;

    this.acumuladorDisparoMs = 0;
    const anguloBase = Phaser.Math.Angle.Between(origenX, origenY, objetivo.x, objetivo.y);
    const id = this.ctx.personaje.id;

    // Juan Nv. 5 ("Tapa extra"): dispara 2 montaditos en abanico
    if (id === 'juan' && stats.especialActivo) {
      this.lanzarProyectil(origenX, origenY, anguloBase - 0.2, stats, false, false);
      this.lanzarProyectil(origenX, origenY, anguloBase + 0.2, stats, false, false);
      return;
    }

    const perforante = id === 'oliver' && stats.especialActivo;
    this.lanzarProyectil(origenX, origenY, anguloBase, stats, esRebote, perforante);
  }

  private lanzarProyectil(
    origenX: number,
    origenY: number,
    angulo: number,
    stats: EstadisticasArma,
    esRebote: boolean,
    perforante: boolean
  ): void {
    const arma = this.ctx.personaje.arma;
    const velocidad = arma.velocidadProyectil || 330;
    const sprite = this.ctx.escena.add
      .image(origenX, origenY, this.claveProyectil)
      .setDepth(28)
      .setOrigin(0.5, 0.5)
      .setScale(stats.escalaAtaque);

    const gira = esRebote || this.ctx.personaje.id === 'enrique';
    sprite.setRotation(gira ? 0 : angulo);

    const rebotesBase = esRebote ? 2 : 0;
    const bonusRuben = esRebote && this.ctx.personaje.id === 'ruben' && stats.especialActivo ? 3 : 0;

    this.proyectiles.push({
      sprite,
      vx: Math.cos(angulo) * velocidad,
      vy: Math.sin(angulo) * velocidad,
      dano: stats.dano,
      radio: 14 * stats.escalaAtaque,
      origenX,
      origenY,
      alcanceMaximo: arma.alcance * stats.escalaAtaque * (esRebote ? 1.8 : 1.18),
      velocidadGiro: gira ? 11 : 0,
      rebotesRestantes: rebotesBase + bonusRuben,
      perforante,
      golpeados: new Set<ObjetivoCombate>(),
    });
  }

  private actualizarArea(deltaMs: number, stats: EstadisticasArma): void {
    this.acumuladorDisparoMs += deltaMs;
    if (this.acumuladorDisparoMs < stats.recargaMs) return;
    this.acumuladorDisparoMs = 0;

    const jugador = this.ctx.obtenerJugador();
    const cx = jugador.x;
    const cy = jugador.y - 26;
    const bonusMike = this.ctx.personaje.id === 'mike' && stats.especialActivo ? 1.4 : 1;
    const radio = this.ctx.personaje.arma.alcance * stats.escalaAtaque * bonusMike;

    this.lanzarOndaVisual(cx, cy, radio, 0x38bdf8);

    // Mini iconos SQL girando brevemente sobre el borde del pulso
    for (let i = 0; i < 4; i++) {
      const ang = (Math.PI / 2) * i + this.tiempoMs * 0.002;
      const ico = this.ctx.escena.add
        .image(cx + Math.cos(ang) * radio * 0.65, cy + Math.sin(ang) * radio * 0.65, this.claveProyectil)
        .setDepth(27)
        .setScale(0.85 * stats.escalaAtaque);
      this.ctx.escena.tweens.add({
        targets: ico,
        alpha: 0,
        scale: 0.4,
        duration: 280,
        onComplete: () => ico.destroy(),
      });
    }

    const radioSq = radio * radio;
    for (const enemigo of this.ctx.obtenerEnemigosActivos()) {
      const dx = enemigo.x - cx;
      const dy = enemigo.y - cy;
      if (dx * dx + dy * dy <= radioSq) {
        this.ctx.danarObjetivo(enemigo, stats.dano, cx, cy, 110);
      }
    }
  }

  private actualizarAreaAleatoria(deltaMs: number, stats: EstadisticasArma): void {
    this.acumuladorDisparoMs += deltaMs;
    if (this.acumuladorDisparoMs < stats.recargaMs) return;
    this.acumuladorDisparoMs = 0;

    const jugador = this.ctx.obtenerJugador();
    const alcance = this.ctx.personaje.arma.alcance * stats.escalaAtaque;
    const cercanos = this.ctx
      .obtenerEnemigosActivos()
      .filter((e) => Phaser.Math.Distance.Between(jugador.x, jugador.y, e.x, e.y) <= alcance + 45);

    let tx: number;
    let ty: number;
    if (cercanos.length > 0 && Math.random() < 0.72) {
      const elegido = Phaser.Utils.Array.GetRandom(cercanos);
      tx = elegido.x + Phaser.Math.Between(-24, 24);
      ty = elegido.y + Phaser.Math.Between(-24, 24);
    } else {
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(42, alcance);
      tx = Phaser.Math.Clamp(jugador.x + Math.cos(ang) * dist, 48, this.ctx.anchoMundo - 48);
      ty = Phaser.Math.Clamp(jugador.y + Math.sin(ang) * dist, 180, this.ctx.altoMundo - 48);
    }

    const radio = 50 * stats.escalaAtaque;
    const graficos = this.ctx.escena.add.graphics().setDepth(14);
    const icono = this.ctx.escena.add
      .image(tx, ty, this.claveProyectil)
      .setDepth(15)
      .setScale(1.15 * stats.escalaAtaque)
      .setAlpha(0.85);

    this.zonas.push({
      x: tx,
      y: ty,
      radio,
      dano: stats.dano * 0.65,
      expiraEnMs: this.tiempoMs + 2100,
      siguienteTickMs: this.tiempoMs,
      intervaloTickMs: 420,
      graficos,
      icono,
      color: 0xc084fc,
    });
  }

  private actualizarOrbitas(deltaMs: number, stats: EstadisticasArma): void {
    const jugador = this.ctx.obtenerJugador();
    const cx = jugador.x;
    const cy = jugador.y - 30;
    const factorVel = Math.max(0.7, 500 / Math.max(180, stats.recargaMs));
    this.anguloOrbita += (deltaMs / 1000) * 3.1 * factorVel;

    const radioOrbita = this.ctx.personaje.arma.alcance * stats.escalaAtaque;
    const radioImpacto = 20 * stats.escalaAtaque;
    const enemigos = this.ctx.obtenerEnemigosActivos();

    for (let i = 0; i < this.orbitas.length; i++) {
      const ang = this.anguloOrbita + (Math.PI * 2 * i) / this.orbitas.length;
      const ox = cx + Math.cos(ang) * radioOrbita;
      const oy = cy + Math.sin(ang) * radioOrbita;
      const orb = this.orbitas[i];
      orb.setPosition(ox, oy).setScale(stats.escalaAtaque).setRotation(ang * 1.4);

      for (const enemigo of enemigos) {
        if (!enemigo.active) continue;
        const listoEn = this.cooldownOrbitaPorObjetivo.get(enemigo) ?? 0;
        if (this.tiempoMs < listoEn) continue;

        const dist = Phaser.Math.Distance.Between(ox, oy, enemigo.x, enemigo.y);
        if (dist <= radioImpacto + 14) {
          this.cooldownOrbitaPorObjetivo.set(enemigo, this.tiempoMs + stats.recargaMs);
          this.ctx.danarObjetivo(enemigo, stats.dano, cx, cy, 75);
        }
      }
    }
  }

  private actualizarRastro(deltaMs: number, stats: EstadisticasArma): void {
    const jugador = this.ctx.obtenerJugador();
    const movido = Phaser.Math.Distance.Between(
      this.ultimaPosJugadorX,
      this.ultimaPosJugadorY,
      jugador.x,
      jugador.y
    );

    this.acumuladorDisparoMs += deltaMs;
    // Si Eduardo está corriendo suelta rastro rápido; si está quieto apenas deja marca (mantiene dificultad AFK)
    const intervaloEfectivo = movido > 1.5 ? stats.recargaMs : stats.recargaMs * 3.4;
    if (this.acumuladorDisparoMs < intervaloEfectivo) {
      this.ultimaPosJugadorX = jugador.x;
      this.ultimaPosJugadorY = jugador.y;
      return;
    }

    this.acumuladorDisparoMs = 0;
    this.ultimaPosJugadorX = jugador.x;
    this.ultimaPosJugadorY = jugador.y;

    const radio = (movido > 1.5 ? 30 : 20) * stats.escalaAtaque;
    const graficos = this.ctx.escena.add.graphics().setDepth(13);
    const icono = this.ctx.escena.add
      .image(jugador.x, jugador.y - 6, this.claveProyectil)
      .setDepth(14)
      .setScale(0.75 * stats.escalaAtaque)
      .setAlpha(0.7);

    this.zonas.push({
      x: jugador.x,
      y: jugador.y - 6,
      radio,
      dano: stats.dano,
      expiraEnMs: this.tiempoMs + 2400,
      siguienteTickMs: this.tiempoMs,
      intervaloTickMs: 440,
      graficos,
      icono,
      color: 0x22c55e,
    });
  }

  private actualizarApoyo(deltaMs: number, stats: EstadisticasArma): void {
    const jugador = this.ctx.obtenerJugador();
    const dt = deltaMs / 1000;
    const alcance = this.ctx.personaje.arma.alcance * stats.escalaAtaque;

    for (const bot of this.robots) {
      bot.fase += dt * 4.2;
      const destinoX = jugador.x + bot.offsetX;
      const destinoY = jugador.y + bot.offsetY + Math.sin(bot.fase) * 4;
      bot.sprite.x = Phaser.Math.Linear(bot.sprite.x, destinoX, 0.14);
      bot.sprite.y = Phaser.Math.Linear(bot.sprite.y, destinoY, 0.14);

      bot.acumuladorDisparoMs += deltaMs;
      if (bot.acumuladorDisparoMs < stats.recargaMs) continue;

      const objetivo = this.buscarMasCercano(bot.sprite.x, bot.sprite.y - 16, alcance);
      if (!objetivo) continue;

      bot.acumuladorDisparoMs = 0;
      bot.sprite.setFlipX(objetivo.x < bot.sprite.x);
      const angulo = Phaser.Math.Angle.Between(
        bot.sprite.x,
        bot.sprite.y - 16,
        objetivo.x,
        objetivo.y
      );
      this.lanzarProyectil(bot.sprite.x, bot.sprite.y - 16, angulo, stats, false, false);
    }
  }

  private actualizarProyectiles(deltaMs: number): void {
    const dt = deltaMs / 1000;
    const enemigos = this.ctx.obtenerEnemigosActivos();

    for (let i = this.proyectiles.length - 1; i >= 0; i--) {
      const p = this.proyectiles[i];
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;

      if (p.velocidadGiro !== 0) {
        p.sprite.rotation += p.velocidadGiro * dt;
      }

      let destruir = false;
      for (const enemigo of enemigos) {
        if (!enemigo.active || p.golpeados.has(enemigo)) continue;
        const radioObj = enemigo.esJefe ? 42 : 16;
        const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, enemigo.x, enemigo.y);
        if (dist <= p.radio + radioObj) {
          p.golpeados.add(enemigo);
          this.ctx.danarObjetivo(enemigo, p.dano, p.sprite.x, p.sprite.y, 85);

          if (p.rebotesRestantes > 0) {
            p.rebotesRestantes -= 1;
            const siguiente = this.buscarMasCercanoExcluyendo(
              p.sprite.x,
              p.sprite.y,
              250,
              p.golpeados
            );
            const rapidez = Math.hypot(p.vx, p.vy) || 320;
            if (siguiente) {
              const ang = Phaser.Math.Angle.Between(p.sprite.x, p.sprite.y, siguiente.x, siguiente.y);
              p.vx = Math.cos(ang) * rapidez;
              p.vy = Math.sin(ang) * rapidez;
            } else {
              // Si no hay otro objetivo distinto, rebota en ángulo inverso y permite volver a golpear
              p.vx = -p.vx;
              p.vy = -p.vy;
              p.golpeados.clear();
              p.golpeados.add(enemigo);
            }
            p.origenX = p.sprite.x;
            p.origenY = p.sprite.y;
          } else if (!p.perforante) {
            destruir = true;
            break;
          }
        }
      }

      const recorrido = Phaser.Math.Distance.Between(p.origenX, p.origenY, p.sprite.x, p.sprite.y);
      if (
        destruir ||
        recorrido >= p.alcanceMaximo ||
        p.sprite.x < -30 ||
        p.sprite.x > this.ctx.anchoMundo + 30 ||
        p.sprite.y < -30 ||
        p.sprite.y > this.ctx.altoMundo + 30
      ) {
        p.sprite.destroy();
        this.proyectiles.splice(i, 1);
      }
    }
  }

  private actualizarZonasPersistentes(): void {
    const enemigos = this.ctx.obtenerEnemigosActivos();

    for (let i = this.zonas.length - 1; i >= 0; i--) {
      const z = this.zonas[i];
      const restante = z.expiraEnMs - this.tiempoMs;
      if (restante <= 0) {
        z.graficos.destroy();
        z.icono?.destroy();
        this.zonas.splice(i, 1);
        continue;
      }

      const alfa = Phaser.Math.Clamp(restante / 800, 0.15, 0.42);
      z.graficos.clear();
      z.graficos.fillStyle(z.color, alfa * 0.65);
      z.graficos.fillCircle(z.x, z.y, z.radio);
      z.graficos.lineStyle(2, z.color, Math.min(0.9, alfa * 1.9));
      z.graficos.strokeCircle(z.x, z.y, z.radio);
      if (z.icono) {
        z.icono.setAlpha(Math.min(0.85, alfa * 2.2));
      }

      if (this.tiempoMs >= z.siguienteTickMs) {
        z.siguienteTickMs = this.tiempoMs + z.intervaloTickMs;
        for (const enemigo of enemigos) {
          if (!enemigo.active) continue;
          const radioObj = enemigo.esJefe ? 36 : 14;
          const dist = Phaser.Math.Distance.Between(z.x, z.y, enemigo.x, enemigo.y);
          if (dist <= z.radio + radioObj) {
            this.ctx.danarObjetivo(enemigo, z.dano, z.x, z.y, 25);
          }
        }
      }
    }
  }

  private lanzarOndaVisual(x: number, y: number, radioMax: number, color: number): void {
    const anillo = this.ctx.escena.add
      .circle(x, y, 14, color, 0.16)
      .setStrokeStyle(3, color, 0.9)
      .setDepth(26);
    this.ctx.escena.tweens.add({
      targets: anillo,
      scale: radioMax / 14,
      alpha: 0,
      duration: 280,
      ease: 'Cubic.Out',
      onComplete: () => anillo.destroy(),
    });
  }

  private buscarMasCercano(x: number, y: number, alcance: number): ObjetivoCombate | null {
    let mejor: ObjetivoCombate | null = null;
    let minSq = alcance * alcance;
    for (const e of this.ctx.obtenerEnemigosActivos()) {
      if (!e.active) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= minSq) {
        minSq = d2;
        mejor = e;
      }
    }
    return mejor;
  }

  private buscarMasCercanoExcluyendo(
    x: number,
    y: number,
    alcance: number,
    excluidos: Set<ObjetivoCombate>
  ): ObjetivoCombate | null {
    let mejor: ObjetivoCombate | null = null;
    let minSq = alcance * alcance;
    for (const e of this.ctx.obtenerEnemigosActivos()) {
      if (!e.active || excluidos.has(e)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= minSq) {
        minSq = d2;
        mejor = e;
      }
    }
    return mejor;
  }

  public destruir(): void {
    for (const p of this.proyectiles) p.sprite.destroy();
    for (const z of this.zonas) {
      z.graficos.destroy();
      z.icono?.destroy();
    }
    for (const o of this.orbitas) o.destroy();
    for (const r of this.robots) r.sprite.destroy();
    this.proyectiles = [];
    this.zonas = [];
    this.orbitas = [];
    this.robots = [];
  }
}

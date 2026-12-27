import Phaser from 'phaser';
import datosTextosRaw from '../data/textos.json';
import type {
  DatosEquilibrio,
  DatosOficina,
  TipoActualizacionInNube,
} from '../tipos';
import { sonido } from '../utils/sonido';

interface TextosUrgenciaJefes {
  frasesUrgenciaJefes?: {
    oliver?: string[];
    cesar?: string[];
  };
}

const textosUrgencia = datosTextosRaw as TextosUrgenciaJefes;

export interface EstadoGanttUI {
  recogidos: number;
  objetivo: number;
  proporcionTiempo: number;
  retrasado: boolean;
}

export interface EstadoActualizacionUI {
  activa: boolean;
  tipo: TipoActualizacionInNube | null;
  titulo: string;
  restanteS: number;
}

export interface ContextoSabor {
  escena: Phaser.Scene;
  equilibrio: DatosEquilibrio;
  oficina: DatosOficina;
  personajeJugadorId: string;
  obtenerJugador: () => Phaser.Physics.Arcade.Sprite;
  obtenerRadioRecogida: () => number;
  mostrarAlerta: (texto: string, color?: string, duracionMs?: number) => void;
  curarJugador: (cantidad: number) => void;
  danarJugadorDirecto: (cantidad: number) => void;
  sumarXP: (cantidad: number) => void;
  otorgarMejoraGratis: () => void;
  invocarEnemigoEspecial: (id: 'dani_urgente' | 'alex_cruzado' | 'don_javier') => void;
  dibujarBocadillo: (
    fondo: Phaser.GameObjects.Graphics,
    textoObj: Phaser.GameObjects.Text,
    frase: string,
    colorFondo?: number
  ) => number;
}

interface RelojPickup {
  sprite: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Arc;
  baseY: number;
  fase: number;
}

interface InterrupcionActiva {
  jefeId: 'oliver' | 'cesar';
  nubeCont: Phaser.GameObjects.Container;
  nubeGraficos: Phaser.GameObjects.Graphics;
  spriteJefe: Phaser.GameObjects.Image;
  bocadilloCont: Phaser.GameObjects.Container;
  faseFlote: number;
  ladoOffset: number;
  zonaX: number;
  zonaY: number;
  zonaGraficos: Phaser.GameObjects.Graphics;
  zonaTexto: Phaser.GameObjects.Text;
  flecha: Phaser.GameObjects.Text;
  expiraEnMs: number;
  retirandose: boolean;
  retiroFinMs: number;
}

interface QuinoActivo {
  sprite: Phaser.GameObjects.Image;
  aura: Phaser.GameObjects.Arc;
  bocadilloCont: Phaser.GameObjects.Container;
  flecha: Phaser.GameObjects.Text;
  curado: boolean;
  saleEnMs: number;
}

const ORDEN_ACTUALIZACIONES: Array<{ tipo: TipoActualizacionInNube; titulo: string; detalle: string }> = [
  {
    tipo: 'contabilidad',
    titulo: 'Actualizado Contabilidad',
    detalle: 'Caen Transporte y partes de horas (sin relojes)',
  },
  {
    tipo: 'rrhh',
    titulo: 'Actualizado RRHH',
    detalle: 'Cae el Taller (tu arma se atasca a ratos)',
  },
  {
    tipo: 'campos',
    titulo: 'Campos renombrados',
    detalle: 'InNube cambió el marcador (x_studio_campo_1)',
  },
];

const FRASES_JEFE_RESPALDO: Record<'oliver' | 'cesar', string[]> = {
  oliver: ['¡Deja todo y actualiza el Gantt!', 'Esto es prioritario para ya mismo'],
  cesar: ['¡Deja todo y haz esto ahora mismo!', 'Esto era para ayer, compañero'],
};

/**
 * Gestiona todas las mecánicas de la Fase 3 (Sabor):
 * - Actualizaciones de InNube Solutions (60 s, 120 s, 180 s durante 20 s)
 * - Barra de Gantt y relojes de "horas imputadas"
 * - Interrupciones de Oliver y César saliendo por su puerta con objetivo urgente
 * - Aliado Quino y aparición programada de Dani Urgente, Álex Cruzado y Don Javier
 * - El elefante «Community» creciendo silenciosamente en el centro de la oficina
 */
export class SistemaSabor {
  private readonly ctx: ContextoSabor;

  // El elefante (nadie lo menciona)
  private elefanteSprite?: Phaser.GameObjects.Image;
  private elefanteEtiqueta?: Phaser.GameObjects.Text;

  // Actualizaciones InNube Solutions
  private actualizacionesDisparadas = new Set<number>();
  private indiceProximaActualizacion = 0;
  private actualizacionActiva: {
    tipo: TipoActualizacionInNube;
    titulo: string;
    hastaMs: number;
  } | null = null;
  private acumuladorAtascoMs = 0;
  private atascadoAhora = false;

  // Gantt y relojes
  private relojesRecogidos = 0;
  private tareasGanttCompletadas = 0;
  private tiempoRestanteGanttMs = 40000;
  private acumuladorRelojMs = 2000;
  private relojesEnSuelo: RelojPickup[] = [];

  // Interrupciones de jefes (Oliver / César)
  private proximaInterrupcionMs = 50000;
  private alternadorJefe = 0;
  private interrupcion?: InterrupcionActiva;

  // Secundarios programados
  private quinoDisparados = new Set<number>();
  private quinoActivo?: QuinoActivo;
  private daniDisparado = false;
  private alexDisparado = false;
  private donJavierEvaluado = false;

  constructor(ctx: ContextoSabor) {
    this.ctx = ctx;
    this.tiempoRestanteGanttMs = ctx.equilibrio.gantt.duracion_tarea_s * 1000;
    this.proximaInterrupcionMs = ctx.equilibrio.interrupcionesJefes.primera_s * 1000;
    this.crearElefante();
  }

  private crearElefante(): void {
    const cfg = this.ctx.equilibrio.elefante;
    const escena = this.ctx.escena;
    // Hueco central de la oficina, sin colisión y por detrás de la acción (depth 5)
    const ex = 1075;
    const ey = 628;

    if (escena.textures.exists('sprite_elefante')) {
      this.elefanteSprite = escena.add
        .image(ex, ey, 'sprite_elefante')
        .setOrigin(0.5, 0.5)
        .setDepth(5)
        .setAlpha(cfg.opacidad);

      const escalaBase = 175 / this.elefanteSprite.height;
      this.elefanteSprite.setScale(escalaBase * cfg.escala_inicial);
    }

    this.elefanteEtiqueta = escena.add
      .text(ex, ey + 48, 'Community', {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#e2e8f0',
        backgroundColor: '#0f172a88',
        padding: { left: 6, right: 6, top: 2, bottom: 2 },
      })
      .setOrigin(0.5, 0)
      .setDepth(5)
      .setAlpha(Math.min(0.7, cfg.opacidad + 0.15));
  }

  public actualizar(tiempoPartidaMs: number, deltaMs: number): void {
    this.actualizarElefante(tiempoPartidaMs);
    this.actualizarActualizacionesInNube(tiempoPartidaMs, deltaMs);
    this.actualizarGanttYRelojes(tiempoPartidaMs, deltaMs);
    this.actualizarInterrupcionJefe(tiempoPartidaMs, deltaMs);
    this.actualizarSecundarios(tiempoPartidaMs, deltaMs);
  }

  /** Sincroniza eventos previos cuando se arranca con ?t=SEGUNDOS */
  public sincronizarTiempoInicial(segundosIniciales: number): void {
    for (const s of this.ctx.equilibrio.actualizaciones.en_s) {
      if (s < segundosIniciales) {
        this.actualizacionesDisparadas.add(s);
        this.indiceProximaActualizacion++;
      }
    }
    for (const s of this.ctx.equilibrio.secundarios.quino.aparece_s) {
      if (s < segundosIniciales) this.quinoDisparados.add(s);
    }
    if (segundosIniciales > this.ctx.equilibrio.secundarios.dani_urgente.aparece_s) {
      this.daniDisparado = true;
    }
    if (segundosIniciales > this.ctx.equilibrio.secundarios.alex_cruzado.aparece_s) {
      this.alexDisparado = true;
    }
    if (segundosIniciales > this.ctx.equilibrio.secundarios.don_javier.aparece_s) {
      this.donJavierEvaluado = true;
    }
    this.proximaInterrupcionMs =
      segundosIniciales * 1000 + this.ctx.equilibrio.interrupcionesJefes.cada_s * 1000;
  }

  private actualizarElefante(tiempoPartidaMs: number): void {
    if (!this.elefanteSprite) return;
    const cfg = this.ctx.equilibrio.elefante;
    const duracionRefMs = this.ctx.equilibrio.jefeFinal.aparece_s * 1000;
    const progreso = Phaser.Math.Clamp(tiempoPartidaMs / duracionRefMs, 0, 1);
    const escalaRel = Phaser.Math.Linear(cfg.escala_inicial, cfg.escala_final, progreso);
    const escalaBase = 175 / this.elefanteSprite.height;
    this.elefanteSprite.setScale(escalaBase * escalaRel);

    if (this.elefanteEtiqueta) {
      this.elefanteEtiqueta.y = this.elefanteSprite.y + (this.elefanteSprite.displayHeight / 2) + 4;
    }
  }

  private actualizarActualizacionesInNube(tiempoPartidaMs: number, deltaMs: number): void {
    const seg = tiempoPartidaMs / 1000;
    const cfg = this.ctx.equilibrio.actualizaciones;

    for (let i = 0; i < cfg.en_s.length; i++) {
      const s = cfg.en_s[i];
      if (seg >= s && !this.actualizacionesDisparadas.has(s)) {
        this.actualizacionesDisparadas.add(s);
        this.dispararActualizacion(tiempoPartidaMs, i);
      }
    }

    if (this.actualizacionActiva) {
      if (tiempoPartidaMs >= this.actualizacionActiva.hastaMs) {
        this.ctx.mostrarAlerta('InNube Solutions: servicio "estabilizado"', '#94a3b8', 1800);
        this.actualizacionActiva = null;
        this.atascadoAhora = false;
      } else if (this.actualizacionActiva.tipo === 'rrhh') {
        this.acumuladorAtascoMs = (this.acumuladorAtascoMs + deltaMs) % 2800;
        this.atascadoAhora = this.acumuladorAtascoMs >= 1800;
      } else {
        this.atascadoAhora = false;
      }
    } else {
      this.atascadoAhora = false;
    }
  }

  public dispararActualizacion(tiempoPartidaMs: number, indice?: number): void {
    const idx = (indice ?? this.indiceProximaActualizacion++) % ORDEN_ACTUALIZACIONES.length;
    const info = ORDEN_ACTUALIZACIONES[idx];
    const durMs = this.ctx.equilibrio.actualizaciones.duracion_s * 1000;

    this.actualizacionActiva = {
      tipo: info.tipo,
      titulo: info.titulo,
      hastaMs: tiempoPartidaMs + durMs,
    };
    this.acumuladorAtascoMs = 0;

    sonido.alerta();
    this.ctx.mostrarAlerta(`InNube: ${info.titulo}\n${info.detalle}`, '#fb923c', 3800);
  }

  public estaArmaAtascada(): boolean {
    return this.atascadoAhora;
  }

  public estanCamposRenombrados(): boolean {
    return this.actualizacionActiva?.tipo === 'campos';
  }

  public obtenerEstadoActualizacion(tiempoPartidaMs: number): EstadoActualizacionUI {
    if (!this.actualizacionActiva) {
      return { activa: false, tipo: null, titulo: '', restanteS: 0 };
    }
    return {
      activa: true,
      tipo: this.actualizacionActiva.tipo,
      titulo: this.actualizacionActiva.titulo,
      restanteS: Math.max(0, Math.ceil((this.actualizacionActiva.hastaMs - tiempoPartidaMs) / 1000)),
    };
  }

  private actualizarGanttYRelojes(tiempoPartidaMs: number, deltaMs: number): void {
    const cfg = this.ctx.equilibrio.gantt;
    this.tiempoRestanteGanttMs -= deltaMs;

    // Generar relojes si no está activa la actualización de Contabilidad
    const sinRelojes = this.actualizacionActiva?.tipo === 'contabilidad';
    if (!sinRelojes && this.relojesEnSuelo.length < 4) {
      this.acumuladorRelojMs += deltaMs;
      if (this.acumuladorRelojMs >= cfg.reloj_cada_s * 1000) {
        this.acumuladorRelojMs = 0;
        this.generarRelojTransitable();
      }
    }

    // Animar y comprobar recogida de relojes
    const jugador = this.ctx.obtenerJugador();
    const radioRec = this.ctx.obtenerRadioRecogida() + 14;
    const dt = deltaMs / 1000;

    for (let i = this.relojesEnSuelo.length - 1; i >= 0; i--) {
      const r = this.relojesEnSuelo[i];
      r.fase += dt * 4.5;
      r.sprite.y = r.baseY + Math.sin(r.fase) * 3;
      r.halo.setPosition(r.sprite.x, r.sprite.y).setAlpha(0.28 + Math.sin(r.fase) * 0.14);

      const d = Phaser.Math.Distance.Between(jugador.x, jugador.y - 24, r.sprite.x, r.sprite.y);
      if (d <= radioRec) {
        const rx = r.sprite.x;
        const ry = r.sprite.y;
        r.sprite.destroy();
        r.halo.destroy();
        this.relojesEnSuelo.splice(i, 1);

        this.relojesRecogidos = Math.min(cfg.relojes_por_tarea, this.relojesRecogidos + 1);
        sonido.relojGantt();
        this.mostrarTextoFlotante(rx, ry - 12, '+1h imputada', '#fde047');

        if (this.relojesRecogidos >= cfg.relojes_por_tarea) {
          this.tareasGanttCompletadas += 1;
          this.relojesRecogidos = 0;
          this.tiempoRestanteGanttMs = cfg.duracion_tarea_s * 1000;
          this.ctx.mostrarAlerta('¡GANTT AL DÍA! +1 mejora gratis', '#4ade80', 2400);
          this.ctx.otorgarMejoraGratis();
          // Evitar sumar relojes extra en el mismo fotograma que sobrepasen el tope
          break;
        }
      }
    }

    // Si vence el plazo del Gantt sin completar los 6 relojes -> castigo + interrupción de jefe
    if (this.tiempoRestanteGanttMs <= 0) {
      this.relojesRecogidos = 0;
      this.tiempoRestanteGanttMs = cfg.duracion_tarea_s * 1000;
      sonido.alerta();
      this.ctx.mostrarAlerta('¡GANTT RETRASADO! Los jefes presionan', '#f87171', 2600);
      if (!this.interrupcion) {
        this.iniciarInterrupcionJefe(tiempoPartidaMs);
      }
    }
  }

  private generarRelojTransitable(): void {
    const jugador = this.ctx.obtenerJugador();
    const punto = this.buscarPuntoTransitable(jugador.x, jugador.y, 110, 320);
    if (!punto) return;

    const halo = this.ctx.escena.add
      .circle(punto.x, punto.y, 17, 0xfacc15, 0.25)
      .setStrokeStyle(2, 0xfef08a, 0.75)
      .setDepth(15);

    const sprite = this.ctx.escena.add
      .image(punto.x, punto.y, 'reloj_imputacion')
      .setDepth(17)
      .setOrigin(0.5, 0.5);

    this.relojesEnSuelo.push({ sprite, halo, baseY: punto.y, fase: Math.random() * Math.PI * 2 });
  }

  public obtenerEstadoGantt(): EstadoGanttUI {
    const cfg = this.ctx.equilibrio.gantt;
    const proporcionTiempo = Phaser.Math.Clamp(
      this.tiempoRestanteGanttMs / (cfg.duracion_tarea_s * 1000),
      0,
      1
    );
    const recogidosLimitados = Phaser.Math.Clamp(this.relojesRecogidos, 0, cfg.relojes_por_tarea);
    const progresoRelojes = recogidosLimitados / Math.max(1, cfg.relojes_por_tarea);
    const retrasado = proporcionTiempo < 0.35 && progresoRelojes < 0.75;
    return {
      recogidos: recogidosLimitados,
      objetivo: cfg.relojes_por_tarea,
      proporcionTiempo,
      retrasado,
    };
  }

  public obtenerTareasGanttCompletadas(): number {
    return this.tareasGanttCompletadas;
  }

  private elegirJefeInterruptor(): 'oliver' | 'cesar' {
    // Regla del diseño: si juegas con uno de ellos, solo interrumpe el otro
    if (this.ctx.personajeJugadorId === 'oliver') return 'cesar';
    if (this.ctx.personajeJugadorId === 'cesar') return 'oliver';
    this.alternadorJefe = (this.alternadorJefe + 1) % 2;
    return this.alternadorJefe === 0 ? 'oliver' : 'cesar';
  }

  private obtenerFraseUrgenciaJefe(jefeId: 'oliver' | 'cesar'): string {
    const personalizadas = textosUrgencia.frasesUrgenciaJefes?.[jefeId];
    const lista =
      personalizadas && personalizadas.length > 0
        ? personalizadas
        : FRASES_JEFE_RESPALDO[jefeId];
    return Phaser.Utils.Array.GetRandom(lista);
  }

  private dibujarNubeJefe(g: Phaser.GameObjects.Graphics, jefeId: 'oliver' | 'cesar'): void {
    g.clear();
    const colorBorde = jefeId === 'oliver' ? 0xf59e0b : 0x38bdf8;
    const colorSombra = jefeId === 'oliver' ? 0xfef3c7 : 0xe0f2fe;

    // Estela de vaporcito debajo de la nube
    g.fillStyle(0xffffff, 0.55);
    g.fillCircle(-12, 16, 6);
    g.fillCircle(10, 18, 5);
    g.fillCircle(0, 22, 4);

    // Contorno pixelado/suave de la nube
    g.fillStyle(0x0f172a, 0.85);
    g.fillCircle(-28, 2, 15);
    g.fillCircle(-10, -4, 19);
    g.fillCircle(12, -4, 19);
    g.fillCircle(28, 2, 15);
    g.fillRoundedRect(-30, -2, 60, 17, 7);

    // Borde de color (ámbar Oliver / azul César)
    g.fillStyle(colorBorde, 0.9);
    g.fillCircle(-28, 2, 13);
    g.fillCircle(-10, -4, 17);
    g.fillCircle(12, -4, 17);
    g.fillCircle(28, 2, 13);
    g.fillRoundedRect(-28, 0, 56, 13, 6);

    // Relleno blanco esponjoso
    g.fillStyle(0xffffff, 0.96);
    g.fillCircle(-26, 1, 11);
    g.fillCircle(-10, -5, 15);
    g.fillCircle(11, -5, 15);
    g.fillCircle(26, 1, 11);
    g.fillRoundedRect(-26, -2, 52, 12, 5);

    // Sombra inferior suave dentro de la nube
    g.fillStyle(colorSombra, 0.85);
    g.fillRoundedRect(-24, 4, 48, 5, 3);
  }

  public iniciarInterrupcionJefe(tiempoPartidaMs: number): void {
    if (this.interrupcion) return;

    const cfg = this.ctx.equilibrio.interrupcionesJefes;
    const jefeId = this.elegirJefeInterruptor();
    const escena = this.ctx.escena;
    const jugador = this.ctx.obtenerJugador();

    const ladoOffset = jugador.x > this.ctx.oficina.ancho - 240 ? -68 : 68;
    const inicioX = Phaser.Math.Clamp(jugador.x + ladoOffset, 70, this.ctx.oficina.ancho - 70);
    const inicioY = Phaser.Math.Clamp(jugador.y - 78, 120, this.ctx.oficina.alto - 80);

    const claveSprite = escena.textures.exists(`sprite_${jefeId}`)
      ? `sprite_${jefeId}`
      : `jugador_${this.ctx.personajeJugadorId}`;

    // Nube flotante con el jefe encima persiguiendo al jugador esté donde esté
    const nubeGraficos = escena.add.graphics();
    this.dibujarNubeJefe(nubeGraficos, jefeId);

    const spriteJefe = escena.add
      .image(0, 2, claveSprite)
      .setOrigin(0.5, 0.94);
    spriteJefe.setScale(80 / spriteJefe.height);
    spriteJefe.setFlipX(ladoOffset > 0);

    const nubeCont = escena.add
      .container(inicioX, inicioY, [nubeGraficos, spriteJefe])
      .setDepth(72)
      .setScale(0.25)
      .setAlpha(0);

    escena.tweens.add({
      targets: nubeCont,
      scale: 1,
      alpha: 0.96,
      duration: 280,
      ease: 'Back.Out',
    });

    const frase = this.obtenerFraseUrgenciaJefe(jefeId);
    const bFondo = escena.add.graphics();
    const bTexto = escena.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#0f172a',
        align: 'center',
        wordWrap: { width: 165 },
      })
      .setOrigin(0.5, 0.5);
    this.ctx.dibujarBocadillo(bFondo, bTexto, frase, jefeId === 'oliver' ? 0xfef3c7 : 0xe0f2fe);

    const bocadilloCont = escena.add
      .container(inicioX, inicioY - 90, [bFondo, bTexto])
      .setDepth(76);

    // Objetivo urgente en cualquier punto accesible aleatorio de toda la oficina
    const puntoUrgente =
      this.buscarPuntoAleatorioAccesible(jugador.x, jugador.y, 200) ?? {
        x: Phaser.Math.Clamp(jugador.x + 220, 80, 1240),
        y: Phaser.Math.Clamp(jugador.y, 240, 990),
      };

    // Ajustar tiempo mínimo para que incluso puntos en el otro extremo de la oficina sean alcanzables
    const distObjetivo = Phaser.Math.Distance.Between(
      jugador.x,
      jugador.y,
      puntoUrgente.x,
      puntoUrgente.y
    );
    const limiteSeg = Math.max(cfg.limite_s, Math.ceil(distObjetivo / 95) + 3);

    const zonaGraficos = escena.add.graphics().setDepth(14);
    const zonaTexto = escena.add
      .text(puntoUrgente.x, puntoUrgente.y - 34, `¡URGENTE! ${limiteSeg}s`, {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#991b1bdd',
        padding: { left: 5, right: 5, top: 2, bottom: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(74);

    const flecha = escena.add
      .text(0, 0, '▶ ¡URGENTE!', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#dc2626ee',
        padding: { left: 5, right: 5, top: 3, bottom: 3 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(118)
      .setVisible(false);

    sonido.alerta();
    const nombreJefe = jefeId === 'oliver' ? 'Oliver' : 'César';
    this.ctx.mostrarAlerta(`${nombreJefe}: «${frase}»`, '#fde047', 2600);

    this.interrupcion = {
      jefeId,
      nubeCont,
      nubeGraficos,
      spriteJefe,
      bocadilloCont,
      faseFlote: 0,
      ladoOffset,
      zonaX: puntoUrgente.x,
      zonaY: puntoUrgente.y,
      zonaGraficos,
      zonaTexto,
      flecha,
      expiraEnMs: tiempoPartidaMs + limiteSeg * 1000,
      retirandose: false,
      retiroFinMs: 0,
    };

    this.proximaInterrupcionMs = tiempoPartidaMs + cfg.cada_s * 1000;
  }

  private actualizarInterrupcionJefe(tiempoPartidaMs: number, deltaMs: number): void {
    const cfg = this.ctx.equilibrio.interrupcionesJefes;

    if (!this.interrupcion) {
      if (tiempoPartidaMs >= this.proximaInterrupcionMs) {
        this.iniciarInterrupcionJefe(tiempoPartidaMs);
      }
      return;
    }

    const intr = this.interrupcion;
    const dt = deltaMs / 1000;
    intr.faseFlote += dt * 4.5;

    if (intr.retirandose) {
      // Desvanecerse flotando hacia arriba en la nube
      intr.nubeCont.y -= 42 * dt;
      const resto = Math.max(0, (intr.retiroFinMs - tiempoPartidaMs) / 900);
      intr.nubeCont.setAlpha(resto);
      intr.bocadilloCont.setPosition(intr.nubeCont.x, intr.nubeCont.y - 90).setAlpha(resto);
      if (tiempoPartidaMs >= intr.retiroFinMs) {
        intr.nubeCont.destroy();
        intr.bocadilloCont.destroy();
        this.interrupcion = undefined;
      }
      return;
    }

    // Seguir suavemente al jugador esté donde esté en su nube flotante
    const jugador = this.ctx.obtenerJugador();
    if (jugador.x > this.ctx.oficina.ancho - 200) {
      intr.ladoOffset = -68;
    } else if (jugador.x < 200) {
      intr.ladoOffset = 68;
    }

    const destinoX = Phaser.Math.Clamp(
      jugador.x + intr.ladoOffset,
      70,
      this.ctx.oficina.ancho - 70
    );
    const destinoY = Phaser.Math.Clamp(
      jugador.y - 78 + Math.sin(intr.faseFlote) * 6,
      110,
      this.ctx.oficina.alto - 80
    );

    intr.nubeCont.x = Phaser.Math.Linear(intr.nubeCont.x, destinoX, Math.min(1, 5.2 * dt));
    intr.nubeCont.y = Phaser.Math.Linear(intr.nubeCont.y, destinoY, Math.min(1, 5.2 * dt));
    intr.spriteJefe.setFlipX(intr.nubeCont.x > jugador.x);
    intr.bocadilloCont.setPosition(intr.nubeCont.x, intr.nubeCont.y - 90);

    // Dibujar objetivo urgente pulsante
    const restanteMs = intr.expiraEnMs - tiempoPartidaMs;
    const restanteS = Math.max(0, Math.ceil(restanteMs / 1000));
    const pulso = 28 + Math.sin(tiempoPartidaMs * 0.012) * 4;

    intr.zonaGraficos.clear();
    intr.zonaGraficos.fillStyle(0xfacc15, 0.24);
    intr.zonaGraficos.fillCircle(intr.zonaX, intr.zonaY, pulso);
    intr.zonaGraficos.lineStyle(3, 0xef4444, 0.95);
    intr.zonaGraficos.strokeCircle(intr.zonaX, intr.zonaY, pulso);
    intr.zonaGraficos.lineStyle(2, 0xfef08a, 0.9);
    intr.zonaGraficos.strokeCircle(intr.zonaX, intr.zonaY, 12);
    intr.zonaTexto.setText(`¡URGENTE! ${restanteS}s`);

    this.actualizarIndicadorBorde(intr.flecha, intr.zonaX, intr.zonaY, `¡URGENTE! ${restanteS}s`);

    const dist = Phaser.Math.Distance.Between(jugador.x, jugador.y - 16, intr.zonaX, intr.zonaY);

    if (dist <= 40) {
      // Objetivo urgente completado a tiempo
      sonido.relojGantt();
      this.ctx.curarJugador(10);
      this.ctx.sumarXP(3);
      this.mostrarTextoFlotante(intr.zonaX, intr.zonaY - 20, '¡Urgente listo! +10❤', '#4ade80');
      this.ctx.mostrarAlerta('¡Urgente resuelto! +10 vida y +3 XP', '#4ade80', 2000);
      this.terminarObjetivoInterrupcion(tiempoPartidaMs);
    } else if (restanteMs <= 0) {
      // Se acabó la cuenta atrás -> castigo
      sonido.dano();
      this.ctx.danarJugadorDirecto(cfg.castigo_dano);
      this.ctx.mostrarAlerta(`¡Tarde! Castigo -${cfg.castigo_dano} vida`, '#f87171', 2200);
      this.terminarObjetivoInterrupcion(tiempoPartidaMs);
    }
  }

  private terminarObjetivoInterrupcion(tiempoPartidaMs: number): void {
    if (!this.interrupcion) return;
    this.interrupcion.zonaGraficos.destroy();
    this.interrupcion.zonaTexto.destroy();
    this.interrupcion.flecha.destroy();
    this.interrupcion.retirandose = true;
    this.interrupcion.retiroFinMs = tiempoPartidaMs + 900;
  }

  private actualizarSecundarios(tiempoPartidaMs: number, deltaMs: number): void {
    const seg = tiempoPartidaMs / 1000;
    const cfg = this.ctx.equilibrio.secundarios;

    // 1. Quino (aliado curador)
    for (const sQuino of cfg.quino.aparece_s) {
      if (seg >= sQuino && !this.quinoDisparados.has(sQuino)) {
        this.quinoDisparados.add(sQuino);
        this.invocarQuino(tiempoPartidaMs);
      }
    }

    if (this.quinoActivo) {
      this.actualizarQuino(tiempoPartidaMs, deltaMs);
    }

    // 2. Dani Urgente (100 s)
    if (!this.daniDisparado && seg >= cfg.dani_urgente.aparece_s) {
      this.daniDisparado = true;
      this.ctx.invocarEnemigoEspecial('dani_urgente');
    }

    // 3. Álex Cruzado (160 s)
    if (!this.alexDisparado && seg >= cfg.alex_cruzado.aparece_s) {
      this.alexDisparado = true;
      this.ctx.invocarEnemigoEspecial('alex_cruzado');
    }

    // 4. Don Javier (175 s, 30 % de probabilidad por partida)
    if (!this.donJavierEvaluado && seg >= cfg.don_javier.aparece_s) {
      this.donJavierEvaluado = true;
      if (Math.random() <= cfg.don_javier.probabilidad_por_partida) {
        this.ctx.invocarEnemigoEspecial('don_javier');
      }
    }
  }

  public invocarQuino(tiempoPartidaMs: number): void {
    if (this.quinoActivo) return;
    const escena = this.ctx.escena;
    const jugador = this.ctx.obtenerJugador();
    const punto =
      this.buscarPuntoTransitable(jugador.x, jugador.y, 175, 280) ?? { x: 85, y: 655 };

    const clave = escena.textures.exists('sprite_quino')
      ? 'sprite_quino'
      : 'secundario_quino_respaldo';

    const aura = escena.add
      .circle(punto.x, punto.y - 34, 34, 0x22c55e, 0.22)
      .setStrokeStyle(2, 0x86efac, 0.9)
      .setDepth(21);

    const sprite = escena.add
      .image(punto.x, punto.y, clave)
      .setOrigin(0.5, 0.96)
      .setDepth(24);
    sprite.setScale(92 / sprite.height);

    const bFondo = escena.add.graphics();
    const bTexto = escena.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#052e16',
        align: 'center',
      })
      .setOrigin(0.5);
    this.ctx.dibujarBocadillo(bFondo, bTexto, '¡Quino al rescate! +35❤', 0xdcfce7);
    const bocadilloCont = escena.add.container(punto.x, punto.y - 98, [bFondo, bTexto]).setDepth(76);

    const flecha = escena.add
      .text(0, 0, 'QUINO +❤', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#dcfce7',
        backgroundColor: '#15803dee',
        padding: { left: 5, right: 5, top: 3, bottom: 3 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(118)
      .setVisible(false);

    this.ctx.mostrarAlerta('¡Aparece Quino! Acércate para curarte', '#4ade80', 2600);
    sonido.relojGantt();

    this.quinoActivo = {
      sprite,
      aura,
      bocadilloCont,
      flecha,
      curado: false,
      saleEnMs: tiempoPartidaMs + 15000,
    };
  }

  private actualizarQuino(tiempoPartidaMs: number, deltaMs: number): void {
    const q = this.quinoActivo;
    if (!q) return;

    const jugador = this.ctx.obtenerJugador();
    const dt = deltaMs / 1000;

    if (!q.curado) {
      // Quino camina despacito hacia el jugador para facilitar el encuentro
      const dx = jugador.x - q.sprite.x;
      const dy = jugador.y - q.sprite.y;
      const d = Math.hypot(dx, dy) || 1;
      const vel = 42;
      q.sprite.x += (dx / d) * vel * dt;
      q.sprite.y += (dy / d) * vel * dt;
      q.sprite.setFlipX(dx < 0);
      q.aura.setPosition(q.sprite.x, q.sprite.y - 34);
      q.bocadilloCont.setPosition(q.sprite.x, q.sprite.y - 98);

      this.actualizarIndicadorBorde(q.flecha, q.sprite.x, q.sprite.y - 30, 'QUINO +❤');

      if (d <= 58) {
        q.curado = true;
        q.flecha.setVisible(false);
        const cura = this.ctx.equilibrio.secundarios.quino.cura;
        this.ctx.curarJugador(cura);
        sonido.curacion();
        this.mostrarTextoFlotante(jugador.x, jugador.y - 76, `+${cura} VIDA (Quino)`, '#4ade80');
        q.saleEnMs = tiempoPartidaMs + 1200;
        this.ctx.escena.tweens.add({
          targets: [q.sprite, q.aura, q.bocadilloCont],
          alpha: 0,
          duration: 1100,
        });
      }
    }

    if (tiempoPartidaMs >= q.saleEnMs) {
      q.sprite.destroy();
      q.aura.destroy();
      q.bocadilloCont.destroy();
      q.flecha.destroy();
      this.quinoActivo = undefined;
    }
  }

  /** Muestra un indicador en el borde de la cámara cuando un objetivo importante queda fuera de vista */
  private actualizarIndicadorBorde(
    etiqueta: Phaser.GameObjects.Text,
    mundoX: number,
    mundoY: number,
    textoBase: string
  ): void {
    const cam = this.ctx.escena.cameras.main;
    const vista = cam.worldView;
    const margen = 12;

    if (
      mundoX >= vista.left + margen &&
      mundoX <= vista.right - margen &&
      mundoY >= vista.top + margen &&
      mundoY <= vista.bottom - margen
    ) {
      etiqueta.setVisible(false);
      return;
    }

    const sx = Phaser.Math.Clamp(mundoX - vista.left, 48, cam.width - 48);
    const sy = Phaser.Math.Clamp(mundoY - vista.top, 118, cam.height - 54);
    const dx = mundoX - (vista.left + cam.width / 2);
    const dy = mundoY - (vista.top + cam.height / 2);
    const flechaDir =
      Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '▶' : '◀') : dy > 0 ? '▼' : '▲';

    etiqueta.setText(`${flechaDir} ${textoBase}`).setPosition(Math.round(sx), Math.round(sy)).setVisible(true);
  }

  /** Busca un punto aleatorio accesible en cualquier zona transitable de toda la oficina (incluyendo despachos) */
  private buscarPuntoAleatorioAccesible(
    jugadorX: number,
    jugadorY: number,
    distMin: number
  ): { x: number; y: number } | null {
    const anchoMax = this.ctx.oficina.ancho - 64;
    const altoMax = this.ctx.oficina.alto - 64;

    for (let intento = 0; intento < 60; intento++) {
      const x = Phaser.Math.Between(64, anchoMax);
      const y = Phaser.Math.Between(220, altoMax);

      // Evitar el hueco interior cerrado tras la mesa en L de Oliver
      if (x >= 1555 && y <= 695) continue;

      if (Phaser.Math.Distance.Between(x, y, jugadorX, jugadorY) < distMin) continue;
      if (!this.colisionaConMueble(x, y, 26)) {
        return { x, y };
      }
    }
    return null;
  }

  private buscarPuntoTransitable(
    origenX: number,
    origenY: number,
    distMin: number,
    distMax: number
  ): { x: number; y: number } | null {
    for (let intento = 0; intento < 28; intento++) {
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const d = Phaser.Math.FloatBetween(distMin, distMax);
      const x = Math.round(Phaser.Math.Clamp(origenX + Math.cos(ang) * d, 56, 1265));
      const y = Math.round(Phaser.Math.Clamp(origenY + Math.sin(ang) * d, 225, 1020));
      if (!this.colisionaConMueble(x, y, 22)) {
        return { x, y };
      }
    }
    return null;
  }

  private colisionaConMueble(x: number, y: number, margen: number): boolean {
    for (const c of this.ctx.oficina.colisiones) {
      if (
        x + margen > c.x &&
        x - margen < c.x + c.ancho &&
        y + margen > c.y &&
        y - margen < c.y + c.alto
      ) {
        return true;
      }
    }
    return false;
  }

  private mostrarTextoFlotante(x: number, y: number, texto: string, color: string): void {
    const t = this.ctx.escena.add
      .text(x, y, texto, {
        fontFamily: 'monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color,
        stroke: '#0f172a',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(80);

    this.ctx.escena.tweens.add({
      targets: t,
      y: y - 26,
      alpha: 0,
      duration: 950,
      ease: 'Cubic.Out',
      onComplete: () => t.destroy(),
    });
  }

  public destruir(): void {
    this.elefanteSprite?.destroy();
    this.elefanteEtiqueta?.destroy();
    for (const r of this.relojesEnSuelo) {
      r.sprite.destroy();
      r.halo.destroy();
    }
    this.relojesEnSuelo = [];
    if (this.interrupcion) {
      this.interrupcion.nubeCont.destroy();
      this.interrupcion.bocadilloCont.destroy();
      this.interrupcion.zonaGraficos.destroy();
      this.interrupcion.zonaTexto.destroy();
      this.interrupcion.flecha.destroy();
      this.interrupcion = undefined;
    }
    if (this.quinoActivo) {
      this.quinoActivo.sprite.destroy();
      this.quinoActivo.aura.destroy();
      this.quinoActivo.bocadilloCont.destroy();
      this.quinoActivo.flecha.destroy();
      this.quinoActivo = undefined;
    }
  }
}

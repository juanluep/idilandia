/**
 * Sintetizador de música 8-bit («Mi Burrito Sabanero») y efectos retro (Web Audio API),
 * sin archivos externos. Permite activar o desactivar música y efectos por separado
 * con persistencia en localStorage, y desbloqueo automático al primer toque/tecla.
 */

const CLAVE_MUSICA = 'la_actualizacion_musica';
const CLAVE_SONIDO = 'la_actualizacion_sonido';
const CLAVE_LEGACY_SILENCIO = 'la_actualizacion_silencio';

/** Frecuencias de notas (Hz) para el chiptune en Sol mayor */
const N: Record<string, number> = {
  D2: 73.42,
  E2: 82.41,
  F2s: 92.5,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3s: 185.0,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4s: 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5s: 739.99,
  G5: 783.99,
};

interface PasoMusical {
  /** Nota principal (canal cuadrado 8-bit) o null para silencio */
  melodia: number | null;
  /** Duración en pasos (corcheas) de la nota principal */
  dur?: number;
  /** Nota de bajo (canal triángulo) o null */
  bajo: number | null;
  /** Percusión festiva tipo «tuki-tuki» (0=ninguna, 1=bombo suave, 2=tuki agudo) */
  perc: 0 | 1 | 2;
}

/**
 * Arreglo chiptune 8-bit de «Mi Burrito Sabanero» en Sol mayor (corcheas a ~144 BPM).
 * Estructura completa en bucle: Estrofa ×2 -> Estribillo «Si me ven» ×2 -> Puente «Tuki tuki».
 */
const PARTITURA_BURRITO: PasoMusical[] = [
  // === ESTROFA 1: "Con mi burrito sabanero voy camino de Belén" ===
  { melodia: N.G4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.B2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 3, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: null, bajo: N.D3, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // === ESTROFA 2: "Con mi burrito sabanero voy camino de Belén" ===
  { melodia: N.G4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.B2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 3, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: null, bajo: N.D3, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // === ESTRIBILLO 1: "Si me ven, si me ven, voy camino de Belén" ===
  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 2, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 2, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.B4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.F4s, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 3, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: null, bajo: N.D3, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // === ESTRIBILLO 2: "Si me ven, si me ven, voy camino de Belén" ===
  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 2, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.C5, dur: 1, bajo: null, perc: 2 },
  { melodia: N.C5, dur: 2, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.B4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.F4s, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 3, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: null, bajo: N.D3, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // === PUENTE: "¡Tuki tuki tuki tuki! ¡Tuki tuki tuki tá!" ===
  { melodia: N.B4, dur: 1, bajo: N.E2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 1, bajo: N.B2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.E2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 2, bajo: N.B2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.B4, dur: 1, bajo: N.E2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 1, bajo: N.B2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 2, bajo: N.E2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // "Apúrate mi burrito que ya vamos a llegar"
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.F4s, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.F4s, dur: 1, bajo: null, perc: 2 },

  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.A2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.F4s, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.E4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.D4, dur: 2, bajo: N.D2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  // "¡Tuki tuki tuki tuki! ¡Tuki tuki tuki tú! Apúrate mi burrito vamos a ver a Jesús"
  { melodia: N.B4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.B4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.A4, dur: 1, bajo: N.C3, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 2, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },

  { melodia: N.G4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.G4, dur: 1, bajo: null, perc: 2 },
  { melodia: N.B4, dur: 1, bajo: N.G2, perc: 1 },
  { melodia: N.A4, dur: 1, bajo: N.D3, perc: 2 },
  { melodia: N.G4, dur: 1, bajo: N.D3, perc: 1 },
  { melodia: N.F4s, dur: 1, bajo: N.A2, perc: 2 },
  { melodia: N.G4, dur: 3, bajo: N.G2, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
  { melodia: null, bajo: N.D3, perc: 1 },
  { melodia: null, bajo: null, perc: 2 },
];

const DURACION_PASO_S = 0.205; // ~146 BPM alegre estilo 8-bit

class GestorSonido {
  private ctx: AudioContext | null = null;
  private musicaActiva = true;
  private sonidoActivo = true;
  private ultimoImpactoMs = 0;

  // Estado del secuenciador 8-bit
  private temporizadorMusica: number | null = null;
  private indicePaso = 0;
  private siguienteNotaEn = 0;
  private paginaOculta = false;

  constructor() {
    try {
      const legacySilencio = window.localStorage.getItem(CLAVE_LEGACY_SILENCIO) === '1';
      const rawMusica = window.localStorage.getItem(CLAVE_MUSICA);
      const rawSonido = window.localStorage.getItem(CLAVE_SONIDO);

      this.musicaActiva = rawMusica !== null ? rawMusica === '1' : !legacySilencio;
      this.sonidoActivo = rawSonido !== null ? rawSonido === '1' : !legacySilencio;
    } catch {
      this.musicaActiva = true;
      this.sonidoActivo = true;
    }

    if (typeof window !== 'undefined') {
      const desbloquear = () => {
        if (this.musicaActiva || this.sonidoActivo) {
          this.asegurarContexto();
          if (this.musicaActiva && !this.paginaOculta) {
            this.iniciarMusica();
          }
        }
      };
      window.addEventListener('pointerdown', desbloquear, { passive: true });
      window.addEventListener('keydown', desbloquear, { passive: true });

      document.addEventListener('visibilitychange', () => {
        this.paginaOculta = document.hidden;
        if (this.paginaOculta) {
          this.detenerSecuenciador();
        } else if (this.musicaActiva && this.ctx) {
          this.iniciarMusica();
        }
      });
    }
  }

  public estaMusicaActiva(): boolean {
    return this.musicaActiva;
  }

  public estaSonidoActivo(): boolean {
    return this.sonidoActivo;
  }

  public estaSilenciado(): boolean {
    return !this.musicaActiva && !this.sonidoActivo;
  }

  public establecerMusicaActiva(activa: boolean): void {
    this.musicaActiva = activa;
    try {
      window.localStorage.setItem(CLAVE_MUSICA, activa ? '1' : '0');
    } catch {
      // Ignorar si localStorage no está disponible
    }
    if (activa && !this.paginaOculta) {
      this.iniciarMusica();
    } else {
      this.detenerSecuenciador();
    }
  }

  public alternarMusica(): boolean {
    this.establecerMusicaActiva(!this.musicaActiva);
    return this.musicaActiva;
  }

  public establecerSonidoActivo(activo: boolean): void {
    this.sonidoActivo = activo;
    try {
      window.localStorage.setItem(CLAVE_SONIDO, activo ? '1' : '0');
    } catch {
      // Ignorar si localStorage no está disponible
    }
    if (activo) {
      this.tono(520, 0.06, 'square', 0.05);
    }
  }

  public alternarSonido(): boolean {
    this.establecerSonidoActivo(!this.sonidoActivo);
    return this.sonidoActivo;
  }

  public iniciarMusica(): void {
    if (!this.musicaActiva || this.paginaOculta) return;
    if (this.temporizadorMusica !== null) return;

    const ctx = this.asegurarContexto();
    if (!ctx) return;

    this.siguienteNotaEn = ctx.currentTime + 0.06;
    this.temporizadorMusica = window.setInterval(() => this.programarMusica(), 60);
  }

  public pausarMusicaTemporal(): void {
    this.detenerSecuenciador();
  }

  public reanudarMusicaTemporal(): void {
    if (this.musicaActiva && !this.paginaOculta) {
      this.iniciarMusica();
    }
  }

  private detenerSecuenciador(): void {
    if (this.temporizadorMusica !== null) {
      window.clearInterval(this.temporizadorMusica);
      this.temporizadorMusica = null;
    }
  }

  private programarMusica(): void {
    if (!this.musicaActiva || this.paginaOculta || !this.ctx) {
      this.detenerSecuenciador();
      return;
    }
    if (this.ctx.state !== 'running') return;

    // Evitar ráfagas si el hilo principal estuvo bloqueado
    if (this.siguienteNotaEn < this.ctx.currentTime - 0.3) {
      this.siguienteNotaEn = this.ctx.currentTime + 0.05;
    }

    const horizonte = this.ctx.currentTime + 0.18;
    while (this.siguienteNotaEn < horizonte) {
      const paso = PARTITURA_BURRITO[this.indicePaso];
      this.programarPasoChiptune(this.ctx, paso, this.siguienteNotaEn);
      this.siguienteNotaEn += DURACION_PASO_S;
      this.indicePaso = (this.indicePaso + 1) % PARTITURA_BURRITO.length;
    }
  }

  private programarPasoChiptune(ctx: AudioContext, paso: PasoMusical, momento: number): void {
    // 1. Melodía 8-bit (onda cuadrada suave, staccato juguetón)
    if (paso.melodia !== null) {
      const dur = (paso.dur ?? 1) * DURACION_PASO_S * 0.84;
      const osc = ctx.createOscillator();
      const gan = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(paso.melodia, momento);

      gan.gain.setValueAtTime(0.0001, momento);
      gan.gain.linearRampToValueAtTime(0.028, momento + 0.01);
      gan.gain.exponentialRampToValueAtTime(0.0001, momento + dur);

      osc.connect(gan);
      gan.connect(ctx.destination);
      osc.start(momento);
      osc.stop(momento + dur + 0.015);
    }

    // 2. Bajo saltarín (onda triangular NES)
    if (paso.bajo !== null) {
      const dur = DURACION_PASO_S * 1.45;
      const osc = ctx.createOscillator();
      const gan = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(paso.bajo, momento);

      gan.gain.setValueAtTime(0.0001, momento);
      gan.gain.linearRampToValueAtTime(0.042, momento + 0.01);
      gan.gain.exponentialRampToValueAtTime(0.0001, momento + dur);

      osc.connect(gan);
      gan.connect(ctx.destination);
      osc.start(momento);
      osc.stop(momento + dur + 0.015);
    }

    // 3. Percusión ligera «tuki-tuki»
    if (paso.perc !== 0) {
      const osc = ctx.createOscillator();
      const gan = ctx.createGain();
      if (paso.perc === 1) {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(145, momento);
        osc.frequency.exponentialRampToValueAtTime(52, momento + 0.045);
        gan.gain.setValueAtTime(0.024, momento);
        gan.gain.exponentialRampToValueAtTime(0.0001, momento + 0.05);
      } else {
        osc.type = 'square';
        osc.frequency.setValueAtTime(1180, momento);
        osc.frequency.exponentialRampToValueAtTime(620, momento + 0.022);
        gan.gain.setValueAtTime(0.009, momento);
        gan.gain.exponentialRampToValueAtTime(0.0001, momento + 0.026);
      }
      osc.connect(gan);
      gan.connect(ctx.destination);
      osc.start(momento);
      osc.stop(momento + 0.06);
    }
  }

  private asegurarContexto(): AudioContext | null {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tono(
    frecuencia: number,
    duracionS: number,
    tipo: OscillatorType = 'square',
    volumen = 0.05,
    frecuenciaFinal?: number,
    retrasoS = 0
  ): void {
    if (!this.sonidoActivo) return;
    const ctx = this.asegurarContexto();
    if (!ctx) return;

    const ahora = ctx.currentTime + retrasoS;
    const osc = ctx.createOscillator();
    const gan = ctx.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(frecuencia, ahora);
    if (frecuenciaFinal !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, frecuenciaFinal), ahora + duracionS);
    }

    gan.gain.setValueAtTime(0.0001, ahora);
    gan.gain.linearRampToValueAtTime(volumen, ahora + 0.008);
    gan.gain.exponentialRampToValueAtTime(0.0001, ahora + duracionS);

    osc.connect(gan);
    gan.connect(ctx.destination);
    osc.start(ahora);
    osc.stop(ahora + duracionS + 0.01);
  }

  public impacto(): void {
    const ahora = performance.now();
    if (ahora - this.ultimoImpactoMs < 55) return;
    this.ultimoImpactoMs = ahora;
    this.tono(310, 0.05, 'triangle', 0.045, 170);
  }

  public xp(): void {
    this.tono(660, 0.06, 'sine', 0.045, 920);
  }

  public relojGantt(): void {
    this.tono(587, 0.07, 'triangle', 0.06, 784);
    this.tono(880, 0.09, 'triangle', 0.06, 1046, 0.065);
  }

  public subirNivel(): void {
    this.tono(523, 0.08, 'square', 0.055, undefined, 0);
    this.tono(659, 0.08, 'square', 0.055, undefined, 0.08);
    this.tono(784, 0.14, 'square', 0.06, undefined, 0.16);
  }

  public dano(): void {
    this.tono(180, 0.12, 'sawtooth', 0.065, 75);
  }

  public curacion(): void {
    this.tono(440, 0.08, 'sine', 0.06, 660, 0);
    this.tono(660, 0.12, 'sine', 0.06, 880, 0.08);
  }

  public alerta(): void {
    this.tono(480, 0.09, 'square', 0.055, 420, 0);
    this.tono(420, 0.11, 'square', 0.055, 360, 0.11);
  }

  public tic(): void {
    this.tono(240, 0.05, 'triangle', 0.04, 190);
  }

  public explosion(): void {
    this.tono(150, 0.28, 'sawtooth', 0.09, 36, 0);
    this.tono(95, 0.34, 'square', 0.075, 28, 0.04);
  }

  public derrota(): void {
    const notas = [392, 349, 311, 261];
    notas.forEach((f, i) => this.tono(f, 0.16, 'sawtooth', 0.055, f * 0.92, i * 0.12));
  }

  public victoria(): void {
    const notas = [523, 659, 784, 1046];
    notas.forEach((f, i) => this.tono(f, 0.14, 'square', 0.06, undefined, i * 0.1));
  }
}

export const sonido = new GestorSonido();

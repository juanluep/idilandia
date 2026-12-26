/**
 * Sintetizador sencillo de sonidos retro por código (Web Audio API), sin archivos externos.
 * Se desbloquea tras el primer toque/tecla en iOS Safari y Android Chrome, e incluye silencio persistente.
 */
class GestorSonido {
  private ctx: AudioContext | null = null;
  private silenciado = false;
  private ultimoImpactoMs = 0;

  constructor() {
    try {
      this.silenciado = window.localStorage.getItem('la_actualizacion_silencio') === '1';
    } catch {
      this.silenciado = false;
    }
  }

  public estaSilenciado(): boolean {
    return this.silenciado;
  }

  public alternarSilencio(): boolean {
    this.silenciado = !this.silenciado;
    try {
      window.localStorage.setItem('la_actualizacion_silencio', this.silenciado ? '1' : '0');
    } catch {
      // Ignorar si localStorage no está disponible
    }
    if (!this.silenciado) {
      this.tono(520, 0.06, 'square', 0.05);
    }
    return this.silenciado;
  }

  private asegurarContexto(): AudioContext | null {
    if (this.silenciado) return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

  public victoria(): void {
    const notas = [523, 659, 784, 1046];
    notas.forEach((f, i) => this.tono(f, 0.14, 'square', 0.06, undefined, i * 0.1));
  }
}

export const sonido = new GestorSonido();

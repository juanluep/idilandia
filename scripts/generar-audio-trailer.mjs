import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Sintetiza una pista de audio 8-bit estéreo (44.1 kHz, 16-bit PCM WAV) de 23.0 s
 * perfectamente sincronizada con los 8 planos del tráiler de «IDILANDIA — La actualización».
 * Determinista al 100% (PRNG con semilla fija).
 */
const SAMPLE_RATE = 44100;
const DURACION_S = 23.0;
const TOTAL_MUESTRAS = Math.floor(SAMPLE_RATE * DURACION_S);
const izq = new Float32Array(TOTAL_MUESTRAS);
const der = new Float32Array(TOTAL_MUESTRAS);

// PRNG determinista (mulberry32) para ruido de explosión / percusión 8-bit
let semilla = 20260105;
function rand() {
  semilla |= 0;
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function onda(tipo, fase) {
  const f = fase % 1;
  if (tipo === 'square') return f < 0.5 ? 1 : -1;
  if (tipo === 'pulse25') return f < 0.25 ? 1 : -1;
  if (tipo === 'triangle') return 4 * Math.abs(f - 0.5) - 1;
  if (tipo === 'saw') return 2 * f - 1;
  return Math.sin(fase * Math.PI * 2);
}

function agregarNota({
  inicioS,
  durS,
  freq,
  freqFin = freq,
  tipo = 'square',
  vol = 0.2,
  pan = 0,
  ataqueS = 0.008,
  caidaS = 0.04,
}) {
  const i0 = Math.max(0, Math.floor(inicioS * SAMPLE_RATE));
  const i1 = Math.min(TOTAL_MUESTRAS, Math.floor((inicioS + durS) * SAMPLE_RATE));
  const len = Math.max(1, i1 - i0);
  const gIzq = vol * Math.min(1, 1 - pan);
  const gDer = vol * Math.min(1, 1 + pan);

  let fase = 0;
  for (let i = i0; i < i1; i++) {
    const t = (i - i0) / SAMPLE_RATE;
    const p = (i - i0) / len;
    const fActual = freq + (freqFin - freq) * p;
    fase += fActual / SAMPLE_RATE;

    let env = 1;
    if (t < ataqueS) env = t / Math.max(0.001, ataqueS);
    else if (durS - t < caidaS) env = Math.max(0, (durS - t) / Math.max(0.001, caidaS));

    const v = onda(tipo, fase) * env;
    izq[i] += v * gIzq;
    der[i] += v * gDer;
  }
}

function agregarRuido({ inicioS, durS, vol = 0.25, paso = 1 }) {
  const i0 = Math.max(0, Math.floor(inicioS * SAMPLE_RATE));
  const i1 = Math.min(TOTAL_MUESTRAS, Math.floor((inicioS + durS) * SAMPLE_RATE));
  let muestra = 0;
  for (let i = i0; i < i1; i++) {
    if ((i - i0) % paso === 0) muestra = rand() * 2 - 1;
    const p = (i - i0) / Math.max(1, i1 - i0);
    const env = Math.pow(1 - p, 1.5);
    izq[i] += muestra * vol * env;
    der[i] += muestra * vol * env;
  }
}

function agregarGolpeImpacto(tS, intensidad = 1) {
  agregarNota({
    inicioS: tS,
    durS: 0.32,
    freq: 155,
    freqFin: 34,
    tipo: 'triangle',
    vol: 0.42 * intensidad,
    ataqueS: 0.004,
    caidaS: 0.26,
  });
  agregarRuido({ inicioS: tS, durS: 0.24, vol: 0.26 * intensidad, paso: 6 });
}

const N = {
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

// === 1. CALMA (0.0s - 3.45s): «Mi Burrito Sabanero» alegre 8-bit ===
const burritoCalma = [
  [N.G4, N.G2], [N.G4, null], [N.G4, N.D3], [N.G4, null],
  [N.G4, N.G2], [N.G4, null], [N.G4, N.B2], [null, null],
  [N.C5, N.C3], [N.C5, null], [N.C5, N.G2], [N.C5, null],
  [N.A4, N.D3], [N.A4, null], [N.G4, N.A2], [N.A4, null],
  [N.B4, N.G2],
];
const pasoCalma = 0.20;
burritoCalma.forEach(([mel, bajo], idx) => {
  const t = 0.08 + idx * pasoCalma;
  if (mel) {
    agregarNota({ inicioS: t, durS: pasoCalma * 0.85, freq: mel, tipo: 'pulse25', vol: 0.16, pan: -0.15 });
  }
  if (bajo) {
    agregarNota({ inicioS: t, durS: pasoCalma * 1.4, freq: bajo, tipo: 'triangle', vol: 0.22, pan: 0.1 });
  }
  agregarRuido({ inicioS: t, durS: 0.03, vol: idx % 2 === 0 ? 0.06 : 0.03, paso: 2 });
});

// === 2. ¡PERO!!!!! (3.5s - 5.0s): Frenazo / glitch + alarma crítica ===
agregarGolpeImpacto(3.5, 1.15);
agregarNota({ inicioS: 3.5, durS: 0.35, freq: 880, freqFin: 140, tipo: 'saw', vol: 0.24 });
agregarNota({ inicioS: 3.92, durS: 0.22, freq: 620, freqFin: 490, tipo: 'square', vol: 0.2 });
agregarNota({ inicioS: 4.22, durS: 0.22, freq: 620, freqFin: 490, tipo: 'square', vol: 0.2 });
agregarNota({ inicioS: 4.52, durS: 0.42, freq: 240, freqFin: 740, tipo: 'saw', vol: 0.18 });

// === 3. INFIERNO + BUGS + TICKETS + REVOLTOSOS + JEFE FINAL (5.0s - 17.6s) ===
// Gran explosión al entrar en el infierno (5.0s)
agregarGolpeImpacto(5.0, 1.4);
agregarRuido({ inicioS: 5.02, durS: 0.72, vol: 0.32, paso: 10 });

// Impactos sincronizados en cada cambio de plano de acción
agregarGolpeImpacto(8.0, 1.0);   // Bugs
agregarGolpeImpacto(10.0, 1.0);  // Tickets
agregarGolpeImpacto(12.0, 1.05); // Compañeros... revoltosos.
agregarGolpeImpacto(14.5, 1.35); // Y un enemigo final invencible (Balero)

// Base rítmica chiptune intensa en Mi menor (estilo jefe arcade 8-bit)
const pasoAccion = 0.145;
const patronBajoAccion = [N.E3 / 2, N.E3 / 2, N.G2, N.E3 / 2, N.B2, N.E3 / 2, N.A2, N.G2];
const patronArpAccion = [N.E4, N.G4, N.B4, N.E5, N.D5, N.B4, N.A4, N.G4];
const patronJefe = [N.E4, N.F4s, N.G4, N.B4, N.A4, N.G4, N.F4s, N.E4];

for (let step = 0; step < 86; step++) {
  const t = 5.12 + step * pasoAccion;
  if (t >= 17.55) break;
  const esJefe = t >= 14.5;
  const bajo = patronBajoAccion[step % patronBajoAccion.length];
  const mel = esJefe
    ? patronJefe[step % patronJefe.length] * (step % 16 >= 8 ? 1.5 : 1)
    : patronArpAccion[step % patronArpAccion.length];

  agregarNota({
    inicioS: t,
    durS: pasoAccion * 0.9,
    freq: bajo,
    tipo: 'triangle',
    vol: esJefe ? 0.28 : 0.22,
  });

  if (step % 2 === 0 || esJefe) {
    agregarNota({
      inicioS: t,
      durS: pasoAccion * 0.78,
      freq: mel,
      tipo: esJefe ? 'square' : 'pulse25',
      vol: esJefe ? 0.15 : 0.12,
      pan: step % 4 < 2 ? -0.22 : 0.22,
    });
  }

  // Bombo / caja 8-bit
  if (step % 4 === 0) {
    agregarNota({ inicioS: t, durS: 0.08, freq: 130, freqFin: 45, tipo: 'triangle', vol: 0.25 });
  } else if (step % 4 === 2) {
    agregarRuido({ inicioS: t, durS: 0.07, vol: 0.14, paso: 3 });
  } else {
    agregarRuido({ inicioS: t, durS: 0.025, vol: 0.05, paso: 1 });
  }
}

// === 4. LOGO FRANQUICIA: IDILANDIA · La actualización (17.7s - 23.0s) ===
agregarGolpeImpacto(17.7, 1.3);
// Fanfarria heroica en Sol mayor + guiño final
const fanfarria = [
  { t: 17.75, dur: 0.16, f: N.G4 },
  { t: 17.93, dur: 0.16, f: N.B4 },
  { t: 18.11, dur: 0.16, f: N.D5 },
  { t: 18.30, dur: 0.85, f: N.G5 },
  { t: 19.30, dur: 0.18, f: N.E5 },
  { t: 19.50, dur: 0.18, f: N.F5s },
  { t: 19.72, dur: 1.85, f: N.G5 },
];
for (const n of fanfarria) {
  agregarNota({ inicioS: n.t, durS: n.dur, freq: n.f, tipo: 'square', vol: 0.17, pan: -0.1, caidaS: 0.12 });
  agregarNota({ inicioS: n.t, durS: n.dur, freq: n.f * 0.5, tipo: 'triangle', vol: 0.18, pan: 0.1, caidaS: 0.15 });
}

// Acorde brillante final (Sol mayor: G3 + B3 + D4 + G4)
[N.G3, N.B3, N.D4, N.G4].forEach((f, idx) => {
  agregarNota({
    inicioS: 19.72,
    durS: 2.7,
    freq: f,
    tipo: idx === 0 ? 'triangle' : 'pulse25',
    vol: idx === 0 ? 0.22 : 0.085,
    pan: (idx - 1.5) * 0.2,
    ataqueS: 0.04,
    caidaS: 0.9,
  });
});

// Fade-out suave en el último segundo (22.0s - 23.0s) y limitador suave (tanh)
const fadeInicio = Math.floor(22.0 * SAMPLE_RATE);
for (let i = 0; i < TOTAL_MUESTRAS; i++) {
  let factor = 1;
  if (i >= fadeInicio) {
    factor = Math.max(0, 1 - (i - fadeInicio) / (TOTAL_MUESTRAS - fadeInicio));
  }
  izq[i] = Math.tanh(izq[i] * 1.15) * 0.88 * factor;
  der[i] = Math.tanh(der[i] * 1.15) * 0.88 * factor;
}

// Codificar WAV PCM 16-bit estéreo
const numCanales = 2;
const bytesPorMuestra = 2;
const tamDatos = TOTAL_MUESTRAS * numCanales * bytesPorMuestra;
const buffer = Buffer.alloc(44 + tamDatos);

buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + tamDatos, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20);
buffer.writeUInt16LE(numCanales, 22);
buffer.writeUInt32LE(SAMPLE_RATE, 24);
buffer.writeUInt32LE(SAMPLE_RATE * numCanales * bytesPorMuestra, 28);
buffer.writeUInt16LE(numCanales * bytesPorMuestra, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(tamDatos, 40);

let offset = 44;
for (let i = 0; i < TOTAL_MUESTRAS; i++) {
  buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(izq[i] * 32767))), offset);
  offset += 2;
  buffer.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(der[i] * 32767))), offset);
  offset += 2;
}

const salida = path.resolve('video-trailer/audio/banda_sonora.wav');
await fs.mkdir(path.dirname(salida), { recursive: true });
await fs.writeFile(salida, buffer);
console.log(`Banda sonora 8-bit generada: ${salida} (${DURACION_S}s, ${(buffer.length / 1024 / 1024).toFixed(2)} MB)`);

import './style.css';
import Phaser from 'phaser';
import datosEquilibrioRaw from './data/equilibrio.json';
import type { DatosEquilibrio } from './tipos';
import { EscenaInicio } from './escenas/EscenaInicio';
import { EscenaIntro } from './escenas/EscenaIntro';
import { EscenaCatalogo } from './escenas/EscenaCatalogo';
import { EscenaRanking } from './escenas/EscenaRanking';
import { EscenaSeleccion } from './escenas/EscenaSeleccion';
import { EscenaJuego } from './escenas/EscenaJuego';
import { calcularDimensionesLogicas } from './utils/pantalla';

const equilibrio = datosEquilibrioRaw as DatosEquilibrio;
const { anchoLogico, altoMinimo } = equilibrio.pantalla;

const dimensionesIniciales = calcularDimensionesLogicas(anchoLogico, altoMinimo);

const configuracion: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'juego',
  width: dimensionesIniciales.ancho,
  height: dimensionesIniciales.alto,
  backgroundColor: '#0f172a',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.FIT,
    // El centrado horizontal y vertical lo gestiona Flexbox (#juego) para evitar doble desplazamiento en web
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  physics: {
    default: 'arcade',
    arcade: {
      debug: false,
    },
  },
  input: {
    activePointers: 3,
  },
  scene: [EscenaInicio, EscenaIntro, EscenaCatalogo, EscenaRanking, EscenaSeleccion, EscenaJuego],
};

const juego = new Phaser.Game(configuracion);

// Recalcula el alto lógico cuando cambia el tamaño del navegador o la orientación del móvil
const actualizarTamanoJuego = (): void => {
  const nuevas = calcularDimensionesLogicas(anchoLogico, altoMinimo);
  if (juego.scale.width !== nuevas.ancho || juego.scale.height !== nuevas.alto) {
    // En modo FIT debe usarse setGameSize para actualizar la resolución lógica manteniendo el escalado
    juego.scale.setGameSize(nuevas.ancho, nuevas.alto);
  }
  juego.scale.refresh();
};

window.addEventListener('resize', actualizarTamanoJuego);
window.addEventListener('orientationchange', () => {
  window.setTimeout(actualizarTamanoJuego, 120);
});
window.visualViewport?.addEventListener('resize', actualizarTamanoJuego);

// Registrar Service Worker de la PWA únicamente en producción (evita interferir con Vite HMR)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

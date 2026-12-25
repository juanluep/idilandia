import type { DimensionesLogicas, MargenesSeguros } from '../tipos';

/**
 * Calcula las dimensiones lógicas del lienzo:
 * - Ancho lógico fijo (por defecto 360).
 * - Alto variable según la relación de aspecto del móvil, con un mínimo de 640.
 * En móviles verticales modernos ocupa el 100 % de la pantalla sin franjas.
 */
export function calcularDimensionesLogicas(
  anchoBase: number,
  altoMinimo: number
): DimensionesLogicas {
  const vw = window.visualViewport?.width ?? window.innerWidth;
  const vh = window.visualViewport?.height ?? window.innerHeight;

  if (vw <= 0 || vh <= 0) {
    return { ancho: anchoBase, alto: altoMinimo };
  }

  const proporcionMinima = altoMinimo / anchoBase;
  const proporcionActual = vh / vw;

  if (proporcionActual >= proporcionMinima) {
    const altoCalculado = Math.max(altoMinimo, Math.round(anchoBase * proporcionActual));
    return { ancho: anchoBase, alto: altoCalculado };
  }

  // En escritorios o pantallas apaisadas mantenemos el mínimo vertical 360x640
  return { ancho: anchoBase, alto: altoMinimo };
}

/**
 * Convierte las zonas seguras del dispositivo (notch, Dynamic Island, barra gestual)
 * desde píxeles CSS a píxeles lógicos del juego.
 */
export function obtenerMargenesSeguros(
  anchoLogico: number,
  canvas?: HTMLCanvasElement | null
): MargenesSeguros {
  const medidor = document.getElementById('medidor-safe-area');
  if (!medidor) {
    return { arriba: 0, derecha: 0, abajo: 0, izquierda: 0 };
  }

  const estilo = window.getComputedStyle(medidor);
  const arribaCss = Number.parseFloat(estilo.paddingTop) || 0;
  const derechaCss = Number.parseFloat(estilo.paddingRight) || 0;
  const abajoCss = Number.parseFloat(estilo.paddingBottom) || 0;
  const izquierdaCss = Number.parseFloat(estilo.paddingLeft) || 0;

  const anchoVisual = canvas?.getBoundingClientRect().width || window.innerWidth || anchoLogico;
  const factor = anchoVisual > 0 ? anchoLogico / anchoVisual : 1;

  return {
    arriba: Math.ceil(arribaCss * factor),
    derecha: Math.ceil(derechaCss * factor),
    abajo: Math.ceil(abajoCss * factor),
    izquierda: Math.ceil(izquierdaCss * factor),
  };
}

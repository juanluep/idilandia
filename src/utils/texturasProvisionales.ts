import Phaser from 'phaser';
import type { DatosEnemigo, DatosPersonaje } from '../tipos';

/**
 * Genera texturas pixelart provisionales por código para la fase 1.
 * Garantiza que el juego funcione aunque todavía no se usen sprites finales.
 */
export function crearTexturasProvisionales(
  escena: Phaser.Scene,
  personaje: DatosPersonaje,
  enemigo: DatosEnemigo,
  tamanoCuadricula: number
): void {
  crearTexturaSuelo(escena, tamanoCuadricula);
  crearTexturaJugador(escena, personaje);
  crearTexturaEnemigoBug(escena, enemigo);
  crearTexturaProyectil(escena);
  crearTexturaParticula(escena);
}

function crearTexturaSuelo(escena: Phaser.Scene, tamano: number): void {
  const clave = 'suelo_cuadricula';
  if (escena.textures.exists(clave)) return;

  const canvasTex = escena.textures.createCanvas(clave, tamano, tamano);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();

  // Fondo pizarra sobrio tipo plano técnico provisional
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, tamano, tamano);

  // Subdivisión suave en el centro de la baldosa
  ctx.fillStyle = '#243247';
  ctx.fillRect(Math.floor(tamano / 2), 0, 1, tamano);
  ctx.fillRect(0, Math.floor(tamano / 2), tamano, 1);

  // Líneas principales de la cuadrícula
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, tamano, 1);
  ctx.fillRect(0, 0, 1, tamano);

  // Punto sutil en la intersección
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 2, 2);

  canvasTex.refresh();
}

function crearTexturaJugador(escena: Phaser.Scene, personaje: DatosPersonaje): void {
  const clave = `jugador_${personaje.id}`;
  if (escena.textures.exists(clave)) return;

  const ancho = 32;
  const alto = 36;
  const canvasTex = escena.textures.createCanvas(clave, ancho, alto);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  // Sombra en los pies
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(7, 31, 18, 4);

  // Piernas / pies
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(9, 26, 5, 6);
  ctx.fillRect(18, 26, 5, 6);

  // Contorno del cuerpo
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(6, 6, 20, 22);
  ctx.fillRect(8, 4, 16, 26);

  // Cuerpo principal
  ctx.fillStyle = personaje.color;
  ctx.fillRect(8, 8, 16, 18);

  // Sombreado inferior del cuerpo
  ctx.fillStyle = personaje.colorSecundario;
  ctx.fillRect(8, 21, 16, 5);

  // Brillo superior
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(9, 9, 14, 2);

  // Inicial centrada en el pecho (estilo pixel legible)
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(personaje.inicial.toUpperCase(), 16, 18);

  canvasTex.refresh();
}

function crearTexturaEnemigoBug(escena: Phaser.Scene, enemigo: DatosEnemigo): void {
  const clave = `enemigo_${enemigo.id}`;
  if (escena.textures.exists(clave)) return;

  const tamano = 26;
  const canvasTex = escena.textures.createCanvas(clave, tamano, tamano);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  // Sombra
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.fillRect(6, 22, 14, 3);

  // Antenas
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(7, 2, 2, 4);
  ctx.fillRect(17, 2, 2, 4);
  ctx.fillStyle = enemigo.colorDetalle;
  ctx.fillRect(6, 1, 2, 2);
  ctx.fillRect(18, 1, 2, 2);

  // Patas laterales (3 por lado)
  ctx.fillStyle = '#0f172a';
  for (const yPata of [9, 13, 17]) {
    ctx.fillRect(2, yPata, 4, 2);
    ctx.fillRect(20, yPata, 4, 2);
  }

  // Caparazón / contorno
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(5, 6, 16, 15);
  ctx.fillRect(7, 4, 12, 19);

  // Cuerpo rojo del bug
  ctx.fillStyle = enemigo.color;
  ctx.fillRect(7, 7, 12, 13);

  // Detalle superior y raya central del escarabajo
  ctx.fillStyle = enemigo.colorDetalle;
  ctx.fillRect(8, 8, 10, 3);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(12, 11, 2, 9);

  // Ojos pixelados enfadados
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(8, 10, 3, 3);
  ctx.fillRect(15, 10, 3, 3);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(9, 11, 1, 1);
  ctx.fillRect(16, 11, 1, 1);

  canvasTex.refresh();
}

function crearTexturaProyectil(escena: Phaser.Scene): void {
  const clave = 'proyectil_disparo';
  if (escena.textures.exists(clave)) return;

  // Montadito pixelart sencillo y muy visible en movimiento
  const ancho = 16;
  const alto = 12;
  const canvasTex = escena.textures.createCanvas(clave, ancho, alto);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.imageSmoothingEnabled = false;

  // Contorno oscuro
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(1, 2, 14, 8);
  ctx.fillRect(3, 1, 10, 10);

  // Pan superior dorado
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(3, 2, 10, 3);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(4, 2, 6, 1);

  // Relleno (verde + rojo)
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(2, 5, 12, 2);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(4, 6, 8, 1);

  // Pan inferior
  ctx.fillStyle = '#d97706';
  ctx.fillRect(3, 7, 10, 2);

  canvasTex.refresh();
}

function crearTexturaParticula(escena: Phaser.Scene): void {
  const clave = 'particula_pixel';
  if (escena.textures.exists(clave)) return;

  const canvasTex = escena.textures.createCanvas(clave, 4, 4);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 4, 4);
  canvasTex.refresh();
}

import { sonido } from './sonido';

let overlayActivo: HTMLDivElement | null = null;

/**
 * Abre un reproductor nativo HTML5 a pantalla completa para ver el tráiler MP4
 * dentro del juego (con pausa temporal de la música 8-bit y botón de descarga para WhatsApp).
 */
export function abrirReproductorTrailer(alCerrar?: () => void): void {
  if (overlayActivo) return;

  const musicaEstabaActiva = sonido.estaMusicaActiva();
  if (musicaEstabaActiva) {
    sonido.pausarMusicaTemporal();
  }

  const overlay = document.createElement('div');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Tráiler oficial de IDILANDIA');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '9999',
    background: 'rgba(2, 6, 23, 0.94)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    padding: 'max(14px, env(safe-area-inset-top)) 14px max(16px, env(safe-area-inset-bottom))',
    fontFamily: 'monospace',
    color: '#f8fafc',
  });

  const barraTop = document.createElement('div');
  Object.assign(barraTop.style, {
    width: 'min(94vw, 420px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '8px',
  });

  const titulo = document.createElement('span');
  titulo.textContent = '🎬 IDILANDIA · TRÁILER';
  Object.assign(titulo.style, {
    fontSize: '12px',
    fontWeight: 'bold',
    color: '#fde047',
    letterSpacing: '1px',
  });

  const btnCerrar = document.createElement('button');
  btnCerrar.type = 'button';
  btnCerrar.textContent = '✕ CERRAR';
  Object.assign(btnCerrar.style, {
    background: '#1e293b',
    color: '#e2e8f0',
    border: '2px solid #38bdf8',
    padding: '6px 12px',
    fontFamily: 'monospace',
    fontSize: '11px',
    fontWeight: 'bold',
    cursor: 'pointer',
  });

  const video = document.createElement('video');
  video.src = './video/trailer_idilandia.mp4';
  video.controls = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'metadata';
  Object.assign(video.style, {
    maxHeight: '74vh',
    maxWidth: 'min(94vw, 420px)',
    width: 'auto',
    height: 'auto',
    background: '#000',
    border: '3px solid #fde047',
    borderRadius: '10px',
    boxShadow: '0 14px 40px rgba(0, 0, 0, 0.7)',
  });

  const enlaceDescargar = document.createElement('a');
  enlaceDescargar.href = './video/trailer_idilandia.mp4';
  enlaceDescargar.download = 'IDILANDIA_La_Actualizacion.mp4';
  enlaceDescargar.textContent = '⬇ DESCARGAR MP4 PARA WHATSAPP';
  Object.assign(enlaceDescargar.style, {
    background: '#16a34a',
    color: '#ffffff',
    border: '2px solid #86efac',
    padding: '8px 14px',
    fontFamily: 'monospace',
    fontSize: '11px',
    fontWeight: 'bold',
    textDecoration: 'none',
    letterSpacing: '0.5px',
  });

  const cerrar = () => {
    if (!overlayActivo) return;
    window.removeEventListener('keydown', alTecla);
    video.pause();
    video.removeAttribute('src');
    video.load();
    overlay.remove();
    overlayActivo = null;
    if (musicaEstabaActiva) {
      sonido.reanudarMusicaTemporal();
    }
    alCerrar?.();
  };

  const alTecla = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cerrar();
    }
  };

  btnCerrar.addEventListener('click', cerrar);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === overlay) cerrar();
  });
  window.addEventListener('keydown', alTecla);

  barraTop.append(titulo, btnCerrar);
  overlay.append(barraTop, video, enlaceDescargar);
  document.body.appendChild(overlay);
  overlayActivo = overlay;

  void video.play().catch(() => {
    // En algunos navegadores móviles el usuario pulsa play directamente si requiere gesto extra
  });
}

export function estaReproductorTrailerAbierto(): boolean {
  return overlayActivo !== null;
}

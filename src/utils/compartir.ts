/**
 * Comparte el resultado usando el menú nativo del móvil (Web Share API) si está disponible,
 * o lo copia al portapapeles con respaldo compatible incluso en redes locales HTTP.
 */
export async function compartirResultado(
  texto: string
): Promise<'compartido' | 'copiado' | 'error'> {
  // 1. Menú nativo de compartir en móvil (HTTPS / PWA / navegadores compatibles)
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'La Actualización (I+D+i)',
        text: texto,
      });
      return 'compartido';
    } catch (err) {
      // Si el usuario cancela el diálogo nativo, no lo tratamos como error crítico; probamos copia si falló por contexto
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'error';
      }
    }
  }

  // 2. Clipboard API moderna
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(texto);
      return 'copiado';
    } catch {
      // Continuar con el respaldo clásico (útil en HTTP local en móvil)
    }
  }

  // 3. Respaldo clásico con textarea invisible
  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', 'true');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    area.style.top = '0';
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok ? 'copiado' : 'error';
  } catch {
    return 'error';
  }
}

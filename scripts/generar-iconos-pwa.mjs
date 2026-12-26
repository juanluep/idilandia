import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/**
 * Genera los iconos PNG de la PWA (192, 512, maskable 512 y apple-touch-icon 180)
 * a partir de un emblema pixelart nítido de «La Actualización» (oficina + alerta InNube).
 */
const DIR_SALIDA = path.resolve('public/iconos');

function crearSvgEmblema(maskable) {
  // En modo maskable dejamos un margen extra alrededor para que el recorte circular no corte el emblema
  const pad = maskable ? 92 : 36;
  const tam = 512 - pad * 2;
  const rx = maskable ? 0 : 88;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" shape-rendering="crispEdges">
  <rect width="512" height="512" rx="${rx}" fill="#0f172a"/>
  <rect x="${pad}" y="${pad}" width="${tam}" height="${tam}" rx="${maskable ? 44 : 56}" fill="#172b4d" stroke="#38bdf8" stroke-width="14"/>
  <!-- Estrellas / nieve pixelart -->
  <rect x="130" y="116" width="12" height="12" fill="#f8fafc" opacity="0.85"/>
  <rect x="366" y="132" width="10" height="10" fill="#f8fafc" opacity="0.75"/>
  <rect x="252" y="96" width="10" height="10" fill="#fde047"/>
  <!-- Fachada pixelart simplificada (una planta, dos ventanas + puerta central + aires) -->
  <rect x="150" y="178" width="44" height="24" fill="#cbd5e1" stroke="#0f172a" stroke-width="6"/>
  <rect x="234" y="178" width="44" height="24" fill="#cbd5e1" stroke="#0f172a" stroke-width="6"/>
  <rect x="318" y="178" width="44" height="24" fill="#cbd5e1" stroke="#0f172a" stroke-width="6"/>

  <rect x="122" y="206" width="268" height="148" fill="#334155" stroke="#020617" stroke-width="10"/>
  <!-- Paneles de la fachada -->
  <rect x="132" y="216" width="44" height="32" fill="#94a3b8"/>
  <rect x="176" y="216" width="44" height="32" fill="#e2e8f0"/>
  <rect x="220" y="216" width="72" height="32" fill="#0f172a"/>
  <rect x="292" y="216" width="44" height="32" fill="#e2e8f0"/>
  <rect x="336" y="216" width="44" height="32" fill="#64748b"/>

  <!-- Ventana izquierda -->
  <rect x="140" y="256" width="84" height="62" fill="#fde047" stroke="#0f172a" stroke-width="8"/>
  <rect x="148" y="294" width="68" height="18" fill="#f59e0b"/>
  <!-- Puerta central -->
  <rect x="234" y="254" width="44" height="94" fill="#38bdf8" stroke="#0f172a" stroke-width="8"/>
  <rect x="254" y="258" width="4" height="86" fill="#0f172a"/>
  <!-- Ventana derecha con árbol navideño -->
  <rect x="288" y="256" width="84" height="62" fill="#fde047" stroke="#0f172a" stroke-width="8"/>
  <rect x="296" y="294" width="68" height="18" fill="#f59e0b"/>
  <rect x="334" y="274" width="18" height="36" fill="#16a34a"/>
  <rect x="339" y="266" width="8" height="10" fill="#fde047"/>

  <!-- Cartel inferior rojo alerta / bug -->
  <rect x="134" y="366" width="244" height="44" rx="8" fill="#dc2626" stroke="#fecaca" stroke-width="6"/>
  <text x="256" y="397" text-anchor="middle" font-family="monospace" font-size="28" font-weight="bold" fill="#ffffff">I+D+i</text>
</svg>`;
}

async function main() {
  await fs.mkdir(DIR_SALIDA, { recursive: true });

  const svgNormal = Buffer.from(crearSvgEmblema(false));
  const svgMaskable = Buffer.from(crearSvgEmblema(true));

  await sharp(svgNormal).resize(192, 192).png().toFile(path.join(DIR_SALIDA, 'icon-192.png'));
  await sharp(svgNormal).resize(512, 512).png().toFile(path.join(DIR_SALIDA, 'icon-512.png'));
  await sharp(svgMaskable)
    .resize(512, 512)
    .png()
    .toFile(path.join(DIR_SALIDA, 'icon-maskable-512.png'));
  await sharp(svgMaskable)
    .resize(180, 180)
    .png()
    .toFile(path.join(DIR_SALIDA, 'apple-touch-icon.png'));

  console.log('Iconos PWA generados en public/iconos/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

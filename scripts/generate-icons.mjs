// Gera os ícones do PWA a partir do logo. Uso: npm run icons
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'public', 'logo.png');
const out = (name) => path.join(root, 'public', name);
const white = { r: 255, g: 255, b: 255, alpha: 1 };

async function icon(size, name, { padding = 0.1, background = white } = {}) {
  const inner = Math.round(size * (1 - padding * 2));
  // Recorta o espaço transparente ao redor do logo antes de redimensionar.
  const logo = await sharp(src).trim().resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logo, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(out(name));
  console.log('✓', name);
}

await icon(192, 'icon-192.png');
await icon(512, 'icon-512.png');
// Maskable: a área segura é um círculo de 80% — usamos 20% de margem.
await icon(192, 'icon-maskable-192.png', { padding: 0.2 });
await icon(512, 'icon-maskable-512.png', { padding: 0.2 });
await icon(180, 'apple-touch-icon.png', { padding: 0.12 });
await icon(32, 'favicon-32.png', { padding: 0.02, background: { r: 0, g: 0, b: 0, alpha: 0 } });
await icon(96, 'shortcut-new.png', { padding: 0.15 });

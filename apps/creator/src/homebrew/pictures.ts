// Turns an author's picture into one that fits in a foe's file.
import { HOMEBREW_LIMITS } from '@udtc/adapters';

const SIDE = 1024;

function draw(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('This browser can’t draw pictures.');
  paint(g);
  return c;
}
export async function open(file: File) {
  return createImageBitmap(file).catch(() => {
    throw new Error('That picture can’t be read. Use a PNG, JPEG or WebP.');
  });
}

/** The largest square of a picture. `at`: where along its longer side, 0 to 1. */
export function square(pic: ImageBitmap, at: number) {
  const from = Math.min(pic.width, pic.height);
  const side = Math.min(SIDE, from);
  const c = draw(side, side, (g) => {
    // A JPEG has no clear parts, and would make them black.
    g.fillStyle = '#15110f';
    g.fillRect(0, 0, side, side);
    g.drawImage(
      pic,
      (pic.width - from) * at,
      (pic.height - from) * at,
      from,
      from,
      0,
      0,
      side,
      side,
    );
  });
  return c.toDataURL('image/jpeg', 0.88);
}

/** The whole picture, with its clear background. */
export function cutout(pic: ImageBitmap) {
  for (let most = SIDE; most >= 256; most /= 2) {
    const scale = Math.min(1, most / Math.max(pic.width, pic.height));
    const [w, h] = [pic.width, pic.height].map((n) => Math.max(1, Math.round(n * scale))) as [
      number,
      number,
    ];
    const c = draw(w, h, (g) => g.drawImage(pic, 0, 0, w, h));
    const dots = c.getContext('2d')!.getImageData(0, 0, w, h).data;
    let clear = 0;
    for (let n = 3; n < dots.length; n += 4) if (dots[n]! < 20) clear++;
    if (clear < (w * h) / 50)
      throw new Error(
        'A cut-out needs a clear background. Use a PNG or WebP with nothing behind the foe.',
      );
    // A browser that can't write WebP gives a PNG, which keeps the background clear too.
    const url = c.toDataURL('image/webp', 0.9);
    if (url.length <= HOMEBREW_LIMITS.picture) return url;
  }
  throw new Error('That picture is too large.');
}

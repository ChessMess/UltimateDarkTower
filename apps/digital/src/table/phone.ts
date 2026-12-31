/**
 * The canvas a phone or a very small tablet is given: a tablet's, scaled down to its screen, since the table is
 * laid out in pixels. Null for anything larger, which is used as it is.
 */
export function phoneCanvas(width: number, height: number, upright: boolean): number | null {
  const short = Math.min(width, height);
  if (short >= 740) return null;
  // Sideways it is the height that runs out, and the browser's bars take some of that.
  return upright ? 768 : Math.round((Math.max(width, height) / short) * 740);
}

/** Too small to read the scaled-down table comfortably. A 7-inch tablet is not. */
export const isPhone = (width: number, height: number) => Math.min(width, height) < 600;

/** The canvas is scaled down here, so it needs fewer dots per pixel. */
export const isScaledDown = () => phoneCanvas(screen.width, screen.height, true) !== null;

/** How much larger the panels are drawn on a large screen: `--z`, in table.css. */
export const panelScale = () =>
  Number(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1;

/** Keeps the page's viewport right as a phone is turned. */
export function fitPhone() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
  if (!meta) return;
  const usual = meta.content;
  const turned = matchMedia('(orientation: portrait)');
  const fit = () => {
    const canvas = phoneCanvas(screen.width, screen.height, turned.matches);
    meta.content = canvas ? `width=${canvas}` : usual;
  };
  fit();
  turned.addEventListener('change', fit);
}

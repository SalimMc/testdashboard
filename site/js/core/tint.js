/**
 * @file Colors of a profile page, taken from the picture of the account.
 */

const SIZE = 24;
const BINS = 18;

/**
 * The two strongest hues of a picture.
 * @param {ArrayLike<number>} pixels - RGBA values, 0 to 255.
 * @returns {number[]} Hues in degrees, strongest first; empty for a picture without colors.
 */
export function huesOf(pixels) {
  const bins = new Array(BINS).fill(0);
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]].map((v) => v / 255);
    const max = Math.max(r, g, b);
    const chroma = max - Math.min(r, g, b);
    if (chroma < 0.15 || pixels[i + 3] < 128) continue;
    const sector = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
    bins[Math.floor((sector / 6) * BINS) % BINS] += chroma;
  }
  const ranked = bins.map((weight, i) => ({ weight, i })).filter((b) => b.weight > 0).sort((a, b) => b.weight - a.weight);
  if (!ranked.length) return [];
  const far = ranked.find((b) => Math.min(Math.abs(b.i - ranked[0].i), BINS - Math.abs(b.i - ranked[0].i)) >= 2) || ranked[0];
  return [ranked[0], far].map((b) => Math.round(((b.i + 0.5) / BINS) * 360));
}

/**
 * Sets `--hue-1` and `--hue-2` on an element from a picture. Without them (picture that cannot be read, or without
 * colors), the element keeps the accent color.
 * @param {HTMLElement} el - Element.
 * @param {string} url - Address of a GitHub picture.
 * @returns {void}
 */
export function tintFrom(el, url) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => {
    const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, SIZE, SIZE);
    const hues = huesOf(context.getImageData(0, 0, SIZE, SIZE).data);
    hues.forEach((hue, i) => el.style.setProperty(`--hue-${i + 1}`, hue));
    el.classList.toggle('tinted', hues.length > 0);
  };
  image.src = `${url}${url.includes('?') ? '&' : '?'}s=${SIZE * 2}`; // its own address: the one of the page may be cached without CORS
}

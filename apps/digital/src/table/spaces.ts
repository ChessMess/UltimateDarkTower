/**
 * The true shape of every space, as one picture laid over the printed board. Red is the space, 1 to 60 in
 * `BOARD_LOCATIONS` order, and runs on over the borders so every point has one. Green is how far in from the
 * space's edge a point is, 8 to a pixel, and 0 on the borders and rivers. Made from the pieces in
 * `@udtc/assets/board-map` and `BOARD_MAP_PIECES`, turned to the printed board.
 */
import * as THREE from 'three';
import { BOARD_LOCATIONS } from 'ultimatedarktowerdata';
import url from './spaces.png';

export const SPACES = BOARD_LOCATIONS.map((l) => l.name);

export interface Spaces {
  texture: THREE.Texture;
  /** The space at a point of the board's picture: 0 to 1, from the top left. */
  at(x: number, y: number): string | null;
}

export async function loadSpaces(): Promise<Spaces> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { width, height } = image;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, width, height);
  // The numbers matter, not the colours: no colour handling, and no smaller copies that would blend them.
  const texture = new THREE.Texture(image);
  texture.flipY = false; // as the board's own picture is
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {
    texture,
    at: (x, y) =>
      x < 0 || y < 0 || x >= 1 || y >= 1
        ? null
        : (SPACES[data[(Math.floor(y * height) * width + Math.floor(x * width)) * 4] - 1] ?? null),
  };
}

/** The first free id for a new foe. Read from the board, so a reloaded game can't reuse one. */
export function nextFoeId(tokens: object, foe: string): string {
  let n = 1;
  while (`${foe}-${n}` in tokens) n++;
  return `${foe}-${n}`;
}

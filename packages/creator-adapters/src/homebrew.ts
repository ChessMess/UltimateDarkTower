// A homebrew foe: an official one with another name, pictures and tower sound. The file holds only what
// differs, and who made it. Made in the Creator, and read by whatever plays it, which must check it
// too: files come from strangers.
//
// An unknown key is refused, never skipped. The label promises players what a file changes, and a later
// format's rules, ignored here, would make "plays exactly like" untrue.
import { getUDTReferenceLayer } from './udt';

export const HOMEBREW_FORMAT = 1;

export interface HomebrewFoe {
  kind: 'foe';
  format: typeof HOMEBREW_FORMAT;
  /** The same in every copy of this foe, whatever it's called. */
  id: string;
  /** Goes up by one with each export that changed something. */
  version: number;
  /** An official foe's id. Its figures, level and rules are used. */
  basedOn: string;
  /** For one: "Bog Hag". */
  name: string;
  /** For many: "Bog Hags". */
  plural: string;
  /** Worked out from the name when it's left out. */
  article?: 'a' | 'an';
  author?: string;
  /** Who made the pictures, and where they're from. */
  credits?: string;
  /** Square, as a data URL. The official foe's are used for what's left out. */
  picture?: string;
  /** With a clear background, for the big picture in a battle. */
  cutout?: string;
  /** Square. */
  cardBack?: string;
  /** A name in the tower's audio library. */
  sound?: string;
}

export const HOMEBREW_LIMITS = { name: 24, author: 60, credits: 300, picture: 3_000_000 } as const;
export const HOMEBREW_PICTURES = ['picture', 'cutout', 'cardBack'] as const;

const KEYS: readonly string[] = [
  'kind format id version basedOn name plural article author credits sound'.split(' '),
  HOMEBREW_PICTURES,
].flat();
const WHAT = { picture: 'picture', cutout: 'cut-out', cardBack: 'card back' } as const;
// No SVG: it can hold scripts and links.
const PICTURE = /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
// Names are put into the game's own sentences, which use $ and <> for other things. Invisible characters
// could make a name blank, or turn the words after it around.
// eslint-disable-next-line no-control-regex
const UNSAFE = /[$<>\u0000-\u001f\u007f\u00ad\u200b\u2028-\u202e\u2060-\u2069\ufeff]/;

/** What's wrong with a homebrew foe, in words for its author. Empty: it can be used. */
export function checkHomebrewFoe(file: unknown): string[] {
  if (typeof file !== 'object' || !file || (file as HomebrewFoe).kind !== 'foe')
    return ['This isn’t a homebrew foe.'];
  const foe = file as Record<string, unknown>;
  if (foe.format !== HOMEBREW_FORMAT)
    return [
      `It uses version ${String(foe.format).slice(0, 20)} of the format; this reads ${HOMEBREW_FORMAT}.`,
    ];
  const wrong: string[] = [];
  for (const key of Object.keys(foe))
    if (!KEYS.includes(key)) wrong.push(`“${key.slice(0, 40)}” isn’t part of a homebrew foe.`);

  if (typeof foe.id !== 'string' || !/^[\w-]{8,64}$/.test(foe.id))
    wrong.push('Its ID is missing or wrong.');
  if (!Number.isSafeInteger(foe.version) || (foe.version as number) < 1)
    wrong.push('Its version must be 1 or more.');
  if (!officialFoe(foe.basedOn)) wrong.push('Choose the official foe it’s based on.');

  const words = (key: 'name' | 'plural' | 'author' | 'credits', what: string, most: number) => {
    const v = foe[key];
    const needed = key === 'name' || key === 'plural';
    if (v === undefined && !needed) return;
    if (typeof v !== 'string' || (needed && !v.trim())) wrong.push(`${what} is missing.`);
    else if (v.length > most) wrong.push(`${what} is over ${most} characters.`);
    else if (UNSAFE.test(key === 'credits' ? v.replace(/\n/g, ' ') : v))
      wrong.push(`${what} can’t have $, <, > or hidden characters in it.`);
  };
  words('name', 'The name for one', HOMEBREW_LIMITS.name);
  words('plural', 'The name for many', HOMEBREW_LIMITS.name);
  words('author', 'The author', HOMEBREW_LIMITS.author);
  words('credits', 'The credits', HOMEBREW_LIMITS.credits);
  if (foe.article !== undefined && foe.article !== 'a' && foe.article !== 'an')
    wrong.push('The word before the name must be “a” or “an”.');

  for (const key of HOMEBREW_PICTURES) {
    const v = foe[key];
    if (v === undefined) continue;
    if (typeof v !== 'string' || !PICTURE.test(v))
      wrong.push(`The ${WHAT[key]} must be a PNG, WebP or JPEG inside the file.`);
    else if (v.length > HOMEBREW_LIMITS.picture) wrong.push(`The ${WHAT[key]} is too large.`);
  }
  if (foe.sound !== undefined && homebrewSound(foe.sound) === null)
    wrong.push('Its sound isn’t one of the tower’s.');
  return wrong;
}

const own = <T>(of: Readonly<Record<string, T>>, key: unknown) =>
  typeof key === 'string' && Object.hasOwn(of, key) ? of[key]! : null;

/** The official foe of an id. Null for an adversary. */
export function officialFoe(id: unknown) {
  const foe = own(getUDTReferenceLayer().foeById, id);
  return foe?.kind === 'foe' ? foe : null;
}

/** The tower's number for a sound, or null. */
export const homebrewSound = (key: unknown) =>
  own(getUDTReferenceLayer().audioLibrary, key)?.value ?? null;

export const articleOf = (foe: Pick<HomebrewFoe, 'name' | 'article'>) =>
  foe.article ?? (/^[aeiou]/i.test(foe.name) ? 'an' : 'a');

/** What players are told about it. Worked out, so an author can't claim it. */
export const homebrewLabel = (foe: Pick<HomebrewFoe, 'basedOn'>) => ({
  label: 'Reskin',
  says: `Plays exactly like ${officialFoe(foe.basedOn)?.name}`,
});

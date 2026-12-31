import { FOE_BY_ID } from 'ultimatedarktowerdata';
import { tokenUrls } from '@udtc/assets/tokens';

/** Where a foe or adversary's painting is: its art group, and its URL. Both are named by the foe's id. */
export function foeArt(id: string) {
  const group = FOE_BY_ID[id]?.kind === 'adversary' ? 'adversaries' : 'foes';
  return { group, url: tokenUrls[`${group}/${id}.png`] };
}

/** The painting on a foe's own page, linked to the picture's page. */
export function FoePortrait({ id, name }: { id: string; name: string }) {
  const { group, url } = foeArt(id);
  return (
    <a className="foe-art foe-portrait" href={`#/art/${group}/${id}`}>
      <img src={url} alt={name} />
    </a>
  );
}

// A scenario's About page: what its author says of it, and what the file itself can tell.
import { createResolver } from './resolver';

export interface Look {
  name?: string;
  plural?: string;
}
export interface AboutDoc {
  meta: {
    title: string;
    description?: string;
    scenarioVersion?: string;
    license?: string;
    designer?: { name: string; links?: { label?: string; url: string }[] };
    about?: {
      coverRef?: string;
      players?: string;
      playTime?: string;
      difficulty?: string;
      notes?: string;
    };
    credits?: { title: string; by?: string; license?: string; url?: string }[];
  };
  setup?: { selections?: { adversaryId?: string | null; foes?: Record<string, string | null> } };
  library?: {
    foes?: Record<string, Look>;
    adversary?: Look & { foeId?: string };
    [part: string]: unknown;
  };
  graph?: unknown;
}

const foesIn = (part: unknown): string[] =>
  part && typeof part === 'object'
    ? Object.entries(part).flatMap(([key, value]) =>
        key === 'foeId' && typeof value === 'string' ? [value] : foesIn(value),
      )
    : [];

/** The foes and adversary it uses: what the scenario calls each, and the figure from the box that stands for it. */
export function figuresOf({ setup, library, graph }: AboutDoc): { name: string; figure: string }[] {
  const { resolveFoe, resolveAdversary } = createResolver();
  const foes = new Set([
    ...Object.values(setup?.selections?.foes ?? {}),
    ...Object.keys(library?.foes ?? {}),
    // and any that a step, a card or a quest puts on the board
    ...foesIn([graph, { ...library, resources: undefined }]),
  ]);
  const found = [...foes].map((id) => {
    const look = library?.foes?.[id ?? ''];
    return { name: look?.plural ?? look?.name, figure: id ? resolveFoe(id)?.name : undefined };
  });
  const lord = library?.adversary?.foeId ?? setup?.selections?.adversaryId;
  if (lord) found.push({ name: library?.adversary?.name, figure: resolveAdversary(lord)?.name });
  return found.flatMap(({ name, figure }) => (figure ? [{ name: name ?? figure, figure }] : []));
}

const plain = (s: string) => s.replace(/[\\`*_[\]<>]/g, '\\$&');
const linked = (text: string, url?: string) =>
  url && /^https?:\/\//.test(url)
    ? `[${plain(text)}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})`
    : plain(text);

/** The same page as a Markdown file, to post beside the scenario. */
export function aboutMarkdown(doc: AboutDoc): string {
  const { meta } = doc;
  const { about = {}, credits = [], designer } = meta;
  const facts = [
    ['Players', about.players],
    ['Play time', about.playTime],
    ['Difficulty', about.difficulty],
    ['Version', meta.scenarioVersion],
    ['License', meta.license],
  ].flatMap(([k, v]) => (v ? `- **${k}:** ${plain(v)}` : []));
  const figures = figuresOf(doc).map(({ name, figure }) =>
    name === figure ? `- ${plain(figure)}` : `- ${plain(figure)}, as **${plain(name)}**`,
  );
  const section = (title: string, lines: string[]) =>
    lines.length ? [`## ${title}`, lines.join('\n')] : [];
  return (
    [
      `# ${plain(meta.title)}`,
      ...(designer?.name ? [`By ${linked(designer.name, designer.links?.[0]?.url)}`] : []),
      ...(meta.description ? [plain(meta.description)] : []),
      ...(facts.length ? [facts.join('\n')] : []),
      ...section('Figures from the box', figures),
      ...(about.notes ? [about.notes.trim()] : []),
      ...section(
        'Credits',
        credits.map(
          (c) =>
            `- ${linked(c.title, c.url)}${c.by ? `, ${plain(c.by)}` : ''}${c.license ? ` (${plain(c.license)})` : ''}`,
        ),
      ),
    ].join('\n\n') + '\n'
  );
}

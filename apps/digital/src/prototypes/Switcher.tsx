/** PROTOTYPE. The bar that flips between versions. Reloads the page: the game is saved, so it comes back as it was. */
const NAMES = ['0 Today', '1 War room', '2 Open table', '3 Living tower'];
export function Switcher({ current }: { current: number }) {
  const href = (v: number, demo = '') => {
    const q = new URLSearchParams(window.location.search);
    q.set('variant', String(v));
    q.delete('demo');
    return `?${q}${demo}`;
  };
  return (
    <nav className="proto-switch" aria-label="Prototype version">
      {NAMES.map((name, v) => (
        <a key={name} href={href(v)} aria-current={v === current ? 'page' : undefined}>
          {name}
        </a>
      ))}
      <a href={href(current, '&demo')} title="Put the sample game back">
        ↺ Sample game
      </a>
    </nav>
  );
}

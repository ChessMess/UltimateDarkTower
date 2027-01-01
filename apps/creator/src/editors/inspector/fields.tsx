import type { CSSProperties, ReactNode } from 'react';

/** A labelled control in a node editor. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'block', marginBottom: 8 }}>
      <span style={caption}>{label}</span>
      {children}
    </label>
  );
}

/** A dropdown that keeps a value it doesn't list, so an imported scenario's choice stays visible. */
export function Select({
  value,
  options,
  onChange,
  empty,
}: {
  value: string | undefined;
  options: (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  empty?: string;
}) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} style={control}>
      {empty !== undefined && <option value="">{empty}</option>}
      {value && !options.some(([v]) => v === value) && (
        <option value={value}>{value} (missing)</option>
      )}
      {options.map(([v, label]) => (
        <option key={v} value={v}>
          {label}
        </option>
      ))}
    </select>
  );
}

export const section: CSSProperties = {
  padding: '8px 12px',
  borderTop: '1px solid var(--c-border)',
};
const caption: CSSProperties = {
  display: 'block',
  fontSize: 10,
  color: 'var(--c-text-faint)',
  textTransform: 'uppercase',
  marginBottom: 4,
};
export const control: CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '4px 8px',
  border: '1px solid var(--c-border-strong)',
  borderRadius: 4,
  fontSize: 12,
  background: 'var(--c-surface-raised)',
  color: 'var(--c-text)',
};

import { getUDTReferenceLayer } from '@udtc/adapters';
import { Field, Select, section } from './fields';

type Op = Record<string, unknown>;

const udt = getUDTReferenceLayer();
const LIGHTS = Object.keys(udt.lightSequences).map((id) => [id, id] as const);
const SOUNDS = Object.values(udt.audioLibrary)
  .map((a) => [String(a.value), `${a.category}: ${a.name}`] as const)
  .sort((a, b) => a[1].localeCompare(b[1]));
const DRUMS = ['top', 'middle', 'bottom', 'all'].map((d) => [d, d] as const);
const SEALS = ['top', 'middle', 'bottom'].flatMap((level) =>
  ['north', 'east', 'south', 'west'].map(
    (side) => [`${side}:${level}`, `${level} ${side}`] as const,
  ),
);

/** What the tower can do, and a first valid step of each. The engine ignores the schema's other channels. */
const CHANNELS: Record<string, { label: string; start: Op }> = {
  sound: { label: 'Play a sound', start: { clipIndex: Number(SOUNDS[0][0]) } },
  'light.named': { label: 'Play a light show', start: { sequenceId: LIGHTS[0][0] } },
  'drum.rotate': { label: 'Turn a drum', start: { level: 'top' } },
  'seal.break': { label: 'Break a seal', start: { seal: SEALS[0][0] } },
  'seal.replace': { label: 'Put a seal back', start: { seal: SEALS[0][0] } },
};

export function TowerOpEditor({
  sn,
  onUpdate,
}: {
  sn: { props?: Record<string, unknown> };
  onUpdate: (props: Record<string, unknown>) => void;
}) {
  const op = (sn.props?.towerOp as Op | undefined) ?? {};
  const channel = op.channel as string | undefined;
  const set = (rest: Op) => onUpdate({ towerOp: { channel, ...rest } });

  return (
    <div style={section}>
      <Field label="The tower should">
        <Select
          value={channel}
          empty={channel ? undefined : 'Choose…'}
          options={Object.entries(CHANNELS).map(([id, c]) => [id, c.label])}
          onChange={(c) => onUpdate({ towerOp: { channel: c, ...CHANNELS[c]?.start } })}
        />
      </Field>
      {channel === 'sound' && (
        <Field label="Sound">
          <Select
            value={op.clipIndex === undefined ? undefined : String(op.clipIndex)}
            empty={op.category ? `Any ${String(op.category)} sound` : 'Choose a sound'}
            options={SOUNDS}
            onChange={(v) => v && set({ clipIndex: Number(v) })}
          />
        </Field>
      )}
      {channel === 'light.named' && (
        <Field label="Light show">
          <Select
            value={op.sequenceId as string | undefined}
            options={LIGHTS}
            onChange={(sequenceId) => set({ sequenceId })}
          />
        </Field>
      )}
      {channel === 'drum.rotate' && (
        <Field label="Drum">
          <Select
            value={op.level as string | undefined}
            options={DRUMS}
            onChange={(level) => set({ level })}
          />
        </Field>
      )}
      {(channel === 'seal.break' || channel === 'seal.replace') && (
        <Field label="Seal">
          <Select
            value={op.seal as string | undefined}
            options={SEALS}
            onChange={(seal) => set({ seal })}
          />
        </Field>
      )}
    </div>
  );
}

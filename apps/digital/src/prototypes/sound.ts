/** PROTOTYPE 3. The tower's own voice, from the shared sound library. Silent while a companion app plays them. */
import { audioUrls } from '@udtc/assets/audio';
import { companionLink } from '@/state/gameStore';

const CUES = {
  hold: 'Tower_Angry_01.ogg',
  drop: 'Tower_Skull_Drop_01.ogg',
  land: 'Dungeon_Button_01.ogg',
  open: 'Battle_Card_Flip_Paper_01.ogg',
  close: 'Battle_Card_Flip_Paper_02.ogg',
  month: 'Tower_Month_Start_01.ogg',
  seal: 'Tower_Glyph_01.ogg',
  fall: 'Classic_TowerLost.ogg',
  worse: 'Foe_Level_Up_01.ogg',
  place: 'Battle_Card_Select_01.ogg',
} as const;
let ctx: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer>>();
export const sound = { on: localStorage.getItem('prototype-sound') !== 'off' };

export function play(cue: keyof typeof CUES, volume = 0.5) {
  // Nothing before the first press: browsers don't allow it, and nobody likes it.
  if (!sound.on || companionLink || !navigator.userActivation?.hasBeenActive) return;
  ctx ??= new AudioContext();
  const url = audioUrls[CUES[cue]];
  if (!buffers.has(url))
    buffers.set(
      url,
      fetch(url)
        .then((r) => r.arrayBuffer())
        .then((b) => ctx!.decodeAudioData(b)),
    );
  buffers.get(url)!.then(
    (buffer) => {
      const source = ctx!.createBufferSource();
      const gain = ctx!.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain).connect(ctx!.destination);
      source.start();
    },
    () => buffers.delete(url),
  );
}

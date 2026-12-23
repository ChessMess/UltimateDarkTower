/**
 * The tower's sounds, from `@udtc/assets`. The display package's own default pack points at
 * `/audio/assets/…`, which this app doesn't serve, so it would play nothing.
 */
import { audioUrls } from '@udtc/assets/audio';
import { calibrationSoundUrl, drumRotationSoundUrl } from '@udtc/assets/audio-effects';
import { DEFAULT_TOWER_SOUND_PACK, type AudioConfig } from 'ultimatedarktowerdisplay';

const samples = Object.fromEntries(
  Object.entries(DEFAULT_TOWER_SOUND_PACK.samples).map(([id, url]) => [
    id,
    audioUrls[url.slice(url.lastIndexOf('/') + 1)] ?? url,
  ]),
);

export const audioConfig: AudioConfig = {
  pack: { ...DEFAULT_TOWER_SOUND_PACK, samples },
  drumRotationUrl: drumRotationSoundUrl,
};

/** The calibration sweep's recording, which the display gives no way to point elsewhere. */
export function playCalibration(): void {
  void new Audio(calibrationSoundUrl).play().catch((err) => console.warn('calibration sound', err));
}

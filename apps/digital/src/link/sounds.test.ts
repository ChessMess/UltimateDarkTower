import { describe, expect, it } from 'vitest';
import { audioUrls } from '@udtc/assets/audio';
import { audioConfig } from './sounds';

describe('tower sounds', () => {
  it('finds every sample in the assets package', () => {
    const urls = Object.values(audioConfig.pack?.samples ?? {});
    expect(urls.length).toBeGreaterThan(100);
    expect(urls.filter((u) => !Object.values(audioUrls).includes(u))).toEqual([]);
  });
});

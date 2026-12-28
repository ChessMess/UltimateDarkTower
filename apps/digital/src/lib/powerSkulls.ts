/** What each of Alliances' power skulls takes from a hero who enters its space. */
import type { PowerSkull } from '@/session';

export const POWER_EFFECTS: Record<PowerSkull, string> = {
  blight: '1 item',
  omen: '1 influence',
  fire: '4 warriors',
  frost: '1 spirit',
};

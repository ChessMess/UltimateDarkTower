/**
 * Player-driven BoardStateSource for the MVP. Adapts UDT Board's BoardStateController
 * (owned by the BoardStageView) to the BoardStateSource interface, so the rest of the
 * app never touches the controller directly. PRD-05's BridgeSource will apply
 * app-driven board commands through the same controller the same way.
 */
import type {
  BoardKingdom,
  BoardState,
  BoardStateController,
  FoeStatus,
  PlacedToken,
} from 'ultimatedarktowerboard';
import {
  buildingAt,
  buildingTokenId,
  monumentAt,
  monumentTokenId,
  skullsAt,
  skullTokenId,
} from 'ultimatedarktowerboard';
import { COLOSSUS, colossusFits, foundationOf, takesSkulls } from '@/lib/monuments';
import { BOARD_LOCATIONS } from '@/lib/udtData';
import {
  doomAt,
  LOST_WITH_BUILDING,
  offsetOnLoss,
  plusPower,
  powerAt,
  powerLost,
  sumPower,
  type PowerCount,
  type SkullKind,
} from '@/session/supply';
import type { BoardStateSource, Unsubscribe } from './types';

/** A building is destroyed when its skull stack reaches this (base game: the 4th skull). */
const SKULLS_TO_DESTROY = 4;
/** The skulls that destroy the building at `location`. The Endless Necropolis can hold any number. */
export const skullLimit = (state: BoardState, location: string): number =>
  monumentAt(state, location) === 'endless-necropolis' ? Infinity : SKULLS_TO_DESTROY;

/** How each destroyed building's loss changed `supplyOffset`, to undo it if it's rebuilt. */
const lossOffsets = (state: BoardState): Record<string, number> =>
  (state.meta?.lossOffsets as Record<string, number> | undefined) ?? {};

/** How many of the skulls at `location` are of one kind. */
export const skullsOf = (state: BoardState, location: string, kind: SkullKind): number => {
  if (kind === 'doom') return doomAt(state, location);
  const power = powerAt(state, location);
  if (kind !== 'plain') return power[kind] ?? 0;
  return skullsAt(state, location) - doomAt(state, location) - sumPower(power);
};

export class ManualBoardSource implements BoardStateSource {
  private readonly listeners = new Set<(state: BoardState) => void>();
  private readonly unsubController: Unsubscribe;

  constructor(private readonly controller: BoardStateController) {
    this.unsubController = controller.subscribe((event) => {
      if (event.type === 'change') this.emit();
    });
  }

  getState(): BoardState {
    return this.controller.getState();
  }

  subscribe(listener: (state: BoardState) => void): Unsubscribe {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  placeFoe(foeId: string, foe: string, location: string, status?: FoeStatus): void {
    this.controller.spawnFoe(foeId, foe, location, status);
  }

  removeFoe(foeId: string): void {
    this.controller.removeFoe(foeId);
  }

  setFoeStatus(foeId: string, status: FoeStatus): void {
    this.controller.setFoeStatus(foeId, status);
  }

  placeHero(heroId: string, location: string, owner?: BoardKingdom): void {
    this.controller.placeHero(heroId, location, owner);
  }

  removeHero(heroId: string): void {
    this.controller.removeHero(heroId);
  }

  setAdversary(id: string, location?: string): void {
    this.controller.selectAdversary(id);
    if (location) this.controller.placeAdversary(location);
  }

  clearAdversary(): void {
    this.controller.clearAdversary();
  }

  moveToken(id: string, location: string): void {
    this.controller.moveToken(id, location);
  }

  addSkull(location: string, n = 1, kind: SkullKind = 'plain'): void {
    const state = this.controller.getState();
    if (!takesSkulls(state, location)) return;
    this.controller.addSkull(location, n);
    if (kind === 'doom') this.setDoom(location, doomAt(state, location) + n);
    else if (kind !== 'plain')
      this.setPower(location, plusPower(powerAt(state, location), { [kind]: n }));
    this.destroyIfFull(location);
  }

  removeSkull(location: string, n = 1, kind: SkullKind = 'plain'): void {
    const state = this.controller.getState();
    const taken = Math.min(n, skullsOf(state, location, kind));
    if (taken <= 0) return;
    if (kind === 'doom') this.setDoom(location, doomAt(state, location) - taken);
    else if (kind !== 'plain')
      this.setPower(location, plusPower(powerAt(state, location), { [kind]: taken }, -1));
    this.controller.removeSkull(location, taken);
  }

  private setDoom(location: string, doom: number): void {
    this.patchSkulls(location, { doom });
  }

  private setPower(location: string, power: PowerCount): void {
    this.patchSkulls(location, { power });
  }

  private patchSkulls(location: string, data: Record<string, unknown>): void {
    this.controller.dispatch({ type: 'updateToken', id: skullTokenId(location), patch: { data } });
  }

  restoreBuilding(location: string): void {
    this.controller.restoreBuilding(location);
    const state = this.controller.getState();
    const { [location]: back, ...lost } = powerLost(state);
    const { [location]: change = 0, ...changes } = lossOffsets(state);
    if (!back && !change) return;
    const meta = { ...this.offsetBy(state, -change), powerLost: lost, lossOffsets: changes };
    this.controller.applyState({ ...state, meta });
  }

  setMonument(location: string, monument: string | null): void {
    this.controller.setMonument(location, monument);
    this.destroyIfFull(location); // the Necropolis's skulls, if it's taken off
  }

  moveColossus(from: string, to: string): void {
    const state = this.controller.getState();
    if (from === to || monumentAt(state, from) !== COLOSSUS || !colossusFits(state, to)) return;
    const { [monumentTokenId(from)]: monument, ...tokens } = state.tokens;
    const skulls = tokens[skullTokenId(from)];
    // Nothing is left where it stood, not even a building to put skulls on.
    delete tokens[buildingTokenId(from)];
    delete tokens[skullTokenId(from)];
    // Its skulls stay out of the game when it stands on a destroyed building, which is no longer counted.
    const lost = tokens[buildingTokenId(to)] ? LOST_WITH_BUILDING : 0;
    const put = (id: string, token: PlacedToken) => (tokens[id] = { ...token, id, location: to });
    put(monumentTokenId(to), monument);
    put(buildingTokenId(to), {
      ...monument,
      typeId: 'building',
      art: undefined,
      data: { destroyed: false },
    });
    put(skullTokenId(to), skulls ?? { ...monument, typeId: 'skull', art: undefined, n: 0 });
    this.controller.applyState({ ...state, tokens, meta: this.offsetBy(state, -lost) });
  }

  private offsetBy(state: BoardState, change: number): BoardState['meta'] {
    if (!change) return state.meta;
    const offset = ((state.meta?.supplyOffset as number | undefined) ?? 0) + change;
    return { ...state.meta, supplyOffset: offset };
  }

  setSpaceMarker(location: string, marker: string, on: boolean): void {
    this.controller.setSpaceMarker(location, marker, on);
    if (on && foundationOf(marker)) {
      // The building it replaces is gone, and its skulls go back to the supply.
      this.controller.setSkulls(location, 0);
      this.patchSkulls(location, { doom: 0, power: {} });
    }
  }

  /**
   * Destroy a building at its 4th skull — the base game rule. One-way: the stack
   * zeroes (all four leave the game: `session/supply`) and `destroyed` stays set until an explicit `restoreBuilding`.
   * The board library is a dumb container (it never auto-destroys), so UTDD applies this
   * rule here.
   */
  private destroyIfFull(location: string): void {
    const state = this.controller.getState();
    if (!state.tokens[buildingTokenId(location)]) return; // not a building space — nothing to destroy
    const building = buildingAt(state, location);
    const skulls = state.tokens[skullTokenId(location)]?.n ?? 0;
    if (building.destroyed || skulls < skullLimit(state, location)) return;
    this.destroyBuilding(location);
  }

  destroyBuilding(location: string): void {
    let state = this.controller.getState();
    if (!state.tokens[buildingTokenId(location)] || buildingAt(state, location).destroyed) return;
    const monument = monumentAt(state, location);
    const power = powerAt(state, location);
    if (sumPower(power)) {
      // Out of the game with the building, and back in if it's rebuilt.
      const lost = powerLost(state);
      const powers = { ...lost, [location]: plusPower(lost[location] ?? {}, power) };
      this.controller.applyState({ ...state, meta: { ...state.meta, powerLost: powers } });
      this.setPower(location, {});
      state = this.controller.getState();
    }
    const [skulls, doom] = [skullsAt(state, location), doomAt(state, location)];
    if (!BOARD_LOCATIONS.some((l) => l.name === location && l.building)) {
      // The Colossus, moved to a space that never had a building: it leaves nothing behind.
      const tokens = { ...state.tokens };
      for (const id of [buildingTokenId, skullTokenId, monumentTokenId])
        delete tokens[id(location)];
      this.controller.applyState({ ...state, tokens, meta: this.offsetBy(state, doom - skulls) });
      return;
    }
    const change = offsetOnLoss(skulls, doom, !!monument);
    this.controller.destroyBuilding(location);
    if (monument) this.controller.setMonument(location, null);
    this.controller.setSkulls(location, 0);
    if (doom) this.setDoom(location, 0);
    const now = this.controller.getState();
    const before = lossOffsets(now);
    if (!change && !before[location]) return;
    const meta = { ...this.offsetBy(now, change), lossOffsets: { ...before, [location]: change } };
    this.controller.applyState({ ...now, meta });
  }

  load(state: BoardState): void {
    // applyState is the controller's wholesale commit path; it emits `change`,
    // which our subscription forwards to listeners. Normalize once on hydrate: a session
    // saved under the old auto-restore rule can hold a destroyed building with a full skull
    // stack still on it (both would render — wasteland art AND a skull fan) — zero it here.
    const normalized = structuredClone(state);
    for (const token of Object.values(normalized.tokens)) {
      if (token.typeId !== 'building' || !token.data?.destroyed) continue;
      const skullId = skullTokenId(token.location);
      if (normalized.tokens[skullId]) normalized.tokens[skullId].n = 0;
    }
    this.controller.applyState(normalized);
  }

  dispose(): void {
    this.unsubController();
    this.listeners.clear();
  }

  private emit(): void {
    const state = this.getState();
    for (const l of this.listeners) l(state);
  }
}

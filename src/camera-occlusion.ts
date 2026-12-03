import type * as T from 'three';

/** Stable authored panel bounds; runtime cutaways never change collision data. */
export type ExhibitionCameraOccluder = {
  companyId: string;
  bounds: readonly T.Box3[];
  /** Hide only this company's interfering panel instances and mounted art. */
  setCutaway(hidden: boolean): void;
};

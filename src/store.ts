import { create } from 'zustand';
import { groupRefs, type MuscleGroup } from './groups';
import { OPTIONAL_KINDS, type LayerId, type LayerIndex, type PartRef, type RegionId } from './types';

interface LayerState {
  visible: boolean;
  opacity: number;
}

interface AppState {
  index: Partial<Record<LayerId, LayerIndex>>;
  layers: Record<LayerId, LayerState>;
  /** Layers whose 3D model has been requested (kept loaded once shown). */
  loaded: LayerId[];
  region: RegionId;
  showOptional: boolean;
  selected: PartRef | null;
  /** A chosen muscle group: all its members are highlighted together. */
  group: { def: MuscleGroup; refs: PartRef[] } | null;
  hovered: PartRef | null;
  hideOthers: boolean;
  /** Pixels at the bottom of the screen covered by the phone info sheet (0 on desktop). */
  sheetHeight: number;
  /** Incremented to ask the viewer to frame the selection (or reset). */
  focusTick: number;
  resetTick: number;
  setIndex: (layer: LayerId, idx: LayerIndex) => void;
  toggleLayer: (layer: LayerId) => void;
  setOpacity: (layer: LayerId, opacity: number) => void;
  setRegion: (r: RegionId) => void;
  setShowOptional: (v: boolean) => void;
  select: (ref: PartRef | null, focus?: boolean) => void;
  /** `refs` is given when the members are not all in the group's own layer. */
  selectGroup: (g: MuscleGroup, refs?: PartRef[]) => void;
  setHovered: (ref: PartRef | null) => void;
  setHideOthers: (v: boolean) => void;
  setSheetHeight: (h: number) => void;
  resetView: () => void;
}

export const sameRef = (a: PartRef | null, b: PartRef | null) =>
  !!a && !!b && a.layer === b.layer && a.pid === b.pid;

export const useStore = create<AppState>((set) => ({
  index: {},
  layers: {
    skeleton: { visible: true, opacity: 1 },
    muscles: { visible: false, opacity: 1 },
    nerves: { visible: false, opacity: 1 },
    joints: { visible: false, opacity: 1 },
    organs: { visible: false, opacity: 1 },
  },
  loaded: ['skeleton'],
  region: 'all',
  showOptional: false,
  selected: null,
  group: null,
  hovered: null,
  hideOthers: false,
  sheetHeight: 0,
  focusTick: 0,
  resetTick: 0,
  setIndex: (layer, idx) => set((s) => ({ index: { ...s.index, [layer]: idx } })),
  toggleLayer: (layer) =>
    set((s) => {
      const visible = !s.layers[layer].visible;
      const selected = !visible && s.selected?.layer === layer ? null : s.selected;
      const group = !visible && s.group?.def.layer === layer ? null : s.group;
      const loaded = s.loaded.includes(layer) ? s.loaded : [...s.loaded, layer];
      return { layers: { ...s.layers, [layer]: { ...s.layers[layer], visible } }, selected, group, loaded };
    }),
  setOpacity: (layer, opacity) =>
    set((s) => ({ layers: { ...s.layers, [layer]: { ...s.layers[layer], opacity } } })),
  setRegion: (region) => set({ region }),
  setShowOptional: (showOptional) => set({ showOptional }),
  select: (ref, focus = true) =>
    set((s) => {
      if (!ref) return { selected: null, group: null };
      const part = s.index[ref.layer]?.parts[ref.pid];
      // make sure the chosen part can actually be seen
      const layers = s.layers[ref.layer].visible
        ? s.layers
        : { ...s.layers, [ref.layer]: { ...s.layers[ref.layer], visible: true } };
      const region = part && s.region !== 'all' && s.region !== part.region ? 'all' : s.region;
      const showOptional = s.showOptional || (part ? OPTIONAL_KINDS.includes(part.kind) : false);
      const loaded = s.loaded.includes(ref.layer) ? s.loaded : [...s.loaded, ref.layer];
      return { selected: ref, group: null, layers, region, showOptional, loaded, focusTick: focus ? s.focusTick + 1 : s.focusTick };
    }),
  selectGroup: (def, given) =>
    set((s) => {
      const refs = given ?? groupRefs(def, s.index);
      const layers = { ...s.layers };
      const used = new Set([def.layer, ...refs.map((r) => r.layer)]);
      for (const l of used) layers[l] = { ...layers[l], visible: true };
      const loaded = [...new Set([...s.loaded, ...used])];
      return {
        selected: null,
        group: { def, refs },
        layers,
        loaded,
        region: 'all',
        focusTick: s.focusTick + 1,
      };
    }),
  setHovered: (hovered) => set({ hovered }),
  setHideOthers: (hideOthers) => set({ hideOthers }),
  setSheetHeight: (sheetHeight) => set({ sheetHeight }),
  resetView: () => set((s) => ({ selected: null, group: null, resetTick: s.resetTick + 1 })),
}));

/** Parts currently highlighted: the selected part, or every member of the chosen group. */
export function highlighted(s: Pick<AppState, 'selected' | 'group'>): PartRef[] {
  if (s.selected) return [s.selected];
  return s.group?.refs ?? [];
}

export type LayerId = 'skeleton' | 'joints' | 'muscles' | 'nerves' | 'organs';
export type RegionId = 'all' | 'head-neck' | 'trunk' | 'upper-limb' | 'lower-limb';

export interface Part {
  id: string;
  name: string;
  side: 'right' | 'left' | null;
  kind: string;
  region: Exclude<RegionId, 'all'>;
  groups: string[];
  desc?: string;
  /** Set when the description belongs to a parent structure. */
  descOf?: string;
}

export interface LayerIndex {
  parts: Part[];
}

/** A part reference: layer + index into that layer's parts list. */
export interface PartRef {
  layer: LayerId;
  pid: number;
}

export interface Description {
  source: string | null;
  intro: string[];
  sections: { h: string; l: number; p: string[] }[];
}

export const LAYERS: { id: LayerId; label: string; color: string }[] = [
  { id: 'skeleton', label: 'Skeleton', color: '#e8dcc0' },
  { id: 'joints', label: 'Joints', color: '#a8cbd6' },
  { id: 'muscles', label: 'Muscles', color: '#c0392b' },
  { id: 'nerves', label: 'Nerves', color: '#f2c94c' },
  { id: 'organs', label: 'Organs', color: '#d98880' },
];

export const REGIONS: { id: RegionId; label: string }[] = [
  { id: 'all', label: 'Whole body' },
  { id: 'head-neck', label: 'Head & neck' },
  { id: 'trunk', label: 'Trunk' },
  { id: 'upper-limb', label: 'Upper limb' },
  { id: 'lower-limb', label: 'Lower limb' },
];

/** Kinds hidden by default because they cover what is underneath. */
export const OPTIONAL_KINDS = ['fascia', 'bursa', 'capsule', 'membrane'];

export function displayName(p: Part): string {
  return p.side ? `${p.name} (${p.side})` : p.name;
}

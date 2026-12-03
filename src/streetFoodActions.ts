import { FOOD_TRUCKS, type StreetPoint } from './streetLifeData';

export type StreetFoodStandId = (typeof FOOD_TRUCKS)[number]['id'];
export type StreetFoodOption = { id: string; label: string };

export type StreetFoodStand = {
  id: StreetFoodStandId;
  actionId: `street-food:${StreetFoodStandId}`;
  name: string;
  label: string;
  position: StreetPoint;
  radius: number;
  options: readonly StreetFoodOption[];
};

const MENUS: Record<StreetFoodStandId, readonly StreetFoodOption[]> = {
  'little-tortilla': [
    { id: 'three-tacos', label: 'Three tacos' },
    { id: 'agua-fresca', label: 'Agua fresca' },
  ],
  'steam-window': [
    { id: 'dumplings', label: 'Six dumplings' },
    { id: 'noodles', label: 'Noodles' },
  ],
};

const INTERACTION_OFFSET = { x: 4.25, z: 3 };
const INTERACTION_RADIUS = 1.8;

export const STREET_FOOD_STANDS: readonly StreetFoodStand[] = FOOD_TRUCKS.map((truck) => ({
  id: truck.id,
  actionId: `street-food:${truck.id}`,
  name: truck.name,
  label: `Open Devin Dash at ${truck.name}`,
  position: { x: truck.x + INTERACTION_OFFSET.x, z: truck.z + INTERACTION_OFFSET.z },
  radius: INTERACTION_RADIUS,
  options: MENUS[truck.id],
}));

export type StreetFoodActionResult =
  | { kind: 'street-food-menu'; standId: StreetFoodStandId; standName: string; options: StreetFoodOption[]; externalOrder: false }
  | { kind: 'street-food-selection'; standId: StreetFoodStandId; standName: string; selection: StreetFoodOption; message: string; externalOrder: false }
  | { kind: 'street-food-invalid-selection' }
  | { kind: 'street-food-unknown-action' };

export function findNearbyStreetFoodStand(position: StreetPoint): StreetFoodStand | undefined {
  return STREET_FOOD_STANDS.find((stand) => Math.hypot(stand.position.x - position.x, stand.position.z - position.z) <= stand.radius);
}

export function resolveStreetFoodAction(actionId: string, selectionId?: string): StreetFoodActionResult {
  const stand = STREET_FOOD_STANDS.find((candidate) => candidate.id === actionId || candidate.actionId === actionId);
  if (!stand) return { kind: 'street-food-unknown-action' };
  if (!selectionId) {
    return { kind: 'street-food-menu', standId: stand.id, standName: stand.name, options: stand.options.map((option) => ({ ...option })), externalOrder: false };
  }
  const selection = stand.options.find((option) => option.id === selectionId);
  return selection
    ? { kind: 'street-food-selection', standId: stand.id, standName: stand.name, selection: { ...selection }, message: `${selection.label} added to your tray.`, externalOrder: false }
    : { kind: 'street-food-invalid-selection' };
}

export type Founder = { id: string; name: string; role: string; founderId?: string; companyId?: string; sourceFounderKey?: string; sourceFounderKeyType?: string; sourceProfileUrl?: string };
export type Company = { id: string; name: string; table?: string; color?: string; summary: string; source: string; checked: string; partial?: boolean; x?: number; z?: number; founders: Founder[] };

export const companies: Company[] = [];

export function searchCompanies(query: string) {
  const q = query.trim().toLocaleLowerCase();
  return q ? companies.filter(company =>
    (company.name + ' ' + company.founders.map(founder => founder.name).join(' ')).toLocaleLowerCase().includes(q),
  ).sort((a, b) => a.name.localeCompare(b.name)) : companies;
}

export const STREET_SPAWN = { x: 14, z: -7 };
export const STREET_DOOR = { x: 15, z: 8.4 };
export const STREET_PHOTO_BOOTH = { x: -19, z: 6.5 };
export const HALL_SPAWN = { x: 0, z: 11 };
export const HALL_EXIT = { x: 0, z: 13 };
export type Obstacle = { x: number; z: number; w: number; d: number };

export function collides(x: number, z: number, obstacles: Obstacle[], radius = .38) {
  return obstacles.some(o => Math.abs(x - o.x) < o.w / 2 + radius && Math.abs(z - o.z) < o.d / 2 + radius);
}

export function movePosition(position: { x: number; z: number }, dx: number, dz: number, obstacles: Obstacle[], bounds: { x: number; minZ: number; maxZ: number }) {
  let { x, z } = position;
  const maxStep = .25;
  const moveAxis = (axis: 'x' | 'z', target: number) => {
    const origin = axis === 'x' ? x : z;
    const delta = target - origin;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / maxStep));
    for (let i = 1; i <= steps; i++) {
      const value = i === steps ? target : origin + delta * i / steps;
      const nx = axis === 'x' ? value : x;
      const nz = axis === 'z' ? value : z;
      if (collides(nx, nz, obstacles)) break;
      if (axis === 'x') x = value;
      else z = value;
    }
  };
  moveAxis('x', Math.max(-bounds.x, Math.min(bounds.x, x + dx)));
  moveAxis('z', Math.max(bounds.minZ, Math.min(bounds.maxZ, z + dz)));
  return { x, z };
}

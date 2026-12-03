import type { Point3 } from './types';

export type YC580PartnerProfile = {
  id: string;
  name: string;
  role: string;
  source: string;
};

export const YC580_PARTNERS: YC580PartnerProfile[] = [
  { id: 'gustaf-alstromer', name: 'Gustaf Alströmer', role: 'General Partner', source: 'https://www.ycombinator.com/people/gustaf-alstromer' },
  { id: 'diana-hu', name: 'Diana Hu', role: 'Managing Partner', source: 'https://www.ycombinator.com/people/diana-hu' },
  { id: 'tom-blomfield', name: 'Tom Blomfield', role: 'General Partner', source: 'https://www.ycombinator.com/people/tom-blomfield' },
];

export type YC580Hotspot = {
  id: string;
  label: string;
  position: Point3;
  radius: number;
  actionId: string;
};

export const YC580_HOTSPOTS: YC580Hotspot[] = [
  { id: 'yc580-partner-gustaf-alstromer', label: 'View Gustaf Alströmer — General Partner', position: { x: 4.65, y: 3.2, z: -6.8 }, radius: 1.2, actionId: 'partner:gustaf-alstromer' },
  { id: 'yc580-partner-diana-hu', label: 'View Diana Hu — Managing Partner', position: { x: 4.65, y: 3.2, z: -8.4 }, radius: 1.2, actionId: 'partner:diana-hu' },
  { id: 'yc580-partner-tom-blomfield', label: 'Talk to Tom Blomfield', position: { x: 4.65, y: 3.2, z: -11.2 }, radius: 1.2, actionId: 'partner:tom-blomfield' },
  { id: 'yc580-interview-simulator', label: 'YC Partner Simulator', position: { x: 7.05, y: 3.2, z: -6.8 }, radius: 1.35, actionId: 'interview-simulator' },
  { id: 'yc580-devin-dash', label: 'Learn about Devin at Devin Dash', position: { x: 5.7, y: 3.2, z: -11.6 }, radius: 1.65, actionId: 'devin-dash' },
];

export function findYC580Hotspot(point: Point3) {
  let closest: YC580Hotspot | undefined;
  let closestDistance = Infinity;
  for (const hotspot of YC580_HOTSPOTS) {
    if (Math.abs(hotspot.position.y - point.y) >= .5) continue;
    const distance = Math.hypot(hotspot.position.x - point.x, hotspot.position.z - point.z);
    if (distance <= hotspot.radius && distance < closestDistance) {
      closest = hotspot;
      closestDistance = distance;
    }
  }
  return closest;
}

export type YC580ActionResult =
  | { kind: 'partner-profile'; profile: YC580PartnerProfile }
  | { kind: 'external-link'; url: 'https://lemonslice.com/'; label: 'YC Partner Simulator' }
  | { kind: 'devin-info'; url: 'https://devin.ai/' }
  | { kind: 'unknown-action' };

export function resolveYC580Action(actionId: string): YC580ActionResult {
  if (actionId.startsWith('partner:')) {
    const profile = YC580_PARTNERS.find((partner) => partner.id === actionId.slice('partner:'.length));
    return profile ? { kind: 'partner-profile', profile } : { kind: 'unknown-action' };
  }
  if (actionId === 'interview-simulator') {
    return { kind: 'external-link', url: 'https://lemonslice.com/', label: 'YC Partner Simulator' };
  }
  if (actionId === 'devin-dash') {
    return { kind: 'devin-info', url: 'https://devin.ai/' };
  }
  return { kind: 'unknown-action' };
}

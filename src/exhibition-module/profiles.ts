import { findBoothTarget, type ExhibitionLayout, type FindBoothTarget, type NormalizedExhibitionRecord, type VenueId } from './layout';

export type DirectoryActionId = 'invest' | 'jobs' | 'visit';
export type DirectoryAction = Readonly<{
  id: DirectoryActionId;
  label: 'Invest' | 'Get a job' | 'Visit website or YC profile';
  status: 'available' | 'unavailable';
  disabled: boolean;
  href?: string;
  destination?: 'website' | 'yc-profile';
}>;

export type ExhibitionDirectoryEntry = Readonly<{
  companyId: string;
  venueId: VenueId;
  venueLabel: string;
  table: string;
  name: string;
  summary: string;
  summaryLabel: string;
  foundersLabel: string;
  founders: NormalizedExhibitionRecord['founders'];
  sourceRecord: NormalizedExhibitionRecord;
  findTarget: FindBoothTarget;
  actions: Readonly<{ invest: DirectoryAction; jobs: DirectoryAction; visit: DirectoryAction }>;
}>;

export function validateHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const candidate = value.trim();
  if (!candidate || candidate.includes('\\')) return undefined;
  try {
    const url = new URL(candidate);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname || url.username || url.password) return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function action(id: DirectoryActionId, label: DirectoryAction['label'], href?: string, destination?: 'website' | 'yc-profile'): DirectoryAction {
  const status = href ? 'available' : 'unavailable';
  return Object.freeze({ id, label, status, disabled: status === 'unavailable', ...(href ? { href } : {}), ...(destination ? { destination } : {}) });
}

export function buildExhibitionDirectory(layouts: ReadonlyMap<VenueId, ExhibitionLayout>): ExhibitionDirectoryEntry[] {
  return [...layouts.values()].flatMap(layout => layout.booths.map(booth => {
    const record = booth.record;
    const website = validateHttpUrl(record.websiteUrl);
    const profile = website ? undefined : validateHttpUrl(record.ycProfileUrl);
    const target = findBoothTarget(booth);
    const findTarget = Object.freeze({ ...target, approach: Object.freeze({ ...target.approach }) });
    return Object.freeze({
      companyId: booth.companyId,
      venueId: booth.venueId,
      venueLabel: layout.label,
      table: booth.table,
      name: record.name,
      summary: record.summary,
      summaryLabel: record.summaryLabel,
      foundersLabel: record.foundersLabel,
      founders: record.founders,
      sourceRecord: record,
      findTarget,
      actions: Object.freeze({
        invest: action('invest', 'Invest', validateHttpUrl(record.investUrl)),
        jobs: action('jobs', 'Get a job', validateHttpUrl(record.jobsUrl)),
        visit: action('visit', 'Visit website or YC profile', website ?? profile, website ? 'website' : profile ? 'yc-profile' : undefined),
      }),
    });
  }));
}

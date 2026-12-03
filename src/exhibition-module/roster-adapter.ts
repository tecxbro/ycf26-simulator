import type { ExhibitionRecord, RosterFounder } from './layout';

export type SourceSampleFounder = Readonly<{ id: string; name: string; role: string }>;
export type SourceSampleCompany = Readonly<{
  id: string;
  name?: string;
  ycProfileUrl?: string;
  source?: string;
  founders: readonly SourceSampleFounder[];
}>;
export type PrivateRosterInput = readonly Record<string, unknown>[] | Readonly<{ records?: readonly Record<string, unknown>[] }>;

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function canonicalYcProfileUrl(value: unknown): string | undefined {
  const source = text(value);
  if (!source) return undefined;
  try {
    const url = new URL(source);
    url.protocol = 'https:';
    url.hostname = url.hostname.toLowerCase();
    url.hash = '';
    url.search = '';
    url.pathname = url.pathname.replace(/\/+$|^$/, '') || '/';
    return url.toString();
  } catch {
    return source.replace(/\/$/, '').toLowerCase();
  }
}

function recordsFrom(raw: PrivateRosterInput): readonly Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as readonly Record<string, unknown>[];
  const records = (raw as { records?: unknown }).records;
  return Array.isArray(records) ? records as readonly Record<string, unknown>[] : [];
}

function foundersFor(raw: Record<string, unknown>, sample?: SourceSampleCompany): readonly RosterFounder[] {
  const rawFounders = Array.isArray(raw.founders) ? raw.founders.filter((founder): founder is Record<string, unknown> => Boolean(founder && typeof founder === 'object')) : [];
  if (!sample?.founders.length) return rawFounders.filter(founder => Boolean(text(founder.name)));
  const used = new Set<number>();
  const merged: RosterFounder[] = sample.founders.map(sampleFounder => {
    const index = rawFounders.findIndex((founder, position) => !used.has(position) && text(founder.name)?.toLowerCase() === sampleFounder.name.toLowerCase());
    const match = index < 0 ? undefined : rawFounders[index];
    if (index >= 0) used.add(index);
    return { ...(match ?? {}), ...sampleFounder };
  });
  rawFounders.forEach((founder, index) => {
    if (!used.has(index) && text(founder.name)) merged.push(founder);
  });
  return merged;
}

export function normalizePrivateRoster(raw: PrivateRosterInput, sourceSampleCompanies: readonly SourceSampleCompany[] = []): ExhibitionRecord[] {
  const byProfile = new Map<string, SourceSampleCompany>();
  for (const company of sourceSampleCompanies) {
    const profile = canonicalYcProfileUrl(company.ycProfileUrl ?? company.source);
    if (profile) byProfile.set(profile, company);
  }
  return recordsFrom(raw).map((entry, index) => {
    const id = text(entry.id) ?? text(entry.slug);
    if (!id) throw new TypeError(`Roster record ${index + 1} is missing an id or slug`);
    const ycProfileUrl = text(entry.ycProfileUrl) ?? text(entry.sourceUrl);
    let sample: SourceSampleCompany | undefined;
    if (ycProfileUrl) {
      const profile = canonicalYcProfileUrl(ycProfileUrl);
      if (profile) sample = byProfile.get(profile);
    }
    const founders = foundersFor(entry, sample);
    return {
      id,
      ...(typeof entry.layoutOrder === 'number' ? { layoutOrder: entry.layoutOrder } : {}),
      name: text(entry.name),
      summary: text(entry.summary),
      summaryState: text(entry.summaryState),
      summarySourceUrl: text(entry.summarySourceUrl),
      summarySourceField: text(entry.summarySourceField),
      founders,
      sourceUrl: text(entry.sourceUrl) ?? sample?.source,
      ycProfileUrl,
      websiteUrl: text(entry.websiteUrl),
      investUrl: text(entry.investUrl),
      jobsUrl: text(entry.jobsUrl),
      venueId: text(entry.venueId),
    } satisfies ExhibitionRecord;
  });
}

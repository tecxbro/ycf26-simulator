export type CompanyLocation = Pick<Location, 'pathname' | 'search' | 'hash'>;
type CompanyIndex = Pick<ReadonlyMap<string, unknown>, 'has'>;

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function singleSegment(value: string): string | null {
  const segments = value.split('/').filter(Boolean);
  return segments.length === 1 ? decodeSegment(segments[0]!) : null;
}

function hashCompanyId(hash: string): string | null {
  const fragment = hash.replace(/^#/, '');
  const [path, query = ''] = fragment.split('?', 2);
  const hashQueryId = new URLSearchParams(path).get('company') ?? new URLSearchParams(query).get('company');
  return hashQueryId ?? singleSegment(path);
}

export function companyIdFromLocation(location: CompanyLocation, companies: CompanyIndex): string | null {
  const pathId = singleSegment(location.pathname);
  if (pathId && companies.has(pathId)) return pathId;

  const queryId = new URLSearchParams(location.search).get('company');
  if (queryId && companies.has(queryId)) return queryId;

  const hashId = hashCompanyId(location.hash);
  return hashId && companies.has(hashId) ? hashId : null;
}

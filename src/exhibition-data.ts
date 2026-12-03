import publicRoster from './public-data/exhibition-roster.json';
import companyWebsites from './public-data/company-websites.json';
import artworkData from './public-data/exhibition-artwork.json';
import { normalizePrivateRoster } from './exhibition-module/roster-adapter';
import { createExhibitionLayouts, buildCompanyBoothIndex } from './exhibition-module/layout';
import type { ArtworkEntry } from './exhibition-module/renderer';
import { RUNTIME_VENUES } from './runtime-venues';
import { streetEntranceForVenue, type InteriorVenueId, type VenueId } from './venue-navigation';

const records = normalizePrivateRoster(publicRoster, []);
export const exhibitionLayouts = createExhibitionLayouts(records.map(record => ({
  ...record,
  websiteUrl: (companyWebsites as Record<string, string>)[record.id] ?? record.websiteUrl,
})));
export const companyBooths = buildCompanyBoothIndex(exhibitionLayouts);
export const exhibitionCompanies = [...companyBooths.values()].map(booth => booth.record).sort((a, b) => a.name.localeCompare(b.name));
export const exhibitionArtwork: ArtworkEntry[] = artworkData.records as ArtworkEntry[];
export const sourceFounderCount = records.reduce((count, record) => count + (record.founders?.length ?? 0), 0);
export const sourceFounderCompanyCount = records.filter(record => (record.founders?.length ?? 0) > 0).length;

export function guideDestination(place: VenueId, companyId: string | null) {
  const booth = companyBooths.get(companyId ?? '');
  if (place === 'street') return streetEntranceForVenue((booth?.venueId ?? 'yc-580') as InteriorVenueId).approach;
  if (booth?.venueId === place) return booth.approach;
  return RUNTIME_VENUES.find(venue => venue.id === place)!.exit;
}

export function searchExhibition(query: string) {
  const q = query.trim().toLocaleLowerCase();
  return q ? exhibitionCompanies.filter(company =>
    [company.name, company.summary, ...company.founders.map(founder => typeof founder.name === 'string' ? founder.name : '')]
      .join(' ').toLocaleLowerCase().includes(q),
  ) : exhibitionCompanies;
}

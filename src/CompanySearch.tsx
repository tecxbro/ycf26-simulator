import { useMemo, useState } from 'react';
import { exhibitionCompanies } from './exhibition-data';
import { VENUE_LABELS, type VenueId } from './venue-navigation';

function matchingCompanies(input: string) {
  const query = input.trim().toLowerCase();
  if (!query) return [];
  const exact = [], prefix = [], partial = [];
  for (const company of exhibitionCompanies) {
    const name = company.name.toLowerCase();
    if (name === query || company.id === query) exact.push(company);
    else if (name.startsWith(query)) prefix.push(company);
    else if (name.includes(query) || company.id.includes(query)) partial.push(company);
  }
  return [...exact, ...prefix, ...partial].slice(0, 6);
}

export function CompanySearch({ onChoose }: { onChoose: (companyId: string) => void }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(false);
  const results = useMemo(() => matchingCompanies(query), [query]);
  const choose = (id: string) => {
    setQuery('');
    setActive(false);
    onChoose(id);
  };
  return <form
    className="booth-search"
    role="search"
    aria-label="Find a company booth"
    onFocus={() => setActive(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setActive(false); }}
    onSubmit={event => { event.preventDefault(); if (results[0]) choose(results[0].id); }}
  >
    <input type="search" aria-label="Search companies" placeholder="Search companies" autoComplete="off"
      value={query} onChange={event => { setQuery(event.target.value); setActive(true); }}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          if (results[0]) choose(results[0].id);
        }
        if (event.key === 'Escape' && active && query) {
          event.stopPropagation();
          setActive(false);
        }
      }} />
    {active && query.trim() && <div className="booth-search-results">
      {results.length ? <ul aria-label="Matching booths">{results.map(company => <li key={company.id}>
        <button type="button" onClick={() => choose(company.id)}>
          <span>{company.name}</span><small>{VENUE_LABELS[company.venueId as VenueId] ?? company.venueId}</small>
        </button>
      </li>)}</ul> : <p role="status">No matching companies</p>}
    </div>}
  </form>;
}

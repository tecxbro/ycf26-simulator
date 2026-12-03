# Agent setup and repository boundaries

## Clean checkout

Requires Node.js 22.12 or later. This project was inspected with Node.js 24.22.3 and npm 10.8.3.

```sh
npm ci
npm test
npm run build
npm run dev
```

`npm run dev` binds to loopback at `http://127.0.0.1:5173`. After building, `npm run preview` binds to `http://127.0.0.1:4173`. These are local development and preview commands, not deployment procedures. Build output is in ignored `dist/`; do not commit or upload it.

## Deep links

`src/company-deep-links.ts` accepts a single path segment such as `/<company-slug>`, `?company=<company-slug>`, or a hash route such as `#/<company-slug>`. A route resolves only if the slug exists in the runtime booth index. Unknown, malformed, and multi-segment paths fall back safely.

The public roster is intentionally empty, so no company route resolves in this snapshot. Tests use synthetic identifiers only.

## Public data and restore constraints

- The JSON files in `src/public-data/` are schema-only empty fallbacks. They are not a copy or transformation of the private roster, founder database, banner database, or portrait inventory.
- Do not restore or commit content from `private/`, `sources/`, `public/founder-portraits/`, `public/exhibitor-art/`, `dist/`, offline HTML, private ZIPs, or recovery manifests.
- Do not add Bookface avatar URLs, company homepage capture URLs, FAL request/output URLs, Devin attachment URLs, embedded image data, credentials, or unreviewed media/provenance records.
- Any future data or asset addition requires a separate provenance/permission review and a scan of the complete Git history and generated build. Do not use the former private-source or offline packaging workflow for public releases.
- Keep tests synthetic: use fixture IDs and reserved `.example` domains; never copy real founder, company, asset, or source records into tests.
- The OSM-derived neighborhood data retains its ODbL attribution in `src/neighborhood/geography.json`. Preserve that attribution if changing the map data.

## Known snapshot gaps

This is the as-of-now V16 behavior, not the pending interaction correction. Broad founder proximity can still auto-open founder-first content, and direct founder clicks can also be founder-first; exact circle-only interaction is not met. The requested website-only destination change is not included. Do not silently fix either behavior as part of sanitization; a later, separately reviewed patch is required.

The paired presence/scale protocol is not part of this build. It remains local-only.

# V16 public-sanitization inventory

This repository is a new, independent public-safe root. It is not byte-identical to the private V16 archive, does not inherit its history, and contains no private source archive or package manifest.

## Excluded from the public tree and history

- `private/**`: the 238-record company roster and private banner database.
- `sources/**`: all 59 raw source/evidence files, including 461 founder portrait records, source-photo evidence, capture/review records, roster and banner deltas, and private source manifests.
- `public/founder-portraits/**`: 460 local portrait images. V16's package inventory lists zero approved local portrait assets.
- `public/exhibitor-art/**`: all 1,192 company-specific artwork files, manifests, and associated image records.
- `dist/**`: all 1,894 generated build files, which embed private data and assets.
- Offline HTML, offline bundles, release/archive outputs, attachment folders, contact sheets, visual-review ledgers, and media archives.
- The private package manifest, raw asset-provenance databases, company URL map, source package scripts, banner-import script, and offline packager and payload fixtures.
- All other V16 public assets pending review: 9 of the 11 files under `public/assets/**` are omitted. This includes the 580 doorway model and cleanup derivatives, third-party/reused models, and raw asset metadata. All local image assets are omitted.

## Audited asset exceptions

Only two V16 model files are retained after provenance review:

- the generated rosette model and the generated YC560 coffee-table model, listed with their hashes in `ASSET-LICENSES.md`.

The original FAL response, owner/session IDs, request IDs, asset URLs, and the original YC560 provenance database are not retained. These exceptions do not authorize any excluded external input or image.

## Public runtime fallbacks

`src/public-data/` contains only empty, schema-level fallbacks for the exhibition roster, company websites, and founder-portrait manifest. App code and synthetic tests remain; no private records, actual company URLs, founder identities, or portrait references are copied into these fallbacks.

The single-file offline HTML that accompanied the private V16 handoff is outside this repository and must not be uploaded or copied into a public build. Build output is ignored and is not part of Git history.

## Current V16 behavior

The circle-only interaction requirement is not met in the archived V16: broad founder proximity can auto-open founder-first content, and direct founder clicks may be founder-first. The pending interaction correction is not included. The pending website-only destination change is also not included. These are documented limitations, not changes made by this sanitization.

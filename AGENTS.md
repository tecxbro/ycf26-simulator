# Agent setup and publication boundaries

## Clean checkout

Requires Node.js 22.12 or later.

```sh
npm ci
npm test
npm run build
npm run dev
npm run package:offline
```

`npm run dev` binds to loopback at `http://127.0.0.1:5173`; `npm run preview` binds to `http://127.0.0.1:4173`. These commands are for local development and preview, not deployment. Build output is ignored in `dist/`.

## Public project data

- Runtime data in `src/public-data/` includes 238 company records, public YC profile and founder facts, public website destinations, local artwork references, and owner-authorized game invest/job actions.
- The supplied action links share one recipient and appear only as game links. The app does not send messages automatically and does not attribute that endpoint to YC or any founder.
- Founder portraits and company art use local asset paths. Do not restore Bookface/avatar/source-page URLs or private provenance fields.
- The 3D startup interaction and company-first profile behavior follow the public follow-up; the accessible directory remains directly selectable. Preserve existing runtime semantics unless a separately reviewed change requests otherwise.
- The standalone HTML is single-player: `file:` protocol disables the presence client. The source includes the optional presence client and self-hostable server, but online multiplayer needs a web-hosted build, a running server, and an explicit `VITE_PRESENCE_ENDPOINT`; do not add a private/shared endpoint to public defaults.

## Publication constraints

- Do not add credentials, PATs, account/profile exports, authenticated or signed URLs, private hosting configuration, unrelated contacts, raw private archives/manifests/history, or personal files.
- Do not include the white-580 Street View input, rejected Rodin 580 output, cleanup derivatives, or associated URLs. The exact finished runtime model `public/assets/yc580/white580-successor-doorway-open-v01.glb` is authorized; do not add source imagery or alternate models.
- Keep public game media and its path/hash inventory in `public/project-assets-manifest.json`; the asset authorization and ODbL attribution are recorded in `ASSET-LICENSES.md`.
- `npm run package:offline` packages only the sanitized `dist/` tree. Do not reuse a private builder or include private presence-service configuration.
- Read `PUBLICATION-RECOVERY-INVENTORY.md` for exact included counts and remaining unavailable/restricted materials.

## Map data

`src/neighborhood/geography.json` contains OpenStreetMap-derived data under ODbL 1.0. Preserve the attribution in `ASSET-LICENSES.md` if changing map data.

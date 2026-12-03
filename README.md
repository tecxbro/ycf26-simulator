# YC Simulator — sanitized V16 source

This independently rooted source snapshot preserves the current V16 runtime code while excluding private source data, identity records, restricted media, offline bundles, and their source history. It is not byte-identical to the private V16 archive. Company and founder records in this public tree are intentionally empty.

## Setup

Use Node.js 22.12 or later. The clean-checkout commands are:

```sh
npm ci
npm test
npm run build
```

For local development, `npm run dev` binds to `127.0.0.1`. After a build, `npm run preview` serves locally at `http://127.0.0.1:4173`. Do not expose either server publicly.

See [AGENTS.md](AGENTS.md) for deep-link behavior, data boundaries, and clean-checkout instructions.

## Current interaction behavior and known V16 limitations

- 3D startup interactions are gated by the orange booth circle and open the company-first card. The accessible non-WebGL directory remains directly selectable without circle gating.
- The LemonSlice kiosk opens its website.
- The integration handoff verified startup through street arrival only; full gameplay was not verified here. A separate paired presence/scale protocol is outside this source snapshot.

The public dataset has no company slugs, so company deep links are supported by code but do not resolve in this empty-data build.

## Asset and recovery notes

Only the generated rosette and generated coffee-table models are retained from V16 assets. Other assets and the exact exclusion categories are listed in [PUBLICATION-RECOVERY-INVENTORY.md](PUBLICATION-RECOVERY-INVENTORY.md). Source images, founder portraits, company artwork, raw provenance databases, and private/offline packages are not part of this repository.

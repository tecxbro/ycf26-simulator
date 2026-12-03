# YC Simulator — public V16 source

This public source snapshot preserves the current V16 runtime and includes public company/founder facts, official YC profiles, public company websites, game-action links authorized by the owner, and game media authorized for public distribution. Private source archives, account exports, credentials, and restricted image inputs are not included.

## Setup

Use Node.js 22.12 or later. The clean-checkout commands are:

```sh
npm ci
npm test
npm run build
npm run package:offline
```

For local development, `npm run dev` binds to `127.0.0.1`. After a build, `npm run preview` serves locally at `http://127.0.0.1:4173`. Do not expose either server publicly.

See [AGENTS.md](AGENTS.md) for deep-link behavior, data boundaries, and clean-checkout instructions.

## Current interaction behavior and known V16 limitations

- 3D startup interactions are gated by the orange booth circle and open the company-first card. The accessible non-WebGL directory remains directly selectable without circle gating.
- The LemonSlice kiosk opens its website.
- The standalone HTML is single-player: when opened with the `file:` protocol, the runtime disables presence.
- The public source includes an optional presence client and a self-hostable server (`src/presence-client.ts`, `scripts/presence-server.ts`). Multiplayer requires a non-file web build, a running service, and an explicitly configured `VITE_PRESENCE_ENDPOINT`; no hosted endpoint is included in the release.

The public roster supports company deep links. Invest/job links are user-provided game actions; they do not automatically send messages and are not attributed to YC or individual founders.

## Asset and recovery notes

The v16.0 offline release is superseded because its embedded-image metadata was rejected by the runtime resolver. The corrected standalone HTML and checksum will be published in the [public-playable-v16.1 GitHub Release](https://github.com/tecxbro/ycf26-simulator/releases/tag/public-playable-v16.1): [download the simulator](https://github.com/tecxbro/ycf26-simulator/releases/download/public-playable-v16.1/yc-simulator-v16-offline.html) or [download its SHA-256 file](https://github.com/tecxbro/ycf26-simulator/releases/download/public-playable-v16.1/yc-simulator-v16-offline.html.sha256). The file exceeds GitHub's 100 MiB per-file Git limit and is distributed as a Release asset, not committed to the source tree. Asset counts, provenance, and exclusions are listed in [PUBLICATION-RECOVERY-INVENTORY.md](PUBLICATION-RECOVERY-INVENTORY.md).

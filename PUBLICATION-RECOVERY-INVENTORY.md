# Public V16 publication inventory

This source snapshot starts at public follow-up commit `5a872b8b73156337c842cf3a40daa346a267f254`. It contains no raw private source archive, private package manifest, or private history.

## Included

- 238 factual company records with founder names, public YC profiles, and 234 public company website destinations. The owner-supplied Nutation Research record replaces the prior record; no prior-company media is reused.
- Nutation Research uses its canonical public slug and explicit roster order 174, preserving the prior booth position without retaining the replaced slug.
- 476 owner-authorized invest/job action links, with one shared recipient. They appear only as per-company game actions; there is no automatic send and no claim the recipient belongs to YC or any founder.
- 458 local founder portrait assets with local asset references and official YC profile identity fields. No Bookface/avatar/source URLs are retained.
- 236 referenced company banners, including the six corrected posters. Readability was not validated by the handoff; this is a presentation-status note, not a redistribution restriction.
- Three company product images and three hardware-panel images extracted from the presence-enabled distribution by exact asset path only; its private hosting configuration was not copied.
- Nine game media files from `public/assets/**`, including the finished, owner-authorized YC580 doorway model; this total includes the generated rosette and coffee-table models documented in `ASSET-LICENSES.md`. The white-580 Street View input, rejected Rodin output, cleanup derivatives, and associated URLs remain excluded. Three product-image exports and three panel exports are included under `public/project-assets/`.
- ODbL neighborhood data with attribution. `public/project-assets-manifest.json` records path, byte length, and SHA-256 for included media.
- Presence source is included (`src/presence-client.ts`, `src/presence-contract.ts`, `src/remote-players.ts`, `scripts/presence-server.ts`). The offline HTML disables presence under `file:`; multiplayer is not available in the standalone file. A web-hosted build needs a running service and explicit `VITE_PRESENCE_ENDPOINT`. No private endpoint is included.

## Not included

- Source ZIPs, private manifests, raw roster/portrait/banner/provenance databases, private page captures, account exports, credentials, authenticated URLs, private hosting configuration, and unrelated contact material.
- The white-580 Street View input, rejected Rodin output, cleanup derivatives, and associated URLs.
- Two replaced-company portrait rows and one other founder record with no packaged local image were excluded, leaving 458 local portraits.
- The prior Risklytics record and its banner/portrait assets; the Nutation replacement uses only the supplied public record and approved game action pair.

## Archived WIP

The owner supplied sanitized recovery copies of the three brown560 WIP deliverables and an original-to-sanitized manifest. They are archived under `archive/wip/`, not integrated into active game content. The raw original ZIPs are not included; all files are below GitHub's 100 MiB per-file limit:

| Archived sanitized file | Bytes | SHA-256 |
| --- | ---: | --- |
| `brown560-yc-deliverables-v4-sanitized-recovery-v1.zip` | 26,383,439 | `cc6d4d3e372f92af387c6422d5f970f417cb7dcabc259a1443e7873fee37efe2` |
| `brown560-nine-axis-front-v1-sanitized-recovery-v1.zip` | 31,728,451 | `ea9d3c11be0542f94999771dd77ffd07b44b66fd029a8611bcaf0b3318c210ba` |
| `brown560-v4-material-derivative-v2-sanitized-recovery-v1.zip` | 46,309,441 | `2867c1477c7e967ffa628180f88deb87a7a132382e7089bc5319a78b5cfd748f` |
| `brown560-recovery-manifest-v1.json` | 27,479 | `4ac31105026d39999f0326da8bcfd9c40a147704dab8cd16c1fb9995cf3d232f` |

The owner-reported manifest records the original-to-sanitized mappings and exclusions. The two white580 artifacts remain explicitly excluded above.

## Offline download

`npm run build && npm run package:offline` produces a self-contained HTML from sanitized `dist/` inputs. The v16.0 file (174,910,450 bytes; SHA-256 `8c9481f0af571e515be0330c391061f0af902a42a56d4ef3aaafa63a8be0bfd5`) is superseded because its embedded portrait/artwork paths were rejected. The published v16.1 file is 174,910,661 bytes (SHA-256 `e9f69ccccf957c93507cfff5aaf46ea52d1952f0b913853a2cc9c7098bdeae53`): [download HTML](https://github.com/tecxbro/ycf26-simulator/releases/download/public-playable-v16.1/yc-simulator-v16-offline.html), [download checksum](https://github.com/tecxbro/ycf26-simulator/releases/download/public-playable-v16.1/yc-simulator-v16-offline.html.sha256), [release page](https://github.com/tecxbro/ycf26-simulator/releases/tag/public-playable-v16.1). The v16.1 file exceeds GitHub's 100 MiB per-file limit and is distributed as a Release asset, not committed to Git.

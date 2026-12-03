# Public V16 publication inventory

This source snapshot starts at public follow-up commit `5a872b8b73156337c842cf3a40daa346a267f254`. It contains no raw private source archive, private package manifest, or private history.

## Included

- 238 factual company records with founder names, public YC profiles, and 234 public company website destinations. The owner-supplied Nutation Research record replaces the prior record; no prior-company media is reused.
- Nutation Research uses its canonical public slug and explicit roster order 174, preserving the prior booth position without retaining the replaced slug.
- 476 owner-authorized invest/job action links, with one shared recipient. They appear only as per-company game actions; there is no automatic send and no claim the recipient belongs to YC or any founder.
- 458 local founder portrait assets with local asset references and official YC profile identity fields. No Bookface/avatar/source URLs are retained.
- 236 referenced company banners, including the six corrected posters. Readability was not validated by the handoff; this is a presentation-status note, not a redistribution restriction.
- Three company product images and three hardware-panel images extracted from the presence-enabled distribution by exact asset path only; its private hosting configuration was not copied.
- Eight game media files from `public/assets/**` other than the specifically restricted YC580 asset; this total includes the generated rosette and coffee-table models documented in `ASSET-LICENSES.md`. Three product-image exports and three panel exports are included under `public/project-assets/`.
- ODbL neighborhood data with attribution. `public/project-assets-manifest.json` records path, byte length, and SHA-256 for included media.

## Not included

- Source ZIPs, private manifests, raw roster/portrait/banner/provenance databases, private page captures, account exports, credentials, authenticated URLs, private hosting configuration, and unrelated contact material.
- The white-580 Street View input, rejected Rodin output, cleanup derivatives, associated URLs, and the YC580 doorway model.
- Two replaced-company portrait rows and one other founder record with no packaged local image were excluded, leaving 458 local portraits.
- Three manifest-listed brown560 WIP delivery ZIPs were not present in the available source archive or attachments by their manifest hashes, so they are not represented in this commit. The two white580 artifacts are explicitly excluded above.
- The prior Risklytics record and its banner/portrait assets; the Nutation replacement uses only the supplied public record and approved game action pair.

## Offline download

`npm run build && npm run package:offline` produces a self-contained HTML from sanitized `dist/` inputs. This snapshot is 182,957,074 bytes, above GitHub's 100 MiB per-file limit; keep it outside Git for release-asset upload. Its checksum accompanies the generated HTML. The private presence endpoint is not configured.

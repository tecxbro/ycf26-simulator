# Publication audit details

> Historical audit of the earlier empty-roster baseline. Its statements that the roster and portrait manifest are empty and that no SMS destinations exist are superseded by the current public V16 data. See [PUBLICATION-RECOVERY-INVENTORY.md](PUBLICATION-RECOVERY-INVENTORY.md) for current counts and the corrected [public-playable-v16.1 release](https://github.com/tecxbro/ycf26-simulator/releases/tag/public-playable-v16.1). Release v16.0 is superseded because its embedded-image metadata was rejected by the runtime resolver. Do not use this file as the current publication inventory.

- Replaced the former private roster company ID in the sample anchor with a synthetic fixture ID and updated its test references. Remaining word-level overlaps are generic vocabulary, not identity-bearing data fields.
- Replaced private identity tokens in test-only artwork paths and founder fixtures with synthetic fixture values.
- The public roster, company website map, and founder portrait manifest remain empty schema fallbacks. No private SMS destinations or mapping payloads are included.
- Exact-byte comparison against excluded archive data found one overlap: `src/exhibition-module/ironWorksCafe-layout.json`, a generic spatial-layout file also present under excluded `sources/`. It contains no roster, founder, contact, or media records.
- Build and reachable-history scans found no credential patterns, restricted asset URLs, embedded image payloads, or restricted media bytes.

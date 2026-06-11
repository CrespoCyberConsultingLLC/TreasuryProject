# Label fixtures — `[HUMAN]` action required

Bootstrap step 8 (PROJECT-SPEC §7) is a human gate. Miguel supplies the images.

## What to add here

10–20 **small** JPEG/PNG label images from the TTB Public COLA Registry
(ttbonline.gov/colasonline → public search), spanning:

- spirits, wine, and malt beverages, plus
- **one intentionally non-compliant** label (e.g. an edited Government Warning) to
  demonstrate a `MISMATCH` end-to-end.

Keep them small (these are committed to git directly — no LFS; see `.gitattributes`).
Use kebab-case names that hint at the commodity, e.g. `spirits-bourbon-750.jpg`,
`wine-cabernet-750.jpg`, `malt-ipa-12oz.png`, `noncompliant-warning-edited.jpg`.

## Then add golden expectations

For each fixture, add a matching expected-extraction JSON under
`tests/fixtures/golden/<same-name>.json` following the PROJECT-SPEC §9 schema.
See `../golden/README.md`.

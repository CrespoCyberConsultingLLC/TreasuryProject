# Golden extraction fixtures

One JSON file per label image in `../labels/`, same base name. These are the expected
model-extraction outputs, used by the mocked contract tests (S2) and comparator
integration tests (S1-06) — CI never calls the live API.

Schema (PROJECT-SPEC §9):

```json
{
  "brand_name": { "value": "string|null", "confidence": "low|medium|high" },
  "class_type": { "value": "string|null", "confidence": "..." },
  "abv_statement": { "value": "string|null", "confidence": "..." },
  "net_contents": { "value": "string|null", "confidence": "..." },
  "government_warning": {
    "value": "string|null",
    "prefix_all_caps": "boolean|null",
    "appears_bold": "boolean|null",
    "confidence": "..."
  }
}
```

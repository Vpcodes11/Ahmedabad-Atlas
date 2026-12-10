# Map query assistant

`POST /api/assistant {q}` → `src/lib/shared/nlquery.ts` parses the request into the **same `Filters` schema** used by the UI and URL:
- localities (longest match first), statuses, categories, BHK configurations
- budgets (lakh, crore), rates per sq ft
- "near metro" (straight-line, ≤1 km by default), "last N years", possession year, RERA
- intents: projects, land, or compare localities

The filters are validated and executed through the normal parameterised SQL (`projectWhere`). The answer text is built only from the returned rows. It flags DEMO rows, states every assumption (straight-line distance, budget = lowest advertised unit price) and lists sources.

**Adding an LLM (optional).** If `ANTHROPIC_API_KEY` is set, a model can be asked to output JSON matching the `Filters` type. Validate that JSON with zod and pass it into the same code path. The model must never write SQL or produce numbers; the deterministic parser remains the fallback.

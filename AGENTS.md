# Technical Decisions

- Keep the Bohm-inspired calculation in `src/utils/clientFieldAlgorithms.ts`; the UI must call it a model inspired by Bohm, not an original physical implementation, because it combines project-specific interpretations.
- Derive the Bohm phase from client data and pass measured hardware metrics explicitly, so identical inputs produce identical results and every stored calculation remains auditable.
- Store client-field calculations in `morphic_field_calculations`; do not add Bohm values to running sessions, because sessions consume analysis results rather than own the calculation.
- Route all calculation-history reads and writes through `src/utils/bohmCalculationHistory.ts` and render them with `BohmCalculationCard`, so owner filtering, serialization and displayed values stay consistent across the client record and session dashboard.
- Keep the researched topic groups and source/licensing metadata in `src/utils/resonanceResearchCatalog.ts`; do not import external terminology until the exact release and its license have been reviewed, and keep factual terminology separate from traditional or radionic interpretations.
- Read the word-list overview through `get_word_database_inventory`, which returns owner-scoped counts without transferring every word entry; use the full `word_databases.entries` payload only where the actual entries are needed.
- Check catalog sources through the `license-guard` function, which stores each verdict in `source_license_reviews`; only a source with manual approval may be imported, because the AI verdict is a pre-check, not legal clearance.

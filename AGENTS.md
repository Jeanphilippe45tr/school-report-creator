# Architecture rules
- Keep sequence grades as the source of truth for calculated bulletins; compute reports from saved rows rather than maintaining a second editable copy.
- Queue grade autosaves with revision-aware serialized writes so older requests cannot overwrite newer edits.
- Store paper contributions separately from tuition; only cash contributions enter cash totals, and the receipt price preserves historical cash-to-ream equivalence.
- Calculate school tuition receivables by summing nonnegative pupil balances within class-year records so overpayments never conceal another pupil's debt.
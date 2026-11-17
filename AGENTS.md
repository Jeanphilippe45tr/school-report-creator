# Architecture rules
- Keep sequence grades as the source of truth for calculated bulletins; compute reports from saved rows rather than maintaining a second editable copy.
- Queue grade autosaves with revision-aware serialized writes so older requests cannot overwrite newer edits.
- Store paper contributions separately from tuition; only cash contributions enter cash totals, and the receipt price preserves historical cash-to-ream equivalence.
- Calculate school tuition receivables by summing nonnegative pupil balances within class-year records so overpayments never conceal another pupil's debt.
- Share school identity PDF rendering and section-aware acquisition calculations across manual and sequence bulletins so exports follow the same rules.
- Store the resized school logo on the owner's profile and the teaching section on each class so private identity assets and bilingual grading remain scoped to the school.
- Use field-whitelisted record editors with owner-scoped database access for corrections; keep dependent-row deletions explicit in confirmation messages.
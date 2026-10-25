# Architecture rules
- Keep sequence grades as the source of truth for calculated bulletins; compute reports from saved rows rather than maintaining a second editable copy.
- Queue grade autosaves with revision-aware serialized writes so older requests cannot overwrite newer edits.
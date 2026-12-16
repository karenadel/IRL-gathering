-- Applies to both official and custom interests. Existing duplicates must be
-- reviewed before deploying: the index refuses to silently merge/delete rows.
CREATE UNIQUE INDEX "Interest_name_casefold_unique"
ON "Interest" (lower(btrim("interestName")));

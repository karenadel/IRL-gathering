-- Keep historical outing and selection relationships while making hidden
-- catalog entries unavailable to new selections and outings.
ALTER TABLE "Interest" ADD COLUMN "isActive" boolean NOT NULL DEFAULT true;
ALTER TABLE "Venue" ADD COLUMN "isActive" boolean NOT NULL DEFAULT true;

CREATE FUNCTION irl_require_active_interest_selection() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW."interestId" IS DISTINCT FROM OLD."interestId" THEN
    PERFORM 1 FROM "Interest" WHERE "interestId" = NEW."interestId" AND "isActive" FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Interest is not available' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER irl_active_interest_selection BEFORE INSERT OR UPDATE OF "interestId"
ON "StudentInterest" FOR EACH ROW EXECUTE FUNCTION irl_require_active_interest_selection();

CREATE FUNCTION irl_require_active_outing_catalog() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW."interestId" IS DISTINCT FROM OLD."interestId" THEN
    PERFORM 1 FROM "Interest" WHERE "interestId" = NEW."interestId" AND "isActive" FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Interest is not available' USING ERRCODE = '23514'; END IF;
  END IF;
  IF TG_OP = 'INSERT' OR NEW."venueId" IS DISTINCT FROM OLD."venueId" THEN
    PERFORM 1 FROM "Venue" WHERE "venueId" = NEW."venueId" AND "isActive" FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Venue is not available' USING ERRCODE = '23514'; END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER irl_active_outing_catalog BEFORE INSERT OR UPDATE OF "interestId", "venueId"
ON "Outing" FOR EACH ROW EXECUTE FUNCTION irl_require_active_outing_catalog();

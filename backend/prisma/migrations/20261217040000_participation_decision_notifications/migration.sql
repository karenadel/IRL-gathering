ALTER TABLE "Participation" ADD COLUMN "decisionAt" TIMESTAMPTZ(6);

-- Covers API writes and the capacity-enforcing approval stored procedure.
-- Historical decisions keep an unknown timestamp rather than becoming new alerts.
CREATE FUNCTION "irl_stamp_participation_decision"() RETURNS TRIGGER AS $$
BEGIN
  IF NEW."joinStatus" = 'pending' THEN
    NEW."decisionAt" := NULL;
  ELSIF NEW."joinStatus" IN ('accepted', 'rejected') THEN
    IF TG_OP = 'INSERT' THEN
      NEW."decisionAt" := CURRENT_TIMESTAMP;
    ELSIF NEW."joinStatus" IS DISTINCT FROM OLD."joinStatus" THEN
      NEW."decisionAt" := CURRENT_TIMESTAMP;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "participation_decision_timestamp"
BEFORE INSERT OR UPDATE OF "joinStatus" ON "Participation"
FOR EACH ROW EXECUTE FUNCTION "irl_stamp_participation_decision"();

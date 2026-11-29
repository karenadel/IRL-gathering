-- Keep student profiles and outing audience ranges within Foundation–Year 5.
ALTER TABLE "Student"
DROP CONSTRAINT "Student_academicYear_check",
ADD CONSTRAINT "Student_academicYear_check"
  CHECK ("academicYear" BETWEEN 0 AND 5);

ALTER TABLE "Outing"
DROP CONSTRAINT "Outing_academic_year_range_check",
ADD CONSTRAINT "Outing_academic_year_range_check"
  CHECK (
    ("minAcademicYear" IS NULL OR "minAcademicYear" BETWEEN 0 AND 5)
    AND ("maxAcademicYear" IS NULL OR "maxAcademicYear" BETWEEN 0 AND 5)
    AND (
      "minAcademicYear" IS NULL
      OR "maxAcademicYear" IS NULL
      OR "minAcademicYear" <= "maxAcademicYear"
    )
  );

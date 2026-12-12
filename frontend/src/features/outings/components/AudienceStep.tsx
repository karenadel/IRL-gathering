import type { OutingFormData } from "../types/outing.types";

interface AudienceStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
}

const audienceOptions = [
  { value: "all", label: "All students" },
  { value: "women", label: "Women students" },
  { value: "men", label: "Men students" },
];

const academicYearOptions = [
  { value: "foundation", label: "Foundation" },
  { value: "year-1", label: "Year 1" },
  { value: "year-2", label: "Year 2" },
  { value: "year-3", label: "Year 3" },
  { value: "year-4", label: "Year 4" },
];

function AudienceStep({ formData, onChange }: AudienceStepProps) {
  const allYearValues = academicYearOptions.map((option) => option.value);

  // "All years" is checked when every individual academic year is selected.
  const isAllYears = allYearValues.every((year) =>
    formData.academicYears.includes(year),
  );

  function handleYearChange(year: string) {
    if (year === "all") {
      onChange("academicYears", isAllYears ? [] : [...allYearValues]);
      return;
    }

    const updatedYears = formData.academicYears.includes(year)
      ? formData.academicYears.filter((item) => item !== year)
      : [...formData.academicYears, year];

    onChange("academicYears", updatedYears);
  }

  return (
    <section className="outing-step-content">
      <div className="outing-step-heading">
        <span className="outing-step-eyebrow">STEP 6 OF 7</span>
        <h2>Audience and academic year</h2>
        <p>Choose which students can discover and join your outing.</p>
      </div>

      <div className="outing-selection-group">
        <div className="outing-selection-heading">
          <h3>Audience</h3>
          <p>Who can join this outing?</p>
        </div>

        <div className="outing-option-list">
          {audienceOptions.map((option) => (
            <label className="outing-option" key={option.value}>
              <input
                type="radio"
                name="outing-audience"
                value={option.value}
                checked={formData.audience === option.value}
                onChange={() => onChange("audience", option.value)}
              />
              <span className="outing-option-indicator" />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="outing-selection-group">
        <div className="outing-selection-heading">
          <h3>Academic year</h3>
          <p>Select one or more academic years.</p>
        </div>

        <div className="outing-option-list">
          <label className="outing-option">
            <input
              type="checkbox"
              checked={isAllYears}
              onChange={() => handleYearChange("all")}
            />
            <span className="outing-option-indicator" />
            <span>All years</span>
          </label>

          {academicYearOptions.map((option) => (
            <label className="outing-option" key={option.value}>
              <input
                type="checkbox"
                checked={formData.academicYears.includes(option.value)}
                onChange={() => handleYearChange(option.value)}
              />
              <span className="outing-option-indicator" />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}

export default AudienceStep;

import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  createOuting,
  updateOuting,
  uploadOutingImage,
} from "../services/outingService";
import type {
  AudienceGender,
  OutingDetailResponse,
  OutingFormData,
} from "../types/outing.types";
import { toLocalDateTimeInput } from "../utils/outingFormatters";

import OutingStepper, { type OutingStepStatus } from "./OutingStepper";
import BasicInfoStep from "./BasicInfoStep";
import InterestStep from "./InterestStep";
import VenueStep from "./VenueStep";
import DateTimeStep from "./DateTimeStep";
import BudgetCapacityStep from "./BudgetCapacityStep";
import AudienceStep from "./AudienceStep";
import ReviewStep from "./ReviewStep";

const initialFormData: OutingFormData = {
  title: "",
  description: "",
  image: null,
  imageUrl: null,
  interestId: "",
  venueId: "",
  startAt: "",
  endAt: "",
  budget: null,
  capacity: null,
  audience: "all",
  academicYears: [],
};

interface FormErrors {
  title?: string;
  description?: string;
  interestId?: string;
  venueId?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  budget?: string;
  capacity?: string;
  academicYears?: string;
}

const TOTAL_STEPS = 7;

const STEP_LABELS: ReadonlyArray<{ step: number; label: string }> = [
  { step: 1, label: "Basic Info" },
  { step: 2, label: "Interest" },
  { step: 3, label: "Venue" },
  { step: 4, label: "Date & Time" },
  { step: 5, label: "Budget & Capacity" },
  { step: 6, label: "Audience" },
  { step: 7, label: "Review" },
];

const STEP_FIELDS: Record<number, Array<keyof FormErrors>> = {
  1: ["title", "description"],
  2: ["interestId"],
  3: ["venueId"],
  4: ["date", "startTime", "endTime"],
  5: ["budget", "capacity"],
  6: ["academicYears"],
  7: [],
};

const ACADEMIC_YEAR_MAP: Record<string, number> = {
  foundation: 0,
  "year-1": 1,
  "year-2": 2,
  "year-3": 3,
  "year-4": 4,
};

const ALL_ACADEMIC_YEAR_KEYS = Object.keys(ACADEMIC_YEAR_MAP);

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseLocalDateTime(value: string): Date | null {
  const [datePart, timePart] = value.split("T");
  if (!datePart || !timePart) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(timePart)) {
    return null;
  }

  const [year, month, day] = datePart.split("-").map(Number);
  const [hours, minutes] = timePart.split(":").map(Number);

  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

function mapAudienceGender(audience: string): AudienceGender {
  if (audience === "women") return "female";
  if (audience === "men") return "male";
  return "all";
}

function mapAcademicYears(selectedYears: string[]):
  | {
      valid: true;
      minAcademicYear: number | null;
      maxAcademicYear: number | null;
    }
  | { valid: false; error: string } {
  if (selectedYears.length === 0) {
    return {
      valid: false,
      error: "Select at least one academic year, or choose All years.",
    };
  }

  const allSelected = ALL_ACADEMIC_YEAR_KEYS.every((key) =>
    selectedYears.includes(key),
  );
  if (allSelected) {
    return {
      valid: true,
      minAcademicYear: null,
      maxAcademicYear: null,
    };
  }

  const numericYears = Array.from(
    new Set(
      selectedYears
        .map((key) => ACADEMIC_YEAR_MAP[key])
        .filter((year): year is number => year !== undefined),
    ),
  ).sort((a, b) => a - b);

  if (numericYears.length !== selectedYears.length) {
    return {
      valid: false,
      error: "Invalid academic year selection.",
    };
  }

  for (let index = 1; index < numericYears.length; index += 1) {
    if (numericYears[index] !== numericYears[index - 1] + 1) {
      return {
        valid: false,
        error:
          "Select a continuous range of academic years, or choose All years.",
      };
    }
  }

  return {
    valid: true,
    minAcademicYear: numericYears[0],
    maxAcademicYear: numericYears[numericYears.length - 1],
  };
}

function mapBackendAudienceToForm(audienceGender: string): string {
  if (audienceGender === "female") return "women";
  if (audienceGender === "male") return "men";
  return "all";
}

function mapBackendYearsToForm(
  minYear: number | null,
  maxYear: number | null,
): string[] {
  if (minYear === null || maxYear === null) {
    return [...ALL_ACADEMIC_YEAR_KEYS];
  }
  const reverseMap: Record<number, string> = {
    0: "foundation",
    1: "year-1",
    2: "year-2",
    3: "year-3",
    4: "year-4",
  };
  const keys: string[] = [];
  for (let year = minYear; year <= maxYear; year += 1) {
    if (reverseMap[year]) keys.push(reverseMap[year]);
  }
  return keys.length > 0 ? keys : [...ALL_ACADEMIC_YEAR_KEYS];
}

function outingToFormData(outing: OutingDetailResponse): OutingFormData {
  return {
    title: outing.title,
    description: outing.description,
    image: null,
    imageUrl: outing.imageUrl,
    interestId: outing.interest.id,
    venueId: outing.venue.id,
    startAt: toLocalDateTimeInput(outing.startAt),
    endAt: toLocalDateTimeInput(outing.endAt),
    budget:
      outing.budgetPerPerson !== null ? Number(outing.budgetPerPerson) : null,
    capacity: outing.capacity,
    audience: mapBackendAudienceToForm(outing.audienceGender),
    academicYears: mapBackendYearsToForm(
      outing.minAcademicYear,
      outing.maxAcademicYear,
    ),
  };
}

function evaluateOutingForm(
  formData: OutingFormData,
  minCapacity: number,
): {
  errors: FormErrors;
  stepErrorCounts: Record<number, number>;
  stepCompleted: Record<number, boolean>;
  totalIssues: number;
  firstInvalidStep: number | null;
  firstInvalidField: keyof FormErrors | null;
} {
  const errors: FormErrors = {};

  // Stage 1: Basic Info
  const trimmedTitle = formData.title.trim();
  const trimmedDescription = formData.description.trim();

  if (!trimmedTitle) {
    errors.title = "Give your outing a name so students know what it's about.";
  } else if (trimmedTitle.length < 3) {
    errors.title = "Title must be at least 3 characters.";
  } else if (trimmedTitle.length > 200) {
    errors.title = "Title cannot exceed 200 characters.";
  }

  if (!trimmedDescription) {
    errors.description = "Tell students a little bit about what's planned.";
  } else if (trimmedDescription.length < 10) {
    errors.description = "Description must be at least 10 characters.";
  } else if (trimmedDescription.length > 5000) {
    errors.description = "Description cannot exceed 5000 characters.";
  }

  // Stage 2: Interest
  const numericInterestId = Number(formData.interestId);
  if (
    formData.interestId === "" ||
    !Number.isInteger(numericInterestId) ||
    numericInterestId <= 0
  ) {
    errors.interestId = "Choose an interest for your outing.";
  }

  // Stage 3: Venue
  const numericVenueId = Number(formData.venueId);
  if (
    formData.venueId === "" ||
    !Number.isInteger(numericVenueId) ||
    numericVenueId <= 0
  ) {
    errors.venueId = "Where will everyone meet? Choose or add a venue.";
  }

  // Stage 4: Date & Time
  const [datePart = "", startTimePart = ""] = formData.startAt.split("T");
  const [, endTimePart = ""] = formData.endAt.split("T");

  if (!datePart) {
    errors.date = "When is your outing happening? Pick a date.";
  }
  if (!startTimePart) {
    errors.startTime = "Pick a start time so students know when to arrive.";
  }
  if (!endTimePart) {
    errors.endTime = "Pick an expected end time.";
  }

  if (datePart && startTimePart && endTimePart) {
    const startDate = parseLocalDateTime(formData.startAt);
    const endDate = parseLocalDateTime(formData.endAt);

    if (!startDate || !endDate) {
      errors.date = "Enter a valid outing date and time.";
    } else {
      const today = getTodayDate();
      if (datePart < today) {
        errors.date = "The outing date cannot be in the past.";
      } else if (startDate <= new Date()) {
        errors.startTime = "Start time must be in the future.";
      }

      if (endDate <= startDate) {
        errors.endTime = "End time must be after start time.";
      }
    }
  }

  // Stage 5: Budget (optional) & Capacity (required)
  if (
    formData.budget !== null &&
    (!Number.isFinite(formData.budget) || formData.budget < 0)
  ) {
    errors.budget = "Budget must be 0 or more, or left blank.";
  }

  const effectiveMinCapacity = Math.max(1, minCapacity);
  if (
    formData.capacity === null ||
    !Number.isInteger(formData.capacity) ||
    formData.capacity < effectiveMinCapacity
  ) {
    errors.capacity =
      minCapacity > 1
        ? `Capacity cannot be lower than ${minCapacity} accepted participants.`
        : "Set how many students can join (at least 1).";
  }

  // Stage 6: Audience
  const yearMapping = mapAcademicYears(formData.academicYears);
  if (!yearMapping.valid) {
    errors.academicYears = yearMapping.error;
  }

  const stepErrorCounts: Record<number, number> = {};
  const stepCompleted: Record<number, boolean> = {};
  let totalIssues = 0;
  let firstInvalidStep: number | null = null;
  let firstInvalidField: keyof FormErrors | null = null;

  for (let step = 1; step <= 6; step += 1) {
    const fields = STEP_FIELDS[step];
    let count = 0;
    for (const field of fields) {
      if (errors[field]) {
        count += 1;
        if (firstInvalidStep === null) {
          firstInvalidStep = step;
          firstInvalidField = field;
        }
      }
    }
    stepErrorCounts[step] = count;
    stepCompleted[step] = count === 0;
    totalIssues += count;
  }

  stepErrorCounts[7] = 0;
  stepCompleted[7] = totalIssues === 0;

  return {
    errors,
    stepErrorCounts,
    stepCompleted,
    totalIssues,
    firstInvalidStep,
    firstInvalidField,
  };
}

interface OutingFormProps {
  mode?: "create" | "edit";
  outingId?: string;
  initialOuting?: OutingDetailResponse;
}

function OutingForm({
  mode = "create",
  outingId,
  initialOuting,
}: OutingFormProps) {
  const isEditMode = mode === "edit" && Boolean(outingId && initialOuting);
  const minCapacity = isEditMode && initialOuting ? initialOuting.approvedParticipants : 1;

  const [initialSnapshot] = useState<OutingFormData>(() =>
    initialOuting ? outingToFormData(initialOuting) : initialFormData,
  );
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<OutingFormData>(initialSnapshot);
  const [selectedNames, setSelectedNames] = useState<{
    interest?: string;
    venue?: string;
  }>(() =>
    initialOuting
      ? {
          interest: initialOuting.interest.name,
          venue: initialOuting.venue.name,
        }
      : {},
  );
  const [inlineErrors, setInlineErrors] = useState<FormErrors>({});
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [focusTarget, setFocusTarget] = useState<{
    field: keyof FormErrors;
    nonce: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  const formCardRef = useRef<HTMLDivElement | null>(null);
  const uploadedImageRef = useRef<{ file: File; url: string } | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const liveEval = useMemo(
    () => evaluateOutingForm(formData, minCapacity),
    [formData, minCapacity],
  );

  // Merge inline step-validated errors with live errors once user has attempted Publish/Save.
  const displayedErrors: FormErrors = useMemo(() => {
    if (hasAttemptedSubmit) {
      return liveEval.errors;
    }
    return inlineErrors;
  }, [hasAttemptedSubmit, liveEval.errors, inlineErrors]);

  const isDirty = useMemo(() => {
    if (isSaved) return false;
    return (
      formData.title !== initialSnapshot.title ||
      formData.description !== initialSnapshot.description ||
      formData.image !== initialSnapshot.image ||
      formData.imageUrl !== initialSnapshot.imageUrl ||
      formData.interestId !== initialSnapshot.interestId ||
      formData.venueId !== initialSnapshot.venueId ||
      formData.startAt !== initialSnapshot.startAt ||
      formData.endAt !== initialSnapshot.endAt ||
      formData.budget !== initialSnapshot.budget ||
      formData.capacity !== initialSnapshot.capacity ||
      formData.audience !== initialSnapshot.audience ||
      formData.academicYears.join(",") !== initialSnapshot.academicYears.join(",")
    );
  }, [formData, initialSnapshot, isSaved]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (
      previewUrlRef.current &&
      previewUrlRef.current.startsWith("blob:") &&
      previewUrlRef.current !== formData.imageUrl
    ) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = formData.imageUrl;
  }, [formData.imageUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current && previewUrlRef.current.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  // Scroll smoothly and focus the first invalid field when redirected after failed Publish/Save.
  useEffect(() => {
    if (!focusTarget || !formCardRef.current) return;

    const frame = window.requestAnimationFrame(() => {
      const container = formCardRef.current;
      if (!container) return;

      const targetEl = container.querySelector<HTMLElement>(
        `[data-field="${focusTarget.field}"]`,
      );
      if (!targetEl) return;

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      targetEl.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "center",
      });

      targetEl.classList.remove("is-nudged");
      void targetEl.offsetWidth;
      targetEl.classList.add("is-nudged");

      const focusable = targetEl.matches("input, textarea, select, button")
        ? targetEl
        : targetEl.querySelector<HTMLElement>(
            "input:not([type='file']), textarea, select, button",
          );
      focusable?.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [focusTarget, currentStep]);

  function handleChange(
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) {
    setFormData((previousData) => ({
      ...previousData,
      [field]: value,
    }));

    setIsSaved(false);
    setSubmitError("");

    setInlineErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };
      if (field === "startAt") {
        delete updatedErrors.date;
        delete updatedErrors.startTime;
      }
      if (field === "endAt") delete updatedErrors.endTime;
      if (field === "title") delete updatedErrors.title;
      if (field === "description") delete updatedErrors.description;
      if (field === "interestId") delete updatedErrors.interestId;
      if (field === "venueId") delete updatedErrors.venueId;
      if (field === "budget") delete updatedErrors.budget;
      if (field === "capacity") delete updatedErrors.capacity;
      if (field === "academicYears") delete updatedErrors.academicYears;
      return updatedErrors;
    });
  }

  function validateSingleStep(step: number): boolean {
    const { errors } = evaluateOutingForm(formData, minCapacity);
    const fields = STEP_FIELDS[step] ?? [];
    const stepUpdates: Partial<FormErrors> = {};
    let hasError = false;

    for (const field of fields) {
      stepUpdates[field] = errors[field];
      if (errors[field]) hasError = true;
    }

    setInlineErrors((prev) => ({ ...prev, ...stepUpdates }));
    return !hasError;
  }

  function handleStepSelect(step: number) {
    if (isSubmitting || step < 1 || step > TOTAL_STEPS) return;
    setSubmitError("");
    setCurrentStep(step);
  }

  function handleNext() {
    if (isSubmitting) return;
    const isValid = validateSingleStep(currentStep);
    if (!isValid) {
      const fields = STEP_FIELDS[currentStep] ?? [];
      const firstErr = fields.find(
        (field) => evaluateOutingForm(formData, minCapacity).errors[field],
      );
      if (firstErr) {
        setFocusTarget({ field: firstErr, nonce: Date.now() });
      }
      return;
    }

    setSubmitError("");
    setCurrentStep((previousStep) => Math.min(previousStep + 1, TOTAL_STEPS));
  }

  function handleBack() {
    if (isSubmitting) return;
    setSubmitError("");
    setCurrentStep((previousStep) => Math.max(previousStep - 1, 1));
  }

  async function handlePublish() {
    if (isSubmitting || isSaved) return;

    const result = evaluateOutingForm(formData, minCapacity);

    if (result.totalIssues > 0 && result.firstInvalidStep !== null) {
      setHasAttemptedSubmit(true);
      setInlineErrors(result.errors);
      setSubmitError("");
      setCurrentStep(result.firstInvalidStep);

      if (result.firstInvalidField) {
        setFocusTarget({
          field: result.firstInvalidField,
          nonce: Date.now(),
        });
      }
      return;
    }

    const startDate = parseLocalDateTime(formData.startAt);
    const endDate = parseLocalDateTime(formData.endAt);
    const yearMapping = mapAcademicYears(formData.academicYears);

    if (!startDate || !endDate || !yearMapping.valid || formData.capacity === null) {
      setSubmitError("Some outing details are incomplete or invalid.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");

    let uploadedImageUrl: string | null =
      formData.imageUrl && !formData.imageUrl.startsWith("blob:")
        ? formData.imageUrl
        : null;

    if (formData.image) {
      if (uploadedImageRef.current?.file === formData.image) {
        uploadedImageUrl = uploadedImageRef.current.url;
      } else {
        try {
          uploadedImageUrl = await uploadOutingImage(formData.image);
          uploadedImageRef.current = {
            file: formData.image,
            url: uploadedImageUrl,
          };
        } catch (uploadError) {
          const apiError = getApiError(uploadError);
          const detail =
            apiError.code === "IMAGE_STORAGE_UNAVAILABLE"
              ? "Image upload is not configured on the server yet. You can remove the cover image to publish without one, or configure Cloudinary locally."
              : apiError.code === "IMAGE_UPLOAD_FAILED"
                ? "The image upload service could not process the image. You can remove the cover image or try again."
                : apiError.message;
          setSubmitError(`Cover image upload failed: ${detail}`);
          setIsSubmitting(false);
          return;
        }
      }
    }

    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      imageUrl: uploadedImageUrl,
      interestId: Number(formData.interestId),
      venueId: Number(formData.venueId),
      startAt: startDate.toISOString(),
      endAt: endDate.toISOString(),
      capacity: formData.capacity,
      budgetPerPerson: formData.budget ?? null,
      audienceGender: mapAudienceGender(formData.audience),
      minAcademicYear: yearMapping.minAcademicYear,
      maxAcademicYear: yearMapping.maxAcademicYear,
    };

    try {
      if (isEditMode && outingId) {
        await updateOuting(outingId, payload);
      } else {
        await createOuting(payload);
      }

      setIsSaved(true);
    } catch (err) {
      const apiError = getApiError(err);
      setSubmitError(
        apiError.message ||
          (isEditMode
            ? "We couldn't save your outing changes. Please try again."
            : "We couldn't publish your outing. Please try again."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const stepsStatus: OutingStepStatus[] = STEP_LABELS.map(({ step, label }) => ({
    step,
    label,
    completed: liveEval.stepCompleted[step] ?? false,
    errorCount: liveEval.stepErrorCounts[step] ?? 0,
    needsAttention: hasAttemptedSubmit && (liveEval.stepErrorCounts[step] ?? 0) > 0,
  }));

  const failingStations = stepsStatus.filter(
    (item) => item.step <= 6 && item.errorCount > 0,
  );

  return (
    <div className="outing-form-container outing-form-wrapper">
      <OutingStepper
        currentStep={currentStep}
        stepsStatus={stepsStatus}
        onStepSelect={handleStepSelect}
        disabled={isSubmitting}
      />

      {hasAttemptedSubmit && !isSaved && (
        <div
          className={`outing-nearly-banner ${
            liveEval.totalIssues === 0 ? "is-ready" : "is-pending"
          }`}
          role="status"
          aria-live="polite"
        >
          {liveEval.totalIssues === 0 ? (
            <div className="outing-nearly-copy">
              <CheckCircle2 size={18} aria-hidden="true" />
              <div>
                <strong>All set! Your outing is ready.</strong>
                <span>
                  {currentStep === TOTAL_STEPS
                    ? isEditMode
                      ? "Click Save changes below when you're ready."
                      : "Click Publish outing below when you're ready."
                    : "Head to Review whenever you're ready to publish."}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className="outing-nearly-copy">
                <AlertCircle size={18} aria-hidden="true" />
                <div>
                  <strong>
                    Almost there! {liveEval.totalIssues}{" "}
                    {liveEval.totalIssues === 1 ? "thing" : "things"} left.
                  </strong>
                  <span>Jump directly to any highlighted station below:</span>
                </div>
              </div>

              <div className="outing-nearly-chips">
                {failingStations.map((station) => (
                  <button
                    key={station.step}
                    type="button"
                    className={`outing-nearly-chip ${
                      station.step === currentStep ? "is-current" : ""
                    }`}
                    onClick={() => handleStepSelect(station.step)}
                  >
                    <span>
                      {station.step}. {station.label}
                    </span>
                    <span className="outing-nearly-chip-count">
                      {station.errorCount}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {liveEval.totalIssues === 0 && currentStep !== TOTAL_STEPS && (
            <button
              type="button"
              className="outing-nearly-chip is-ready-btn"
              onClick={() => handleStepSelect(TOTAL_STEPS)}
            >
              <span>Go to Review</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <div className="outing-form-card" ref={formCardRef}>
        <div className="outing-stage-panel" key={currentStep}>
          {currentStep === 1 && (
            <BasicInfoStep
              formData={formData}
              onChange={handleChange}
              errors={displayedErrors}
            />
          )}

          {currentStep === 2 && (
            <InterestStep
              formData={formData}
              onChange={handleChange}
              selectionError={displayedErrors.interestId}
              preserveInterestId={initialOuting?.interest.id}
              onSelectName={(name) =>
                setSelectedNames((prev) => ({ ...prev, interest: name }))
              }
            />
          )}

          {currentStep === 3 && (
            <VenueStep
              formData={formData}
              onChange={handleChange}
              selectionError={displayedErrors.venueId}
              onSelectName={(name) =>
                setSelectedNames((prev) => ({ ...prev, venue: name }))
              }
            />
          )}

          {currentStep === 4 && (
            <DateTimeStep
              formData={formData}
              onChange={handleChange}
              errors={displayedErrors}
            />
          )}

          {currentStep === 5 && (
            <BudgetCapacityStep
              formData={formData}
              onChange={handleChange}
              errors={displayedErrors}
              minCapacity={minCapacity}
            />
          )}

          {currentStep === 6 && (
            <AudienceStep
              formData={formData}
              onChange={handleChange}
              error={displayedErrors.academicYears}
            />
          )}

          {currentStep === 7 && (
            <ReviewStep
              formData={formData}
              interestName={selectedNames.interest}
              venueName={selectedNames.venue}
              mode={isEditMode ? "edit" : "create"}
              validationErrors={
                hasAttemptedSubmit ? liveEval.errors : inlineErrors
              }
              onEditStep={handleStepSelect}
            />
          )}
        </div>

        {currentStep === 7 && submitError && (
          <div className="outing-error outing-audience-error" role="alert">
            <p>{submitError}</p>
          </div>
        )}

        {isSaved && (
          <div className="outing-success-message" role="status">
            <Sparkles size={16} aria-hidden="true" />
            <div>
              {isEditMode ? (
                <>
                  Your outing changes have been saved!{" "}
                  <Link to={`/student/outings/${outingId}/manage`}>
                    Return to Manage Outing
                  </Link>
                  {" · "}
                  <Link to={`/student/outings/${outingId}`}>View Outing</Link>
                </>
              ) : (
                <>
                  Your outing has been published successfully!{" "}
                  <Link to="/student/outings">Go to My Outings</Link>
                </>
              )}
            </div>
          </div>
        )}

        <div className="outing-form-actions">
          {currentStep > 1 && !isSaved ? (
            <button
              type="button"
              className="outing-button outing-button-secondary"
              onClick={handleBack}
              disabled={isSubmitting}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <span />
          )}

          <div className="outing-form-actions-right">
            {currentStep < TOTAL_STEPS ? (
              <button
                type="button"
                className="outing-button outing-button-primary"
                onClick={handleNext}
              >
                <span>Continue</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="outing-button outing-button-primary outing-button-publish"
                onClick={handlePublish}
                disabled={isSubmitting || isSaved}
              >
                {isSubmitting
                  ? isEditMode
                    ? "Saving..."
                    : "Publishing..."
                  : isSaved
                    ? isEditMode
                      ? "Saved"
                      : "Published"
                    : isEditMode
                      ? "Save Changes"
                      : "Publish Outing"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default OutingForm;


import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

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

import OutingStepper from "./OutingStepper";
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
      error: "Please select at least one academic year.",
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
          "Please select a continuous range of academic years, or select All years.",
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
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<OutingFormData>(() =>
    initialOuting ? outingToFormData(initialOuting) : initialFormData,
  );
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
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  const uploadedImageRef = useRef<{ file: File; url: string } | null>(null);
  const previewUrlRef = useRef<string | null>(null);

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

    setErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };

      if (field === "startAt") {
        delete updatedErrors.date;
        delete updatedErrors.startTime;
      }

      if (field === "endAt") {
        delete updatedErrors.endTime;
      }

      if (field === "title") {
        delete updatedErrors.title;
      }

      if (field === "description") {
        delete updatedErrors.description;
      }

      if (field === "interestId") {
        delete updatedErrors.interestId;
      }

      if (field === "venueId") {
        delete updatedErrors.venueId;
      }

      if (field === "budget") {
        delete updatedErrors.budget;
      }

      if (field === "capacity") {
        delete updatedErrors.capacity;
      }

      if (field === "academicYears") {
        delete updatedErrors.academicYears;
      }

      return updatedErrors;
    });
  }

  function validateBasicInfo() {
    const newErrors: FormErrors = {};
    const trimmedTitle = formData.title.trim();
    const trimmedDescription = formData.description.trim();

    if (!trimmedTitle) {
      newErrors.title = "Please enter an outing title.";
    } else if (trimmedTitle.length < 3) {
      newErrors.title = "The title must be at least 3 characters.";
    } else if (trimmedTitle.length > 200) {
      newErrors.title = "The title cannot exceed 200 characters.";
    }

    if (!trimmedDescription) {
      newErrors.description = "Please enter an outing description.";
    } else if (trimmedDescription.length < 10) {
      newErrors.description =
        "The description must be at least 10 characters.";
    } else if (trimmedDescription.length > 5000) {
      newErrors.description =
        "The description cannot exceed 5000 characters.";
    }

    setErrors((previousErrors) => ({
      ...previousErrors,
      title: newErrors.title,
      description: newErrors.description,
    }));

    return Object.keys(newErrors).length === 0;
  }

  function validateInterest() {
    const numericId = Number(formData.interestId);
    const valid =
      formData.interestId !== "" &&
      Number.isInteger(numericId) &&
      numericId > 0;

    setErrors((previousErrors) => ({
      ...previousErrors,
      interestId: valid ? undefined : "Please select an interest for your outing.",
    }));

    return valid;
  }

  function validateVenue() {
    const numericId = Number(formData.venueId);
    const valid =
      formData.venueId !== "" &&
      Number.isInteger(numericId) &&
      numericId > 0;

    setErrors((previousErrors) => ({
      ...previousErrors,
      venueId: valid ? undefined : "Please select or create a venue.",
    }));

    return valid;
  }

  function validateDateTime() {
    const newErrors: FormErrors = {};
    const [datePart = "", startTimePart = ""] = formData.startAt.split("T");
    const [, endTimePart = ""] = formData.endAt.split("T");

    if (!datePart) {
      newErrors.date = "Please select an outing date.";
    }

    if (!startTimePart) {
      newErrors.startTime = "Please select a start time.";
    }

    if (!endTimePart) {
      newErrors.endTime = "Please select an end time.";
    }

    if (datePart && startTimePart && endTimePart) {
      const startDate = parseLocalDateTime(formData.startAt);
      const endDate = parseLocalDateTime(formData.endAt);

      if (!startDate || !endDate) {
        newErrors.date = "Please enter a valid outing date and time.";
      } else {
        const today = getTodayDate();

        if (datePart < today) {
          newErrors.date = "The outing date cannot be in the past.";
        } else if (startDate <= new Date()) {
          newErrors.startTime = "Start time must be in the future.";
        }

        if (endDate <= startDate) {
          newErrors.endTime = "End time must be after start time.";
        }
      }
    }

    setErrors((previousErrors) => ({
      ...previousErrors,
      date: newErrors.date,
      startTime: newErrors.startTime,
      endTime: newErrors.endTime,
    }));

    return Object.keys(newErrors).length === 0;
  }

  function validateBudgetCapacity() {
    const newErrors: FormErrors = {};

    if (
      formData.budget === null ||
      !Number.isFinite(formData.budget) ||
      formData.budget < 0
    ) {
      newErrors.budget = "Please enter a valid budget (0 or more).";
    }

    if (
      formData.capacity === null ||
      !Number.isInteger(formData.capacity) ||
      formData.capacity < 1
    ) {
      newErrors.capacity =
        "Capacity must be a whole number greater than 0.";
    }

    setErrors((previousErrors) => ({
      ...previousErrors,
      budget: newErrors.budget,
      capacity: newErrors.capacity,
    }));

    return Object.keys(newErrors).length === 0;
  }

  function validateAudience() {
    const mapped = mapAcademicYears(formData.academicYears);
    if (!mapped.valid) {
      setErrors((previousErrors) => ({
        ...previousErrors,
        academicYears: mapped.error,
      }));
      return false;
    }

    setErrors((previousErrors) => {
      const updatedErrors = { ...previousErrors };
      delete updatedErrors.academicYears;
      return updatedErrors;
    });

    return true;
  }

  function handleNext() {
    let isValid = true;

    if (currentStep === 1) {
      isValid = validateBasicInfo();
    }

    if (currentStep === 2) {
      isValid = validateInterest();
    }

    if (currentStep === 3) {
      isValid = validateVenue();
    }

    if (currentStep === 4) {
      isValid = validateDateTime();
    }

    if (currentStep === 5) {
      isValid = validateBudgetCapacity();
    }

    if (currentStep === 6) {
      isValid = validateAudience();
    }

    if (!isValid) return;

    setCurrentStep((previousStep) =>
      Math.min(previousStep + 1, TOTAL_STEPS),
    );
  }

  function handleBack() {
    if (isSubmitting) return;
    setSubmitError("");
    setCurrentStep((previousStep) => Math.max(previousStep - 1, 1));
  }

  async function handlePublish() {
    if (isSubmitting || isSaved) return;

    const validBasic = validateBasicInfo();
    const validInterest = validateInterest();
    const validVenue = validateVenue();
    const validDateTime = validateDateTime();
    const validBudgetCapacity = validateBudgetCapacity();
    const validAudience = validateAudience();

    if (
      !validBasic ||
      !validInterest ||
      !validVenue ||
      !validDateTime ||
      !validBudgetCapacity ||
      !validAudience
    ) {
      setSubmitError(
        "Please fix the highlighted details in the previous steps before publishing.",
      );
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

  return (
    <div className="outing-form-wrapper">
      <OutingStepper currentStep={currentStep} />

      <div className="outing-form-card">
        {currentStep === 1 && (
          <BasicInfoStep
            formData={formData}
            onChange={handleChange}
            errors={errors}
          />
        )}

        {currentStep === 2 && (
          <InterestStep
            formData={formData}
            onChange={handleChange}
            selectionError={errors.interestId}
            onSelectName={(name) =>
              setSelectedNames((prev) => ({ ...prev, interest: name }))
            }
          />
        )}

        {currentStep === 3 && (
          <VenueStep
            formData={formData}
            onChange={handleChange}
            selectionError={errors.venueId}
            onSelectName={(name) =>
              setSelectedNames((prev) => ({ ...prev, venue: name }))
            }
          />
        )}

        {currentStep === 4 && (
          <DateTimeStep
            formData={formData}
            onChange={handleChange}
            errors={errors}
          />
        )}

        {currentStep === 5 && (
          <BudgetCapacityStep
            formData={formData}
            onChange={handleChange}
            errors={errors}
          />
        )}

        {currentStep === 6 && (
          <AudienceStep
            formData={formData}
            onChange={handleChange}
          />
        )}

        {currentStep === 7 && (
          <ReviewStep
            formData={formData}
            interestName={selectedNames.interest}
            venueName={selectedNames.venue}
          />
        )}

        {currentStep === 6 && errors.academicYears && (
          <p className="outing-field-error outing-audience-error" role="alert">
            {errors.academicYears}
          </p>
        )}

        {currentStep === 7 && submitError && (
          <div className="outing-error outing-audience-error" role="alert">
            <p>{submitError}</p>
          </div>
        )}

        {isSaved && (
          <div className="outing-success-message" role="status">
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
        )}

        <div className="outing-form-actions">
          {currentStep > 1 && !isSaved && (
            <button
              type="button"
              className="outing-button outing-button-secondary"
              onClick={handleBack}
              disabled={isSubmitting}
            >
              Back
            </button>
          )}

          {currentStep < TOTAL_STEPS ? (
            <button
              type="button"
              className="outing-button outing-button-primary"
              onClick={handleNext}
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              className="outing-button outing-button-primary"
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
                    ? "Save changes"
                    : "Publish outing"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default OutingForm;

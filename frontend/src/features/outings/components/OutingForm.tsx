
import { useState } from "react";
import type { OutingFormData } from "../types/outing.types";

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
  date?: string;
  startTime?: string;
  endTime?: string;
  budget?: string;
  capacity?: string;
  academicYears?: string;
}

const TOTAL_STEPS = 7;

function getTodayDate() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function OutingForm() {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] =
    useState<OutingFormData>(initialFormData);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaved, setIsSaved] = useState(false);

  function handleChange(
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) {
    setFormData((previousData) => ({
      ...previousData,
      [field]: value,
    }));

    setIsSaved(false);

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

    if (!formData.title.trim()) {
      newErrors.title = "Please enter an outing title.";
    } else if (formData.title.trim().length < 3) {
      newErrors.title = "The title must be at least 3 characters.";
    }

    if (!formData.description.trim()) {
      newErrors.description = "Please enter an outing description.";
    } else if (formData.description.trim().length < 10) {
      newErrors.description =
        "The description must be at least 10 characters.";
    }

    setErrors((previousErrors) => ({
      ...previousErrors,
      title: newErrors.title,
      description: newErrors.description,
    }));

    return Object.keys(newErrors).length === 0;
  }

  function validateDateTime() {
    const newErrors: FormErrors = {};

    if (!formData.startAt) {
      newErrors.date = "Please select an outing date.";
      newErrors.startTime = "Please select a start time.";
    }

    if (!formData.endAt) {
      newErrors.endTime = "Please select an end time.";
    }

    if (formData.startAt && formData.endAt) {
      const startDate = new Date(formData.startAt);
      const endDate = new Date(formData.endAt);

      if (endDate <= startDate) {
        newErrors.endTime = "End time must be after start time.";
      }

      const today = getTodayDate();

      if (formData.startAt.slice(0, 10) < today) {
        newErrors.date = "The outing date cannot be in the past.";
      } else if (
        formData.startAt.slice(0, 10) === today &&
        startDate <= new Date()
      ) {
        newErrors.startTime = "Start time must be in the future.";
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
    if (formData.academicYears.length === 0) {
      setErrors((previousErrors) => ({
        ...previousErrors,
        academicYears: "Please select at least one academic year.",
      }));

      return false;
    }

    return true;
  }

  function handleNext() {
    let isValid = true;

    if (currentStep === 1) {
      isValid = validateBasicInfo();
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
    setCurrentStep((previousStep) => Math.max(previousStep - 1, 1));
  }

  function handlePublish() {
    setIsSaved(true);
    console.log("Outing form data:", formData);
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
          />
        )}

        {currentStep === 3 && (
          <VenueStep
            formData={formData}
            onChange={handleChange}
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
          <ReviewStep formData={formData} />
        )}

        {currentStep === 6 && errors.academicYears && (
          <p className="outing-field-error outing-audience-error">
            {errors.academicYears}
          </p>
        )}

        {isSaved && (
          <div className="outing-success-message" role="status">
            Your outing has been published successfully! This is a frontend
            preview; no data has been sent to the server.
          </div>
        )}

        <div className="outing-form-actions">
          {currentStep > 1 && (
            <button
              type="button"
              className="outing-button outing-button-secondary"
              onClick={handleBack}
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
            >
              Publish outing
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default OutingForm;

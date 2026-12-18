
import { useState } from "react";

import type { OutingFormData } from "../types/outing.types";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface BasicInfoStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  errors: {
    title?: string;
    description?: string;
  };
}

function BasicInfoStep({
  formData,
  onChange,
  errors,
}: BasicInfoStepProps) {
  const [imageError, setImageError] = useState("");

  const handleImageChange = (file: File | null) => {
    onChange("image", file);

    if (file) {
      const previewUrl = URL.createObjectURL(file);
      onChange("imageUrl", previewUrl);
    } else {
      onChange("imageUrl", null);
    }
  };

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--coral">
          STATION 01 / 07 · THE STORY
        </span>

        <h2>Tell us about your outing</h2>

        <p>
          Give your outing a catchy title and a clear description. Let people
          know what they can look forward to.
        </p>
      </div>

      <div
        className={`outing-field ${errors.title ? "has-error" : ""}`}
        data-field="title"
      >
        <label htmlFor="outing-title">Outing title</label>

        <input
          id="outing-title"
          type="text"
          placeholder="e.g. Coffee and sketching"
          value={formData.title}
          onChange={(event) =>
            onChange("title", event.target.value)
          }
          maxLength={200}
          aria-invalid={Boolean(errors.title)}
        />

        {errors.title && (
          <span className="outing-field-error">
            {errors.title}
          </span>
        )}
      </div>

      <div
        className={`outing-field ${errors.description ? "has-error" : ""}`}
        data-field="description"
      >
        <label htmlFor="outing-description">Description</label>

        <textarea
          id="outing-description"
          placeholder="What's the plan? Tell students a little more..."
          value={formData.description}
          onChange={(event) =>
            onChange("description", event.target.value)
          }
          rows={5}
          maxLength={5000}
          aria-invalid={Boolean(errors.description)}
        />

        {errors.description && (
          <span className="outing-field-error">
            {errors.description}
          </span>
        )}
      </div>

      <div className="outing-field">
        <label htmlFor="outing-image">
          Cover image <span className="outing-optional">(optional)</span>
        </label>

        <div className="outing-image-upload">
          {formData.imageUrl ? (
            <div className="outing-image-preview">
              <img
                src={formData.imageUrl}
                alt="Outing preview"
              />

              <button
                type="button"
                className="outing-remove-image"
                onClick={() => {
                  setImageError("");
                  handleImageChange(null);
                }}
              >
                Remove image
              </button>
            </div>
          ) : (
            <label
              htmlFor="outing-image"
              className="outing-image-placeholder"
            >
              <span className="outing-upload-icon">＋</span>
              <strong>Upload a cover image</strong>
              <span>Choose an image from your device</span>
              <span className="outing-upload-hint">
                JPG, PNG or WebP · max 5 MB
              </span>
            </label>
          )}

          <input
            id="outing-image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="outing-file-input"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setImageError("");

              if (file) {
                if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
                  setImageError("Please choose a JPG, PNG, or WebP image.");
                  event.target.value = "";
                  return;
                }

                if (file.size > MAX_IMAGE_BYTES) {
                  setImageError("Image size must be 5 MB or less.");
                  event.target.value = "";
                  return;
                }
              }

              handleImageChange(file);
              event.target.value = "";
            }}
          />
        </div>

        {imageError && (
          <span className="outing-field-error" role="alert">
            {imageError}
          </span>
        )}
      </div>
    </section>
  );
}

export default BasicInfoStep;

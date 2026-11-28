
import type { OutingFormData } from "../types/outing.types";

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
        <span className="outing-eyebrow">STEP 01 / 07</span>

        <h2>Tell us about your outing</h2>

        <p>
          Give your outing a name and a little description.
          Let people know what they can look forward to.
        </p>
      </div>

      <div className="outing-field">
        <label htmlFor="outing-title">Outing title</label>

        <input
          id="outing-title"
          type="text"
          placeholder="e.g. Coffee and sketching"
          value={formData.title}
          onChange={(event) =>
            onChange("title", event.target.value)
          }
          maxLength={100}
          aria-invalid={Boolean(errors.title)}
        />

        {errors.title && (
          <span className="outing-field-error">
            {errors.title}
          </span>
        )}
      </div>

      <div className="outing-field">
        <label htmlFor="outing-description">Description</label>

        <textarea
          id="outing-description"
          placeholder="What's the plan? Tell students a little more..."
          value={formData.description}
          onChange={(event) =>
            onChange("description", event.target.value)
          }
          rows={5}
          maxLength={1000}
          aria-invalid={Boolean(errors.description)}
        />

        {errors.description && (
          <span className="outing-field-error">
            {errors.description}
          </span>
        )}
      </div>

      <div className="outing-field">
        <label htmlFor="outing-image">Cover image</label>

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
                onClick={() => handleImageChange(null)}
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
                JPG, PNG or WebP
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

              if (file) {
                const allowedTypes = [
                  "image/jpeg",
                  "image/png",
                  "image/webp",
                ];

                if (!allowedTypes.includes(file.type)) {
                  alert("Please choose a JPG, PNG or WebP image.");
                  event.target.value = "";
                  return;
                }
              }

              handleImageChange(file);
              event.target.value = "";
            }}
          />
        </div>
      </div>
    </section>
  );
}

export default BasicInfoStep;

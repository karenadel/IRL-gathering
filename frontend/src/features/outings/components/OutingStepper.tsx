
interface OutingStepperProps {
  currentStep: number;
}

const steps = [
  "Basic Info",
  "Interest",
  "Venue",
  "Date & Time",
  "Budget & Capacity",
  "Audience",
  "Review",
];

function OutingStepper({ currentStep }: OutingStepperProps) {
  return (
    <div className="outing-stepper">
      {steps.map((step, index) => {
        const stepNumber = index + 1;

        const isActive = stepNumber === currentStep;
        const isCompleted = stepNumber < currentStep;

        return (
          <div className="outing-step" key={step}>
            <div
              className={`outing-step-indicator ${
                isActive ? "active" : ""
              } ${isCompleted ? "completed" : ""}`}
            >
              {isCompleted ? "✓" : stepNumber}
            </div>

            <span
              className={`outing-step-label ${
                isActive ? "active" : ""
              } ${isCompleted ? "completed" : ""}`}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default OutingStepper;

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import "./OtpInput.css";

interface Props {
  /** Digit boxes get the ids `${id}-1` … `${id}-N` (point a <label> at the first). */
  id: string;
  length?: number;
  /** Called on every change with the digits entered so far, e.g. "482". */
  onChange: (code: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
  /** Bump this number to play the shake animation (e.g. after a wrong code). */
  shakeKey?: number;
}

function OtpInput({
  id,
  length = 6,
  onChange,
  invalid,
  disabled,
  describedBy,
  shakeKey = 0,
}: Props) {
  const [digits, setDigits] = useState<string[]>(() => Array<string>(length).fill(""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const groupRef = useRef<HTMLDivElement>(null);

  // Shake on demand, unless the person asked for reduced motion.
  useEffect(() => {
    if (shakeKey === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    groupRef.current?.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-8px)" },
        { transform: "translateX(7px)" },
        { transform: "translateX(-5px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 380, easing: "ease-out" }
    );
  }, [shakeKey]);

  function commit(next: string[], focusIndex?: number) {
    setDigits(next);
    onChange(next.join(""));
    if (focusIndex !== undefined) boxes.current[focusIndex]?.focus();
  }

  // Puts `chars` into the boxes starting at `start` (typing, paste and autofill all end up here).
  function fill(start: number, chars: string) {
    const taken = chars.slice(0, length - start).split("");
    const next = [...digits];
    taken.forEach((char, k) => {
      next[start + k] = char;
    });
    commit(next, Math.min(start + taken.length, length - 1));
  }

  function handleChange(i: number, e: ChangeEvent<HTMLInputElement>) {
    const typed = e.target.value.replace(/\D/g, "");

    if (!typed) {
      const next = [...digits];
      next[i] = "";
      commit(next);
      return;
    }

    // Typing over a filled box keeps only the newest digit.
    fill(i, digits[i] && typed.length > 1 ? typed.slice(-1) : typed);
  }

  function handleKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      commit(next, i - 1);
    } else if (e.key === "ArrowLeft" && i > 0) {
      e.preventDefault();
      boxes.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < length - 1) {
      e.preventDefault();
      boxes.current[i + 1]?.focus();
    }
  }

  function handlePaste(i: number, e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    // A full code always replaces everything; a short one fills from this box.
    fill(pasted.length >= length ? 0 : i, pasted);
  }

  return (
    <div
      ref={groupRef}
      className={`otp ${invalid ? "is-invalid" : ""}`}
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={describedBy}
    >
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          id={`${id}-${i + 1}`}
          className={`otp__digit ${digit ? "is-filled" : ""}`}
          value={digit}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

export default OtpInput;
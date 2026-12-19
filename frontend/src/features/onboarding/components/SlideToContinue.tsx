import { useRef, useState } from "react";
import type { CSSProperties } from "react";

interface Props {
  disabled: boolean;
  busy: boolean;
  onContinue: () => void;
}

export default function SlideToContinue({ disabled, busy, onContinue }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; start: number; distance: number } | null>(null);
  const [offset, setOffset] = useState(0);

  function reset() {
    drag.current = null;
    setOffset(0);
  }

  return (
    <div ref={track} className={`onb-slide${disabled ? " is-disabled" : ""}`}>
      <span className="onb-slide__label" aria-hidden="true">
        {busy ? "Saving…" : disabled ? "Pick an interest to unlock" : "Slide to continue"}
      </span>
      <button
        type="button"
        className="onb-slide__handle"
        style={{ "--slide-offset": `${disabled ? 0 : offset}px` } as CSSProperties}
        disabled={disabled}
        aria-label="Continue — drag right, or press Enter or Space"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { id: event.pointerId, start: event.clientX, distance: 0 };
        }}
        onPointerMove={(event) => {
          if (drag.current?.id !== event.pointerId || !track.current) return;
          const travel = track.current.clientWidth - event.currentTarget.offsetWidth - 12;
          const distance = Math.max(0, Math.min(travel, event.clientX - drag.current.start));
          drag.current.distance = distance;
          setOffset(distance);
        }}
        onPointerUp={(event) => {
          if (drag.current?.id !== event.pointerId || !track.current) return;
          const travel = track.current.clientWidth - event.currentTarget.offsetWidth - 12;
          const complete = travel > 0 && drag.current.distance >= travel * 0.9;
          reset();
          if (complete && !disabled) onContinue();
        }}
        onPointerCancel={reset}
        onLostPointerCapture={reset}
        onClick={(event) => {
          // Keyboard and assistive activation need an alternative to dragging.
          if (event.detail === 0 && !disabled) onContinue();
        }}
      >
        <span aria-hidden="true">→</span>
      </button>
    </div>
  );
}

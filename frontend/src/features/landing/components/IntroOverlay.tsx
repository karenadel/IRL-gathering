import { useCallback, useEffect, useRef, useState } from "react";

interface IntroOverlayProps {
  onComplete: () => void;
}

export default function IntroOverlay({ onComplete }: IntroOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);

  const [isLeaving, setIsLeaving] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    const video = videoRef.current;
    if (video) {
      video.pause();
    }

    setIsLeaving(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, 600);
  }, [onComplete]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          setAutoplayBlocked(true);
        });
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        finishIntro();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      if (video) {
        video.pause();
      }
    };
  }, [finishIntro]);

  const revealPage = () => {
    const video = videoRef.current;
    const layer = layerRef.current;
    if (!video || !layer || !Number.isFinite(video.duration) || video.duration <= 0) return;
    // The film is a translucent layer over the hero, not a separate screen.
    const progress = Math.min(video.currentTime / (video.duration * 0.88), 1);
    layer.style.opacity = String(0.58 * (1 - progress));
  };

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }
    setAutoplayBlocked(false);
    video.play().catch(finishIntro);
  };

  return (
    <div
      className={`irl-intro-overlay ${isLeaving ? "is-leaving" : ""}`}
    >
      <div className="irl-intro-film" ref={layerRef}>
        <video
          ref={videoRef}
          className="irl-intro-video"
          src="/videos/irl-first-contact.mp4"
          autoPlay
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          onPlaying={() => setAutoplayBlocked(false)}
          onTimeUpdate={revealPage}
          onEnded={finishIntro}
          onError={finishIntro}
        />
      </div>

      {autoplayBlocked && (
        <div className="irl-intro-fallback">
          <p>See the first contact, or start exploring.</p>
          <div className="irl-intro-fallback__actions">
            <button
              type="button"
              className="irl-intro-btn-primary"
              onClick={handleManualPlay}
            >
              Play film
            </button>
            <button
              type="button"
              className="irl-intro-btn-ghost"
              onClick={finishIntro}
            >
              Explore IRL
            </button>
          </div>
        </div>
      )}

      <div className="irl-intro-bottom-bar">
        <button
          type="button"
          className="irl-intro-skip"
          onClick={finishIntro}
          aria-label="Skip intro video"
        >
          Skip Intro <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

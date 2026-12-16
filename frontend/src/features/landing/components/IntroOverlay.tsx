import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

interface IntroOverlayProps {
  onComplete: () => void;
}

const INTRO_SESSION_KEY = "irl-intro-seen";

export default function IntroOverlay({ onComplete }: IntroOverlayProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const finishedRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);

  const [isLeaving, setIsLeaving] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;

    sessionStorage.setItem(INTRO_SESSION_KEY, "true");

    const video = videoRef.current;
    if (video) {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek errors if metadata wasn't loaded yet
      }
    }

    setIsLeaving(true);
    fadeTimerRef.current = window.setTimeout(() => {
      onComplete();
    }, 520);
  }, [onComplete]);

  useEffect(() => {
    if (sessionStorage.getItem(INTRO_SESSION_KEY) === "true") {
      const immediateTimer = window.setTimeout(onComplete, 0);
      return () => window.clearTimeout(immediateTimer);
    }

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
  }, [finishIntro, onComplete]);

  const handleManualPlay = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }
    setAutoplayBlocked(false);
    video.play().catch(() => {
      setVideoFailed(true);
    });
  };

  const handleStageClick = () => {
    finishIntro();
  };

  return (
    <div
      className={`irl-intro-overlay ${isLeaving ? "is-leaving" : ""}`}
      role="dialog"
      aria-modal="false"
      aria-label="IRL First Contact introduction"
      onClick={handleStageClick}
    >
      {!videoFailed && (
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
          onEnded={finishIntro}
          onError={() => setVideoFailed(true)}
        />
      )}

      <div className="irl-intro-vignette" aria-hidden="true" />

      {autoplayBlocked && !videoFailed && (
        <div
          className="irl-intro-fallback"
          onClick={(event) => event.stopPropagation()}
        >
          <p>Tap to start the First Contact film or enter directly.</p>
          <div className="irl-intro-fallback__actions">
            <button
              type="button"
              className="irl-intro-btn-primary"
              onClick={handleManualPlay}
            >
              Play Intro
            </button>
            <button
              type="button"
              className="irl-intro-btn-ghost"
              onClick={(event) => {
                event.stopPropagation();
                finishIntro();
              }}
            >
              Skip to IRL
            </button>
          </div>
        </div>
      )}

      {videoFailed && (
        <div
          className="irl-intro-fallback"
          onClick={(event) => event.stopPropagation()}
        >
          <p>Real connections start when digital discovery meets real life.</p>
          <button
            type="button"
            className="irl-intro-btn-primary"
            onClick={(event) => {
              event.stopPropagation();
              finishIntro();
            }}
          >
            Enter IRL →
          </button>
        </div>
      )}

      <div
        className="irl-intro-bottom-bar"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="irl-intro-skip"
          onClick={(event) => {
            event.stopPropagation();
            finishIntro();
          }}
          aria-label="Skip intro video"
        >
          Skip Intro <span aria-hidden="true">→</span>
        </button>
      </div>
    </div>
  );
}

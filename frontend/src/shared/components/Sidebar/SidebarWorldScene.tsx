import { useId } from "react";

import type {
  SidebarWorldId,
  SidebarWorldVariant,
} from "./sidebar.types";

interface SidebarWorldSceneProps {
  world: SidebarWorldId;
  variant?: SidebarWorldVariant;
}

function renderExpandedArtwork(
  world: SidebarWorldId,
  variant: SidebarWorldVariant,
  uid: string,
) {
  switch (world) {
    /* 01. HOME — Golden Doorway */
    case "home":
      return (
        <>
          <defs>
            <linearGradient id={`${uid}-beam`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--sw-warm, #ffd699)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--sw-warm, #ffd699)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-arch`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sw-cream, #fff4de)" stopOpacity="0.92" />
              <stop offset="100%" stopColor="var(--sw-peach, #f8c6a8)" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <g className="sw-layer sw-bg">
            <path
              d="M36 44V26l14-6 12 4v20zM66 44V18l16-7 16 7v26zM132 44V23l14-5 14 6v20z"
              fill="var(--sw-silhouette, rgba(255, 212, 184, 0.16))"
            />
          </g>
          <g className="sw-layer sw-mid">
            <polygon
              className="sw-home-beam"
              points="103,14 123,14 142,44 82,44"
              fill={`url(#${uid}-beam)`}
            />
            <rect
              className="sw-home-window sw-home-window--1"
              x="71"
              y="22"
              width="7"
              height="9"
              rx="1.5"
              fill="var(--sw-warm, #ffcf87)"
            />
            <rect
              className="sw-home-window sw-home-window--2"
              x="139"
              y="25"
              width="6"
              height="8"
              rx="1.5"
              fill="var(--sw-warm, #ffcf87)"
            />
          </g>
          <g className="sw-layer sw-hero">
            <path
              d="M95 44V21a18 18 0 0 1 36 0v23z"
              fill="var(--sw-panel, rgba(28, 12, 22, 0.52))"
              stroke="var(--sw-accent, #ffc0de)"
              strokeOpacity="0.5"
              strokeWidth="1.2"
            />
            <path
              className="sw-home-door"
              d="M102 44V23a11 11 0 0 1 22 0v21z"
              fill={`url(#${uid}-arch)`}
            />
            <path
              d="M106 44V25a7 7 0 0 1 14 0v19"
              fill="none"
              stroke="var(--sw-warm, #ffe6b3)"
              strokeWidth="1"
              strokeOpacity="0.7"
            />
          </g>
          <g className="sw-layer sw-spark">
            <circle className="sw-mote sw-mote--1" cx="92" cy="14" r="1.4" fill="var(--sw-warm, #ffe2a8)" />
            <circle className="sw-mote sw-mote--2" cx="136" cy="12" r="1.2" fill="var(--sw-cream, #fff4de)" />
            <circle className="sw-mote sw-mote--3" cx="116" cy="8" r="1.6" fill="var(--sw-accent, #ffc0de)" />
          </g>
        </>
      );

    /* 02. DISCOVER — Pocket Atlas */
    case "discover":
      return (
        <>
          <g className="sw-layer sw-bg">
            <path
              d="M42 12c22-6 44 10 68 2s28-10 50-2M32 32c28-8 46 8 76 0s28-8 52 2"
              fill="none"
              stroke="var(--sw-accent, #ffc0de)"
              strokeOpacity="0.18"
              strokeWidth="1"
            />
          </g>
          <g className="sw-layer sw-mid sw-atlas-fold">
            <polygon points="72,10 95,6 95,38 72,41" fill="var(--sw-panel, rgba(255, 244, 222, 0.12))" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.32" strokeWidth="0.9" />
            <polygon points="95,6 119,11 119,42 95,38" fill="var(--sw-panel-alt, rgba(201, 181, 224, 0.15))" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.32" strokeWidth="0.9" />
            <polygon points="119,11 146,6 146,37 119,42" fill="var(--sw-panel, rgba(255, 244, 222, 0.13))" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.36" strokeWidth="0.9" />
            <path
              className="sw-atlas-route"
              d="M80 30c9-12 22 6 33-6s17 4 24-8"
              fill="none"
              stroke="var(--sw-warm, #ffd596)"
              strokeWidth="1.6"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
          </g>
          <g className="sw-layer sw-hero">
            <g className="sw-pin sw-pin--1">
              <path d="M80 20a4 4 0 0 1 8 0c0 3-4 7.5-4 7.5s-4-4.5-4-7.5z" fill="var(--sw-accent, #ffc0de)" />
              <circle cx="84" cy="20" r="1.4" fill="var(--sw-deep, #25111e)" />
            </g>
            <g className="sw-pin sw-pin--2">
              <path d="M110 15a4 4 0 0 1 8 0c0 3-4 7.5-4 7.5s-4-4.5-4-7.5z" fill="var(--sw-warm, #ffd596)" />
              <circle cx="114" cy="15" r="1.4" fill="var(--sw-deep, #25111e)" />
            </g>
            <g className="sw-pin sw-pin--3">
              <path d="M135 9a3.5 3.5 0 0 1 7 0c0 2.6-3.5 6.5-3.5 6.5S135 11.6 135 9z" fill="var(--sw-secondary, #c9b5e0)" />
            </g>
            <g className="sw-compass">
              <circle cx="136" cy="30" r="9.5" fill="var(--sw-deep, #25111e)" fillOpacity="0.55" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.6" strokeWidth="1.1" />
              <g className="sw-compass-needle">
                <polygon points="136,22.5 138.2,30 136,28.8 133.8,30" fill="var(--sw-accent, #ffc0de)" />
                <polygon points="136,37.5 138.2,30 136,31.2 133.8,30" fill="var(--sw-cream, #fff4de)" fillOpacity="0.65" />
              </g>
            </g>
          </g>
        </>
      );

    /* 03. OUTINGS — Golden Hour Gathering */
    case "outings": {
      const isModeration = variant === "moderation";
      return (
        <>
          <defs>
            <radialGradient id={`${uid}-sun`} cx="50%" cy="100%" r="75%">
              <stop offset="0%" stopColor="var(--sw-warm, #ffc9a8)" stopOpacity="0.72" />
              <stop offset="65%" stopColor="var(--sw-accent, #d86596)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--sw-accent, #d86596)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className="sw-layer sw-bg">
            <circle className="sw-sunset-orb" cx="114" cy="38" r="27" fill={`url(#${uid}-sun)`} />
            <path d="M52 44c18-9 38-6 58-2s34 4 50-3v5z" fill="var(--sw-silhouette, rgba(255, 224, 212, 0.16))" />
          </g>
          <g className="sw-layer sw-mid">
            <path
              d="M54 8c22 10 46 11 68 3 14-5 26-2 38 4"
              fill="none"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.48"
              strokeWidth="1"
            />
            <circle className="sw-bulb sw-bulb--1" cx="68" cy="13" r="2.2" fill="var(--sw-warm, #ffe2a8)" />
            <circle className="sw-bulb sw-bulb--2" cx="87" cy="15.5" r="2.3" fill="var(--sw-accent, #ffc0de)" />
            <circle className="sw-bulb sw-bulb--3" cx="107" cy="14" r="2.4" fill="var(--sw-warm, #ffe2a8)" />
            <circle className="sw-bulb sw-bulb--4" cx="127" cy="10" r="2.2" fill="var(--sw-secondary, #c9b5e0)" />
            <circle className="sw-bulb sw-bulb--5" cx="145" cy="11.5" r="2.1" fill="var(--sw-warm, #ffe2a8)" />
          </g>
          <g className="sw-layer sw-hero sw-people">
            <circle cx="91" cy="27" r="3.4" fill="var(--sw-cream, #fff4de)" />
            <path d="M84 44c0-5 3.1-8 7-8s7 3 7 8" fill="var(--sw-cream, #fff4de)" fillOpacity="0.88" />
            <circle cx="110" cy="25" r="3.8" fill="var(--sw-accent, #ffc0de)" />
            <path d="M102 44c0-5.8 3.6-9.5 8-9.5s8 3.7 8 9.5" fill="var(--sw-accent, #ffc0de)" />
            <circle cx="129" cy="27.5" r="3.3" fill="var(--sw-secondary, #c9b5e0)" />
            <path d="M122.5 44c0-4.8 2.9-7.8 6.5-7.8s6.5 3 6.5 7.8" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.9" />
            {isModeration && (
              <g className="sw-mod-seal">
                <circle cx="144" cy="29" r="7.5" fill="var(--sw-deep, #25111e)" stroke="var(--sw-secondary, #c9b5e0)" strokeWidth="1.2" />
                <path d="M141 29.3l2 2 4-4.2" fill="none" stroke="var(--sw-cream, #fff4de)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            )}
          </g>
          {!isModeration && (
            <g className="sw-layer sw-spark">
              <circle className="sw-mote sw-mote--1" cx="78" cy="26" r="1.3" fill="var(--sw-warm, #ffe2a8)" />
              <circle className="sw-mote sw-mote--2" cx="142" cy="23" r="1.4" fill="var(--sw-accent, #ffc0de)" />
            </g>
          )}
        </>
      );
    }

    /* 04. SAVED — Keepsake Ribbon */
    case "saved":
      return (
        <>
          <g className="sw-layer sw-bg">
            <rect
              x="76"
              y="7"
              width="66"
              height="34"
              rx="4"
              fill="var(--sw-panel, rgba(255, 244, 222, 0.14))"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.28"
              strokeWidth="1"
            />
            <path
              d="M84 16h24M84 22h32M84 28h20M84 34h26"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </g>
          <g className="sw-layer sw-mid sw-saved-page">
            <path
              d="M112 7h28a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4h-28z"
              fill="var(--sw-panel-alt, rgba(255, 212, 232, 0.16))"
            />
            <rect
              x="120"
              y="14"
              width="16"
              height="18"
              rx="2"
              transform="rotate(7 128 23)"
              fill="var(--sw-secondary, #c9b5e0)"
              fillOpacity="0.45"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.5"
              strokeWidth="0.9"
            />
          </g>
          <g className="sw-layer sw-hero sw-ribbon">
            <path
              d="M106 3h13v29l-6.5-4.8L106 32z"
              fill="var(--sw-accent, #ffc0de)"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.6"
              strokeWidth="1"
            />
            <path d="M112.5 6v17" stroke="var(--sw-deep, #25111e)" strokeOpacity="0.26" strokeWidth="1" strokeDasharray="2 2" />
          </g>
          <g className="sw-layer sw-spark sw-saved-spark">
            <path
              d="M112.5 29l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z"
              fill="var(--sw-warm, #ffe6b3)"
            />
          </g>
        </>
      );

    /* 05. COMMUNITY (Memories) — Polaroid Drift */
    case "community":
      return (
        <>
          <defs>
            <linearGradient id={`${uid}-leak`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--sw-warm, #ffd0a6)" stopOpacity="0" />
              <stop offset="50%" stopColor="var(--sw-warm, #ffd0a6)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--sw-accent, #ffc0de)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g className="sw-layer sw-bg">
            <polygon className="sw-light-leak" points="48,0 104,0 144,44 88,44" fill={`url(#${uid}-leak)`} />
          </g>
          <g className="sw-layer sw-mid sw-polaroid sw-polaroid--back">
            <g transform="translate(68 9) rotate(-11)">
              <rect width="26" height="31" rx="2.5" fill="var(--sw-cream, #fff4de)" fillOpacity="0.88" />
              <rect x="2.8" y="2.8" width="20.4" height="18" rx="1.2" fill="var(--sw-secondary, #8f72b8)" />
              <circle cx="15" cy="9" r="3" fill="var(--sw-warm, #ffd596)" />
            </g>
          </g>
          <g className="sw-layer sw-mid sw-polaroid sw-polaroid--right">
            <g transform="translate(116 10) rotate(12)">
              <rect width="27" height="32" rx="2.5" fill="var(--sw-cream, #fff4de)" fillOpacity="0.92" />
              <rect x="2.8" y="2.8" width="21.4" height="19" rx="1.2" fill="var(--sw-primary, #7c0e44)" />
              <path d="M4 21l6-6 4 3 5-5 4 8z" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.7" />
            </g>
          </g>
          <g className="sw-layer sw-hero sw-polaroid sw-polaroid--front">
            <g transform="translate(91 7) rotate(-2)">
              <rect width="29" height="34" rx="2.8" fill="#ffffff" stroke="var(--sw-accent, #ffc0de)" strokeWidth="0.9" />
              <rect x="3" y="3" width="23" height="20" rx="1.4" fill="var(--sw-primary, #a83b6b)" />
              <circle cx="14.5" cy="11" r="4" fill="var(--sw-warm, #ffe2a8)" fillOpacity="0.9" />
              <path d="M4 23c4-5 16-5 21 0" fill="var(--sw-deep, #25111e)" fillOpacity="0.45" />
              <rect x="9" y="-2.5" width="11" height="4.5" rx="0.8" fill="var(--sw-warm, #ffe4b8)" fillOpacity="0.78" />
            </g>
          </g>
          <g className="sw-layer sw-spark">
            <circle className="sw-mote sw-mote--1" cx="62" cy="18" r="1.4" fill="var(--sw-cream, #fff4de)" />
            <circle className="sw-mote sw-mote--2" cx="148" cy="18" r="1.5" fill="var(--sw-accent, #ffc0de)" />
          </g>
        </>
      );

    /* 06. ANNOUNCEMENTS — Town Crier (+ Review variant) */
    case "announcements": {
      const isReview = variant === "review";
      return (
        <>
          <g className="sw-layer sw-bg">
            {isReview ? (
              <g className="sw-review-card">
                <rect x="116" y="8" width="28" height="28" rx="4" fill="var(--sw-panel, rgba(255, 244, 222, 0.16))" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.38" strokeWidth="1" />
                <path d="M122 16h16M122 22h11" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
              </g>
            ) : (
              <g className="sw-bunting">
                <path d="M62 8c28 8 62 7 96-1" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.42" strokeWidth="1" />
                <polygon className="sw-flag sw-flag--1" points="74,10 83,11 77,19" fill="var(--sw-accent, #ffc0de)" />
                <polygon className="sw-flag sw-flag--2" points="95,12 104,12 99,20" fill="var(--sw-warm, #ffd596)" />
                <polygon className="sw-flag sw-flag--3" points="118,10 127,9 123,18" fill="var(--sw-secondary, #c9b5e0)" />
              </g>
            )}
          </g>
          <g className="sw-layer sw-mid">
            <path className="sw-wave sw-wave--1" d="M121 18c4 4 4 10 0 14" fill="none" stroke="var(--sw-warm, #ffd596)" strokeWidth="1.6" strokeLinecap="round" />
            <path className="sw-wave sw-wave--2" d="M128 14c6 6 6 16 0 22" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeWidth="1.4" strokeLinecap="round" />
            <path className="sw-wave sw-wave--3" d="M135 11c7.5 8.5 7.5 19.5 0 28" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <g className="sw-layer sw-hero sw-megaphone">
            <path
              d="M82 22h11l20-9v21l-20-8H82a3 3 0 0 1-3-3v-1a3 3 0 0 1 3-0z"
              fill="var(--sw-accent, #ffc0de)"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.65"
              strokeWidth="1.1"
            />
            <path d="M93 26l4 10h-5l-4-9" fill="var(--sw-warm, #ffd596)" />
            <rect x="78" y="21" width="6" height="6" rx="2" fill="var(--sw-secondary, #c9b5e0)" />
          </g>
          {isReview && (
            <g className="sw-layer sw-spark sw-review-check">
              <circle cx="137" cy="31" r="6.5" fill="var(--sw-cream, #fff4de)" />
              <path d="M134 31l2.2 2.2 4-4.2" fill="none" stroke="var(--sw-primary, #7c0e44)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}
        </>
      );
    }

    /* 07. QUESTS — Treasure Trail */
    case "quests":
      return (
        <>
          <defs>
            <radialGradient id={`${uid}-gemglow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--sw-warm, #ffe6a6)" stopOpacity="0.78" />
              <stop offset="100%" stopColor="var(--sw-warm, #ffe6a6)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className="sw-layer sw-bg">
            <circle className="sw-quest-aura" cx="127" cy="19" r="19" fill={`url(#${uid}-gemglow)`} />
            <path
              className="sw-quest-trail"
              d="M54 37c18 2 22-14 36-11s18 11 33-4"
              fill="none"
              stroke="var(--sw-warm, #ffd596)"
              strokeWidth="1.7"
              strokeDasharray="3.5 3.5"
              strokeLinecap="round"
            />
          </g>
          <g className="sw-layer sw-mid">
            <path d="M56 34l5 5M61 34l-5 5" stroke="var(--sw-accent, #ffc0de)" strokeWidth="1.5" strokeLinecap="round" />
          </g>
          <g className="sw-layer sw-hero sw-gem">
            <polygon points="127,8 138,16 134,29 120,29 116,16" fill="var(--sw-warm, #ffd596)" stroke="var(--sw-cream, #fff4de)" strokeWidth="1.1" />
            <polygon points="127,8 138,16 127,19 116,16" fill="var(--sw-cream, #fff4de)" fillOpacity="0.65" />
            <polygon points="127,19 138,16 134,29" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.65" />
          </g>
          <g className="sw-layer sw-spark">
            <path className="sw-star sw-star--1" d="M104 9l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="var(--sw-cream, #fff4de)" />
            <path className="sw-star sw-star--2" d="M146 25l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="var(--sw-accent, #ffc0de)" />
            <circle className="sw-star sw-star--3" cx="144" cy="10" r="1.4" fill="var(--sw-warm, #ffe6a6)" />
          </g>
        </>
      );

    /* 08. PROFILE — Identity Orbit */
    case "profile":
      return (
        <>
          <g className="sw-layer sw-bg sw-orbit-rings">
            <ellipse cx="114" cy="23" rx="30" ry="12" transform="rotate(-14 114 23)" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.34" strokeWidth="1.1" strokeDasharray="3 3" />
            <ellipse cx="114" cy="23" rx="22" ry="18" transform="rotate(18 114 23)" fill="none" stroke="var(--sw-secondary, #c9b5e0)" strokeOpacity="0.34" strokeWidth="1" />
          </g>
          <g className="sw-layer sw-hero sw-avatar-bust">
            <circle cx="114" cy="23" r="12.5" fill="var(--sw-panel, rgba(255, 244, 222, 0.16))" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.52" strokeWidth="1.1" />
            <circle cx="114" cy="19.5" r="4" fill="var(--sw-cream, #fff4de)" />
            <path d="M106 31.5c1.5-4 4.2-6 8-6s6.5 2 8 6" fill="var(--sw-accent, #ffc0de)" />
          </g>
          <g className="sw-layer sw-spark sw-orbit-tokens">
            <circle className="sw-orbit-dot sw-orbit-dot--1" cx="85" cy="27" r="3.4" fill="var(--sw-warm, #ffd596)" />
            <circle className="sw-orbit-dot sw-orbit-dot--2" cx="139" cy="13" r="3.1" fill="var(--sw-accent, #ffc0de)" />
            <circle className="sw-orbit-dot sw-orbit-dot--3" cx="141" cy="32" r="2.6" fill="var(--sw-secondary, #c9b5e0)" />
          </g>
        </>
      );

    /* 09. ADD — Spark Maker */
    case "add":
      return (
        <>
          <g className="sw-layer sw-bg">
            <circle className="sw-ripple sw-ripple--1" cx="116" cy="22" r="11" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.55" strokeWidth="1.2" />
            <circle className="sw-ripple sw-ripple--2" cx="116" cy="22" r="18" fill="none" stroke="var(--sw-warm, #ffd596)" strokeOpacity="0.38" strokeWidth="1" strokeDasharray="3 3" />
          </g>
          <g className="sw-layer sw-hero sw-plus-emblem">
            <circle cx="116" cy="22" r="8.5" fill="var(--sw-panel, rgba(255, 244, 222, 0.16))" />
            <path d="M116 15.5v13M109.5 22h13" stroke="var(--sw-cream, #fff4de)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <g className="sw-layer sw-spark">
            <circle className="sw-burst sw-burst--1" cx="95" cy="12" r="1.8" fill="var(--sw-warm, #ffd596)" />
            <circle className="sw-burst sw-burst--2" cx="137" cy="11" r="1.6" fill="var(--sw-accent, #ffc0de)" />
            <circle className="sw-burst sw-burst--3" cx="94" cy="33" r="1.5" fill="var(--sw-secondary, #c9b5e0)" />
            <circle className="sw-burst sw-burst--4" cx="138" cy="33" r="1.8" fill="var(--sw-cream, #fff4de)" />
            <rect className="sw-burst sw-burst--5" x="145" y="20" width="3" height="3" rx="0.6" transform="rotate(45 146.5 21.5)" fill="var(--sw-warm, #ffd596)" />
          </g>
        </>
      );

    /* 10. ORGANIZATION — Venue Row (+ Catalog / Moderation variants) */
    case "organization": {
      const showPin = variant === "catalog" || variant === "moderation";
      return (
        <>
          <g className="sw-layer sw-bg">
            <rect x="76" y="13" width="66" height="31" rx="3" fill="var(--sw-panel, rgba(255, 244, 222, 0.14))" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.34" strokeWidth="1" />
          </g>
          <g className="sw-layer sw-mid">
            <rect className="sw-store-win sw-store-win--1" x="83" y="27" width="11" height="10" rx="1.5" fill="var(--sw-warm, #ffd596)" />
            <rect className="sw-store-win sw-store-win--2" x="103" y="26" width="12" height="18" rx="1.8" fill="var(--sw-accent, #ffc0de)" />
            <rect className="sw-store-win sw-store-win--3" x="124" y="27" width="11" height="10" rx="1.5" fill="var(--sw-warm, #ffd596)" />
          </g>
          <g className="sw-layer sw-hero sw-awning">
            <path d="M72 13h74l4 8H68z" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.88" />
            <path d="M84 13l-2 8M96 13l-1 8M109 13v8M122 13l1 8M134 13l2 8" stroke="var(--sw-deep, #25111e)" strokeOpacity="0.34" strokeWidth="1.2" />
            <g className="sw-hang-sign">
              <line x1="65" y1="14" x2="65" y2="21" stroke="var(--sw-cream, #fff4de)" strokeWidth="1" />
              <rect x="57" y="21" width="16" height="9" rx="2" fill="var(--sw-cream, #fff4de)" />
              <line x1="60.5" y1="25.5" x2="69.5" y2="25.5" stroke="var(--sw-primary, #7c0e44)" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
          {showPin && (
            <g className="sw-layer sw-spark sw-mod-seal">
              <circle cx="144" cy="11" r="6" fill="var(--sw-cream, #fff4de)" />
              <path d="M141.5 11.2l1.8 1.8 3.5-3.6" fill="none" stroke="var(--sw-primary, #7c0e44)" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          )}
        </>
      );
    }

    /* 11. DASHBOARD — Tile Assembly */
    case "dashboard":
      return (
        <>
          <g className="sw-layer sw-bg">
            <rect x="74" y="6" width="70" height="33" rx="6" fill="var(--sw-panel, rgba(255, 244, 222, 0.1))" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.22" strokeWidth="0.9" />
          </g>
          <g className="sw-layer sw-hero">
            <rect className="sw-tile sw-tile--1" x="79" y="10" width="26" height="12" rx="3" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.82" />
            <rect className="sw-tile sw-tile--2" x="109" y="10" width="30" height="12" rx="3" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.72" />
            <rect className="sw-tile sw-tile--3" x="79" y="25" width="36" height="10" rx="3" fill="var(--sw-cream, #fff4de)" fillOpacity="0.72" />
            <rect className="sw-tile sw-tile--4" x="119" y="25" width="20" height="10" rx="3" fill="var(--sw-warm, #ffd596)" fillOpacity="0.85" />
          </g>
          <g className="sw-layer sw-fg">
            <rect className="sw-tile-bar sw-tile-bar--1" x="114" y="16" width="3" height="4" rx="0.8" fill="var(--sw-deep, #25111e)" fillOpacity="0.55" />
            <rect className="sw-tile-bar sw-tile-bar--2" x="120" y="13" width="3" height="7" rx="0.8" fill="var(--sw-deep, #25111e)" fillOpacity="0.55" />
            <rect className="sw-tile-bar sw-tile-bar--3" x="126" y="14.5" width="3" height="5.5" rx="0.8" fill="var(--sw-deep, #25111e)" fillOpacity="0.55" />
          </g>
        </>
      );

    /* 12. USERS — Card Fan (+ Sanctions shield variant) */
    case "users": {
      const isSanctions = variant === "sanctions";
      return (
        <>
          <g className="sw-layer sw-mid sw-user-card sw-user-card--left">
            <rect x="78" y="10" width="24" height="29" rx="4" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.72" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.45" strokeWidth="0.9" />
            <circle cx="90" cy="19" r="3.5" fill="var(--sw-deep, #25111e)" fillOpacity="0.4" />
          </g>
          <g className="sw-layer sw-mid sw-user-card sw-user-card--right">
            <rect x="116" y="10" width="24" height="29" rx="4" fill="var(--sw-warm, #f2d5bd)" fillOpacity="0.82" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.5" strokeWidth="0.9" />
            <circle cx="128" cy="19" r="3.5" fill="var(--sw-deep, #25111e)" fillOpacity="0.4" />
          </g>
          <g className="sw-layer sw-hero sw-user-card sw-user-card--front">
            <rect x="96" y="7" width="27" height="31" rx="4.5" fill="var(--sw-cream, #fff4de)" stroke="var(--sw-accent, #ffc0de)" strokeWidth="1" />
            <circle cx="109.5" cy="16.5" r="4" fill="var(--sw-primary, #7c0e44)" fillOpacity="0.85" />
            <path d="M102.5 29c1.2-3.5 3.6-5 7-5s5.8 1.5 7 5" fill="var(--sw-primary, #7c0e44)" fillOpacity="0.75" />
            <line x1="103" y1="33" x2="116" y2="33" stroke="var(--sw-primary, #7c0e44)" strokeOpacity="0.35" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <g className="sw-layer sw-spark sw-user-badge">
            {isSanctions ? (
              <>
                <path d="M135 16l6 2.5v5c0 4.2-2.6 7.5-6 9-3.4-1.5-6-4.8-6-9v-5z" fill="var(--sw-secondary, #c9b5e0)" stroke="var(--sw-cream, #fff4de)" strokeWidth="1" />
                <path d="M133 23.5h4" stroke="var(--sw-deep, #25111e)" strokeWidth="1.6" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="123" cy="11" r="5" fill="var(--sw-accent, #ffc0de)" stroke="var(--sw-cream, #fff4de)" strokeWidth="1" />
                <path d="M120.8 11.1l1.5 1.5 3-3" fill="none" stroke="var(--sw-deep, #25111e)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
          </g>
        </>
      );
    }

    /* 13. STAFF — Badge on a Lanyard */
    case "staff":
      return (
        <>
          <g className="sw-layer sw-bg">
            <rect x="64" y="8" width="84" height="30" rx="6" fill="var(--sw-panel, rgba(255, 244, 222, 0.08))" />
          </g>
          <g className="sw-layer sw-hero sw-lanyard-swing">
            <path d="M108 0l7 10M124 0l-7 10" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.65" strokeWidth="2.5" strokeLinecap="round" />
            <rect x="112" y="8" width="8" height="5" rx="1.5" fill="var(--sw-cream, #fff4de)" />
            <rect x="97" y="12" width="38" height="27" rx="4" fill="var(--sw-cream, #fff4de)" fillOpacity="0.94" stroke="var(--sw-accent, #ffc0de)" strokeWidth="1" />
            <circle cx="107" cy="23" r="4" fill="var(--sw-primary, #7c0e44)" />
            <path d="M101.5 33c1-2.8 3-4.2 5.5-4.2s4.5 1.4 5.5 4.2" fill="var(--sw-primary, #7c0e44)" fillOpacity="0.82" />
            <path d="M117 20h12M117 25h10M117 30h7" stroke="var(--sw-primary, #7c0e44)" strokeOpacity="0.45" strokeWidth="1.5" strokeLinecap="round" />
            <polygon className="sw-badge-glint" points="97,12 108,12 100,39 97,39" fill="#ffffff" fillOpacity="0.35" />
          </g>
        </>
      );

    /* 14. REPORTS — Signal Flag */
    case "reports":
      return (
        <>
          <g className="sw-layer sw-bg">
            <path d="M58 34h86M70 25h68" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="3 4" />
          </g>
          <g className="sw-layer sw-mid">
            <circle className="sw-signal-ring sw-signal-ring--1" cx="127" cy="17" r="9" fill="none" stroke="var(--sw-warm, #ffd596)" strokeOpacity="0.45" strokeWidth="1.1" />
            <circle className="sw-signal-ring sw-signal-ring--2" cx="127" cy="17" r="15" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.3" strokeWidth="1" />
          </g>
          <g className="sw-layer sw-hero">
            <line x1="94" y1="8" x2="94" y2="40" stroke="var(--sw-cream, #fff4de)" strokeWidth="2" strokeLinecap="round" />
            <path
              className="sw-report-flag"
              d="M95 10h34l-6 7.5 6 7.5H95z"
              fill="var(--sw-warm, #f2b880)"
              stroke="var(--sw-cream, #fff4de)"
              strokeOpacity="0.6"
              strokeWidth="1"
            />
            <circle cx="94" cy="8" r="2" fill="var(--sw-cream, #fff4de)" />
          </g>
        </>
      );

    /* 15. STATISTICS — Rising Skyline */
    case "statistics":
      return (
        <>
          <g className="sw-layer sw-bg">
            <line x1="62" y1="38" x2="148" y2="38" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.28" strokeWidth="1" />
          </g>
          <g className="sw-layer sw-mid">
            <rect className="sw-skybar sw-skybar--1" x="72" y="25" width="9" height="13" rx="1.8" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.58" />
            <rect className="sw-skybar sw-skybar--2" x="86" y="19" width="9" height="19" rx="1.8" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.68" />
            <rect className="sw-skybar sw-skybar--3" x="100" y="22" width="9" height="16" rx="1.8" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.65" />
            <rect className="sw-skybar sw-skybar--4" x="114" y="13" width="9" height="25" rx="1.8" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.82" />
            <rect className="sw-skybar sw-skybar--5" x="128" y="8" width="10" height="30" rx="2" fill="var(--sw-cream, #fff4de)" fillOpacity="0.85" />
          </g>
          <g className="sw-layer sw-hero">
            <path
              className="sw-trend-line"
              d="M72 24l18-7 15 4 15-10 14-4"
              fill="none"
              stroke="var(--sw-warm, #ffd596)"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle className="sw-trend-beacon" cx="134" cy="7" r="3" fill="var(--sw-warm, #ffe6a6)" />
          </g>
        </>
      );

    /* 16. CARPOOL — Night Road */
    case "carpool":
      return (
        <>
          <defs>
            <linearGradient id={`${uid}-headlights`} x1="0" y1="0.5" x2="1" y2="0.5">
              <stop offset="0%" stopColor="var(--sw-warm, #ffe09a)" stopOpacity="0.72" />
              <stop offset="100%" stopColor="var(--sw-warm, #ffe09a)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g className="sw-layer sw-bg">
            <path d="M58 10a5.5 5.5 0 1 0 6.5 6.5 4.2 4.2 0 0 1-6.5-6.5z" fill="var(--sw-cream, #fff4de)" fillOpacity="0.75" />
            <circle cx="88" cy="10" r="1" fill="var(--sw-cream, #fff4de)" fillOpacity="0.6" />
            <circle cx="118" cy="8" r="1.1" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.65" />
            <path d="M48 39c28-11 66-12 112-6v11H48z" fill="var(--sw-deep, #160a14)" fillOpacity="0.65" />
            <path className="sw-road-dashes" d="M62 39c24-7 54-7 86-3" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="5 5" />
          </g>
          <g className="sw-layer sw-mid">
            <polygon className="sw-headlight" points="109,28 148,21 148,36 109,32" fill={`url(#${uid}-headlights)`} />
            <g className="sw-dest-pin">
              <path d="M138 14a4.5 4.5 0 0 1 9 0c0 3.5-4.5 8.5-4.5 8.5S138 17.5 138 14z" fill="var(--sw-accent, #ffc0de)" />
              <circle cx="142.5" cy="14" r="1.6" fill="var(--sw-deep, #25111e)" />
            </g>
          </g>
          <g className="sw-layer sw-hero sw-car">
            <path d="M77 29l4.5-6.5a2.5 2.5 0 0 1 2.1-1.1h13a2.5 2.5 0 0 1 2.1 1.1L103 29z" fill="var(--sw-secondary, #c9b5e0)" />
            <rect x="74" y="28.5" width="35" height="7" rx="2.5" fill="var(--sw-cream, #fff4de)" />
            <circle cx="81.5" cy="35.5" r="2.7" fill="var(--sw-deep, #25111e)" stroke="var(--sw-cream, #fff4de)" strokeWidth="1.1" />
            <circle cx="101.5" cy="35.5" r="2.7" fill="var(--sw-deep, #25111e)" stroke="var(--sw-cream, #fff4de)" strokeWidth="1.1" />
            <circle cx="107" cy="31" r="1.3" fill="var(--sw-warm, #ffe09a)" />
          </g>
        </>
      );

    /* 17. INTEREST GARDEN — Admin Interest Management Override */
    case "interest-garden":
      return (
        <>
          <g className="sw-layer sw-bg">
            <ellipse cx="114" cy="40" rx="34" ry="6" fill="var(--sw-panel, rgba(255, 244, 222, 0.14))" />
          </g>
          <g className="sw-layer sw-mid">
            <path className="sw-garden-stem" d="M112 41c0-10 2-18 5-27" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.72" strokeWidth="1.6" strokeLinecap="round" />
            <path className="sw-garden-leaf sw-garden-leaf--l" d="M112 31c-9-1-14-6-13-11 6 0 11 4 13 11z" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.82" />
            <path className="sw-garden-leaf sw-garden-leaf--r" d="M114 27c8-2 13-7 11-12-6 1-10 5-11 12z" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.82" />
          </g>
          <g className="sw-layer sw-hero sw-garden-bloom">
            <circle cx="117" cy="13" r="4" fill="var(--sw-warm, #ffd596)" />
            <circle cx="112" cy="12" r="3" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.88" />
            <circle cx="122" cy="12" r="3" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.88" />
            <circle cx="117" cy="8.5" r="2.8" fill="var(--sw-cream, #fff4de)" fillOpacity="0.9" />
            <rect className="sw-garden-chip sw-garden-chip--1" x="80" y="13" width="14" height="7" rx="3.5" fill="var(--sw-cream, #fff4de)" fillOpacity="0.78" />
            <rect className="sw-garden-chip sw-garden-chip--2" x="131" y="21" width="15" height="7" rx="3.5" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.82" />
          </g>
          <g className="sw-layer sw-spark">
            <circle className="sw-mote sw-mote--1" cx="98" cy="10" r="1.3" fill="var(--sw-warm, #ffe6a6)" />
            <circle className="sw-mote sw-mote--2" cx="137" cy="12" r="1.3" fill="var(--sw-cream, #fff4de)" />
          </g>
        </>
      );
  }
}

function renderCompactMotif(
  world: SidebarWorldId,
  variant: SidebarWorldVariant,
) {
  switch (world) {
    case "home":
      return (
        <>
          <path d="M12 37V19a10 10 0 0 1 20 0v18" fill="var(--sw-warm, #ffd596)" fillOpacity="0.18" stroke="var(--sw-warm, #ffd596)" strokeOpacity="0.55" strokeWidth="1.1" />
          <circle cx="33" cy="12" r="1.3" fill="var(--sw-cream, #fff4de)" />
        </>
      );
    case "discover":
      return (
        <>
          <circle cx="22" cy="22" r="15.5" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="34" cy="11" r="2" fill="var(--sw-warm, #ffd596)" />
        </>
      );
    case "outings":
      return (
        <>
          <circle cx="22" cy="22" r="16" fill="var(--sw-warm, #ffc9a8)" fillOpacity="0.14" />
          <circle cx="11" cy="11" r="1.6" fill="var(--sw-warm, #ffe2a8)" />
          <circle cx="33" cy="11" r="1.6" fill="var(--sw-accent, #ffc0de)" />
          {variant === "moderation" && <circle cx="34" cy="33" r="2.2" fill="var(--sw-secondary, #c9b5e0)" />}
        </>
      );
    case "saved":
      return (
        <>
          <rect x="9" y="8" width="26" height="28" rx="6" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.45" strokeWidth="1.1" />
          <path d="M31 6v9l-2.5-2-2.5 2V6" fill="var(--sw-warm, #ffe2a8)" />
        </>
      );
    case "community":
      return (
        <>
          <rect x="7" y="9" width="28" height="26" rx="4" transform="rotate(-7 21 22)" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.18" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.4" strokeWidth="1" />
          <circle cx="33" cy="12" r="1.4" fill="var(--sw-warm, #ffd596)" />
        </>
      );
    case "announcements":
      return (
        <>
          <path d="M33 14c3.5 4.5 3.5 11.5 0 16M37 11c5 6.5 5 15.5 0 22" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
          {variant === "review" && <circle cx="34" cy="34" r="2.5" fill="var(--sw-cream, #fff4de)" />}
        </>
      );
    case "quests":
      return (
        <>
          <circle cx="22" cy="22" r="15" fill="none" stroke="var(--sw-warm, #ffd596)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2.5 3" />
          <path d="M34 8l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="var(--sw-warm, #ffe6a6)" />
        </>
      );
    case "profile":
      return (
        <>
          <ellipse cx="22" cy="22" rx="16" ry="11" transform="rotate(-18 22 22)" fill="none" stroke="var(--sw-secondary, #c9b5e0)" strokeOpacity="0.5" strokeWidth="1.1" />
          <circle cx="35" cy="16" r="2" fill="var(--sw-accent, #ffc0de)" />
        </>
      );
    case "add":
      return (
        <>
          <circle cx="22" cy="22" r="15" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.55" strokeWidth="1.1" />
          <circle cx="10" cy="12" r="1.4" fill="var(--sw-warm, #ffd596)" />
          <circle cx="34" cy="32" r="1.4" fill="var(--sw-secondary, #c9b5e0)" />
        </>
      );
    case "organization":
      return (
        <>
          <path d="M9 12h26l2 5H7z" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.34" />
          <rect x="9" y="12" width="26" height="23" rx="4" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.35" strokeWidth="1" />
        </>
      );
    case "dashboard":
      return (
        <>
          <rect x="7" y="7" width="12" height="12" rx="3" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.22" />
          <rect x="25" y="25" width="12" height="12" rx="3" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.22" />
        </>
      );
    case "users":
      return (
        <>
          <rect x="10" y="9" width="24" height="26" rx="5" transform="rotate(-8 22 22)" fill="none" stroke="var(--sw-secondary, #c9b5e0)" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="34" cy="12" r="2.2" fill={variant === "sanctions" ? "var(--sw-secondary, #c9b5e0)" : "var(--sw-accent, #ffc0de)"} />
        </>
      );
    case "staff":
      return (
        <>
          <path d="M18 4l4 5 4-5" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.6" strokeWidth="1.4" />
          <rect x="8" y="9" width="28" height="26" rx="5" fill="none" stroke="var(--sw-cream, #fff4de)" strokeOpacity="0.38" strokeWidth="1" />
        </>
      );
    case "reports":
      return (
        <>
          <circle cx="29" cy="15" r="8" fill="none" stroke="var(--sw-warm, #ffd596)" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="29" cy="15" r="4" fill="none" stroke="var(--sw-accent, #ffc0de)" strokeOpacity="0.55" strokeWidth="1" />
        </>
      );
    case "statistics":
      return (
        <>
          <rect x="9" y="29" width="4" height="7" rx="1" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.42" />
          <rect x="31" y="13" width="4" height="23" rx="1" fill="var(--sw-warm, #ffd596)" fillOpacity="0.45" />
        </>
      );
    case "carpool":
      return (
        <>
          <path d="M9 34c8-3 18-3 26 0" fill="none" stroke="var(--sw-warm, #ffe09a)" strokeOpacity="0.55" strokeWidth="1.3" strokeDasharray="3 3" />
          <circle cx="34" cy="12" r="2.2" fill="var(--sw-warm, #ffe09a)" fillOpacity="0.7" />
        </>
      );
    case "interest-garden":
      return (
        <>
          <path d="M12 31c-2-5 1-10 6-10 0 5-2 9-6 10z" fill="var(--sw-secondary, #c9b5e0)" fillOpacity="0.38" />
          <path d="M32 13c2 5-1 10-6 10 0-5 2-9 6-10z" fill="var(--sw-accent, #ffc0de)" fillOpacity="0.38" />
        </>
      );
  }
}

export function SidebarWorldScene({
  world,
  variant = "default",
}: SidebarWorldSceneProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <span className="sidebar-world" aria-hidden="true">
      <span className="sidebar-world__atmosphere" />
      <svg
        className="sidebar-world__scene"
        viewBox="0 0 160 44"
        preserveAspectRatio="xMaxYMid slice"
        focusable="false"
      >
        {renderExpandedArtwork(world, variant, uid)}
      </svg>
      <svg
        className="sidebar-world__compact"
        viewBox="0 0 44 44"
        focusable="false"
      >
        {renderCompactMotif(world, variant)}
      </svg>
    </span>
  );
}

export default SidebarWorldScene;

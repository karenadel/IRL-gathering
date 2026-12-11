import { useState } from "react";

import type { UserRole } from "../../auth/types/auth.types";
import { ROLE_PRESENTATION } from "../config/profilePresentation";
import {
  PREVIEW_PROFILE_RECORDS,
  PREVIEW_ROLE_ORDER,
  type PreviewProfileRecord,
} from "../data/previewProfiles";
import type {
  OwnProfileUpdate,
  ProfileSaveResult,
} from "../types/profile.types";
import ProfileScreen from "../components/ProfileScreen";

const PREVIEW_NOTICE = "Preview only. Nothing was saved.";

function initialPreviewRole(): UserRole {
  const requested = new URLSearchParams(window.location.search).get("role");

  return (
    PREVIEW_ROLE_ORDER.find((role) => role === requested) ?? "student"
  );
}

function ProfilePreviewPage() {
  const [role, setRole] = useState<UserRole>(initialPreviewRole);
  const [records, setRecords] = useState<
    Record<UserRole, PreviewProfileRecord>
  >(PREVIEW_PROFILE_RECORDS);
  const [notice, setNotice] = useState<string | null>(null);

  const record = records[role];

  async function handleSave(
    update: OwnProfileUpdate
  ): Promise<ProfileSaveResult> {
    setRecords((previous) => {
      const current = previous[role];
      const nextProfile = {
        ...current.profile,
        fullName: update.fullName,
        gender: update.gender,
        contact: update.contact,
        academicYear:
          role === "student"
            ? update.academicYear ?? current.profile.academicYear
            : current.profile.academicYear,
      };

      return {
        ...previous,
        [role]: { ...current, profile: nextProfile },
      };
    });

    setNotice(PREVIEW_NOTICE);

    return { ok: true };
  }

  function switchRole(nextRole: UserRole) {
    setRole(nextRole);
    setNotice(null);
  }

  return (
    <ProfileScreen
      profile={record.profile}
      account={record.account}
      extras={{
        interests: record.interests,
        organization: record.organization,
      }}
      preview
      notice={notice}
      onDismissNotice={() => setNotice(null)}
      onSave={handleSave}
      banner={
        <div className="profile-preview-banner" role="status">
          <span className="profile-preview-banner__pulse" aria-hidden="true" />
          <p>Preview only. Nothing was saved.</p>
          <span className="profile-preview-banner__tag">DEV</span>
        </div>
      }
      toolbar={
        <div
          className="profile-role-switch"
          role="group"
          aria-label="Preview a profile role"
        >
          {PREVIEW_ROLE_ORDER.map((previewRole) => (
            <button
              key={previewRole}
              type="button"
              className={[
                "profile-role-switch__button",
                previewRole === role
                  ? "profile-role-switch__button--active"
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-pressed={previewRole === role}
              onClick={() => switchRole(previewRole)}
            >
              {ROLE_PRESENTATION[previewRole].label}
            </button>
          ))}
        </div>
      }
    />
  );
}

export default ProfilePreviewPage;

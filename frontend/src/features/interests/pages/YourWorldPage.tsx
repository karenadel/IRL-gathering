import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

import Toast from "../../../shared/components/Toast";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  getInterests,
  getMyInterestIds,
  saveMyInterests,
} from "../../interests/api/interests.api";
import InterestsShelfExperience from "../../interests/components/InterestsShelfExperience";
import type { Interest } from "../../interests/types/interests.types";
import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

function YourWorldPage() {
  const [interests, setInterests] = useState<Interest[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [hasLoadedSelection, setHasLoadedSelection] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        if (hasLoadedSelection) {
          const catalog = await getInterests();
          if (!cancelled) {
            setInterests(catalog);
          }
        } else {
          const [catalog, mine] = await Promise.all([
            getInterests(),
            getMyInterestIds(),
          ]);
          if (!cancelled) {
            setInterests(catalog);
            setSelectedIds(mine);
            setSavedIds(mine);
            setHasLoadedSelection(true);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(getApiError(err).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [attempt, hasLoadedSelection]);

  const handleToggle = (id: number) => {
    setSaveError(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSave = async () => {
    if (busy) return;
    if (selectedIds.length === 0) {
      setSaveError("Select at least one interest before saving your world.");
      return;
    }

    setBusy(true);
    setSaveError(null);

    try {
      const result = await saveMyInterests(selectedIds);
      setSelectedIds(result.interestIds);
      setSavedIds(result.interestIds);
      setToast({
        label: "Saved",
        message: "Your World interests have been updated.",
      });
    } catch (err) {
      setSaveError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const hasUnsavedChanges =
    selectedIds.length !== savedIds.length ||
    selectedIds.some((id) => !savedIds.includes(id));

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div style={{ maxWidth: 960, margin: "0 auto 14px" }}>
          <Link
            to="/profile"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13.5,
              fontWeight: 600,
              color: "var(--text-accent, #783b59)",
            }}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to Profile</span>
          </Link>
        </div>

        <InterestsShelfExperience
          interests={interests}
          selectedIds={selectedIds}
          isLoading={isLoading}
          loadError={loadError}
          busy={busy}
          title="What's your world made of?"
          subtitle="Keep your shelf current. We use these tokens to match outings and people around Cairo University."
          journeyLabel="YOUR WORLD · INTERESTS SHELF"
          onToggle={handleToggle}
          onRetry={() => setAttempt((count) => count + 1)}
          onCatalogChange={setInterests}
          onRemovedFromSelection={(id) => {
            setSelectedIds((prev) => prev.filter((item) => item !== id));
            setSavedIds((prev) => prev.filter((item) => item !== id));
          }}
          footer={
            <div className="ks-world-footer">
              <div>
                <strong style={{ fontSize: 14, color: "var(--ks-plum)" }}>
                  {selectedIds.length}{" "}
                  {selectedIds.length === 1 ? "interest" : "interests"} on your shelf
                </strong>
                {saveError ? (
                  <p
                    role="alert"
                    style={{ margin: "4px 0 0", fontSize: 13, color: "var(--color-danger, #8f2148)" }}
                  >
                    {saveError}
                  </p>
                ) : (
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: 12.5,
                      color: "var(--ks-muted)",
                    }}
                  >
                    {hasUnsavedChanges
                      ? "Unsaved changes ready to save."
                      : "All changes synced with your profile."}
                  </p>
                )}
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                {hasUnsavedChanges && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--secondary"
                    onClick={() => {
                      setSaveError(null);
                      setSelectedIds(savedIds);
                    }}
                    disabled={busy}
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  className="ks-btn ks-btn--primary"
                  onClick={handleSave}
                  disabled={busy || !hasUnsavedChanges}
                >
                  {busy ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          }
        />
      </main>

      {toast && (
        <Toast
          label={toast.label}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}

export default YourWorldPage;

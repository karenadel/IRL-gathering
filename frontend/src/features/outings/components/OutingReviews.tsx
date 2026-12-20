import { useEffect, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Star } from "lucide-react";
import api from "../../../api/client";
import { getApiError } from "../../../shared/utils/getErrorMessage";

type Review = { id: string; rating: number; author: { id: string | null; fullName: string } };
type ReviewsResponse = { reviews: Review[]; canReview: boolean };

export default function OutingReviews({ outingId, isHost, outingStatus, onCreated }: {
  outingId: string;
  isHost: boolean;
  outingStatus: string;
  onCreated: () => void;
}) {
  const { hash } = useLocation();
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get<ReviewsResponse>(`/outings/${outingId}/reviews`)
      .then(({ data }) => { if (active) setData(data); })
      .catch((cause) => { if (active) setError(getApiError(cause).message); });
    return () => { active = false; };
  }, [outingId]);

  useEffect(() => {
    if (hash !== "#reviews" || !data) return;
    document.getElementById("reviews")?.scrollIntoView({ block: "center" });
  }, [hash, data]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!rating || busy || !data?.canReview) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.post<Review>(`/outings/${outingId}/reviews`, { rating });
      setData({ canReview: false, reviews: [created.data, ...data.reviews] });
      onCreated();
    } catch (cause) {
      setError(getApiError(cause).message);
      const response = await api.get<ReviewsResponse>(`/outings/${outingId}/reviews`).catch(() => null);
      if (response) setData(response.data);
    } finally {
      setBusy(false);
    }
  }

  const previewRating = hoveredRating || rating;

  return <section id="reviews" className="outing-details-section outing-reviews" tabIndex={-1}>
    <h2 className="outing-details-section__title">Outing reviews</h2>
    {data?.canReview && <form className="outing-reviews__form" onSubmit={(event) => void submit(event)}>
      <fieldset className="outing-reviews__fieldset" disabled={busy}>
        <legend>Your rating</legend>
        <div className="outing-reviews__rating-row">
          <div className="outing-reviews__stars" onMouseLeave={() => setHoveredRating(0)}>
            {[1, 2, 3, 4, 5].map((star) => <label key={star} className="outing-reviews__star"
              onMouseEnter={() => setHoveredRating(star)}>
              <input type="radio" name="rating" value={star} checked={rating === star}
                onChange={() => setRating(star)} aria-label={`${star} out of 5 stars`} />
              <Star size={30} strokeWidth={1.8} aria-hidden="true"
                className={star <= previewRating ? "outing-reviews__star-icon is-filled" : "outing-reviews__star-icon"} />
            </label>)}
          </div>
          <span className="outing-reviews__rating-label" aria-live="polite">
            {rating ? `${rating} out of 5` : "Choose 1–5 stars"}
          </span>
        </div>
      </fieldset>
      <button className="outing-btn outing-btn--primary" disabled={!rating || busy} type="submit">
        {busy ? "Saving…" : "Submit rating"}
      </button>
    </form>}
    {data && !data.canReview && !isHost && data.reviews.length === 0 &&
      <p className="outing-reviews__empty">{outingStatus === "completed"
        ? "Ratings open for participants marked as attended. Ask the host to record your attendance if it is missing."
        : "Ratings open after the host records attendance. Ask the host to mark you as attended."}</p>}
    {error && <p className="outing-inline-error" role="alert">{error}</p>}
    {data && data.reviews.length > 0 && <div className="outing-reviews__list">
      {data.reviews.map((review) => <div className="outing-reviews__item" key={review.id}>
        <span className="outing-reviews__author">{review.author.fullName}</span>
        <span className="outing-reviews__review-stars" aria-label={`${review.rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} strokeWidth={1.7}
            aria-hidden="true" className={star <= review.rating ? "is-filled" : ""} />)}
        </span>
      </div>)}
    </div>}
  </section>;
}

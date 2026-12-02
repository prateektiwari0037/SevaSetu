import React, { useState } from 'react';
import { Alert, Button, RatingInput, TextArea } from '../ui';
import { reviewApi } from '../../services/customerApi';

export const isDuplicateReviewError = (err) => /already/i.test(err?.message || '') || err?.status === 409;

const CRITERIA_LABELS = {
  CUSTOMER_TO_PROVIDER: [
    { key: 'quality', label: 'Service Quality' },
    { key: 'professionalism', label: 'Professionalism' },
    { key: 'punctuality', label: 'Punctuality' },
  ],
  PROVIDER_TO_CUSTOMER: [
    { key: 'communication', label: 'Communication' },
    { key: 'cooperation', label: 'Cooperation' },
    { key: 'readiness', label: 'Service Readiness' },
  ],
};

/**
 * Two-way rating + optional comment form for a completed booking.
 * Calls onSubmitted(review) on success.
 */
export default function ReviewForm({
  bookingId,
  direction = 'CUSTOMER_TO_PROVIDER',
  onSubmitted,
  onCancel,
}) {
  const [rating, setRating] = useState(0);
  const [criteria, setCriteria] = useState({});
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fields = CRITERIA_LABELS[direction] || CRITERIA_LABELS.CUSTOMER_TO_PROVIDER;
  const headingText = direction === 'PROVIDER_TO_CUSTOMER' ? 'Rate Your Customer' : 'Rate Your Provider';
  const hintText =
    direction === 'PROVIDER_TO_CUSTOMER'
      ? 'Share feedback on communication, cooperation, and site readiness (optional)'
      : 'Share details about the service quality, professionalism, and punctuality (optional)';

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!rating || rating < 1 || rating > 5) found.rating = 'Please select a rating from 1 to 5 stars';
    if (comment.trim().length > 0 && comment.trim().length < 10) found.comment = 'Review must be at least 10 characters';
    if (comment.length > 1000) found.comment = 'Review must be 1000 characters or fewer';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    setServerError(null);
    try {
      const hasCriteria = Object.keys(criteria).length > 0;
      const review = await reviewApi.submit({
        bookingId,
        rating,
        comment: comment.trim(),
        ...(hasCriteria ? { criteriaRatings: { ...criteria, overall: rating } } : {}),
      });
      onSubmitted?.(review || { bookingId, rating, comment: comment.trim(), reviewDirection: direction });
    } catch (err) {
      setServerError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4" aria-label={headingText}>
      {serverError && (
        <Alert tone={isDuplicateReviewError(serverError) ? 'warning' : 'error'} title={isDuplicateReviewError(serverError) ? 'Already reviewed' : 'Review not submitted'}>
          {serverError.message}
        </Alert>
      )}

      <RatingInput
        label={`${headingText} (Overall Experience)`}
        value={rating}
        onChange={(v) => {
          setRating(v);
          setErrors((x) => ({ ...x, rating: undefined }));
        }}
        error={errors.rating}
        name={`rating-${direction}-${bookingId}`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
        {fields.map(({ key, label }) => (
          <div key={key}>
            <span className="block text-xs font-semibold text-slate-600 mb-1">{label}</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setCriteria((c) => ({ ...c, [key]: star }))}
                  aria-label={`${label} ${star} stars`}
                  className={`px-1.5 py-0.5 rounded text-xs font-bold border transition ${
                    (criteria[key] || 0) >= star
                      ? 'bg-amber-100 border-amber-300 text-amber-700'
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <TextArea
        label="Your review"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        error={errors.comment}
        hint={hintText}
        maxLength={1000}
        rows={3}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          Submit review
        </Button>
      </div>
    </form>
  );
}

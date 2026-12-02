import React from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Clock } from 'lucide-react';

const STATUS_SUBTEXT = {
  PENDING: 'Pending Verification',
  PENDING_REVIEW: 'Pending Verification',
  PENDING_VERIFICATION: 'Pending Verification',
  REJECTED: 'Verification Rejected',
  NOT_SUBMITTED: 'Documents Not Submitted',
  DRAFT: 'Verification Required',
  SUSPENDED: 'Account Suspended',
};

/**
 * Authoritative Provider Verification Badge derived strictly from database verificationStatus.
 * - APPROVED => Green badge ("Verified Provider")
 * - Otherwise => Red badge ("Not Verified") + optional contextual subtext
 */
export default function VerificationBadge({
  status,
  verificationStatus,
  showSubtext = false,
  size = 'sm',
  className = '',
}) {
  const effectiveStatus = String(verificationStatus || status || 'NOT_SUBMITTED').toUpperCase();
  const isApproved = effectiveStatus === 'APPROVED';

  if (isApproved) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-bold bg-emerald-50 text-emerald-700 border-emerald-200 ${
          size === 'lg' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-xs'
        } ${className}`}
      >
        <CheckCircle2 className={`${size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3'} text-emerald-600 shrink-0`} aria-hidden="true" />
        <span>Verified Provider</span>
      </span>
    );
  }

  const subtext = STATUS_SUBTEXT[effectiveStatus] || 'Pending Verification';

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span
        className={`inline-flex items-center gap-1 rounded-full border font-bold bg-red-50 text-red-700 border-red-200 ${
          size === 'lg' ? 'px-3 py-1 text-xs' : 'px-2 py-0.5 text-xs'
        }`}
      >
        {effectiveStatus === 'REJECTED' ? (
          <XCircle className={`${size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3'} text-red-600 shrink-0`} aria-hidden="true" />
        ) : (
          <AlertTriangle className={`${size === 'lg' ? 'w-3.5 h-3.5' : 'w-3 h-3'} text-red-600 shrink-0`} aria-hidden="true" />
        )}
        <span>Not Verified</span>
      </span>
      {showSubtext && (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
          <Clock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>{subtext}</span>
        </span>
      )}
    </span>
  );
}

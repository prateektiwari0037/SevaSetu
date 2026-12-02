import React from 'react';
import {
  X,
  FileText,
  Camera,
  ShieldCheck,
  Mail,
  Phone,
  Calendar,
} from 'lucide-react';
import PrivateImage from '../common/PrivateImage';
import VerificationBadge from '../common/VerificationBadge';

export default function ProviderDocumentsModal({ provider, onClose }) {
  if (!provider) return null;

  const docs = Array.isArray(provider.documents) ? provider.documents : [];
  const email = provider.user?.email || provider.userId?.email || 'N/A';
  const phone =
    provider.user?.phone ||
    provider.user?.mobile ||
    provider.userId?.phone ||
    provider.userId?.mobile ||
    'N/A';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Verification documents for ${provider.fullName}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
              {provider.avatarUrl ? (
                <PrivateImage
                  src={provider.avatarUrl}
                  alt={`${provider.fullName} profile photo`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900 truncate">
                  {provider.fullName}
                </h2>
                <VerificationBadge verificationStatus={provider.verificationStatus} />
              </div>
              <p className="text-xs font-semibold text-primary-600">
                {provider.businessName || provider.primaryCategory || 'Verified Technician'}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Mail className="w-3 h-3 text-slate-400" />
                  {email}
                </span>
                <span className="flex items-center gap-1 font-mono">
                  <Phone className="w-3 h-3 text-slate-400" />
                  {phone}
                </span>
                {provider.verifiedAt && (
                  <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                    <Calendar className="w-3 h-3" />
                    Verified{' '}
                    {new Date(provider.verifiedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close documents modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Photo Section */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-primary-600" />
            <span>Verified Profile Photograph</span>
          </h3>
          {provider.avatarUrl ? (
            <div className="inline-flex items-center gap-4 p-3 rounded-2xl border border-slate-200 bg-slate-50">
              <PrivateImage
                src={provider.avatarUrl}
                alt={`${provider.fullName} original photo`}
                className="w-24 h-24 rounded-xl object-cover border border-slate-200 bg-white"
              />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-slate-800">Profile Photo On File</p>
                <PrivateImage src={provider.avatarUrl} linkText="Full View" />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 italic">No profile photograph uploaded.</p>
          )}
        </div>

        {/* Saved Identity Documents Section */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Saved Verification Documents ({docs.length})</span>
          </h3>

          {docs.length === 0 ? (
            <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
              No uploaded document pictures found on record for this provider.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {docs.map((doc, idx) => {
                const docId = doc.id || doc._id || `doc-${idx}`;
                const docType = doc.documentType || doc.docType || 'DOCUMENT';
                const frontSrc =
                  doc.frontImageUrl ||
                  doc.frontUrl ||
                  doc.documentUrl ||
                  doc.imageUrl ||
                  doc.fileUrl ||
                  '';
                const backSrc = doc.backImageUrl || doc.backUrl || '';

                return (
                  <div
                    key={docId}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-primary-600" />
                        <span>{docType}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          doc.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : doc.status === 'REJECTED'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {doc.status || 'PENDING_REVIEW'}
                      </span>
                    </div>

                    {doc.documentNumber && (
                      <p className="text-xs font-mono text-slate-600">
                        ID: {doc.documentNumber}
                      </p>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      {frontSrc ? (
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-slate-500 block">
                            Front Picture
                          </span>
                          <PrivateImage
                            src={frontSrc}
                            alt={`${docType} front`}
                            className="w-full h-36 object-cover rounded-xl border border-slate-200 bg-white"
                          />
                          <PrivateImage src={frontSrc} linkText="Full View" />
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                          No front picture
                        </div>
                      )}

                      {backSrc && (
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-slate-500 block">
                            Back Picture
                          </span>
                          <PrivateImage
                            src={backSrc}
                            alt={`${docType} back`}
                            className="w-full h-36 object-cover rounded-xl border border-slate-200 bg-white"
                          />
                          <PrivateImage src={backSrc} linkText="Full View" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

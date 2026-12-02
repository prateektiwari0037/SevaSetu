import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  FileText,
  Briefcase,
  Phone,
  Mail,
  MapPin,
  Camera,
  ShieldCheck,
  Images,
} from 'lucide-react';
import api from '../../services/api';
import VerificationBadge from '../../components/common/VerificationBadge';
import PrivateImage from '../../components/common/PrivateImage';
import ProviderDocumentsModal from '../../components/admin/ProviderDocumentsModal';

export default function AdminVerifications() {
  const [loadFailure, setLoadFailure] = useState(null);
  const [activeTab, setActiveTab] = useState('providers');
  const [data, setData] = useState({ providers: [], shops: [] });
  const [verifiedProviders, setVerifiedProviders] = useState([]);
  const [loadingVerified, setLoadingVerified] = useState(false);
  const [selectedProviderForDocs, setSelectedProviderForDocs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [rejectModal, setRejectModal] = useState({
    open: false,
    id: null,
    docId: null,
    type: null, // 'provider' | 'document' | 'shop'
    reason: '',
  });

  const fetchVerifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/verifications');
      setData(res.data || { providers: [], shops: [] });
    } catch (err) {
      setLoadFailure({ error: err, retry: fetchVerifications });
      console.error('Failed to load pending verifications:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchVerifiedProviders = useCallback(async () => {
    setLoadingVerified(true);
    try {
      const res = await api.get('/admin/providers', {
        params: { verificationStatus: 'APPROVED' },
      });
      setVerifiedProviders(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setLoadFailure({ error: err, retry: fetchVerifiedProviders });
      console.error('Failed to load verified providers:', err);
    } finally {
      setLoadingVerified(false);
    }
  }, []);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  useEffect(() => {
    if (activeTab === 'verified') {
      fetchVerifiedProviders();
    }
  }, [activeTab, fetchVerifiedProviders]);

  const handleReviewDocument = async (providerId, docId, status, rejectionReason = '') => {
    setProcessingId(`${providerId}-${docId}`);
    setFeedback(null);
    try {
      await api.patch(`/admin/providers/${providerId}/documents/${docId}/review`, {
        status,
        rejectionReason,
      });
      setFeedback({
        type: 'success',
        message: `Document marked as ${status}.`,
      });
      await fetchVerifications();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to update document review status' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleApproveProvider = async (p) => {
    const id = p.id || p._id;
    setProcessingId(id);
    setFeedback(null);
    try {
      const res = await api.post(`/admin/providers/${id}/approve`, {
        notes: 'All required documents and original profile photograph verified by admin.',
      });
      const savedProvider = res.data || {
        ...p,
        id,
        verificationStatus: 'APPROVED',
      };
      setVerifiedProviders((prev) => [
        savedProvider,
        ...prev.filter((item) => (item.id || item._id) !== id),
      ]);
      setFeedback({
        type: 'success',
        showVerifiedLink: true,
        message: `${p.fullName} has been verified and saved to Verified Providers with all document pictures.`,
      });
      await fetchVerifications();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to approve provider' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModal.reason.trim()) return;

    setProcessingId(rejectModal.id);
    setFeedback(null);

    try {
      if (rejectModal.type === 'document') {
        await api.patch(
          `/admin/providers/${rejectModal.id}/documents/${rejectModal.docId}/review`,
          { status: 'REJECTED', rejectionReason: rejectModal.reason.trim() }
        );
        setFeedback({ type: 'success', message: 'Document rejected with reason.' });
      } else {
        await api.post(`/admin/providers/${rejectModal.id}/reject`, {
          rejectionReason: rejectModal.reason.trim(),
        });
        setFeedback({ type: 'success', message: 'Provider verification rejected with reason.' });
      }
      setRejectModal({ open: false, id: null, docId: null, type: null, reason: '' });
      fetchVerifications();
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to reject verification' });
    } finally {
      setProcessingId(null);
    }
  };

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Verification & Compliance Desk</h1>
        <p className="text-xs text-slate-500 mt-1">
          Inspect provider profile photographs and verify each submitted identity document before final activation
        </p>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex flex-wrap items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 mr-2 text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          {feedback.showVerifiedLink && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('verified')}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                View Verified Providers
              </button>
              <Link
                to="/admin/providers?filter=active_verified"
                className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-colors"
              >
                Open Provider Directory &rarr;
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap border-b border-slate-200 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('providers')}
          className={`pb-3 text-xs font-bold flex items-center space-x-2 border-b-2 transition-colors ${
            activeTab === 'providers'
              ? 'border-primary-600 text-primary-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Pending Service Providers ({data.providers?.length || 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('verified')}
          className={`pb-3 text-xs font-bold flex items-center space-x-2 border-b-2 transition-colors ${
            activeTab === 'verified'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>
            Verified Providers{verifiedProviders.length > 0 ? ` (${verifiedProviders.length})` : ''}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading verification requests...</div>
      ) : activeTab === 'providers' ? (
        !data.providers?.length ? (
          <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-100">
            No pending provider verification requests at this time.
          </div>
        ) : (
          <div className="space-y-6">
            {data.providers.map((p) => {
              const pid = p.id || p._id;
              const docs = p.documents || [];
              const hasPhoto = Boolean(p.avatarUrl);
              const allDocsApproved = docs.length >= 3 && docs.every((d) => d.status === 'APPROVED');
              const readyForFinalApproval = hasPhoto && allDocsApproved;

              return (
                <div
                  key={pid}
                  className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-5"
                >
                  {/* Top Header + Original Photo */}
                  <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-start gap-4">
                      <div className="w-20 h-20 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                        {p.avatarUrl ? (
                          <img
                            src={p.avatarUrl}
                            alt={`${p.fullName} profile photo`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-center text-red-500 p-2">
                            <Camera className="w-6 h-6 mx-auto" />
                            <span className="text-xs font-bold block mt-0.5">No Photo</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-base">{p.fullName}</h3>
                          <VerificationBadge verificationStatus={p.verificationStatus} showSubtext />
                        </div>
                        <p className="text-xs text-primary-600 font-semibold">
                          {p.primaryCategory || 'General Technician'} • {p.experienceYears || 0} Years Experience
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span className="flex items-center">
                            <Mail className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.user?.email || p.userId?.email || 'N/A'}
                          </span>
                          <span className="flex items-center font-mono">
                            <Phone className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.user?.mobile || p.user?.phone || p.userId?.mobile || 'N/A'}
                          </span>
                          <span className="flex items-center">
                            <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.city || p.currentLocation?.city || 'City unset'}
                            {p.servicePincode ? ` (PIN ${p.servicePincode})` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        disabled={processingId === pid || !readyForFinalApproval}
                        onClick={() => handleApproveProvider(p)}
                        title={
                          readyForFinalApproval
                            ? 'Approve & activate provider'
                            : 'Original profile photo and 3 approved documents required first'
                        }
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                        <span>Approve & Activate Provider</span>
                      </button>

                      <button
                        disabled={processingId === pid}
                        onClick={() =>
                          setRejectModal({ open: true, id: pid, docId: null, type: 'provider', reason: '' })
                        }
                        className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition-colors flex items-center"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1.5" />
                        <span>Reject Application</span>
                      </button>
                    </div>
                  </div>

                  {!readyForFinalApproval && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                      <strong>Approval Checklist:</strong>{' '}
                      {!hasPhoto && 'Missing original profile photo. '}
                      {docs.length < 3 && `Need 3 documents (currently ${docs.length}). `}
                      {docs.length >= 3 && !allDocsApproved && 'Review and approve every submitted document below before final provider activation.'}
                    </div>
                  )}

                  {/* Individual Document Review Cards */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">
                      Submitted Identity Documents ({docs.length}):
                    </h4>
                    {docs.length === 0 ? (
                      <p className="text-xs text-amber-600 italic">No identity documents uploaded yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {docs.map((doc) => {
                          const docId = doc.id || doc._id;
                          const docType = doc.documentType || doc.docType || 'DOCUMENT';
                          const frontSrc = doc.frontImageUrl || doc.documentUrl || doc.fileUrl;
                          const backSrc = doc.backImageUrl;
                          const isDocApproved = doc.status === 'APPROVED';

                          return (
                            <div
                              key={docId}
                              className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 flex items-center gap-1">
                                  <FileText className="w-3.5 h-3.5 text-primary-600" />
                                  {docType}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                    isDocApproved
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
                                <p className="text-xs font-mono text-slate-500">ID: {doc.documentNumber}</p>
                              )}

                              <div className="grid grid-cols-2 gap-2">
                                {frontSrc && (
                                  <div className="space-y-1">
                                    <span className="text-xs text-slate-500 font-semibold">Front</span>
                                    <PrivateImage
                                      src={frontSrc}
                                      alt={`${docType} front`}
                                      className="w-full h-24 object-cover rounded-lg border border-slate-200 bg-white"
                                    />
                                    <PrivateImage src={frontSrc} linkText="Full View" />
                                  </div>
                                )}
                                {backSrc && (
                                  <div className="space-y-1">
                                    <span className="text-xs text-slate-500 font-semibold">Back</span>
                                    <PrivateImage
                                      src={backSrc}
                                      alt={`${docType} back`}
                                      className="w-full h-24 object-cover rounded-lg border border-slate-200 bg-white"
                                    />
                                    <PrivateImage src={backSrc} linkText="Full View" />
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80">
                                <button
                                  type="button"
                                  disabled={isDocApproved || processingId === `${pid}-${docId}`}
                                  onClick={() => handleReviewDocument(pid, docId, 'APPROVED')}
                                  className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-100 disabled:text-emerald-700 text-white rounded-lg text-xs font-bold transition"
                                >
                                  {isDocApproved ? 'Approved' : 'Approve Doc'}
                                </button>
                                <button
                                  type="button"
                                  disabled={processingId === `${pid}-${docId}`}
                                  onClick={() =>
                                    setRejectModal({
                                      open: true,
                                      id: pid,
                                      docId,
                                      type: 'document',
                                      reason: '',
                                    })
                                  }
                                  className="flex-1 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold transition"
                                >
                                  Reject Doc
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        loadingVerified ? (
          <div className="p-12 text-center text-xs text-slate-400">
            Loading verified providers &amp; saved documents...
          </div>
        ) : verifiedProviders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-100">
            No verified providers recorded yet.
          </div>
        ) : (
          <div className="space-y-6">
            {verifiedProviders.map((p) => {
              const pid = p.id || p._id;
              const docs = Array.isArray(p.documents) ? p.documents : [];
              return (
                <div
                  key={pid}
                  className="bg-white p-6 rounded-3xl border border-emerald-200/70 shadow-xs space-y-5"
                >
                  <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-start gap-4">
                      <div className="w-20 h-20 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                        {p.avatarUrl ? (
                          <PrivateImage
                            src={p.avatarUrl}
                            alt={`${p.fullName} profile photo`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Camera className="w-6 h-6 text-slate-400" />
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-base">{p.fullName}</h3>
                          <VerificationBadge verificationStatus={p.verificationStatus} showSubtext />
                        </div>
                        <p className="text-xs text-emerald-700 font-semibold">
                          {p.businessName || p.primaryCategory || 'Verified Technician'} • {p.experienceYears || 0} Years Experience
                        </p>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span className="flex items-center">
                            <Mail className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.user?.email || p.userId?.email || 'N/A'}
                          </span>
                          <span className="flex items-center font-mono">
                            <Phone className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.user?.phone || p.user?.mobile || p.userId?.mobile || 'N/A'}
                          </span>
                          <span className="flex items-center">
                            <MapPin className="w-3.5 h-3.5 mr-1 text-slate-400" />
                            {p.city || p.currentLocation?.city || 'City unset'}
                            {p.servicePincode ? ` (PIN ${p.servicePincode})` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProviderForDocs(p)}
                      className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shrink-0"
                    >
                      <Images className="w-3.5 h-3.5" />
                      <span>View All Documents ({docs.length})</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-700">
                      Saved Verified Document Pictures ({docs.length}):
                    </h4>
                    {docs.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No documents archived.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {docs.map((doc, idx) => {
                          const docId = doc.id || doc._id || `doc-${idx}`;
                          const docType = doc.documentType || doc.docType || 'DOCUMENT';
                          const frontSrc = doc.frontImageUrl || doc.documentUrl || doc.fileUrl;
                          const backSrc = doc.backImageUrl;
                          return (
                            <div
                              key={docId}
                              className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-900 flex items-center gap-1">
                                  <FileText className="w-3.5 h-3.5 text-emerald-600" />
                                  {docType}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                  {doc.status || 'APPROVED'}
                                </span>
                              </div>
                              {doc.documentNumber && (
                                <p className="text-xs font-mono text-slate-500">ID: {doc.documentNumber}</p>
                              )}
                              <div className="grid grid-cols-2 gap-2">
                                {frontSrc && (
                                  <div className="space-y-1">
                                    <span className="text-xs text-slate-500 font-semibold">Front</span>
                                    <PrivateImage
                                      src={frontSrc}
                                      alt={`${docType} front`}
                                      className="w-full h-24 object-cover rounded-lg border border-slate-200 bg-white"
                                    />
                                    <PrivateImage src={frontSrc} linkText="Full View" />
                                  </div>
                                )}
                                {backSrc && (
                                  <div className="space-y-1">
                                    <span className="text-xs text-slate-500 font-semibold">Back</span>
                                    <PrivateImage
                                      src={backSrc}
                                      alt={`${docType} back`}
                                      className="w-full h-24 object-cover rounded-lg border border-slate-200 bg-white"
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
              );
            })}
          </div>
        )
      )}

      {/* Reject Reason Modal */}
      {rejectModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">
              {rejectModal.type === 'document' ? 'Reject Identity Document' : 'Reject Verification Application'}
            </h3>
            <form onSubmit={handleConfirmReject} className="space-y-3">
              <textarea
                required
                rows={3}
                value={rejectModal.reason}
                onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                placeholder="Provide a clear reason for rejection so the provider can correct and resubmit..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModal({ open: false, id: null, docId: null, type: null, reason: '' })}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ProviderDocumentsModal
        provider={selectedProviderForDocs}
        onClose={() => setSelectedProviderForDocs(null)}
      />
    </div>
  );
}

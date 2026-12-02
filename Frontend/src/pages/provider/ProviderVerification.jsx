import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  Trash2,
  RefreshCw,
  Image as ImageIcon,
  Camera,
  ArrowRight,
  XCircle,
  UserCheck,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import VerificationBadge from '../../components/common/VerificationBadge';
import PrivateImage from '../../components/common/PrivateImage';
import ProviderOnboardingFields from '../../components/provider/ProviderOnboardingFields';

const SUPPORTED_DOC_TYPES = [
  { value: 'AADHAAR', label: 'Aadhaar Card' },
  { value: 'PAN', label: 'PAN Card' },
  { value: 'DRIVING_LICENCE', label: 'Driving Licence' },
  { value: 'VOTER_ID', label: 'Voter ID Card' },
  { value: 'RATION_CARD', label: 'Ration Card' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'TRADE_CERTIFICATE', label: 'Trade License / Wireman Certificate' },
  { value: 'OTHER', label: 'Other Government Identity Proof' },
];

const INITIAL_DOCUMENTS = [
  {
    id: 1,
    documentType: 'AADHAAR',
    documentNumber: '',
    frontImageUrl: '',
    backImageUrl: '',
    frontPreview: '',
    backPreview: '',
    frontUploading: false,
    backUploading: false,
  },
  {
    id: 2,
    documentType: 'PAN',
    documentNumber: '',
    frontImageUrl: '',
    backImageUrl: '',
    frontPreview: '',
    backPreview: '',
    frontUploading: false,
    backUploading: false,
  },
  {
    id: 3,
    documentType: 'DRIVING_LICENCE',
    documentNumber: '',
    frontImageUrl: '',
    backImageUrl: '',
    frontPreview: '',
    backPreview: '',
    frontUploading: false,
    backUploading: false,
  },
];

export default function ProviderVerification() {
  const [loadFailure, setLoadFailure] = useState(null);
  const { user, refreshUser } = useAuth();
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Onboarding Setup state (asked during new provider registration verification)
  const [categories, setCategories] = useState([]);
  const [onboardingForm, setOnboardingForm] = useState({
    fullName: user?.fullName || '',
    businessName: user?.providerProfile?.businessName || '',
    bio: '',
    experienceYears: 0,
    skills: [],
    primaryCategory: '',
    categoryIds: [],
    city: '',
    area: '',
    servicePincode: '',
    serviceRadiusKm: 10,
    serviceAreas: [],
    isAvailable: true,
  });
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [onboardingSaved, setOnboardingSaved] = useState(false);

  // Mandatory Original Profile Photo state (Feature 6)
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoConfirmedOwn, setPhotoConfirmedOwn] = useState(false);

  const [documents, setDocuments] = useState(INITIAL_DOCUMENTS);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const fetchStatus = useCallback(
    async (silent = false) => {
      if (!silent) setCheckingStatus(true);
      try {
        const res = await api.get('/providers/verification/status');
        const d = res.data;
        setStatusData(d);
        if (d?.avatarUrl) setPhotoUrl(d.avatarUrl);
        if (d?.photoConfirmedOwn) setPhotoConfirmedOwn(true);

        // If backend approved & activated provider, immediately sync AuthContext!
        if (d?.verificationStatus === 'APPROVED' && d?.accountStatus === 'ACTIVE') {
          await refreshUser();
        }
      } catch (err) {
        if (!silent) setLoadFailure({ error: err, retry: fetchStatus });
        console.error('Failed to load verification status:', err);
      } finally {
        setLoading(false);
        setCheckingStatus(false);
      }
    },
    [refreshUser]
  );

  useEffect(() => {
    fetchStatus();
    Promise.allSettled([api.get('/categories'), api.get('/providers/me')]).then(([catRes, profRes]) => {
      if (catRes.status === 'fulfilled' && Array.isArray(catRes.value?.data)) {
        setCategories(catRes.value.data);
      }
      if (profRes.status === 'fulfilled' && profRes.value?.data) {
        const p = profRes.value.data;
        setOnboardingForm((prev) => ({
          ...prev,
          fullName: p.fullName || prev.fullName,
          businessName: p.businessName || prev.businessName,
          bio: p.bio || '',
          experienceYears: p.experienceYears ?? 0,
          skills: Array.isArray(p.skills) ? p.skills : [],
          primaryCategory: p.primaryCategory || '',
          categoryIds: Array.isArray(p.categoryIds)
            ? p.categoryIds.map((c) => c._id || c.id || c)
            : [],
          city: p.city || '',
          area: p.area || '',
          servicePincode: p.servicePincode || '',
          serviceRadiusKm: p.serviceRadiusKm ?? 10,
          serviceAreas: Array.isArray(p.serviceAreas) ? p.serviceAreas : [],
          isAvailable: p.isAvailable !== false,
        }));
        if (p.primaryCategory && p.city && p.servicePincode) {
          setOnboardingSaved(true);
        }
      }
    });
  }, [fetchStatus]);

  const handleSaveOnboarding = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingOnboarding(true);
    try {
      await api.patch('/providers/me', onboardingForm);
      setOnboardingSaved(true);
      setSuccess('Onboarding profile & service coverage saved!');
      await refreshUser?.();
    } catch (err) {
      setError(err.message || 'Failed to save onboarding setup');
    } finally {
      setSavingOnboarding(false);
    }
  };

  // Poll every 15s while awaiting admin review so approval unlocks dashboard seamlessly
  useEffect(() => {
    const vStatus = statusData?.verificationStatus;
    if (['PENDING', 'PENDING_REVIEW', 'PENDING_VERIFICATION'].includes(vStatus)) {
      const interval = setInterval(() => fetchStatus(true), 15000);
      return () => clearInterval(interval);
    }
  }, [statusData?.verificationStatus, fetchStatus]);

  const handlePhotoUpload = async (file) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photograph exceeds 5MB limit.');
      return;
    }

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Invalid photo format. Only JPG, JPEG, PNG, or WEBP images are supported.');
      return;
    }

    setError('');
    setSuccess('');
    const preview = URL.createObjectURL(file);
    setPhotoPreview(preview);
    setPhotoUploading(true);

    try {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('photoConfirmedOwn', String(photoConfirmedOwn));

      const res = await api.post('/providers/me/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const savedUrl = res.data?.avatarUrl;
      if (savedUrl) {
        setPhotoUrl(savedUrl);
        setSuccess('Original profile photograph uploaded successfully.');
        await refreshUser();
      }
    } catch (err) {
      setError(err.message || 'Failed to upload profile photograph');
      setPhotoPreview('');
    } finally {
      setPhotoUploading(false);
    }
  };

  const updateDoc = (index, field, value) => {
    setDocuments((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleFileUpload = async (index, side, file) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError(`File size for ${side} image exceeds 5MB limit.`);
      return;
    }

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Invalid format. Only JPG, JPEG, PNG, or WEBP are supported.');
      return;
    }

    setError('');
    const previewUrl = URL.createObjectURL(file);
    updateDoc(index, `${side}Preview`, previewUrl);
    updateDoc(index, `${side}Uploading`, true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'kyc');

      const res = await api.post('/uploads', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const uploadedUrl = res.data?.url || res.data?.fileUrl;
      updateDoc(index, `${side}ImageUrl`, uploadedUrl);
    } catch (err) {
      setError(err.message || `Failed to upload ${side} side image`);
      updateDoc(index, `${side}Preview`, '');
    } finally {
      updateDoc(index, `${side}Uploading`, false);
    }
  };

  const removeImage = (index, side) => {
    updateDoc(index, `${side}ImageUrl`, '');
    updateDoc(index, `${side}Preview`, '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Mandatory original photo rule (Feature 6)
    if (!photoUrl) {
      setError('Please upload your original front-facing profile photograph first.');
      return;
    }
    if (!photoConfirmedOwn) {
      setError('Please confirm that the uploaded profile photograph clearly depicts you.');
      return;
    }

    // Rule 1: Validate distinct document types (at least 3 distinct documents)
    const types = documents.map((d) => d.documentType);
    const distinctTypes = new Set(types);
    if (distinctTypes.size < 3) {
      setError('You must choose at least 3 DIFFERENT document types (e.g. Aadhaar, PAN, and Driving Licence).');
      return;
    }

    // Rule 2: Both front and back images mandatory for every document
    for (let i = 0; i < documents.length; i++) {
      const doc = documents[i];
      const typeLabel = SUPPORTED_DOC_TYPES.find((t) => t.value === doc.documentType)?.label || doc.documentType;
      if (!doc.frontImageUrl) {
        setError(`Front side image is required for Document #${i + 1} (${typeLabel}).`);
        return;
      }
      if (!doc.backImageUrl) {
        setError(`Back side image is required for Document #${i + 1} (${typeLabel}).`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        action: 'SUBMIT_KYC',
        photoConfirmedOwn: true,
        documents: documents.map((d) => ({
          documentType: d.documentType,
          docType: d.documentType,
          documentNumber: d.documentNumber.trim(),
          frontImageUrl: d.frontImageUrl,
          backImageUrl: d.backImageUrl,
          documentUrl: d.frontImageUrl,
        })),
      };

      await api.post('/providers/me/verification', payload);
      setSuccess('Profile photo and all 3 verification documents submitted! Admin will review them shortly.');
      await fetchStatus(true);
      await refreshUser();
    } catch (err) {
      setError(err.message || 'Failed to submit verification documents');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  if (loading) {
    return <div className="text-center py-20 text-xs text-slate-400">Checking verification status...</div>;
  }

  const status = String(statusData?.verificationStatus || 'NOT_SUBMITTED').toUpperCase();
  const accountStatus = String(statusData?.accountStatus || 'PENDING_VERIFICATION').toUpperCase();
  const isApproved = status === 'APPROVED' && accountStatus === 'ACTIVE';
  const isPending = ['PENDING', 'PENDING_REVIEW', 'PENDING_VERIFICATION'].includes(status);
  const isRejected = status === 'REJECTED';
  const canEdit = !isApproved && status !== 'SUSPENDED';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Provider Verification Desk</h1>
          <p className="text-xs text-slate-500 mt-1">
            Upload your original profile photograph and 3 government-issued identity documents (Front & Back) to unlock your SevaSetu account.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchStatus(false)}
          disabled={checkingStatus}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-xs transition self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
          <span>{checkingStatus ? 'Refreshing...' : 'Refresh Status'}</span>
        </button>
      </div>

      {success && (
        <div role="status" className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-2xl flex items-center">
          <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-2xl flex items-center">
          <AlertCircle className="w-4 h-4 mr-2 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Verification Status Card */}
      <div
        className={`p-6 rounded-3xl border shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
          isApproved
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            : isRejected
            ? 'bg-red-50/70 border-red-200 text-red-950'
            : 'bg-amber-50/70 border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex items-start space-x-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isApproved
                ? 'bg-emerald-200/80 text-emerald-800'
                : isRejected
                ? 'bg-red-200/80 text-red-800'
                : 'bg-amber-200/80 text-amber-800'
            }`}
          >
            {isApproved ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : isRejected ? (
              <XCircle className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-extrabold text-base">
                {isApproved
                  ? 'Account Verified & Active'
                  : isRejected
                  ? 'Verification Rejected'
                  : isPending
                  ? 'Verification Under Admin Review'
                  : 'Action Required: Complete Onboarding Verification'}
              </h3>
              <VerificationBadge verificationStatus={status} showSubtext={!isApproved} />
            </div>
            <p className="text-xs leading-relaxed opacity-90">
              {isApproved
                ? `All documents and your profile photograph have been approved${
                    statusData?.verifiedAt ? ` on ${new Date(statusData.verifiedAt).toLocaleDateString()}` : ''
                  }. All provider dashboard and booking tools are now unlocked.`
                : isRejected
                ? `Reason: ${statusData?.rejectionReason || 'Submitted files could not be verified'}. Please re-upload your corrections below.`
                : isPending
                ? 'Your photo and 3 documents have been received and are under review by an administrator. Operational features remain locked until approval.'
                : 'Please upload your real front-facing photograph and 3 distinct government IDs to submit your application.'}
            </p>
          </div>
        </div>

        {isApproved && (
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/provider/profile"
              className="px-4 py-2.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl shadow-xs transition"
            >
              Edit Profile &amp; Onboarding
            </Link>
            <Link
              to="/provider/dashboard"
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center gap-1.5"
            >
              <span>Open Provider Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}
      </div>

      {/* Onboarding Setup (asked during new provider registration verification; editable later in Provider Profile) */}
      {canEdit && (
        <form
          onSubmit={handleSaveOnboarding}
          className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-5 text-xs"
        >
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-primary-600" />
                <span>Onboarding Setup: Profile, Skills &amp; Service Coverage</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Complete your professional details and coverage areas as part of registration. Once approved, you can edit these anytime in Provider Profile.
              </p>
            </div>
            {onboardingSaved && (
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold shrink-0">
                Setup Saved
              </span>
            )}
          </div>

          <ProviderOnboardingFields
            values={onboardingForm}
            onChange={setOnboardingForm}
            categories={categories}
          />

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={savingOnboarding}
              className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm rounded-xl shadow-xs transition disabled:opacity-50"
            >
              {savingOnboarding ? 'Saving Onboarding Setup...' : 'Save Onboarding Setup'}
            </button>
          </div>
        </form>
      )}

      {/* Step 1: Mandatory Original Profile Photograph */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
        <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-primary-600" />
              <span>Step 1: Mandatory Original Profile Photograph *</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload a clear, front-facing real photograph of yourself. This photo is inspected by admin during verification and shown to customers once approved.
            </p>
          </div>
          {photoUrl ? (
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold shrink-0">
              Photo Saved
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-bold shrink-0">
              Required
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="w-28 h-28 rounded-2xl border-2 border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
            {photoPreview || photoUrl ? (
              <img
                src={photoPreview || photoUrl}
                alt="Provider original photograph"
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-8 h-8 text-slate-300" />
            )}
          </div>

          <div className="flex-1 space-y-3 w-full">
            {canEdit && (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 font-bold rounded-xl cursor-pointer transition">
                <Upload className="w-4 h-4" />
                <span>{photoUploading ? 'Uploading Photograph...' : photoUrl ? 'Replace Photograph' : 'Upload Original Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files[0])}
                />
              </label>
            )}
            <p className="text-xs text-slate-500">
              Accepted formats: JPG, JPEG, PNG, WEBP · Max file size: 5 MB · No URL links allowed.
            </p>
            {canEdit && (
              <label className="flex items-start gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={photoConfirmedOwn}
                  onChange={(e) => setPhotoConfirmedOwn(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                <span>I confirm this is my own clear, front-facing original photograph.</span>
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Step 2: 3 Mandatory Documents Upload Form */}
      {canEdit && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900">
            <p className="font-bold">Step 2: 3 Mandatory Government Identity Documents:</p>
            <p className="mt-0.5">
              Please upload <strong>3 different document types</strong> below with both <strong>Front Side</strong> and <strong>Back Side</strong> images (max 5 MB each, JPG/PNG/WEBP). Identity documents are kept strictly private for administrative verification only.
            </p>
          </div>

          <div className="space-y-4">
            {documents.map((doc, idx) => (
              <div
                key={doc.id}
                className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                  <span className="font-extrabold text-sm text-slate-900 flex items-center">
                    <FileText className="w-4 h-4 text-primary-600 mr-2" />
                    Document #{idx + 1}
                  </span>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-slate-400">Select Document Type:</span>
                    <select
                      aria-label={`Document ${idx + 1} type`}
                      value={doc.documentType}
                      onChange={(e) => updateDoc(idx, 'documentType', e.target.value)}
                      className="px-3 py-1.5 border border-slate-200 rounded-xl font-semibold text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      {SUPPORTED_DOC_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Document / Registration Number (Optional)
                  </label>
                  <input aria-label={"Document / Registration Number (Optional)"}
                    type="text"
                    value={doc.documentNumber}
                    onChange={(e) => updateDoc(idx, 'documentNumber', e.target.value)}
                    placeholder="e.g. XXXX-XXXX-1234"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono text-xs focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>

                {/* Front and Back Upload Dual Box */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Front Side */}
                  <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 flex items-center">
                        <ImageIcon className="w-3.5 h-3.5 mr-1 text-primary-600" />
                        Front Side Image *
                      </span>
                      {doc.frontImageUrl && (
                        <span className="text-xs font-bold text-emerald-600 flex items-center">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Uploaded
                        </span>
                      )}
                    </div>

                    {doc.frontPreview || doc.frontImageUrl ? (
                      <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white">
                        {doc.frontPreview ? (
                          <img src={doc.frontPreview} alt="Front preview" className="w-full h-36 object-contain p-1" />
                        ) : (
                          <PrivateImage src={doc.frontImageUrl} alt="Front preview" className="w-full h-36 object-contain p-1" />
                        )}
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                          <label className="p-2 bg-white rounded-lg text-slate-700 hover:text-primary-600 cursor-pointer shadow-md text-xs font-semibold flex items-center">
                            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Replace
                            <input aria-label={"Replace"}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => handleFileUpload(idx, 'front', e.target.files[0])}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => removeImage(idx, 'front')}
                            className="p-2 bg-white rounded-lg text-red-600 hover:text-red-700 shadow-md text-xs font-semibold flex items-center"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-300 hover:border-primary-500 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer bg-white transition text-center group">
                        <Upload className="w-6 h-6 text-slate-400 group-hover:text-primary-600 mb-1.5 transition" />
                        <span className="font-bold text-slate-700 group-hover:text-primary-600">
                          {doc.frontUploading ? 'Uploading Front...' : 'Upload Front Image'}
                        </span>
                        <span className="text-xs text-slate-400 mt-0.5">JPG, PNG, or WEBP (max 5MB)</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => handleFileUpload(idx, 'front', e.target.files[0])}
                        />
                      </label>
                    )}
                  </div>

                  {/* Back Side */}
                  <div className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 flex items-center">
                        <ImageIcon className="w-3.5 h-3.5 mr-1 text-primary-600" />
                        Back Side Image *
                      </span>
                      {doc.backImageUrl && (
                        <span className="text-xs font-bold text-emerald-600 flex items-center">
                          <CheckCircle2 className="w-3 h-3 mr-1" /> Uploaded
                        </span>
                      )}
                    </div>

                    {doc.backPreview || doc.backImageUrl ? (
                      <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white">
                        {doc.backPreview ? (
                          <img src={doc.backPreview} alt="Back preview" className="w-full h-36 object-contain p-1" />
                        ) : (
                          <PrivateImage src={doc.backImageUrl} alt="Back preview" className="w-full h-36 object-contain p-1" />
                        )}
                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                          <label className="p-2 bg-white rounded-lg text-slate-700 hover:text-primary-600 cursor-pointer shadow-md text-xs font-semibold flex items-center">
                            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Replace
                            <input aria-label={"Replace"}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => handleFileUpload(idx, 'back', e.target.files[0])}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => removeImage(idx, 'back')}
                            className="p-2 bg-white rounded-lg text-red-600 hover:text-red-700 shadow-md text-xs font-semibold flex items-center"
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-300 hover:border-primary-500 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer bg-white transition text-center group">
                        <Upload className="w-6 h-6 text-slate-400 group-hover:text-primary-600 mb-1.5 transition" />
                        <span className="font-bold text-slate-700 group-hover:text-primary-600">
                          {doc.backUploading ? 'Uploading Back...' : 'Upload Back Image'}
                        </span>
                        <span className="text-xs text-slate-400 mt-0.5">JPG, PNG, or WEBP (max 5MB)</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => handleFileUpload(idx, 'back', e.target.files[0])}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-2xl shadow-md shadow-primary-500/20 transition text-sm flex items-center justify-center space-x-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{submitting ? 'Submitting Verification...' : 'Submit Photo & 3 Documents for Admin Approval'}</span>
          </button>
        </form>
      )}

      {/* Submitted Documents Ledger */}
      {statusData?.documents?.length > 0 && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-4 text-xs">
          <h4 className="font-bold text-slate-900 text-sm">Submitted Verification Documents</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {statusData.documents.map((doc) => (
              <div key={doc._id || doc.id} className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{doc.documentType || doc.docType}</span>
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
                  <p className="text-xs font-mono text-slate-500">ID: {doc.documentNumber}</p>
                )}

                {doc.rejectionReason && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-lg p-2">
                    Rejected: {doc.rejectionReason}
                  </p>
                )}

                <div className="flex items-center space-x-3 text-xs pt-1 border-t border-slate-200/60">
                  {(doc.frontImageUrl || doc.documentUrl || doc.fileUrl) && (
                    <PrivateImage src={doc.frontImageUrl || doc.documentUrl || doc.fileUrl} linkText="Front View" />
                  )}
                  {doc.backImageUrl && <PrivateImage src={doc.backImageUrl} linkText="Back View" />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

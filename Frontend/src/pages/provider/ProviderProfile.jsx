import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect } from 'react';
import { Camera, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import VerificationBadge from '../../components/common/VerificationBadge';
import ProviderOnboardingFields from '../../components/provider/ProviderOnboardingFields';

export default function ProviderProfile() {
  const [loadFailure, setLoadFailure] = useState(null);
  const { user, refreshUser } = useAuth();

  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    businessName: '',
    phone: '',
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
  const [verificationStatus, setVerificationStatus] = useState(() => user?.providerProfile?.verificationStatus || '');

  const [avatarUrl, setAvatarUrl] = useState(() => user?.providerProfile?.avatarUrl || user?.avatarUrl || '');
  const [photoUploading, setPhotoUploading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const [profResult, catResult] = await Promise.allSettled([
          api.get('/providers/profile/me'),
          api.get('/categories'),
        ]);
        if (profResult.status === 'rejected') throw profResult.reason;
        if (catResult.status === 'rejected') throw catResult.reason;

        if (catResult.status === 'fulfilled' && Array.isArray(catResult.value?.data)) {
          setCategories(catResult.value.data);
        }

        if (profResult.status === 'fulfilled' && profResult.value?.data) {
          const p = profResult.value.data;
          setForm({
            fullName: p.fullName || '',
            businessName: p.businessName || '',
            phone: p.userId?.mobile || p.userId?.phone || p.user?.phone || user?.mobile || user?.phone || '',
            bio: p.bio || '',
            experienceYears: p.experienceYears || 0,
            skills: Array.isArray(p.skills) ? p.skills : [],
            primaryCategory: p.primaryCategory || '',
            categoryIds: Array.isArray(p.categoryIds)
              ? p.categoryIds.map((c) => c._id || c.id || c)
              : [],
            city: p.city || '',
            area: p.area || '',
            servicePincode: p.servicePincode || '',
            serviceRadiusKm: p.serviceRadiusKm || 10,
            serviceAreas: Array.isArray(p.serviceAreas) ? p.serviceAreas : [],
            isAvailable: p.isAvailable !== false,
          });
          setAvatarUrl(p.avatarUrl || p.userId?.avatarUrl || '');
          setVerificationStatus(p.verificationStatus || '');
        }
        await refreshUser?.();
      } catch (err) {
      setLoadFailure({ error: err, retry: fetchProfile });
        console.error(err);
      }
    };
    fetchProfile();
  }, [user?.mobile, user?.phone]);

  const handlePhotoUpload = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Profile photo exceeds 5MB limit.');
      return;
    }
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Only JPG, JPEG, PNG, or WEBP images are supported.');
      return;
    }

    setError('');
    setSuccess('');
    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('photoConfirmedOwn', 'true');
      const res = await api.post('/providers/me/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAvatarUrl(res.data?.avatarUrl || '');
      await refreshUser();
      setSuccess('Profile photograph updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to upload profile photograph');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccess('');
    setError('');

    try {
      await api.patch('/providers/profile/me', {
        fullName: form.fullName,
        businessName: form.businessName,
        bio: form.bio,
        experienceYears: form.experienceYears,
        skills: Array.isArray(form.skills) ? form.skills : [],
        primaryCategory: form.primaryCategory,
        categoryIds: form.categoryIds,
        city: form.city,
        area: form.area,
        servicePincode: form.servicePincode,
        serviceRadiusKm: form.serviceRadiusKm,
        serviceAreas: form.serviceAreas,
        isAvailable: form.isAvailable,
      });

      await api.patch('/users/profile', { phone: form.phone });
      await refreshUser();
      setSuccess('Profile & onboarding details updated successfully!');
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Provider Business Profile</h1>
          <p className="text-xs text-slate-500 mt-1">
            Edit your onboarding details, skills, service coverage areas, and availability anytime
          </p>
        </div>
        {(verificationStatus || user?.providerProfile?.verificationStatus) && (
          <VerificationBadge
            verificationStatus={verificationStatus || user?.providerProfile?.verificationStatus}
            showSubtext={(verificationStatus || user?.providerProfile?.verificationStatus) !== 'APPROVED'}
            size="lg"
          />
        )}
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

      {/* Original Profile Photograph Upload Card */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-5 text-xs">
        <div className="w-24 h-24 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
          {avatarUrl ? (
            <img src={avatarUrl} alt="Provider profile" className="w-full h-full object-cover" />
          ) : (
            <Camera className="w-8 h-8 text-slate-300" />
          )}
        </div>
        <div className="flex-1 space-y-2 text-center sm:text-left">
          <h3 className="font-bold text-slate-900 text-sm">Original Profile Photograph</h3>
          <p className="text-xs text-slate-500">
            Clear, front-facing real photograph shown to customers. JPG, PNG, or WEBP (max 5 MB).
          </p>
          <label className="inline-flex items-center gap-2 px-4 py-2 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 font-bold rounded-xl cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>{photoUploading ? 'Uploading...' : avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files[0])}
            />
          </label>
        </div>
      </div>

      <form onSubmit={handleSave} className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-5 text-xs">
        <ProviderOnboardingFields
          values={form}
          onChange={setForm}
          categories={categories}
          showPhone
        />

        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl shadow-xs transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Update Provider Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}

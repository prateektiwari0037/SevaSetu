import React, { useState } from 'react';
import { Briefcase, MapPin, Plus, X } from 'lucide-react';

/**
 * Shared provider onboarding & profile fields used during initial registration
 * verification (ProviderVerification) and post-approval editing (ProviderProfile).
 */
export default function ProviderOnboardingFields({
  values,
  onChange,
  categories = [],
  showPhone = false,
}) {
  const [newSkill, setNewSkill] = useState('');
  const [newPincode, setNewPincode] = useState('');
  const [newArea, setNewArea] = useState('');

  const setField = (field, value) => {
    onChange((prev) => ({ ...prev, [field]: value }));
  };

  const skillsList = Array.isArray(values.skills)
    ? values.skills
    : String(values.skills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

  const serviceAreas = Array.isArray(values.serviceAreas) ? values.serviceAreas : [];

  const handleAddSkill = () => {
    const trimmed = newSkill.trim();
    if (!trimmed || skillsList.includes(trimmed)) return;
    setField('skills', [...skillsList, trimmed]);
    setNewSkill('');
  };

  const handleRemoveSkill = (skill) => {
    setField(
      'skills',
      skillsList.filter((s) => s !== skill)
    );
  };

  const handleAddCoverageArea = () => {
    const pin = newPincode.trim();
    const areaName = newArea.trim();
    if (!pin || !areaName) return;
    setField('serviceAreas', [
      ...serviceAreas,
      { pincode: pin, area: areaName, city: values.city || '' },
    ]);
    setNewPincode('');
    setNewArea('');
  };

  const handleRemoveCoverageArea = (index) => {
    setField(
      'serviceAreas',
      serviceAreas.filter((_, i) => i !== index)
    );
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Personal & Business Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="prov-fullname" className="block text-sm font-semibold text-slate-700 mb-2">
            Full Legal Name *
          </label>
          <input
            id="prov-fullname"
            type="text"
            required
            value={values.fullName || ''}
            onChange={(e) => setField('fullName', e.target.value)}
            placeholder="e.g. Ramesh Kumar"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="prov-businessname" className="block text-sm font-semibold text-slate-700 mb-2">
            Business / Agency Name
          </label>
          <input
            id="prov-businessname"
            type="text"
            value={values.businessName || ''}
            onChange={(e) => setField('businessName', e.target.value)}
            placeholder="e.g. Sharma Electricals"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Category, Experience & Optional Phone */}
      <div className={`grid grid-cols-1 ${showPhone ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
        {showPhone && (
          <div>
            <label htmlFor="prov-phone" className="block text-sm font-semibold text-slate-700 mb-2">
              Contact Phone *
            </label>
            <input
              id="prov-phone"
              type="tel"
              required
              value={values.phone || ''}
              onChange={(e) => setField('phone', e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
        )}
        <div>
          <label htmlFor="prov-category" className="block text-sm font-semibold text-slate-700 mb-2">
            Primary Service Category *
          </label>
          {categories.length > 0 ? (
            <select
              id="prov-category"
              value={values.primaryCategory || ''}
              onChange={(e) => {
                const name = e.target.value;
                const match = categories.find((c) => c.name === name);
                onChange((prev) => ({
                  ...prev,
                  primaryCategory: name,
                  categoryIds: match ? [match._id || match.id] : prev.categoryIds,
                }));
              }}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Select category</option>
              {categories.map((c) => (
                <option key={c._id || c.id || c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="prov-category"
              type="text"
              value={values.primaryCategory || ''}
              onChange={(e) => setField('primaryCategory', e.target.value)}
              placeholder="e.g. Electrician, Plumber"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          )}
        </div>
        <div>
          <label htmlFor="prov-experience" className="block text-sm font-semibold text-slate-700 mb-2">
            Experience (Years)
          </label>
          <input
            id="prov-experience"
            type="number"
            min="0"
            max="50"
            value={values.experienceYears ?? 0}
            onChange={(e) => setField('experienceYears', parseInt(e.target.value, 10) || 0)}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Skills */}
      <div className="space-y-2">
        <label htmlFor="prov-new-skill" className="font-semibold text-slate-700 flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-primary-600" aria-hidden="true" />
          Technical Skills &amp; Specializations
        </label>
        <div className="flex gap-2">
          <input
            id="prov-new-skill"
            type="text"
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
            placeholder="e.g. Inverter Installation, Geyser Repair"
            className="flex-1 px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            type="button"
            onClick={handleAddSkill}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl inline-flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add Skill
          </button>
        </div>
        {skillsList.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {skillsList.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => handleRemoveSkill(skill)}
                  aria-label={`Remove skill ${skill}`}
                  className="text-slate-400 hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Base Location & Service Coverage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label htmlFor="prov-city" className="block text-sm font-semibold text-slate-700 mb-2">
            Base City *
          </label>
          <input
            id="prov-city"
            type="text"
            required
            value={values.city || ''}
            onChange={(e) => setField('city', e.target.value)}
            placeholder="e.g. Mathura"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="prov-area" className="block text-sm font-semibold text-slate-700 mb-2">
            Base Area / Locality
          </label>
          <input
            id="prov-area"
            type="text"
            value={values.area || ''}
            onChange={(e) => setField('area', e.target.value)}
            placeholder="e.g. Krishna Nagar"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="prov-pincode" className="block text-sm font-semibold text-slate-700 mb-2">
            Primary PIN Code *
          </label>
          <input
            id="prov-pincode"
            type="text"
            required
            maxLength={6}
            value={values.servicePincode || ''}
            onChange={(e) => setField('servicePincode', e.target.value)}
            placeholder="6-digit PIN"
            className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="prov-radius" className="block text-sm font-semibold text-slate-700 mb-2">
            Service Radius (Km)
          </label>
          <input
            id="prov-radius"
            type="number"
            min="1"
            max="100"
            value={values.serviceRadiusKm ?? 10}
            onChange={(e) => setField('serviceRadiusKm', parseFloat(e.target.value) || 10)}
            className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {/* Additional Service Coverage Areas */}
      <div className="space-y-2">
        <label className="font-semibold text-slate-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-primary-600" aria-hidden="true" />
          Additional Service Coverage Areas
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input aria-label={"Additional Service Coverage Areas"}
            type="text"
            maxLength={6}
            value={newPincode}
            onChange={(e) => setNewPincode(e.target.value)}
            placeholder="PIN Code (e.g. 281001)"
            className="px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <input aria-label={"Additional Service Coverage Areas"}
            type="text"
            value={newArea}
            onChange={(e) => setNewArea(e.target.value)}
            placeholder="Area Name (e.g. Dampier Nagar)"
            className="px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
          <button
            type="button"
            onClick={handleAddCoverageArea}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Coverage Area
          </button>
        </div>
        {serviceAreas.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {serviceAreas.map((sa, idx) => (
              <div
                key={`${sa.pincode}-${sa.area}-${idx}`}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-slate-800">{sa.area}</span>
                  <span className="text-slate-500 ml-2 font-mono">PIN: {sa.pincode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCoverageArea(idx)}
                  aria-label={`Remove area ${sa.area}`}
                  className="text-slate-400 hover:text-red-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bio */}
      <div>
        <label htmlFor="prov-bio" className="block text-sm font-semibold text-slate-700 mb-2">
          Professional Bio &amp; Experience Summary
        </label>
        <textarea
          id="prov-bio"
          rows={3}
          value={values.bio || ''}
          onChange={(e) => setField('bio', e.target.value)}
          placeholder="Describe your craftsmanship, tools, and service experience..."
          className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
      </div>

      {/* Availability Toggle */}
      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
        <div>
          <span className="font-bold text-slate-800 block">Available for Immediate Service Orders</span>
          <span className="text-xs text-slate-500">
            Keep enabled to appear in customer searches and receive booking requests
          </span>
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={values.isAvailable !== false}
            onChange={(e) => setField('isAvailable', e.target.checked)}
            className="sr-only peer"
            aria-label="Available for Immediate Service Orders"
          />
          <div className="w-11 h-6 bg-slate-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
        </label>
      </div>
    </div>
  );
}

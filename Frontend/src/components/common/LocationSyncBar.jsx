import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  RefreshCw,
  Navigation,
  AlertTriangle,
  Edit3,
  X,
  ChevronDown,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Modal, TextInput, Alert, Button } from '../ui';
import { useLocationContext } from '../../context/LocationContext';

/**
 * Formats a concise deduplicated primary location label (e.g. "Ajhai Khurd, Mathura").
 */
function buildLocationHeadline(location) {
  if (!location) return '';
  const parts = [];
  const loc = (location.locality || '').trim();
  const city = (location.city || '').trim();
  if (loc) parts.push(loc);
  if (city && city.toLowerCase() !== loc.toLowerCase()) parts.push(city);
  const base = parts.join(', ');
  if (base) {
    return location.pincode ? `${base} (${location.pincode})` : base;
  }
  return location.address || '';
}

export default function LocationSyncBar({ variant = 'default', className = '' }) {
  const {
    location,
    loading,
    isLive,
    isFallback,
    error,
    refreshLocation,
    setManualLocation,
  } = useLocationContext();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    address: '',
    locality: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [savingManual, setSavingManual] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!dropdownOpen) return undefined;
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [dropdownOpen]);

  const openManualModal = () => {
    setDropdownOpen(false);
    setManualForm({
      address: location?.address || '',
      locality: location?.locality || '',
      city: location?.city || '',
      state: location?.state || '',
      pincode: location?.pincode || '',
    });
    setModalOpen(true);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setSavingManual(true);
    const saved = await setManualLocation(manualForm);
    setSavingManual(false);
    if (saved) setModalOpen(false);
  };

  const formatLastUpdated = (iso) => {
    if (!iso) return 'Just now';
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recent';
    }
  };

  const headline = buildLocationHeadline(location) || (loading ? 'Detecting location…' : 'Set service location');
  const fullAddress = location?.address || '';
  const statusDotClass = isLive
    ? 'bg-emerald-500'
    : isFallback
    ? 'bg-amber-500'
    : 'bg-slate-400';

  const renderModal = () => <Modal open={modalOpen} onClose={savingManual ? undefined : () => setModalOpen(false)} title="Update Service Address"><form onSubmit={handleManualSubmit} className="space-y-4"><TextInput label="Street / Building Address" required value={manualForm.address} onChange={e => setManualForm({...manualForm,address:e.target.value})}/><div className="grid sm:grid-cols-2 gap-4">{[['locality','Locality / Area'],['city','City'],['state','State'],['pincode','PIN Code (6 digits)']].map(([key,label])=><TextInput key={key} label={label} required={key==='city'||key==='pincode'} value={manualForm[key]} onChange={e=>setManualForm({...manualForm,[key]:e.target.value})} {...(key==='pincode'?{pattern:'[0-9]{6}',maxLength:6,inputMode:'numeric'}:{})}/>)}</div><Alert tone="info">This updates your active service location. Your permanent address is maintained separately.</Alert>{error&&<Alert tone="error">{error}</Alert>}<div className="flex justify-end gap-3"><Button variant="secondary" disabled={savingManual} onClick={()=>setModalOpen(false)}>Cancel</Button><Button type="submit" loading={savingManual}>Set Active Location</Button></div></form></Modal>;

  if (variant === 'header') {
    return (
      <>
        <div className={`relative ${className}`} ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setDropdownOpen((o) => !o)}
            aria-label="Change service location"
            aria-expanded={dropdownOpen}
            aria-haspopup="true"
            className="flex items-center gap-2.5 max-w-[260px] sm:max-w-sm px-2.5 py-1.5 rounded-xl hover:bg-slate-100/80 transition text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            <span className="w-8 h-8 rounded-lg bg-primary-50 text-primary-700 flex items-center justify-center shrink-0 relative">
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <MapPin className="w-4 h-4" aria-hidden="true" />
              )}
              <span
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${statusDotClass}`}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-900 truncate">{headline}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              </div>
              {fullAddress && (
                <p className="text-xs text-slate-500 truncate">{fullAddress}</p>
              )}
            </div>
          </button>

          {dropdownOpen && (
            <div
              role="dialog"
              aria-label="Service location options"
              className="absolute left-0 mt-2 w-[min(24rem,calc(100vw-2rem))] bg-white rounded-2xl border border-slate-200 shadow-xl z-50 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${statusDotClass}`} />
                  <span className="text-xs font-bold text-slate-900">
                    {isLive ? 'Live Location Active' : isFallback ? 'Saved Service Location' : 'Service Location'}
                  </span>
                </div>
                {location?.updatedAt && (
                  <span className="text-xs text-slate-400">
                    Updated {formatLastUpdated(location.updatedAt)}
                  </span>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 space-y-1">
                <p className="text-xs font-semibold text-slate-800">{headline}</p>
                {fullAddress && <p className="text-xs text-slate-500 leading-relaxed">{fullAddress}</p>}
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2 text-xs text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    refreshLocation();
                    setDropdownOpen(false);
                  }}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-xl transition disabled:opacity-50"
                >
                  <Navigation className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>{loading ? 'Detecting GPS…' : 'Use Current GPS Location'}</span>
                </button>
                <button
                  type="button"
                  onClick={openManualModal}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Change Address Manually</span>
                </button>
              </div>
            </div>
          )}
        </div>
        {renderModal()}
      </>
    );
  }

  return (
    <>
      <div
        className={`bg-white rounded-2xl border border-slate-200/80 px-4 py-3 shadow-xs ${className}`}
        role="region"
        aria-label="Service location"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-primary-50 text-primary-700 flex items-center justify-center shrink-0 relative">
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isLive ? (
                <Navigation className="w-4 h-4" />
              ) : (
                <MapPin className="w-4 h-4" />
              )}
              <span
                className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${statusDotClass}`}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 truncate">{headline}</p>
              {fullAddress && (
                <p className="text-xs text-slate-500 truncate" title={fullAddress}>
                  {fullAddress}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshLocation}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Detecting…' : 'Use GPS'}</span>
            </button>
            <button
              type="button"
              onClick={openManualModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 rounded-xl transition"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Change</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-amber-700">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              {error}
            </span>
            <button type="button" onClick={openManualModal} className="font-semibold underline ml-2 shrink-0">
              Edit address
            </button>
          </div>
        )}
      </div>
      {renderModal()}
    </>
  );
}

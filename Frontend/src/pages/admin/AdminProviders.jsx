import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  XCircle,
  Star,
  ShieldCheck,
  CalendarCheck,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Images,
} from 'lucide-react';
import api from '../../services/api';
import VerificationBadge from '../../components/common/VerificationBadge';
import PrivateImage from '../../components/common/PrivateImage';
import ProviderDocumentsModal from '../../components/admin/ProviderDocumentsModal';

const FILTER_OPTIONS = [
  { key: 'ACTIVE_VERIFIED', label: 'Active & Verified' },
  { key: 'PENDING', label: 'Pending Review' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'SUSPENDED', label: 'Suspended' },
  { key: '', label: 'All Providers' },
];

export default function AdminProviders() {
  const [loadFailure, setLoadFailure] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFilter =
    searchParams.get('filter') === 'active_verified' ? 'ACTIVE_VERIFIED' : '';

  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter);
  const [selectedProviderForDocs, setSelectedProviderForDocs] = useState(null);

  useEffect(() => {
    if (searchParams.get('filter') === 'active_verified') {
      setStatusFilter('ACTIVE_VERIFIED');
    }
  }, [searchParams]);

  const fetchProviders = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter === 'ACTIVE_VERIFIED') {
        params.verificationStatus = 'APPROVED';
        params.activeOnly = 'true';
      } else if (statusFilter) {
        params.verificationStatus = statusFilter;
      }

      const res = await api.get('/admin/providers', { params });
      const rows = Array.isArray(res.data) ? res.data : [];
      if (statusFilter === 'ACTIVE_VERIFIED') {
        setProviders(
          rows.filter(
            (p) =>
              (p.verificationStatus || '').toUpperCase() === 'APPROVED' &&
              (p.user?.accountStatus ?? 'ACTIVE').toUpperCase() === 'ACTIVE'
          )
        );
      } else {
        setProviders(rows);
      }
    } catch (err) {
      setLoadFailure({ error: err, retry: fetchProviders });
      console.error('Failed to load providers:', err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  const handleFilterChange = (nextFilter) => {
    setStatusFilter(nextFilter);
    if (nextFilter === 'ACTIVE_VERIFIED') {
      setSearchParams({ filter: 'active_verified' });
    } else {
      setSearchParams({});
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchProviders();
  };

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Provider Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Browse registered local technicians, active verified providers, and credential statuses
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            to="/admin/users?tab=customers"
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition-colors"
          >
            Active Customers
          </Link>
          <Link
            to="/admin/verifications"
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors flex items-center"
          >
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
            <span>Verification Desk</span>
          </Link>
        </div>
      </div>

      {/* Quick Separation Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-xs">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.key || 'ALL'}
            type="button"
            onClick={() => handleFilterChange(opt.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
              statusFilter === opt.key
                ? opt.key === 'ACTIVE_VERIFIED'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-primary-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by provider name, business name, or skill..."
            aria-label="Search providers"
            className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </form>

        <select
          aria-label="Provider verification filter"
          value={statusFilter}
          onChange={(e) => handleFilterChange(e.target.value)}
          className="text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          <option value="">All Verification Statuses</option>
          <option value="ACTIVE_VERIFIED">Active &amp; Verified Only</option>
          <option value="APPROVED">Approved / Verified</option>
          <option value="PENDING">Pending Review</option>
          <option value="REJECTED">Rejected</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      {/* Providers Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-slate-400">Loading service providers...</div>
      ) : providers.length === 0 ? (
        <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-100">
          No matching providers found
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {providers.map((p) => (
            <div
              key={p.id}
              className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {p.avatarUrl ? (
                      <PrivateImage
                        src={p.avatarUrl}
                        alt={p.fullName}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-primary-100 text-primary-700 font-bold flex items-center justify-center shrink-0">
                        {p.fullName?.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm truncate">{p.fullName}</h3>
                      <p className="text-xs font-semibold text-primary-600 truncate">
                        {p.businessName || p.primaryCategory || 'General Technician'}
                      </p>
                    </div>
                  </div>
                  <VerificationBadge verificationStatus={p.verificationStatus} />
                </div>

                <div className="mt-3 flex items-center space-x-3 text-xs text-slate-600">
                  <div className="flex items-center text-amber-500 font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400 mr-1" />
                    <span>{p.ratingAverage ? p.ratingAverage.toFixed(1) : 'New'}</span>
                    <span className="text-slate-400 font-normal ml-0.5">({p.ratingCount})</span>
                  </div>
                  <span className="text-slate-300">•</span>
                  <div className="text-slate-500">
                    <span className="font-bold text-slate-700">{p.experienceYears}</span> yrs exp
                  </div>
                  <span className="text-slate-300">•</span>
                  <div className="text-slate-500">
                    <span className="font-bold text-slate-700">{p._count?.bookings || 0}</span> jobs
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-500 border-t border-slate-50 pt-2.5">
                  <div className="flex items-center space-x-1.5">
                    <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{p.user?.email}</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="font-mono">{p.user?.phone || p.user?.mobile || 'N/A'}</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>
                      {p.city || p.currentLocation?.city || 'Area unset'}
                      {p.servicePincode ? ` (PIN: ${p.servicePincode}, ${p.serviceRadiusKm || 10} km)` : ''}
                    </span>
                  </div>
                </div>

                {p.skills && p.skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {p.skills.slice(0, 3).map((s, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 bg-slate-50 border border-slate-200/60 rounded-md text-xs text-slate-600"
                      >
                        {s}
                      </span>
                    ))}
                    {p.skills.length > 3 && (
                      <span className="text-xs text-slate-400 self-center">
                        +{p.skills.length - 3} more
                      </span>
                    )}
                  </div>
                )}
                {p.documents && p.documents.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <span>Saved Document Pictures ({p.documents.length})</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {p.documents.slice(0, 3).map((doc, idx) => {
                        const docId = doc.id || doc._id || `doc-${idx}`;
                        const docType = doc.documentType || doc.docType || 'DOC';
                        const frontSrc = doc.frontImageUrl || doc.documentUrl || doc.fileUrl;
                        return (
                          <button
                            key={docId}
                            type="button"
                            onClick={() => setSelectedProviderForDocs(p)}
                            className="group text-left rounded-xl border border-slate-200 bg-slate-50 p-1 hover:border-primary-300 transition-colors"
                          >
                            {frontSrc ? (
                              <PrivateImage
                                src={frontSrc}
                                alt={`${docType} preview`}
                                className="w-full h-12 object-cover rounded-lg bg-white"
                              />
                            ) : (
                              <div className="w-full h-12 rounded-lg bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                                No image
                              </div>
                            )}
                            <span className="block text-xs font-bold text-slate-700 truncate mt-1 px-0.5">
                              {docType}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedProviderForDocs(p)}
                  className="font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                >
                  <Images className="w-3.5 h-3.5" />
                  <span>View All Documents ({p.documents?.length || 0})</span>
                </button>
                {['PENDING', 'PENDING_REVIEW', 'PENDING_VERIFICATION'].includes(
                  (p.verificationStatus || '').toUpperCase()
                ) && (
                  <Link
                    to="/admin/verifications"
                    className="font-semibold text-primary-600 hover:text-primary-700 flex items-center"
                  >
                    <span>Review</span>
                    <ExternalLink className="w-3 h-3 ml-1" />
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ProviderDocumentsModal
        provider={selectedProviderForDocs}
        onClose={() => setSelectedProviderForDocs(null)}
      />
    </div>
  );
}

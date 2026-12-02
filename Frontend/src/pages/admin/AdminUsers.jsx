import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Users,
  Briefcase,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Mail,
  Phone,
  Star,
  MapPin,
  Images,
} from 'lucide-react';
import api from '../../services/api';
import PrivateImage from '../../components/common/PrivateImage';
import ProviderDocumentsModal from '../../components/admin/ProviderDocumentsModal';

const isUserActive = (userObj) => {
  if (!userObj) return false;
  if (userObj.isActive !== undefined) return Boolean(userObj.isActive);
  return (userObj.accountStatus || 'ACTIVE').toUpperCase() === 'ACTIVE';
};

export default function AdminUsers() {
  const [loadFailure, setLoadFailure] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'providers' ? 'providers' : 'customers';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [customers, setCustomers] = useState([]);
  const [verifiedProviders, setVerifiedProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [customerStatusFilter, setCustomerStatusFilter] = useState('true');
  const [updatingId, setUpdatingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [selectedProviderForDocs, setSelectedProviderForDocs] = useState(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab') === 'providers' ? 'providers' : 'customers';
    setActiveTab(paramTab);
  }, [searchParams]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setFeedback(null);
    setSearchParams({ tab: nextTab });
  };

  const fetchCustomers = useCallback(async () => {
    const params = { role: 'CUSTOMER' };
    if (search.trim()) params.search = search.trim();
    if (customerStatusFilter !== 'all') params.isActive = customerStatusFilter;

    const res = await api.get('/admin/users', { params });
    const rows = Array.isArray(res.data) ? res.data : [];
    const strictlyCustomers = rows.filter(
      (u) => (u.role || '').toUpperCase() === 'CUSTOMER'
    );
    setCustomers(
      customerStatusFilter === 'true'
        ? strictlyCustomers.filter((u) => isUserActive(u))
        : customerStatusFilter === 'false'
        ? strictlyCustomers.filter((u) => !isUserActive(u))
        : strictlyCustomers
    );
  }, [search, customerStatusFilter]);

  const fetchVerifiedProviders = useCallback(async () => {
    const params = {
      verificationStatus: 'APPROVED',
      activeOnly: 'true',
    };
    if (search.trim()) params.search = search.trim();

    const res = await api.get('/admin/providers', { params });
    const rows = Array.isArray(res.data) ? res.data : [];
    const strictlyActiveVerified = rows.filter(
      (p) =>
        (p.verificationStatus || '').toUpperCase() === 'APPROVED' &&
        isUserActive(p.user || { accountStatus: p.accountStatus, isActive: p.isActive })
    );
    setVerifiedProviders(strictlyActiveVerified);
  }, [search]);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    try {
      if (activeTab === 'customers') {
        await fetchCustomers();
      } else {
        await fetchVerifiedProviders();
      }
    } catch (err) {
      setLoadFailure({ error: err, retry: fetchDirectory });
      console.error('Failed to load admin directory:', err);
    } finally {
      setLoading(false);
    }
  }, [activeTab, fetchCustomers, fetchVerifiedProviders]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchDirectory();
  };

  const handleToggleStatus = async (userId, email, currentlyActive) => {
    if (!userId) return;
    const nextStatus = !currentlyActive;
    const confirmMsg = nextStatus
      ? `Reactivate account for ${email}?`
      : `Are you sure you want to suspend account for ${email}?`;

    if (!window.confirm(confirmMsg)) return;

    setUpdatingId(userId);
    setFeedback(null);

    try {
      await api.patch(`/admin/users/${userId}/status`, { isActive: nextStatus });
      setFeedback({
        type: 'success',
        message: `Account for ${email} marked as ${nextStatus ? 'ACTIVE' : 'SUSPENDED'}.`,
      });
      await fetchDirectory();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to update user status',
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const getCustomerName = (user) => {
    if (user.customerProfile?.fullName) return user.customerProfile.fullName;
    if (user.fullName) return user.fullName;
    return user.email ? user.email.split('@')[0] : 'Customer';
  };

  const activeListCount =
    activeTab === 'customers' ? customers.length : verifiedProviders.length;

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {activeTab === 'customers' ? 'Active Customers Directory' : 'Active & Verified Providers'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {activeTab === 'customers'
              ? 'Customer accounts only — separated from service provider accounts.'
              : 'Approved and active technician accounts only — separated from customer accounts.'}
          </p>
        </div>
        <div className="text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-xl border border-slate-200 self-start sm:self-auto">
          {activeTab === 'customers' ? 'Customers Shown:' : 'Verified Providers Shown:'}{' '}
          <span className="font-bold text-primary-600">{activeListCount}</span>
        </div>
      </div>

      {/* Strict Separation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-100 shadow-xs">
        <button
          type="button"
          onClick={() => handleTabChange('customers')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
            activeTab === 'customers'
              ? 'bg-primary-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Active Customers</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('providers')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
            activeTab === 'providers'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Active &amp; Verified Providers</span>
        </button>

        <Link
          to="/admin/providers"
          className="ml-auto text-xs font-semibold text-primary-600 hover:text-primary-700 px-3 py-2"
        >
          All Provider Applications &rarr;
        </Link>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mr-2 text-red-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-xs flex flex-col md:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            aria-label={activeTab === 'customers' ? 'Search customers' : 'Search providers'}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'customers'
                ? 'Search active customers by name, email, or phone...'
                : 'Search active & verified providers by name, category, or city...'
            }
            className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </form>

        <div className="flex items-center gap-2">
          {activeTab === 'customers' && (
            <select
              aria-label="Customer account status filter"
              value={customerStatusFilter}
              onChange={(e) => setCustomerStatusFilter(e.target.value)}
              className="text-xs px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="true">Active Customers Only</option>
              <option value="false">Suspended Customers</option>
              <option value="all">All Customers</option>
            </select>
          )}

          <button
            type="button"
            onClick={fetchDirectory}
            title="Refresh Directory"
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400">
            {activeTab === 'customers'
              ? 'Loading customer records...'
              : 'Loading active & verified providers...'}
          </div>
        ) : activeTab === 'customers' ? (
          customers.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400">
              No matching customer accounts found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-xs">
                    <th className="py-3.5 px-4">Customer</th>
                    <th className="py-3.5 px-4">Contact Details</th>
                    <th className="py-3.5 px-4">Account Verification</th>
                    <th className="py-3.5 px-4">Joined Date</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {customers.map((u) => {
                    const active = isUserActive(u);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{getCustomerName(u)}</div>
                          <div className="text-xs text-amber-700 font-semibold mt-0.5">
                            CUSTOMER • {u.id?.slice(0, 8)}...
                          </div>
                        </td>
                        <td className="py-3.5 px-4 space-y-0.5">
                          <div className="flex items-center text-xs text-slate-600">
                            <Mail className="w-3 h-3 mr-1 text-slate-400" />
                            <span>{u.email}</span>
                          </div>
                          <div className="flex items-center text-xs text-slate-500 font-mono">
                            <Phone className="w-3 h-3 mr-1 text-slate-400" />
                            <span>{u.phone || u.mobile || 'N/A'}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          {u.isVerified ? (
                            <span className="inline-flex items-center text-emerald-700 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Email/Phone Verified
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">Standard</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-500">
                          {u.createdAt
                            ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                              active
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}
                          >
                            {active ? 'ACTIVE' : 'SUSPENDED'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={updatingId === u.id}
                            onClick={() => handleToggleStatus(u.id, u.email, active)}
                            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors disabled:opacity-50 ${
                              active
                                ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                            }`}
                          >
                            {updatingId === u.id
                              ? 'Processing...'
                              : active
                              ? 'Suspend'
                              : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : verifiedProviders.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No active &amp; verified providers found
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-emerald-50/50 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-xs">
                  <th className="py-3.5 px-4">Verified Provider</th>
                  <th className="py-3.5 px-4">Service Category</th>
                  <th className="py-3.5 px-4">Contact Details</th>
                  <th className="py-3.5 px-4">Location &amp; Rating</th>
                  <th className="py-3.5 px-4">Document Pictures</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {verifiedProviders.map((p) => {
                  const providerUserId = p.user?.id || p.user?._id || p.userId;
                  const providerEmail = p.user?.email || 'provider@sevasetu.com';
                  const providerPhone = p.user?.phone || p.user?.mobile || 'N/A';
                  const docs = Array.isArray(p.documents) ? p.documents : [];
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {p.avatarUrl ? (
                            <PrivateImage
                              src={p.avatarUrl}
                              alt={p.fullName}
                              className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : null}
                          <div>
                            <div className="font-bold text-slate-900">{p.fullName}</div>
                            <div className="text-xs text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
                              <Briefcase className="w-3 h-3" />
                              <span>{p.businessName || 'Verified Service Pro'}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {p.primaryCategory || 'General Technician'}
                        </div>
                        <div className="text-xs text-slate-400">
                          {p.experienceYears || 0} yrs experience
                        </div>
                      </td>
                      <td className="py-3.5 px-4 space-y-0.5">
                        <div className="flex items-center text-xs text-slate-600">
                          <Mail className="w-3 h-3 mr-1 text-slate-400" />
                          <span>{providerEmail}</span>
                        </div>
                        <div className="flex items-center text-xs text-slate-500 font-mono">
                          <Phone className="w-3 h-3 mr-1 text-slate-400" />
                          <span>{providerPhone}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 space-y-0.5">
                        <div className="flex items-center text-xs text-slate-600">
                          <MapPin className="w-3 h-3 mr-1 text-slate-400" />
                          <span>{p.city || 'Local Service Area'}</span>
                        </div>
                        <div className="flex items-center text-xs text-amber-600 font-bold">
                          <Star className="w-3 h-3 mr-1 fill-amber-400 text-amber-500" />
                          <span>{p.ratingAverage ? p.ratingAverage.toFixed(1) : 'New'}</span>
                          <span className="text-slate-400 font-normal ml-1">
                            ({p.ratingCount || 0})
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          {docs.slice(0, 3).map((doc, idx) => {
                            const frontSrc = doc.frontImageUrl || doc.documentUrl || doc.fileUrl;
                            if (!frontSrc) return null;
                            return (
                              <button
                                key={doc.id || doc._id || `doc-${idx}`}
                                type="button"
                                onClick={() => setSelectedProviderForDocs(p)}
                                title={doc.documentType || doc.docType || 'Document'}
                                className="rounded-md overflow-hidden border border-slate-200 hover:border-primary-400 shrink-0"
                              >
                                <PrivateImage
                                  src={frontSrc}
                                  alt={`${doc.documentType || 'Document'} picture`}
                                  className="w-8 h-8 object-cover"
                                />
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setSelectedProviderForDocs(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors"
                          >
                            <Images className="w-3 h-3" />
                            <span>View Docs ({docs.length})</span>
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3 mr-1" />
                            VERIFIED
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            ACTIVE
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        {providerUserId && (
                          <button
                            type="button"
                            disabled={updatingId === providerUserId}
                            onClick={() =>
                              handleToggleStatus(providerUserId, providerEmail, true)
                            }
                            className="px-3 py-1.5 rounded-xl font-bold text-xs transition-colors disabled:opacity-50 bg-red-50 text-red-700 hover:bg-red-100 border border-red-200"
                          >
                            {updatingId === providerUserId ? 'Processing...' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <ProviderDocumentsModal
        provider={selectedProviderForDocs}
        onClose={() => setSelectedProviderForDocs(null)}
      />
    </div>
  );
}

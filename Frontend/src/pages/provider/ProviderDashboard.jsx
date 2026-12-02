import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  Star,
  ShieldCheck,
  ArrowRight,
  User,
  Wrench,
  FileText,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import VerificationBadge from '../../components/common/VerificationBadge';
import { ErrorState, LoadingGrid, EmptyState, LinkButton, DashboardStatCard, ConfirmDialog, TextArea } from '../../components/ui';
import { useToast } from '../../context/ToastContext';

export default function ProviderDashboard() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(() => user?.providerProfile || null);
  const [bookings, setBookings] = useState([]);
  const [earnings, setEarnings] = useState({ totalEarnings: 0 });
  const [openRequests, setOpenRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [confirmJob, setConfirmJob] = useState(null);
  const [reason, setReason] = useState('');
  const [acting, setActing] = useState(false);
  const toast = useToast();

  const fetchDashboard = async () => {
    setLoading(true); setLoadError(null);
    try {
      const [profResult, bookResult, earnResult, reqResult] = await Promise.allSettled([
        api.get('/providers/profile/me'),
        api.get('/bookings'),
        api.get('/providers/earnings/my'),
        api.get('/service-requests?status=OPEN'),
      ]);

      const failures = [profResult, bookResult, earnResult, reqResult].filter(r => r.status === 'rejected');
      if (failures.length) setLoadError(new Error('Some workspace information could not be loaded. Please retry.'));
      if (profResult.status === 'fulfilled' && profResult.value?.data) {
        setProfile(profResult.value.data);
      }
      if (bookResult.status === 'fulfilled') {
        const bData = bookResult.value?.data;
        setBookings(Array.isArray(bData) ? bData : bData?.bookings || []);
      }
      if (earnResult.status === 'fulfilled') {
        const eData = earnResult.value?.data;
        setEarnings({ ...(eData?.summary || eData), totalEarnings: eData?.summary?.providerNetEarnings ?? eData?.totalEarnings ?? 0 });
      }
      if (reqResult.status === 'fulfilled') {
        setOpenRequests(Array.isArray(reqResult.value?.data) ? reqResult.value.data : []);
      }
    } catch (err) {
      setLoadError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    refreshUser?.();
  }, []);

  const handleAccept = async (bookingId) => {
    try {
      await api.patch(`/bookings/${bookingId}/accept`);
      fetchDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to accept booking');
    }
  };

  const handleReject = id => { setReason(''); setConfirmJob({id,type:'reject'}); };
  const handleCompleteWork = id => setConfirmJob({id,type:'complete'});
  const confirmAction = async () => {
    if (acting || (confirmJob.type === 'reject' && !reason.trim())) return;
    setActing(true);
    try {
      await api.patch(
        `/bookings/${confirmJob.id}/${confirmJob.type}`,
        confirmJob.type === 'reject' ? { reason: reason.trim() } : { cashCollected: false }
      );
      const job = confirmJob; setConfirmJob(null);
      if (job.type === 'complete') navigate(`/provider/bookings/${job.id}?receivePayment=1`);
      else { toast.success('Booking request declined'); fetchDashboard(); }
    } catch(err) { toast.error(err.message || 'Could not update booking'); }
    finally { setActing(false); }
  };

  const pendingBookings = bookings.filter((b) => b.status === 'PENDING');
  const ongoingBookings = bookings.filter((b) => ['ACCEPTED', 'IN_PROGRESS'].includes(b.status));
  const completedBookings = bookings.filter((b) => b.status === 'COMPLETED');

  const activeProfile = profile || user?.providerProfile;
  const effectiveVerificationStatus =
    activeProfile?.verificationStatus || user?.providerProfile?.verificationStatus;
  const isVerified = effectiveVerificationStatus === 'APPROVED';

  return (
    <div className="space-y-8">
      <ConfirmDialog open={!!confirmJob} title={confirmJob?.type === 'reject' ? 'Decline this booking?' : 'Complete this service?'} message={confirmJob?.type === 'reject' ? 'Let the customer know why you cannot take this request.' : 'Confirm that the service has been completed. The booking will be updated and you can rate the customer.'} confirmLabel={confirmJob?.type === 'reject' ? 'Decline booking' : 'Complete service'} tone={confirmJob?.type === 'reject' ? 'danger' : 'primary'} loading={acting} onCancel={() => setConfirmJob(null)} onConfirm={confirmAction}>{confirmJob?.type === 'reject' && <TextArea label="Reason" required value={reason} onChange={e=>setReason(e.target.value)} className="mt-4" hint="A reason is required before declining."/>}</ConfirmDialog>
      {loadError && <ErrorState error={loadError} onRetry={fetchDashboard}/>}
      {loading && <LoadingGrid count={4} columns="sm:grid-cols-2 xl:grid-cols-4"/>}
      {/* Top Banner with Verification Badge */}
      <div className="dashboard-banner rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {activeProfile?.avatarUrl || user?.avatarUrl ? (
            <img
              src={activeProfile?.avatarUrl || user?.avatarUrl}
              alt={activeProfile?.fullName || 'Provider'}
              className="w-16 h-16 rounded-2xl object-cover border border-primary-700/60 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-primary-800/70 border border-primary-600/40 text-coral-300 font-bold text-xl flex items-center justify-center shrink-0">
              {(activeProfile?.fullName || user?.fullName || user?.email || 'P').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-coral-300 bg-coral-500/15 px-2.5 py-0.5 rounded-full border border-coral-400/30">
                Provider Workstation
              </span>
              <VerificationBadge verificationStatus={effectiveVerificationStatus} showSubtext={!isVerified} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {activeProfile?.fullName || user?.fullName || user?.email}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              {activeProfile?.businessName || activeProfile?.primaryCategory || 'Service Professional'}
              {activeProfile?.servicePincode ? ` • Pincode: ${activeProfile.servicePincode}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/provider/services/add"
            className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white font-semibold text-sm rounded-xl shadow-xs transition"
          >
            + Add Service
          </Link>
          <Link
            to="/provider/quotations"
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs rounded-xl transition"
          >
            Quotation Requests ({openRequests.length})
          </Link>
        </div>
      </div>

      {!isVerified && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between text-xs text-amber-800">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Your profile is currently awaiting document verification from the SevaSetu admin desk.
            </span>
          </div>
          <Link
            to="/provider/verification"
            className="font-bold underline text-amber-900 shrink-0 ml-2"
          >
            Upload Documents
          </Link>
        </div>
      )}

      {!loading && !loadError && <section aria-label="Professional activity" className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4"><DashboardStatCard icon={DollarSign} label="Net Earnings" value={new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(earnings.totalEarnings)} to="/provider/earnings"/><DashboardStatCard icon={Star} label="Customer Rating" value={profile?.ratingAverage ? Number(profile.ratingAverage).toFixed(1) : 'New'} detail="Based on available customer reviews" to="/provider/reviews"/><DashboardStatCard icon={Clock} label="Pending Requests" value={pendingBookings.length} to="/provider/bookings"/><DashboardStatCard icon={CheckCircle2} label="Completed Jobs" value={completedBookings.length} to="/provider/bookings"/></section>}
      {!loading && !loadError && !bookings.length && <EmptyState icon={CalendarCheck} title="Your next opportunity starts here." description="New booking requests will appear here. Keep your services and availability up to date." action={<LinkButton to="/provider/services" variant="secondary">Manage my services</LinkButton>}/>}

      {/* Pending Booking Requests with 1-Click Action */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Incoming Booking Requests</h2>
          <Link to="/provider/bookings" className="text-xs font-semibold text-primary-600 hover:underline">
            View All Bookings
          </Link>
        </div>

        {pendingBookings.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400 space-y-1">
            <Clock className="w-8 h-8 text-slate-300 mx-auto mb-1" />
            <p className="font-semibold text-slate-700">No pending booking requests right now.</p>
            <p>You will receive priority notifications when customers schedule jobs in your area.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingBookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                      #{b.bookingNumber} • {b.bookingType}
                    </span>
                    <h4 className="font-bold text-slate-900 text-base mt-1">{b.service?.name}</h4>
                  </div>
                  <span className="text-base font-extrabold text-slate-900">₹{b.totalAmount}</span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                  {b.problemDescription}
                </p>

                <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 space-y-1">
                  <p>
                    <strong>Scheduled:</strong> {new Date(b.bookingDate).toLocaleDateString()} ({b.timeSlot})
                  </p>
                  <p>
                    <strong>Address:</strong> {b.serviceAddress}
                  </p>
                </div>

                <div className="pt-2 flex space-x-2">
                  <button
                    onClick={() => handleReject(b.id)}
                    className="flex-1 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded-xl transition border border-red-200"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => handleAccept(b.id)}
                    className="flex-1 py-2 text-xs font-bold text-white bg-primary-600 hover:bg-primary-700 rounded-xl shadow-xs transition"
                  >
                    Accept Booking
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ongoing / Accepted Jobs */}
      {ongoingBookings.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Jobs in Progress</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ongoingBookings.map((b) => (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex items-center justify-between"
              >
                <div>
                  <span className="text-xs font-bold uppercase text-primary-700 bg-primary-50 px-2 py-0.5 rounded">
                    {b.status}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm mt-1">{b.service?.name}</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Customer: {b.customer?.fullName} • ₹{b.totalAmount}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {b.status === 'IN_PROGRESS' && (
                    <button
                      type="button"
                      onClick={() => handleCompleteWork(b.id)}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-xs transition"
                    >
                      Complete Work
                    </button>
                  )}
                  <Link
                    to={`/provider/bookings/${b.id}`}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-xs transition"
                  >
                    Manage Job
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

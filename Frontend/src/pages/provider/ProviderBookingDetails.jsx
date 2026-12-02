import { PageLoadError } from '../../components/ui/Feedback';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  MapPin,
  Phone,
  ArrowLeft,
  Star,
} from 'lucide-react';
import api from '../../services/api';
import ReviewForm from '../../components/customer/ReviewForm';
import ReceivePaymentPanel from '../../components/provider/ReceivePaymentPanel';
import { Modal, RatingStars } from '../../components/ui';
import { paymentMethodLabel } from '../../utils/customer';

export default function ProviderBookingDetails() {
  const [loadFailure, setLoadFailure] = useState(null);
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const shouldAutoRate = searchParams.get('rateCustomer') === '1';
  const shouldAutoReceivePayment = searchParams.get('receivePayment') === '1';
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');
  const [showRateCustomer, setShowRateCustomer] = useState(false);

  const fetchBooking = async () => {
    try {
      const res = await api.get(`/bookings/${id}`);
      const loaded = res.data;
      setBooking(loaded);
      if (shouldAutoRate && loaded?.status === 'COMPLETED' && !loaded?.providerReview) {
        setShowRateCustomer(true);
      }
    } catch (err) {
      setLoadFailure({ error: err, retry: fetchBooking });
      console.error('Failed to load booking:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooking();
  }, [id]);

  const handleStatusUpdate = async (action) => {
    setActionError('');
    setActionSuccess('');
    try {
      const bookingId = booking.id || booking._id;
      if (action === 'accept') {
        await api.patch(`/bookings/${bookingId}/accept`);
        setActionSuccess('Booking accepted! Customer has been notified.');
      } else if (action === 'reject') {
        const reason = prompt('Reason for rejecting:', 'Schedule conflict');
        if (!reason) return;
        await api.patch(`/bookings/${bookingId}/reject`, { reason });
        setActionSuccess('Booking rejected.');
      } else if (action === 'start') {
        await api.patch(`/bookings/${bookingId}/start`);
        setActionSuccess('Work marked as IN PROGRESS.');
      } else if (action === 'complete') {
        if (!window.confirm('Mark this job as completed? The 30-day warranty will be generated.')) return;
        await api.patch(`/bookings/${bookingId}/complete`, { cashCollected: false });
        setActionSuccess('Job completed! Select a payment method below to accept payment from the customer.');
      }
      fetchBooking();
    } catch (err) {
      setActionError(err.message || 'Action failed');
    }
  };

  if (loadFailure) return <PageLoadError error={loadFailure.error} onRetry={() => { setLoadFailure(null); loadFailure.retry(); }} />;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 text-center bg-white rounded-2xl border border-slate-200">
        <h2 className="text-xl font-bold text-slate-800">Booking Not Found</h2>
        <Link to="/provider/bookings" className="mt-4 inline-block px-4 py-2 bg-primary-600 text-white rounded-xl text-xs font-semibold">
          Return to Bookings
        </Link>
      </div>
    );
  }

  const canRateCustomer = booking.status === 'COMPLETED' && !booking.providerReview;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/provider/bookings"
          className="inline-flex items-center text-xs font-semibold text-slate-600 hover:text-primary-600 transition"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Jobs List
        </Link>
        <span className="text-xs font-mono font-bold text-slate-500">
          Booking #{booking.bookingNumber}
        </span>
      </div>

      {actionSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-2xl flex items-center">
          <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-2xl flex items-center">
          <AlertCircle className="w-4 h-4 mr-2 text-red-600 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Main Info */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex items-start justify-between pb-4 border-b border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase text-primary-700 bg-primary-50 px-2.5 py-0.5 rounded">
              {booking.service?.name}
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-1">
              Job Value: ₹{booking.totalAmount}
            </h1>
          </div>
          <span className="px-3 py-1 bg-amber-50 text-amber-800 text-xs font-bold uppercase rounded-full border border-amber-200">
            {booking.status}
          </span>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-700">Quick Work Status Actions:</span>
          <div className="flex flex-wrap gap-2">
            {booking.status === 'PENDING' && (
              <>
                <button
                  onClick={() => handleStatusUpdate('reject')}
                  className="px-4 py-2 border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs rounded-xl"
                >
                  Reject Request
                </button>
                <button
                  onClick={() => handleStatusUpdate('accept')}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm rounded-xl shadow-xs"
                >
                  Accept Booking
                </button>
              </>
            )}

            {booking.status === 'ACCEPTED' && (
              <button
                onClick={() => handleStatusUpdate('start')}
                className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm rounded-xl shadow-xs"
              >
                Mark Work Started (IN PROGRESS)
              </button>
            )}

            {booking.status === 'IN_PROGRESS' && (
              <button
                onClick={() => handleStatusUpdate('complete')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-xs"
              >
                Mark Job Completed & Close
              </button>
            )}

            {booking.status === 'COMPLETED' && (
              <span className="text-xs font-bold text-emerald-700 flex items-center">
                <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-600" /> Job Completed
              </span>
            )}
          </div>
        </div>

        {/* Payment Receive / Receipt Section (After Work Completion) */}
        {booking.status === 'COMPLETED' && !booking.isPaid && (
          <ReceivePaymentPanel
            booking={booking}
            autoFocus={shouldAutoReceivePayment}
            onPaymentReceived={(updatedBooking, method) => {
              const label = method === 'CASH' ? 'Cash' : paymentMethodLabel(method);
              setBooking((prev) => ({
                ...prev,
                ...(updatedBooking || {}),
                isPaid: true,
                paymentStatus: 'PAID',
                paymentMethod: updatedBooking?.paymentMethod || method,
                collectionStatus: 'CONFIRMED',
              }));
              setActionSuccess(`Payment of ₹${booking.totalAmount} received via ${label}!`);
              if (shouldAutoReceivePayment) setSearchParams({}, { replace: true });
              if (!booking.providerReview) {
                setShowRateCustomer(true);
              }
            }}
          />
        )}

        {booking.status === 'COMPLETED' && booking.isPaid && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-emerald-900">Payment Received</p>
                <p className="text-xs text-emerald-700">
                  ₹{booking.totalAmount} settled via {paymentMethodLabel(booking.paymentMethod)}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-emerald-700 text-xs font-bold uppercase">
              PAID
            </span>
          </div>
        )}

        {/* Customer & Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-400 uppercase">Customer Information</span>
              {booking.customer?.ratingCount > 0 && (
                <RatingStars value={booking.customer.ratingAverage} count={booking.customer.ratingCount} />
              )}
            </div>
            <p className="text-sm font-bold text-slate-900">{booking.customer?.fullName}</p>
            {booking.customer?.user?.phone && (
              <a
                href={`tel:${booking.customer.user.phone}`}
                className="inline-flex items-center text-primary-600 font-bold hover:underline"
              >
                <Phone className="w-3.5 h-3.5 mr-1" /> Call: {booking.customer.user.phone}
              </a>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <span className="text-xs font-bold text-slate-400 uppercase">Location & Slot</span>
            <p className="font-semibold text-slate-800 flex items-start">
              <MapPin className="w-3.5 h-3.5 text-primary-600 mr-1 mt-0.5 shrink-0" />
              <span>{booking.serviceAddress} {booking.addressPincode ? `(PIN: ${booking.addressPincode})` : ''}</span>
            </p>
            <p className="text-slate-600">
              {new Date(booking.bookingDate).toLocaleDateString()} • {booking.timeSlot}
            </p>
          </div>
        </div>

        {/* Problem Description */}
        <div>
          <h4 className="font-bold text-slate-900 text-xs mb-1.5">Problem Reported by Customer:</h4>
          <p className="text-xs text-slate-700 bg-slate-50 p-4 rounded-2xl border border-slate-100 leading-relaxed">
            {booking.problemDescription}
          </p>
        </div>

        {/* Two-Way Rating Section (Provider Rates Customer) */}
        {booking.status === 'COMPLETED' && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            {canRateCustomer && !showRateCustomer && (
              <div className="p-4 bg-primary-50/70 border border-primary-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-500" />
                    Rate Your Customer
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Share your feedback on customer communication, cooperation, and readiness.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRateCustomer(true)}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold rounded-xl shrink-0"
                >
                  Rate Customer
                </button>
              </div>
            )}

            <Modal
              open={canRateCustomer && showRateCustomer}
              onClose={() => {
                setShowRateCustomer(false);
                if (shouldAutoRate) setSearchParams({}, { replace: true });
              }}
              title={`Rate Customer: ${booking.customer?.fullName || 'Customer'}`}
            >
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Service work is completed. Please rate your experience with{' '}
                  <span className="font-semibold text-slate-800">{booking.customer?.fullName || 'this customer'}</span>.
                </p>
                <ReviewForm
                  bookingId={booking.id || booking._id}
                  direction="PROVIDER_TO_CUSTOMER"
                  onCancel={() => {
                    setShowRateCustomer(false);
                    if (shouldAutoRate) setSearchParams({}, { replace: true });
                  }}
                  onSubmitted={(review) => {
                    setShowRateCustomer(false);
                    if (shouldAutoRate) setSearchParams({}, { replace: true });
                    setBooking((b) => ({ ...b, providerReview: review }));
                    setActionSuccess('Customer rating submitted successfully!');
                  }}
                />
              </div>
            </Modal>

            {booking.providerReview && (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                <h4 className="text-xs font-bold text-slate-900">Your Rating for Customer</h4>
                <RatingStars value={booking.providerReview.rating} />
                {booking.providerReview.comment && (
                  <p className="text-xs text-slate-600 mt-1">{booking.providerReview.comment}</p>
                )}
              </div>
            )}

            {booking.review && (
              <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-2xl space-y-1">
                <h4 className="text-xs font-bold text-emerald-950">Customer's Review for You</h4>
                <RatingStars value={booking.review.rating} />
                {booking.review.comment && (
                  <p className="text-xs text-slate-700 mt-1">{booking.review.comment}</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

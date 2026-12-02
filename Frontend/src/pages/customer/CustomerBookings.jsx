import React, { useEffect, useMemo } from 'react';
import { CalendarCheck, Plus } from 'lucide-react';
import { Alert, Button, PageHeader, Tabs, LoadingList, ErrorState, EmptyState, LinkButton, Pagination } from '../../components/ui';
import BookingCard from '../../components/customer/BookingCard';
import useAsync from '../../hooks/useAsync';
import useUrlFilters from '../../hooks/useUrlFilters';
import { useLanguage } from '../../context/LanguageContext';
import { bookingApi } from '../../services/customerApi';
import { filterBookings, getId, paginate } from '../../utils/customer';

const TAB_KEYS = [
  ['upcoming', 'tabUpcoming'],
  ['pending', 'tabPending'],
  ['active', 'tabActive'],
  ['completed', 'tabCompleted'],
  ['cancelled', 'tabCancelled'],
  ['all', 'tabAll'],
];
const PAGE_SIZE = 10;

export default function CustomerBookings() {
  const { t } = useLanguage();
  const [filters, setFilters] = useUrlFilters({ tab: 'upcoming', page: 1 });
  const { data, setData, loading, error, reload } = useAsync(() => bookingApi.mine(), [], { initialData: [] });

  // Silently sync booking status changes (ongoing / completed) in real time
  useEffect(() => {
    let active = true;
    const silentRefresh = async () => {
      try {
        const latest = await bookingApi.mine();
        if (active && Array.isArray(latest)) {
          setData(latest);
        }
      } catch {
        // ignore background refresh error
      }
    };
    const timer = setInterval(silentRefresh, 10000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') silentRefresh();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [setData]);

  const bookings = data || [];
  const activeCount = useMemo(() => filterBookings(bookings, 'active').length, [bookings]);
  const inProgressCount = useMemo(() => bookings.filter((b) => b.status === 'IN_PROGRESS').length, [bookings]);
  const completedCount = useMemo(() => filterBookings(bookings, 'completed').length, [bookings]);

  const tabs = useMemo(
    () =>
      TAB_KEYS.map(([key, labelKey]) => ({
        key,
        label: t(labelKey),
        count: loading ? undefined : key === 'all' ? bookings.length : filterBookings(bookings, key).length,
      })),
    [bookings, loading, t]
  );

  const visible = useMemo(() => {
    const list = filters.tab === 'all' ? bookings : filterBookings(bookings, filters.tab);
    if (filters.tab === 'upcoming') {
      return [...list].sort((a, b) => new Date(a.bookingDate) - new Date(b.bookingDate));
    }
    if (filters.tab === 'completed') {
      return [...list].sort(
        (a, b) =>
          new Date(b.updatedAt || b.completedAt || b.bookingDate) -
          new Date(a.updatedAt || a.completedAt || a.bookingDate)
      );
    }
    return list;
  }, [bookings, filters.tab]);
  const paged = paginate(visible, filters.page, PAGE_SIZE);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('bookingsTitle')}
        actions={
          <LinkButton to="/customer/book" icon={Plus}>
            {t('bookAService')}
          </LinkButton>
        }
      />
      {!loading && inProgressCount > 0 && filters.tab !== 'active' && filters.tab !== 'all' && (
        <Alert
          tone="info"
          title={`${inProgressCount} booking${inProgressCount === 1 ? ' is' : 's are'} currently in progress`}
          action={
            <Button size="sm" onClick={() => setFilters({ tab: 'active' })}>
              View Active
            </Button>
          }
        >
          Your ongoing service booking is saved under Active &amp; All Bookings.
        </Alert>
      )}
      <Tabs
        tabs={tabs}
        active={filters.tab}
        onChange={(tab) => setFilters({ tab })}
        label="Booking status"
        idPrefix="booking-tab"
      />
      <div id="booking-tab-panel" role="tabpanel" aria-labelledby={`booking-tab-${filters.tab}`} aria-busy={loading}>
        {loading ? (
          <LoadingList label="Loading bookings…" />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} title="Could not load your bookings" />
        ) : paged.items.length === 0 ? (
          bookings.length > 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title={`No bookings in "${t(TAB_KEYS.find(([k]) => k === filters.tab)?.[1] || 'tabAll')}"`}
              description={`You have ${activeCount} ongoing/active and ${completedCount} completed booking(s) saved in My Bookings.`}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {activeCount > 0 && (
                    <Button size="sm" onClick={() => setFilters({ tab: 'active' })}>
                      View Ongoing ({activeCount})
                    </Button>
                  )}
                  {completedCount > 0 && (
                    <Button size="sm" variant="secondary" onClick={() => setFilters({ tab: 'completed' })}>
                      View Completed ({completedCount})
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setFilters({ tab: 'all' })}>
                    View All ({bookings.length})
                  </Button>
                </div>
              }
            />
          ) : (
            <EmptyState
              icon={CalendarCheck}
              title={t('noBookings')}
              description="When you book a service it will appear here."
              action={<LinkButton to="/customer/services">{t('servicesTitle')}</LinkButton>}
            />
          )
        ) : (
          <>
            <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {paged.items.map((b) => (
                <li key={getId(b)}>
                  <BookingCard booking={b} />
                </li>
              ))}
            </ul>
            <Pagination
              page={paged.page}
              totalPages={paged.totalPages}
              onChange={(p) => setFilters({ page: p }, { resetPage: false })}
              label="Booking pages"
            />
          </>
        )}
      </div>
    </div>
  );
}

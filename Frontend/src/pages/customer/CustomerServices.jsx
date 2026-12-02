import React, { useMemo } from 'react';
import { Users, Search } from 'lucide-react';
import {
  PageHeader,
  LoadingGrid,
  ErrorState,
  EmptyState,
  Pagination,
  Button,
  LinkButton,
} from '../../components/ui';
import ProviderCard from '../../components/customer/ProviderCard';
import useAsync from '../../hooks/useAsync';
import useUrlFilters from '../../hooks/useUrlFilters';
import { useLanguage } from '../../context/LanguageContext';
import { useLocationContext } from '../../context/LocationContext';
import { catalogApi, providerApi } from '../../services/customerApi';
import { getId, isProviderVerified, paginate, providerStartingPrice } from '../../utils/customer';

const PAGE_SIZE = 9;
const DEFAULTS = {
  search: '',
  serviceId: '',
  category: '',
  minPrice: '',
  maxPrice: '',
  minRating: '',
  verified: false,
  page: 1,
};

const includesCI = (haystack, needle) => (haystack || '').toLowerCase().includes(needle.toLowerCase());

/**
 * Resolves the best booking URL for a provider card in Browse Services.
 * Uses the selected/matched service when known, or falls back to /customer/book?providerId=...
 * so customers can book any verified provider directly from Browse Services.
 */
export function resolveProviderBookTarget(provider, filters = {}) {
  const pid = getId(provider);
  if (filters.serviceId) {
    return `/customer/book/${filters.serviceId}?providerId=${pid}`;
  }
  if (provider?.matchedService?.serviceId) {
    return `/customer/book/${provider.matchedService.serviceId}?providerId=${pid}`;
  }

  const offered = (provider?.services || [])
    .map((ps) => ({
      serviceId: ps?.serviceId || getId(ps?.service),
      name: ps?.service?.name || ps?.serviceName || '',
      categoryId: ps?.categoryId || getId(ps?.service?.category),
      categoryName: ps?.service?.category?.name || '',
    }))
    .filter((item) => item.serviceId);

  if (filters.search) {
    const q = filters.search.trim();
    const matched = offered.filter((item) => includesCI(item.name, q) || includesCI(item.categoryName, q));
    if (matched.length === 1) {
      return `/customer/book/${matched[0].serviceId}?providerId=${pid}`;
    }
  }

  if (filters.category) {
    const matched = offered.filter(
      (item) => item.categoryId === filters.category || includesCI(item.categoryName, filters.category)
    );
    if (matched.length === 1) {
      return `/customer/book/${matched[0].serviceId}?providerId=${pid}`;
    }
  }

  const uniqueServiceIds = [...new Set(offered.map((item) => String(item.serviceId)))];
  if (uniqueServiceIds.length === 1) {
    return `/customer/book/${uniqueServiceIds[0]}?providerId=${pid}`;
  }

  return `/customer/book?providerId=${pid}`;
}

/**
 * Matches providers offering a service, category, or search term.
 * Filters client-side defensively so both backend queries and test fixtures work uniformly.
 */
export function filterProvidersByService(providers, f, categories = []) {
  const catObj = f.category
    ? categories.find((c) => getId(c) === f.category || c.name?.toLowerCase() === f.category.toLowerCase())
    : null;
  const categoryName = catObj?.name || f.category;

  return (providers || []).filter((p) => {
    if (f.verified && !isProviderVerified(p)) return false;

    if (f.serviceId) {
      const offersExact =
        (p.services || []).some((ps) => ps.serviceId === f.serviceId || getId(ps.service) === f.serviceId) ||
        (p.serviceIds || []).some((id) => String(id) === f.serviceId) ||
        p.matchedService?.serviceId === f.serviceId;
      if (!offersExact) return false;
    }

    if (categoryName) {
      const catMatch =
        includesCI(p.primaryCategory, categoryName) ||
        (p.categoryIds || []).some((c) => getId(c) === f.category || includesCI(c?.name, categoryName)) ||
        (p.services || []).some(
          (ps) =>
            ps.categoryId === f.category ||
            getId(ps.service?.category) === f.category ||
            includesCI(ps.service?.category?.name, categoryName)
        );
      if (!catMatch) return false;
    }

    if (f.search) {
      const q = f.search.trim();
      const matchesText =
        includesCI(p.fullName, q) ||
        includesCI(p.businessName, q) ||
        includesCI(p.primaryCategory, q) ||
        includesCI(p.bio, q) ||
        (p.skills || []).some((sk) => includesCI(sk, q)) ||
        (p.services || []).some(
          (ps) =>
            includesCI(ps.service?.name, q) ||
            includesCI(ps.serviceName, q) ||
            includesCI(ps.service?.category?.name, q)
        );
      if (!matchesText) return false;
    }

    if (f.minRating && Number(p.ratingAverage ?? 0) < Number(f.minRating)) return false;

    const price = providerStartingPrice(p) ?? p.matchedService?.fixedPrice;
    if (f.minPrice !== '' && f.minPrice !== undefined && (price === null || price === undefined || price < Number(f.minPrice))) {
      return false;
    }
    if (f.maxPrice !== '' && f.maxPrice !== undefined && (price === null || price === undefined || price > Number(f.maxPrice))) {
      return false;
    }

    return true;
  });
}

export default function CustomerServices() {
  const { t } = useLanguage();
  const { location } = useLocationContext();
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);

  const [searchDraft, setSearchDraft] = React.useState(filters.search || '');
  React.useEffect(() => {
    setSearchDraft(filters.search || '');
  }, [filters.search]);

  const categories = useAsync(() => catalogApi.categories(), [], { initialData: [] });
  const catalogServices = useAsync(() => catalogApi.services(), [], { initialData: [] });

  const hasCoordinates =
    location?.latitude !== undefined &&
    location?.latitude !== null &&
    location?.longitude !== undefined &&
    location?.longitude !== null;

  const queryKey = JSON.stringify([
    filters.search,
    filters.serviceId,
    filters.category,
    filters.minRating,
    location?.latitude,
    location?.longitude,
  ]);

  const providersState = useAsync(
    async () => {
      // When a specific service is selected AND coordinates are present, use 10 km geospatial endpoint
      if (filters.serviceId && hasCoordinates) {
        const res = await providerApi.search({
          serviceId: filters.serviceId,
          latitude: location.latitude,
          longitude: location.longitude,
          radiusKm: 10,
        });
        return res.providers || [];
      }

      return providerApi.list({
        search: filters.search,
        serviceId: filters.serviceId,
        category: filters.category,
        minRating: filters.minRating,
        ...(hasCoordinates ? { latitude: location.latitude, longitude: location.longitude } : {}),
      });
    },
    [queryKey],
    { initialData: [] }
  );

  const filteredProviders = useMemo(
    () => filterProvidersByService(providersState.data || [], filters, categories.data || []),
    [providersState.data, filters, categories.data]
  );

  const paged = useMemo(() => paginate(filteredProviders, filters.page, PAGE_SIZE), [filteredProviders, filters.page]);

  const selectedServiceObj = useMemo(
    () => (catalogServices.data || []).find((s) => getId(s) === filters.serviceId),
    [catalogServices.data, filters.serviceId]
  );

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setFilters({ search: searchDraft.trim() });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('servicesTitle')}
        description="Search by service or category to find verified service providers near you."
      />

      {/* Search Provider by Service Controls */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 space-y-3"
        aria-label="Search providers by service"
      >
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search service or technician (e.g. Ceiling Fan Repair, Electrician, Plumber)"
              aria-label="Search services or professionals"
              className="w-full h-10 pl-9 pr-3 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <select
            aria-label="Filter by specific service"
            value={filters.serviceId}
            onChange={(e) => setFilters({ serviceId: e.target.value })}
            className="h-10 px-3 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Services</option>
            {(catalogServices.data || []).map((s) => (
              <option key={getId(s)} value={getId(s)}>
                {s.name} (₹{s.basePrice})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by rating"
            value={filters.minRating}
            onChange={(e) => setFilters({ minRating: e.target.value })}
            className="h-10 px-3 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">Any Rating</option>
            <option value="4">4★ &amp; above</option>
            <option value="3">3★ &amp; above</option>
          </select>

          <Button type="submit">{t('searchAction')}</Button>
          {(filters.search || filters.serviceId || filters.category || filters.minRating || filters.verified) && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSearchDraft('');
                resetFilters();
              }}
            >
              {t('clearFilters')}
            </Button>
          )}
        </div>
      </form>

      {/* Quick Category Filter Pills */}
      {categories.data?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Quick category filter">
          <button
            type="button"
            onClick={() => setFilters({ category: '' })}
            aria-pressed={!filters.category}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
              !filters.category ? 'bg-primary-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {t('allCategories')}
          </button>
          {categories.data.map((c) => (
            <button
              key={getId(c)}
              type="button"
              onClick={() => setFilters({ category: getId(c) })}
              aria-pressed={filters.category === getId(c)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                filters.category === getId(c) ? 'bg-primary-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Provider Search Results */}
      <section aria-labelledby="provider-search-results-heading" aria-busy={providersState.loading}>
        <h2 id="provider-search-results-heading" className="sr-only">
          Providers matching selected service
        </h2>

        {providersState.loading ? (
          <LoadingGrid label="Searching providers…" />
        ) : providersState.error ? (
          <ErrorState
            error={providersState.error}
            onRetry={providersState.reload}
            title="Could not load service providers"
          />
        ) : paged.items.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              filters.serviceId && hasCoordinates
                ? 'No verified providers are currently available within 10 km for this service.'
                : t('noProvidersFound')
            }
            description="Try searching another service, clearing filters, or updating your active location."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setSearchDraft('');
                  resetFilters();
                }}
              >
                {t('clearFilters')}
              </Button>
            }
          />
        ) : (
          <>
            <p className="text-xs text-slate-500 mb-3" aria-live="polite">
              {filteredProviders.length} provider{filteredProviders.length === 1 ? '' : 's'} found
              {selectedServiceObj ? ` for ${selectedServiceObj.name}` : ''}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {paged.items.map((p) => {
                const pid = getId(p);
                const matchedPrice =
                  p.matchedService?.fixedPrice ??
                  (filters.serviceId
                    ? p.services?.find((ps) => ps.serviceId === filters.serviceId || getId(ps.service) === filters.serviceId)
                        ?.customPrice ?? selectedServiceObj?.basePrice
                    : undefined);
                const bookTarget = resolveProviderBookTarget(p, filters);
                const canBook =
                  isProviderVerified(p) &&
                  p.isEligibleForBooking !== false &&
                  p.user?.accountStatus !== 'SUSPENDED';

                return (
                  <ProviderCard
                    key={pid}
                    provider={p}
                    price={matchedPrice}
                    actions={
                      <div className="flex items-center gap-2">
                        <LinkButton
                          to={`/customer/providers/${pid}`}
                          size="sm"
                          variant="secondary"
                          aria-label={`View profile of ${p.businessName || p.fullName}`}
                        >
                          {t('cViewDetails')}
                        </LinkButton>
                        {canBook && (
                          <LinkButton
                            to={bookTarget}
                            size="sm"
                            aria-label={`Book ${p.businessName || p.fullName || 'provider'}`}
                          >
                            {t('cBookNow')}
                          </LinkButton>
                        )}
                      </div>
                    }
                  />
                );
              })}
            </div>
            <Pagination
              page={paged.page}
              totalPages={paged.totalPages}
              onChange={(p) => setFilters({ page: p }, { resetPage: false })}
              label="Provider results pages"
            />
          </>
        )}
      </section>
    </div>
  );
}

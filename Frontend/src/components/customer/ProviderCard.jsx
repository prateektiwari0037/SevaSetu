import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Briefcase, CalendarClock, MapPin } from 'lucide-react';
import { Card, Badge, LinkButton, RatingStars } from '../ui';
import FavoriteButton from './FavoriteButton';
import VerificationBadge from '../common/VerificationBadge';
import { useLanguage } from '../../context/LanguageContext';
import {
  availabilitySummary,
  formatCurrency,
  getId,
  isProviderVerified,
  providerCategories,
  providerName,
  providerRating,
  providerReviewCount,
  providerServiceArea,
  providerStartingPrice,
} from '../../utils/customer';

export function ProviderAvatar({ provider, size = 'md' }) {
  const [broken, setBroken] = useState(false);
  const name = providerName(provider);
  const dims = size === 'lg' ? 'w-20 h-20 text-2xl' : 'w-12 h-12 text-base';
  if (provider?.avatarUrl && !broken) {
    return <img src={provider.avatarUrl} alt={`${name}, service provider`} loading="lazy" onError={() => setBroken(true)} className={`${dims} rounded-2xl object-cover bg-slate-100 shrink-0`} />;
  }
  return (
    <div
      className={`${dims} rounded-2xl bg-primary-100 text-primary-700 font-bold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

/**
 * Provider summary card. `price` overrides the computed "starting from" price
 * (used when listing providers for one specific service).
 */
export default function ProviderCard({ provider, price, actions, basePath = '/customer/providers' }) {
  const { t } = useLanguage();
  const id = getId(provider);
  const name = providerName(provider);
  const categories = providerCategories(provider);
  const verified = isProviderVerified(provider);
  const displayPrice = price ?? providerStartingPrice(provider);

  return (
    <Card as="article" className="provider-summary p-6 flex flex-col">
      <div className="flex items-start gap-3">
        <ProviderAvatar provider={provider} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900 truncate">
              <Link to={`${basePath}/${id}`} className="hover:text-primary-700 focus:outline-none focus-visible:underline">
                {name}
              </Link>
            </h3>
            <FavoriteButton provider={provider} size="sm" />
          </div>
          {provider?.businessName && provider?.fullName && (
            <p className="text-xs text-slate-500 truncate">{provider.fullName}</p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <RatingStars value={providerRating(provider)} count={providerReviewCount(provider)} />
            <VerificationBadge verificationStatus={provider?.verificationStatus} />
          </div>
        </div>
      </div>

      {categories.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {categories.slice(0, 3).map((c) => (
            <Badge key={c} tone="primary">
              {c}
            </Badge>
          ))}
        </div>
      )}

      {Array.isArray(provider?.services) && provider.services.length > 0 && (
        <p className="mt-2 text-xs text-slate-600 line-clamp-2">
          <span className="font-semibold text-slate-700">Services: </span>
          {provider.services
            .map((ps) => ps?.service?.name || ps?.serviceName)
            .filter(Boolean)
            .slice(0, 3)
            .join(', ')}
        </p>
      )}

      <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <dt className="sr-only">{t('cExperience')}</dt>
          <dd>
            {provider?.experienceYears ?? 0} {t('years')} {t('cExperience').toLowerCase()}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <dt className="sr-only">{t('serviceArea')}</dt>
          <dd className="truncate">
            {provider?.distanceFormatted ? (
              <span className="font-bold text-primary-700 mr-1.5">
                {provider.distanceFormatted.includes('away')
                  ? provider.distanceFormatted
                  : `${provider.distanceFormatted} away`}{' '}
                •
              </span>
            ) : provider?.distanceKm !== undefined && provider?.distanceKm !== null ? (
              <span className="font-bold text-primary-700 mr-1.5">
                {provider.distanceKm} km away •
              </span>
            ) : null}
            {providerServiceArea(provider)}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <CalendarClock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <dt className="sr-only">{t('availability')}</dt>
          <dd className="truncate">{availabilitySummary(provider)}</dd>
        </div>
      </dl>

      <div className="mt-auto pt-5 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100">
        <div>
          <span className="block text-xs uppercase font-semibold text-slate-400">
            {price !== undefined ? t('fixedPrice') : t('startingFrom')}
          </span>
          <span className="text-base font-extrabold text-slate-900">
            {displayPrice !== null && displayPrice !== undefined ? formatCurrency(displayPrice) : '—'}
          </span>
          {provider?.visitingChargeFormatted && (
            <span className="block text-xs text-emerald-700 font-semibold">
              Visiting fee: {provider.visitingChargeFormatted}
            </span>
          )}
        </div>
        {(!verified || provider?.isEligibleForBooking === false || provider?.user?.accountStatus === 'SUSPENDED') ? (
          <LinkButton to={`${basePath}/${id}`} size="sm" variant="secondary" aria-label={`View profile of ${name}`}>
            View Profile
          </LinkButton>
        ) : (
          actions || (
            <LinkButton to={`${basePath}/${id}`} size="sm" variant="secondary" aria-label={`View profile of ${name}`}>
              {t('cViewDetails')}
            </LinkButton>
          )
        )}
      </div>
    </Card>
  );
}

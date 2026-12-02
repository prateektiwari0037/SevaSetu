import React, { useState, useEffect } from 'react';
import { FileText, Loader2, ExternalLink } from 'lucide-react';
import api from '../../services/api';

/**
 * Renders an image safely whether it is a public URL (/uploads/public/...) or an
 * authenticated private KYC document (/api/v1/uploads/private/...).
 */
export default function PrivateImage({ src, alt = 'Document image', className = '', linkText }) {
  const [resolvedUrl, setResolvedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const isPrivate = typeof src === 'string' && src.includes('/uploads/private/');

  useEffect(() => {
    let active = true;
    let objectUrl = '';

    if (!src) {
      setResolvedUrl('');
      return;
    }

    if (!isPrivate) {
      setResolvedUrl(src);
      return;
    }

    const endpoint = src.startsWith('/api/v1') ? src.replace('/api/v1', '') : src;
    setLoading(true);
    setFailed(false);

    api
      .get(endpoint, { responseType: 'blob' })
      .then((blobOrRes) => {
        if (!active) return;
        const blob = blobOrRes instanceof Blob ? blobOrRes : blobOrRes?.data;
        if (blob instanceof Blob) {
          objectUrl = URL.createObjectURL(blob);
          setResolvedUrl(objectUrl);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, isPrivate]);

  if (linkText) {
    return (
      <button
        type="button"
        disabled={loading || !resolvedUrl}
        onClick={() => resolvedUrl && window.open(resolvedUrl, '_blank', 'noopener,noreferrer')}
        className="text-primary-600 hover:underline flex items-center font-semibold disabled:opacity-50"
      >
        <ExternalLink className="w-3 h-3 mr-1" />
        <span>{loading ? 'Loading...' : linkText}</span>
      </button>
    );
  }

  if (loading) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  if (failed || !resolvedUrl) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 text-slate-400 text-xs p-2 ${className}`}>
        <FileText className="w-5 h-5 mb-1" />
        <span>Preview unavailable</span>
      </div>
    );
  }

  return <img src={resolvedUrl} alt={alt} className={className} />;
}

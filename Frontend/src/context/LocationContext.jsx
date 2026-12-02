import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const LocationContext = createContext(null);

const STORAGE_KEY = 'sevasetu_active_location';

/**
 * Reverse geocode latitude and longitude using OpenStreetMap Nominatim.
 * Free, non-proprietary reverse geocoding with no Google Maps API dependency.
 */
export async function reverseGeocode(lat, lon) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;
    const res = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'SevaSetu-Hyperlocal-Platform/1.0',
      },
    });

    if (!res.ok) {
      throw new Error(`Reverse geocoding HTTP error ${res.status}`);
    }

    const data = await res.json();
    const addr = data.address || {};

    const locality =
      addr.suburb ||
      addr.neighbourhood ||
      addr.residential ||
      addr.subdistrict ||
      addr.village ||
      addr.town ||
      '';

    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.state_district ||
      '';

    const state = addr.state || '';
    const pincode = addr.postcode || '';
    const formattedAddress = data.display_name || `${locality}, ${city}, ${state} ${pincode}`.trim();

    return {
      formattedAddress,
      locality,
      city,
      state,
      pincode,
      raw: data,
    };
  } catch (err) {
    console.warn('Nominatim reverse geocoding fallback warning:', err.message);
    return {
      formattedAddress: `Lat: ${lat.toFixed(4)}, Lon: ${lon.toFixed(4)}`,
      locality: '',
      city: '',
      state: '',
      pincode: '',
      raw: null,
    };
  }
}

export function LocationProvider({ children }) {
  const { isAuthenticated, loading: authLoading, user } = useAuth();

  // Active Location state
  const [location, setLocation] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Permanent Address state (maintained separately from live location)
  const [permanentAddress, setPermanentAddress] = useState(null);

  // Status flags
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [permissionState, setPermissionState] = useState('prompt'); // 'prompt' | 'granted' | 'denied'
  const [error, setError] = useState(null);

  /**
   * Persist location object to localStorage and sync to backend API
   */
  const persistLocation = useCallback(async (locData, source = 'LIVE_GPS') => {
    const enriched = {
      ...locData,
      source,
      updatedAt: new Date().toISOString(),
    };

    setLocation(enriched);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(enriched));
      if (enriched.latitude) localStorage.setItem('sevasetu_lat', enriched.latitude);
      if (enriched.longitude) localStorage.setItem('sevasetu_lon', enriched.longitude);
      if (enriched.pincode) localStorage.setItem('sevasetu_pincode', enriched.pincode);
      if (enriched.city) localStorage.setItem('sevasetu_city', enriched.city);
    } catch (e) {
      console.warn('Could not cache location in localStorage:', e);
    }

    // Authenticated backend sync
    if (isAuthenticated) {
      try {
        await api.put('/users/location', {
          latitude: enriched.latitude,
          longitude: enriched.longitude,
          accuracy: enriched.accuracy,
          address: enriched.address || enriched.formattedAddress,
          locality: enriched.locality,
          city: enriched.city,
          state: enriched.state,
          pincode: enriched.pincode,
          source,
        });
      } catch (err) {
        console.warn('Background location sync to server failed:', err.message);
      }
    }
  }, [isAuthenticated]);

  /**
   * Fetch saved location and permanent address from the backend
   */
  const fetchSavedLocationFromBackend = useCallback(async () => {
    if (!isAuthenticated) return null;
    try {
      const res = await api.get('/users/location');
      const data = res.data?.data || res.data || {};

      if (data.permanentAddress) {
        setPermanentAddress(data.permanentAddress);
      }

      if (data.currentLocation && data.currentLocation.updatedAt) {
        return {
          ...data.currentLocation,
          source: 'LAST_SAVED',
        };
      }
    } catch (err) {
      console.warn('Could not load saved location from backend:', err.message);
    }
    return null;
  }, [isAuthenticated]);

  /**
   * Detect live geolocation using the HTML5 Geolocation API
   */
  const detectLiveLocation = useCallback(async () => {
    if (!navigator.geolocation) {
      setError('HTML5 Geolocation is not supported by your browser.');
      setIsFallback(true);
      return;
    }

    setLoading(true);
    setError(null);

    // Try live HTML5 Geolocation
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setPermissionState('granted');
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const accuracy = Math.round(pos.coords.accuracy || 0);

        try {
          const geo = await reverseGeocode(lat, lon);
          const locData = {
            latitude: lat,
            longitude: lon,
            accuracy,
            address: geo.formattedAddress,
            formattedAddress: geo.formattedAddress,
            locality: geo.locality,
            city: geo.city,
            state: geo.state,
            pincode: geo.pincode,
          };

          await persistLocation(locData, 'LIVE_GPS');
          setIsLive(true);
          setIsFallback(false);
          setError(null);
        } catch (revErr) {
          console.error('Reverse geocode error:', revErr);
          // Still save coordinates even if reverse geocode fails
          const locData = {
            latitude: lat,
            longitude: lon,
            accuracy,
            address: `GPS (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
            locality: '',
            city: '',
            state: '',
            pincode: '',
          };
          await persistLocation(locData, 'LIVE_GPS');
          setIsLive(true);
          setIsFallback(false);
        } finally {
          setLoading(false);
        }
      },
      async (err) => {
        setLoading(false);
        if (err.code === 1) {
          setPermissionState('denied');
        }

        // Fallback to last saved location from backend or localStorage
        const backendSaved = await fetchSavedLocationFromBackend();
        const fallback = backendSaved || location;

        if (fallback) {
          setLocation({
            ...fallback,
            source: 'LAST_SAVED',
          });
          setIsLive(false);
          setIsFallback(true);
          setError('Live GPS access denied or unavailable. Using your last saved location.');
        } else {
          setIsLive(false);
          setIsFallback(true);
          setError('Location access was denied. Please enter your service address manually.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0, // Always attempt fresh location on dashboard load
      }
    );
  }, [fetchSavedLocationFromBackend, location, persistLocation]);

  /**
   * Manually update the service address (for customers/providers entering manual addresses)
   */
  const setManualLocation = useCallback(async (manualData) => {
    setLoading(true);
    try {
      const formatted = manualData.address || `${manualData.locality || ''}, ${manualData.city || ''} ${manualData.pincode || ''}`.trim();
      const locData = {
        latitude: manualData.latitude ? parseFloat(manualData.latitude) : null,
        longitude: manualData.longitude ? parseFloat(manualData.longitude) : null,
        accuracy: null,
        address: formatted,
        formattedAddress: formatted,
        locality: manualData.locality || '',
        city: manualData.city || '',
        state: manualData.state || '',
        pincode: manualData.pincode || '',
      };

      await persistLocation(locData, 'MANUAL_ENTRY');
      setIsLive(false);
      setIsFallback(false);
      setError(null);
      return true;
    } catch (err) {
      setError(err.message || 'Failed to save manual location');
      return false;
    } finally {
      setLoading(false);
    }
  }, [persistLocation]);

  /**
   * Update the user's separate permanent address
   * Never overwrites current live location
   */
  const updatePermanentAddress = useCallback(async (permData) => {
    try {
      const res = await api.put('/users/permanent-address', permData);
      const saved = res.data?.data?.permanentAddress || res.data?.permanentAddress || permData;
      setPermanentAddress(saved);
      return { success: true, permanentAddress: saved };
    } catch (err) {
      console.error('Failed to update permanent address:', err);
      return { success: false, error: err.message || 'Failed to update permanent address' };
    }
  }, []);

  /**
   * Auto-fetch geolocation on dashboard load / authentication change
   */
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      detectLiveLocation();
    }
  }, [authLoading, isAuthenticated]);

  return (
    <LocationContext.Provider
      value={{
        location,
        permanentAddress,
        loading,
        isLive,
        isFallback,
        permissionState,
        error,
        detectLiveLocation,
        refreshLocation: detectLiveLocation,
        setManualLocation,
        updatePermanentAddress,
        fetchSavedLocationFromBackend,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

const fallbackLocationContext = {
  location: null,
  permanentAddress: null,
  loading: false,
  isLive: false,
  isFallback: false,
  permissionState: 'prompt',
  error: null,
  detectLiveLocation: async () => {},
  refreshLocation: async () => {},
  setManualLocation: async () => false,
  updatePermanentAddress: async () => ({ success: false }),
  fetchSavedLocationFromBackend: async () => null,
};

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  return ctx || fallbackLocationContext;
}

export default LocationContext;

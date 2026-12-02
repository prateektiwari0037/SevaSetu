import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateHaversineDistanceKm,
  calculateVisitingCharge,
} from '../src/modules/providers/providers.controller.js';

describe('Geolocation & Haversine Distance Formula Unit Tests', () => {
  it('should return 0 km for identical coordinates', () => {
    const dist = calculateHaversineDistanceKm(19.0596, 72.8295, 19.0596, 72.8295);
    assert.equal(dist, 0);
  });

  it('should calculate accurate distance between Bandra and Andheri (~7 km)', () => {
    // Bandra: 19.0596, 72.8295; Andheri: 19.1136, 72.8697
    const dist = calculateHaversineDistanceKm(19.0596, 72.8295, 19.1136, 72.8697);
    assert.ok(dist >= 6.5 && dist <= 8.5, `Expected distance ~7.3 km, got ${dist}`);
  });

  it('should calculate accurate distance between Mumbai and Pune (~120 km)', () => {
    // Mumbai (Gateway): 18.9220, 72.8347; Pune (Station): 18.5284, 73.8743
    const dist = calculateHaversineDistanceKm(18.9220, 72.8347, 18.5284, 73.8743);
    assert.ok(dist >= 115 && dist <= 135, `Expected distance ~120 km, got ${dist}`);
  });

  it('should return null when coordinates are missing or invalid', () => {
    assert.equal(calculateHaversineDistanceKm(null, 72.8295, 19.0596, 72.8295), null);
    assert.equal(calculateHaversineDistanceKm(19.0596, null, 19.0596, 72.8295), null);
    assert.equal(calculateHaversineDistanceKm(undefined, 72.8295, 19.0596, 72.8295), null);
  });
});

describe('Dynamic Visiting Charge Calculation Unit Tests', () => {
  it('should charge base fee for distances within threshold (<= 5 km)', () => {
    // 3 km with base ₹99
    const fee1 = calculateVisitingCharge(3, 99, 5, 12);
    assert.equal(fee1, 99);

    // Exactly 5 km
    const fee2 = calculateVisitingCharge(5, 99, 5, 12);
    assert.equal(fee2, 99);
  });

  it('should charge base fee + per-km rate for extra distance beyond 5 km', () => {
    // 10 km: base 99 + (10 - 5) * 12 = 99 + 60 = 159
    const fee = calculateVisitingCharge(10, 99, 5, 12);
    assert.equal(fee, 159);
  });

  it('should return default base fee when distance is null or undefined', () => {
    const feeNull = calculateVisitingCharge(null, 99);
    assert.equal(feeNull, 99);

    const feeUndefined = calculateVisitingCharge(undefined, 99);
    assert.equal(feeUndefined, 99);
  });
});

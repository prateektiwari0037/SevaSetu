/**
 * Idempotent Verification & Account Status Repair / Audit Script
 * Checks existing ProviderProfile and User pairs for contradictory states:
 * - APPROVED providers whose User.accountStatus was still PENDING_VERIFICATION -> activates User.accountStatus = 'ACTIVE' ONLY if docs + photo were already approved/legacy valid, else reports ambiguous records for manual admin review.
 * - Never blindly marks unreviewed PENDING documents as APPROVED.
 */
import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { ProviderProfile, User } from '../models/index.js';

export async function runVerificationAuditAndRepair() {
  const providers = await ProviderProfile.find().populate('userId');
  const report = {
    totalChecked: providers.length,
    repaired: [],
    ambiguousForManualReview: [],
  };

  for (const p of providers) {
    const docs = p.documents || [];
    const user = p.userId;

    if (p.verificationStatus === 'APPROVED') {
      const hasUnapprovedDocs = docs.some((d) => d.status !== 'APPROVED');
      if (hasUnapprovedDocs || docs.length < 3 || !p.avatarUrl) {
        report.ambiguousForManualReview.push({
          providerId: p._id.toString(),
          email: user?.email,
          issue: 'Marked APPROVED but missing photo, <3 docs, or unapproved documents remain',
        });
      } else if (user && user.accountStatus === 'PENDING_VERIFICATION') {
        await User.findByIdAndUpdate(user._id, { accountStatus: 'ACTIVE' });
        report.repaired.push({
          providerId: p._id.toString(),
          action: 'Synced User.accountStatus to ACTIVE for approved provider',
        });
      }
    } else if (
      ['NOT_SUBMITTED', 'DRAFT', 'PENDING_VERIFICATION', 'PENDING', 'PENDING_REVIEW', 'REJECTED'].includes(p.verificationStatus) &&
      user &&
      user.accountStatus === 'ACTIVE'
    ) {
      await User.findByIdAndUpdate(user._id, { accountStatus: 'PENDING_VERIFICATION' });
      report.repaired.push({
        providerId: p._id.toString(),
        action: `Restricted unapproved provider (${p.verificationStatus}) User.accountStatus to PENDING_VERIFICATION`,
      });
    }
  }

  return report;
}

if (process.argv[1]?.includes('repairProviderVerificationSync')) {
  connectDB()
    .then(runVerificationAuditAndRepair)
    .then((report) => {
      console.log('Verification Audit & Repair Report:', JSON.stringify(report, null, 2));
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Repair failed:', err);
      process.exit(1);
    });
}

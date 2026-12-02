import mongoose from 'mongoose';

const favoriteSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CustomerProfile',
      required: true,
      index: true,
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderProfile',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Prevent duplicate saved providers per customer
favoriteSchema.index({ customerId: 1, providerId: 1 }, { unique: true });

const Favorite =
  mongoose.models.Favorite || mongoose.model('Favorite', favoriteSchema);

export default Favorite;

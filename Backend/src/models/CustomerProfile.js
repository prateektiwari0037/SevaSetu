import mongoose from 'mongoose';

const customerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      trim: true,
    },
    bio: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    emergencyContact: {
      type: String,
      trim: true,
      default: null,
    },
    alternatePhone: {
      type: String,
      trim: true,
      default: null,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      accuracy: { type: Number, default: null },
      address: { type: String, trim: true, default: '' },
      locality: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      source: {
        type: String,
        enum: ['LIVE_GPS', 'MANUAL_ENTRY', 'LAST_SAVED'],
        default: 'LIVE_GPS',
      },
      updatedAt: { type: Date, default: Date.now },
    },
    permanentAddress: {
      addressLine: { type: String, trim: true, default: '' },
      locality: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
      landmark: { type: String, trim: true, default: '' },
      isSet: { type: Boolean, default: false },
      updatedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

const CustomerProfile =
  mongoose.models.CustomerProfile ||
  mongoose.model('CustomerProfile', customerProfileSchema);

export default CustomerProfile;

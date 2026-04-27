/**
 * Delivery Model
 * MongoDB schema for delivery tracking
 */

const mongoose = require('mongoose');

const deliverySchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  workerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  pickupLocation: {
    address: { type: String, required: true },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    }
  },
  dropoffLocation: {
    address: { type: String, required: true },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    }
  },
  currentLocation: {
    lat: Number,
    lng: Number
  },
  items: [{
    name: { type: String, required: true },
    quantity: { type: Number, default: 1 },
    description: String
  }],
  status: {
    type: String,
    enum: ['pending', 'accepted', 'in_transit', 'delivered', 'cancelled'],
    default: 'pending'
  },
  estimatedValue: {
    type: Number,
    min: 0
  },
  deliveryFee: {
    type: Number,
    min: 0
  },
  urgency: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  },
  specialInstructions: String,
  estimatedDeliveryTime: Date,
  actualDeliveryTime: Date,
  trackingHistory: [{
    location: {
      lat: Number,
      lng: Number
    },
    status: String,
    timestamp: { type: Date, default: Date.now }
  }],
  customerRating: {
    rating: { type: Number, min: 1, max: 5 },
    review: String,
    ratedAt: { type: Date, default: Date.now }
  },
  workerRating: {
    rating: { type: Number, min: 1, max: 5 },
    review: String,
    ratedAt: { type: Date, default: Date.now }
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'refunded'],
    default: 'pending'
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
deliverySchema.index({ customerId: 1, createdAt: -1 });
deliverySchema.index({ workerId: 1, status: 1 });
deliverySchema.index({ status: 1, createdAt: -1 });
deliverySchema.index({ 'pickupLocation.coordinates': '2dsphere' });
deliverySchema.index({ 'dropoffLocation.coordinates': '2dsphere' });

// Virtual for delivery duration
deliverySchema.virtual('deliveryDuration').get(function() {
  if (this.actualDeliveryTime && this.createdAt) {
    return this.actualDeliveryTime - this.createdAt;
  }
  return null;
});

// Method to calculate distance (simplified)
deliverySchema.methods.calculateDistance = function() {
  // Haversine formula for distance calculation
  const R = 6371; // Earth's radius in kilometers
  const dLat = (this.dropoffLocation.coordinates.lat - this.pickupLocation.coordinates.lat) * Math.PI / 180;
  const dLon = (this.dropoffLocation.coordinates.lng - this.pickupLocation.coordinates.lng) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(this.pickupLocation.coordinates.lat * Math.PI / 180) * Math.cos(this.dropoffLocation.coordinates.lat * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Pre-save middleware to set estimated delivery time
deliverySchema.pre('save', function(next) {
  if (this.isNew && !this.estimatedDeliveryTime) {
    // Estimate delivery time based on distance and urgency
    const baseTime = 30; // 30 minutes base
    const distance = this.calculateDistance();
    const distanceMultiplier = Math.max(1, distance * 2); // 2 minutes per km
    const urgencyMultiplier = { low: 1.5, normal: 1, high: 0.8, urgent: 0.6 }[this.urgency] || 1;

    const estimatedMinutes = baseTime * distanceMultiplier * urgencyMultiplier;
    this.estimatedDeliveryTime = new Date(Date.now() + estimatedMinutes * 60 * 1000);
  }
  next();
});

module.exports = mongoose.model('Delivery', deliverySchema);
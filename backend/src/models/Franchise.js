const mongoose = require('mongoose');

const franchiseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  businessType: {
    type: String,
    required: true,
    enum: ['food_delivery', 'service_provider', 'product_sales', 'skilled_labor', 'other']
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // For perishable goods like milk
  expirationSettings: {
    hasExpiration: {
      type: Boolean,
      default: false
    },
    expirationTime: {
      type: String, // e.g., "22:00" for 10 PM
      default: null
    },
    expirationWarning: {
      type: String,
      default: "Product expires soon - order now!"
    }
  },
  // Business settings
  operatingHours: {
    start: {
      type: String,
      default: "06:00"
    },
    end: {
      type: String,
      default: "22:00"
    }
  },
  location: {
    address: String,
    coordinates: {
      type: [Number], // [longitude, latitude]
      index: '2dsphere'
    }
  },
  // Pricing and inventory
  basePrice: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    default: 'item', // liters, kg, hours, etc.
    enum: ['item', 'kg', 'liters', 'hours', 'service']
  },
  inventory: {
    currentStock: {
      type: Number,
      default: 0
    },
    maxCapacity: {
      type: Number,
      default: 1000
    }
  },
  // Membership
  activeMembers: {
    type: Number,
    default: 0
  },
  maxMembers: {
    type: Number,
    default: 1000
  },
  // Status
  isActive: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  // Templates for different business types
  template: {
    type: String,
    enum: ['milk_delivery', 'food_vendor', 'plumber', 'electrician', 'general_service', 'custom']
  },
  // Analytics
  totalOrders: {
    type: Number,
    default: 0
  },
  totalRevenue: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for geospatial queries
franchiseSchema.index({ 'location.coordinates': '2dsphere' });

// Virtual for available stock
franchiseSchema.virtual('availableStock').get(function() {
  return this.inventory.maxCapacity - this.inventory.currentStock;
});

// Method to check if franchise is near expiration
franchiseSchema.methods.isNearExpiration = function() {
  if (!this.expirationSettings.hasExpiration) return false;

  const now = new Date();
  const currentTime = now.getHours() * 60 + now.getMinutes();
  const [expHours, expMinutes] = this.expirationSettings.expirationTime.split(':').map(Number);
  const expTime = expHours * 60 + expMinutes;

  // Consider "near expiration" as within 2 hours
  const timeDiff = expTime - currentTime;
  return timeDiff > 0 && timeDiff <= 120; // 2 hours in minutes
};

module.exports = mongoose.model('Franchise', franchiseSchema);
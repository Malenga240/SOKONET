const Franchise = require('../models/Franchise');
const User = require('../models/User');

// Get all franchises
exports.getAllFranchises = async (req, res) => {
  try {
    const { businessType, location, limit = 20 } = req.query;

    let query = { isActive: true };

    if (businessType) {
      query.businessType = businessType;
    }

    if (location) {
      // Implement location-based filtering if needed
    }

    const franchises = await Franchise.find(query)
      .populate('owner', 'name phone profilePicture')
      .limit(parseInt(limit))
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      franchises
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get franchise by ID
exports.getFranchiseById = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.franchiseId)
      .populate('owner', 'name phone profilePicture');

    if (!franchise) {
      return res.status(404).json({
        success: false,
        message: 'Franchise not found'
      });
    }

    res.json({
      success: true,
      franchise
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create new franchise
exports.createFranchise = async (req, res) => {
  try {
    const {
      name,
      description,
      businessType,
      expirationSettings,
      operatingHours,
      location,
      basePrice,
      unit,
      inventory,
      template
    } = req.body;

    // Check if user exists and is a business owner
    const owner = await User.findById(req.user.id);
    if (!owner) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const franchise = new Franchise({
      name,
      description,
      businessType,
      owner: req.user.id,
      expirationSettings: expirationSettings || {},
      operatingHours: operatingHours || {},
      location,
      basePrice,
      unit: unit || 'item',
      inventory: inventory || {},
      template: template || 'custom'
    });

    await franchise.save();

    res.status(201).json({
      success: true,
      message: 'Franchise created successfully',
      franchise
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update franchise
exports.updateFranchise = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.franchiseId);

    if (!franchise) {
      return res.status(404).json({
        success: false,
        message: 'Franchise not found'
      });
    }

    // Check ownership
    if (franchise.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this franchise'
      });
    }

    const updates = req.body;
    Object.keys(updates).forEach(key => {
      if (updates[key] !== undefined) {
        franchise[key] = updates[key];
      }
    });

    await franchise.save();

    res.json({
      success: true,
      message: 'Franchise updated successfully',
      franchise
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete franchise
exports.deleteFranchise = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.franchiseId);

    if (!franchise) {
      return res.status(404).json({
        success: false,
        message: 'Franchise not found'
      });
    }

    // Check ownership
    if (franchise.owner.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this franchise'
      });
    }

    franchise.isActive = false;
    await franchise.save();

    res.json({
      success: true,
      message: 'Franchise deactivated successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Join franchise (for customers)
exports.joinFranchise = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.franchiseId);

    if (!franchise) {
      return res.status(404).json({
        success: false,
        message: 'Franchise not found'
      });
    }

    if (franchise.activeMembers >= franchise.maxMembers) {
      return res.status(400).json({
        success: false,
        message: 'Franchise is at maximum capacity'
      });
    }

    franchise.activeMembers += 1;
    await franchise.save();

    res.json({
      success: true,
      message: 'Successfully joined franchise',
      franchise
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get franchises near expiration (for milk delivery etc.)
exports.getExpiringFranchises = async (req, res) => {
  try {
    const franchises = await Franchise.find({
      isActive: true,
      'expirationSettings.hasExpiration': true
    });

    const expiringSoon = franchises.filter(f => f.isNearExpiration());

    res.json({
      success: true,
      expiringFranchises: expiringSoon
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
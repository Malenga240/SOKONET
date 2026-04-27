/**
 * Franchises Routes
 */

const express = require('express');
const router = express.Router();
const franchiseController = require('../controllers/franchiseController');
const authMiddleware = require('../middleware/auth');

// Get all franchises
router.get('/', franchiseController.getAllFranchises);

// Get franchise details
router.get('/:franchiseId', franchiseController.getFranchiseById);

// Create new franchise (business owners only)
router.post('/', authMiddleware, franchiseController.createFranchise);

// Update franchise
router.put('/:franchiseId', authMiddleware, franchiseController.updateFranchise);

// Delete/deactivate franchise
router.delete('/:franchiseId', authMiddleware, franchiseController.deleteFranchise);

// Join franchise
router.post('/:franchiseId/join', authMiddleware, franchiseController.joinFranchise);

// Get franchises near expiration
router.get('/expiring/soon', franchiseController.getExpiringFranchises);

module.exports = router;

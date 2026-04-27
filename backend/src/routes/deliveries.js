/**
 * Delivery Routes
 * API endpoints for delivery tracking and management
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const deliveryController = require('../controllers/deliveryController');

// All delivery routes require authentication
router.use(authMiddleware);

// Get customer's deliveries
router.get('/', deliveryController.getCustomerDeliveries);

// Get delivery details by ID
router.get('/:deliveryId', deliveryController.getDeliveryDetails);

// Create new delivery request
router.post('/', deliveryController.createDelivery);

// Update delivery status
router.put('/:deliveryId/status', deliveryController.updateDeliveryStatus);

// Rate delivery service
router.post('/:deliveryId/rate', deliveryController.rateDelivery);

// Get delivery tracking history
router.get('/:deliveryId/tracking', deliveryController.getDeliveryTracking);

module.exports = router;
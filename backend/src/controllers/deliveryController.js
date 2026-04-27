/**
 * Delivery Controller
 * Handles delivery-related business logic
 */

const Delivery = require('../models/Delivery');
const User = require('../models/User');
const { broadcastDeliveryUpdate } = require('../workers/socketHandlers');

class DeliveryController {
  // Get customer's deliveries
  async getCustomerDeliveries(req, res) {
    try {
      const deliveries = await Delivery.find({ customerId: req.user.id })
        .populate('workerId', 'firstName lastName phone rating')
        .sort({ createdAt: -1 });

      res.json(deliveries);
    } catch (error) {
      console.error('Error fetching deliveries:', error);
      res.status(500).json({ message: 'Failed to fetch deliveries' });
    }
  }

  // Get delivery details by ID
  async getDeliveryDetails(req, res) {
    try {
      const delivery = await Delivery.findById(req.params.deliveryId)
        .populate('workerId', 'firstName lastName phone rating')
        .populate('customerId', 'firstName lastName phone');

      if (!delivery) {
        return res.status(404).json({ message: 'Delivery not found' });
      }

      // Check if user is authorized to view this delivery
      if (delivery.customerId._id.toString() !== req.user.id &&
          delivery.workerId._id.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }

      res.json(delivery);
    } catch (error) {
      console.error('Error fetching delivery details:', error);
      res.status(500).json({ message: 'Failed to fetch delivery details' });
    }
  }

  // Create new delivery request
  async createDelivery(req, res) {
    try {
      const {
        pickupLocation,
        dropoffLocation,
        items,
        specialInstructions,
        estimatedValue,
        urgency
      } = req.body;

      const delivery = new Delivery({
        customerId: req.user.id,
        pickupLocation,
        dropoffLocation,
        items,
        specialInstructions,
        estimatedValue,
        urgency: urgency || 'normal',
        status: 'pending'
      });

      await delivery.save();

      // Broadcast to nearby workers
      broadcastDeliveryUpdate(req.io, delivery, 'new');

      res.status(201).json({
        message: 'Delivery request created successfully',
        delivery
      });
    } catch (error) {
      console.error('Error creating delivery:', error);
      res.status(500).json({ message: 'Failed to create delivery request' });
    }
  }

  // Update delivery status
  async updateDeliveryStatus(req, res) {
    try {
      const { status, location } = req.body;
      const delivery = await Delivery.findById(req.params.deliveryId);

      if (!delivery) {
        return res.status(404).json({ message: 'Delivery not found' });
      }

      // Check if user is authorized to update this delivery
      if (delivery.customerId.toString() !== req.user.id &&
          delivery.workerId?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }

      delivery.status = status;
      if (location) {
        delivery.currentLocation = location;
        delivery.trackingHistory.push({
          location,
          status,
          timestamp: new Date()
        });
      }

      await delivery.save();

      // Broadcast status update
      broadcastDeliveryUpdate(req.io, delivery, 'status_update');

      res.json({
        message: 'Delivery status updated successfully',
        delivery
      });
    } catch (error) {
      console.error('Error updating delivery status:', error);
      res.status(500).json({ message: 'Failed to update delivery status' });
    }
  }

  // Rate delivery service
  async rateDelivery(req, res) {
    try {
      const { rating, review } = req.body;
      const delivery = await Delivery.findById(req.params.deliveryId);

      if (!delivery) {
        return res.status(404).json({ message: 'Delivery not found' });
      }

      // Only customer can rate delivery
      if (delivery.customerId.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Only customer can rate delivery' });
      }

      // Check if delivery is completed
      if (delivery.status !== 'delivered') {
        return res.status(400).json({ message: 'Can only rate completed deliveries' });
      }

      delivery.customerRating = { rating, review, ratedAt: new Date() };
      await delivery.save();

      // Update worker's average rating
      await this.updateWorkerRating(delivery.workerId);

      res.json({
        message: 'Delivery rated successfully',
        delivery
      });
    } catch (error) {
      console.error('Error rating delivery:', error);
      res.status(500).json({ message: 'Failed to rate delivery' });
    }
  }

  // Get delivery tracking history
  async getDeliveryTracking(req, res) {
    try {
      const delivery = await Delivery.findById(req.params.deliveryId);

      if (!delivery) {
        return res.status(404).json({ message: 'Delivery not found' });
      }

      // Check if user is authorized to view tracking
      if (delivery.customerId.toString() !== req.user.id &&
          delivery.workerId?.toString() !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }

      res.json({
        deliveryId: delivery._id,
        status: delivery.status,
        currentLocation: delivery.currentLocation,
        trackingHistory: delivery.trackingHistory,
        estimatedDeliveryTime: delivery.estimatedDeliveryTime
      });
    } catch (error) {
      console.error('Error fetching delivery tracking:', error);
      res.status(500).json({ message: 'Failed to fetch delivery tracking' });
    }
  }

  // Helper method to update worker rating
  async updateWorkerRating(workerId) {
    try {
      const deliveries = await Delivery.find({
        workerId,
        'customerRating.rating': { $exists: true }
      });

      if (deliveries.length > 0) {
        const totalRating = deliveries.reduce((sum, delivery) => sum + delivery.customerRating.rating, 0);
        const averageRating = totalRating / deliveries.length;

        await User.findByIdAndUpdate(workerId, {
          averageRating: Math.round(averageRating * 10) / 10 // Round to 1 decimal place
        });
      }
    } catch (error) {
      console.error('Error updating worker rating:', error);
    }
  }
}

module.exports = new DeliveryController();
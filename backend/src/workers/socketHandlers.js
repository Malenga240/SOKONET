/**
 * Socket.IO Real-Time Handlers
 * Manages WebSocket connections for live updates
 * Features: Job notifications, bid updates, payment status, work tracking, chatbot, location tracking
 */

const Job = require('../models/Job');
const Bid = require('../models/Bid');
const User = require('../models/User');

class SocketHandlers {
  constructor() {
    this.activeDeliveries = new Map(); // Track active deliveries
    this.chatHistory = new Map(); // Store chat conversations
  }

  setupHandlers(io) {
    io.on('connection', (socket) => {
      console.log(`[Socket] Client connected: ${socket.id}`);

      // Worker joins location room for job notifications
      socket.on('worker:join-location', ({ workerId, location }) => {
        const locationRoom = `location:${location.city}`;
        socket.join(locationRoom);
        socket.join(`worker:${workerId}`);
        console.log(`[Socket] Worker ${workerId} joined ${locationRoom}`);
      });

      // Customer posts new job
      socket.on('job:posted', ({ job, nearbyWorkersCount }) => {
        const locationRoom = `location:${job.city}`;
        io.to(locationRoom).emit('job:new', {
          jobId: job._id,
          title: job.title,
          category: job.category,
          budget: job.budget,
          urgency: job.urgency,
          timestamp: new Date()
        });
        console.log(`[Socket] Job ${job._id} broadcast to ${nearbyWorkersCount} workers`);
      });

      // Worker places bid
      socket.on('bid:placed', ({ jobId, workerId, bidAmount }) => {
        io.to(`job:${jobId}`).emit('bid:received', {
          workerId,
          bidAmount,
          timestamp: new Date()
        });
        console.log(`[Socket] Bid placed on job ${jobId} by worker ${workerId}`);
      });

      // Customer accepts bid
      socket.on('bid:accepted', ({ bidId, workerId, jobId }) => {
        io.to(`worker:${workerId}`).emit('bid:accepted', {
          jobId,
          bidId,
          timestamp: new Date()
        });
        console.log(`[Socket] Bid ${bidId} accepted`);
      });

      // Job status updates
      socket.on('job:progress', ({ jobId, percentage, status, workerId }) => {
        io.to(`job:${jobId}`).emit('job:progress-update', {
          jobId,
          percentage,
          status,
          workerId,
          timestamp: new Date()
        });
        console.log(`[Socket] Job ${jobId} progress: ${percentage}%`);
      });

      // Payment milestone reached
      socket.on('payment:milestone-reached', ({ escrowId, milestone, workerId }) => {
        io.to(`worker:${workerId}`).emit('payment:milestone-released', {
          escrowId,
          milestone,
          timestamp: new Date()
        });
        console.log(`[Socket] Milestone released for escrow ${escrowId}`);
      });

      // Real-time notifications
      socket.on('notification:send', ({ userId, type, data }) => {
        io.to(`user:${userId}`).emit('notification:received', {
          type,
          data,
          timestamp: new Date()
        });
      });

      // Typing indicator for chat/messages
      socket.on('user:typing', ({ conversationId, userId, isTyping }) => {
        socket.broadcast.to(`chat:${conversationId}`).emit('user:typing', {
          userId,
          isTyping
        });
      });

      // Rating/review received
      socket.on('rating:submitted', ({ rateeId, rating, reviewer }) => {
        io.to(`user:${rateeId}`).emit('rating:received', {
          rating,
          reviewer,
          timestamp: new Date()
        });
      });

      // ===== CHATBOT FUNCTIONALITY =====
      socket.on('chatbot:join', ({ userId }) => {
        socket.join(`chatbot:${userId}`);
        console.log(`[Chatbot] User ${userId} joined chatbot room`);
      });

      socket.on('chatbot:message', async ({ userId, message, sessionId }) => {
        try {
          const response = await this.handleChatbotMessage(userId, message, sessionId);
          socket.emit('chatbot:response', {
            message: response,
            timestamp: new Date(),
            sessionId
          });
        } catch (error) {
          console.error('[Chatbot] Error:', error);
          socket.emit('chatbot:response', {
            message: "I'm sorry, I'm having trouble responding right now. Please try again later.",
            timestamp: new Date(),
            sessionId
          });
        }
      });

      // ===== LOCATION TRACKING FOR DELIVERIES =====
      socket.on('delivery:start', ({ deliveryId, workerId, customerId, pickupLocation, dropoffLocation }) => {
        this.activeDeliveries.set(deliveryId, {
          workerId,
          customerId,
          pickupLocation,
          dropoffLocation,
          status: 'started',
          startTime: new Date(),
          currentLocation: pickupLocation
        });

        // Join delivery room for real-time updates
        socket.join(`delivery:${deliveryId}`);
        socket.join(`delivery-customer:${customerId}`);
        socket.join(`delivery-worker:${workerId}`);

        console.log(`[Delivery] Started delivery ${deliveryId} for worker ${workerId}`);

        // Notify customer
        io.to(`delivery-customer:${customerId}`).emit('delivery:started', {
          deliveryId,
          workerId,
          pickupLocation,
          dropoffLocation,
          timestamp: new Date()
        });
      });

      socket.on('delivery:location-update', ({ deliveryId, location, status }) => {
        const delivery = this.activeDeliveries.get(deliveryId);
        if (delivery) {
          delivery.currentLocation = location;
          delivery.status = status;

          // Broadcast location update to customer
          io.to(`delivery-customer:${delivery.customerId}`).emit('delivery:location-update', {
            deliveryId,
            location,
            status,
            timestamp: new Date()
          });
        }
      });

      socket.on('delivery:complete', ({ deliveryId }) => {
        const delivery = this.activeDeliveries.get(deliveryId);
        if (delivery) {
          delivery.status = 'completed';
          delivery.endTime = new Date();

          // Notify both parties
          io.to(`delivery-customer:${delivery.customerId}`).emit('delivery:completed', {
            deliveryId,
            timestamp: new Date()
          });

          io.to(`delivery-worker:${delivery.workerId}`).emit('delivery:completed', {
            deliveryId,
            timestamp: new Date()
          });

          // Clean up
          this.activeDeliveries.delete(deliveryId);
          console.log(`[Delivery] Completed delivery ${deliveryId}`);
        }
      });

      socket.on('disconnect', () => {
        console.log(`[Socket] Client disconnected: ${socket.id}`);
      });
    });
  }

  /**
   * Broadcast new job to nearby workers
   */
  static broadcastJobToNearbyWorkers(io, job, nearbyWorkers) {
    nearbyWorkers.forEach(worker => {
      io.to(`worker:${worker._id}`).emit('job:new-nearby', {
        jobId: job._id,
        title: job.title,
        category: job.category,
        budget: job.budget,
        urgency: job.urgency,
        distance: `${Math.round(Math.random() * 10)}km away`,
        timestamp: new Date()
      });
    });
  }

  /**
   * Update bid status in real-time
   */
  static updateBidStatus(io, jobId, bids) {
    io.to(`job:${jobId}`).emit('bids:updated', {
      jobId,
      bidsCount: bids.length,
      topBid: bids[0],
      timestamp: new Date()
    });
  }

  /**
   * Handle chatbot messages with AI responses
   */
  async handleChatbotMessage(userId, message, sessionId) {
    const lowerMessage = message.toLowerCase();

    // Initialize chat history for session
    if (!this.chatHistory.has(sessionId)) {
      this.chatHistory.set(sessionId, []);
    }
    const history = this.chatHistory.get(sessionId);
    history.push({ role: 'user', message, timestamp: new Date() });

    let response = '';

    // Basic AI responses based on keywords
    if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('hey')) {
      response = "Hello! I'm Sokonet Helper, your 24/7 assistant. How can I help you today?";
    }
    else if (lowerMessage.includes('how are you') || lowerMessage.includes('how do you do')) {
      response = "I'm doing great, thank you for asking! I'm here to help you with anything related to SokoNet - jobs, deliveries, payments, or general questions.";
    }
    else if (lowerMessage.includes('job') || lowerMessage.includes('work') || lowerMessage.includes('hire')) {
      if (lowerMessage.includes('post') || lowerMessage.includes('create')) {
        response = "To post a job on SokoNet:\n1. Go to your customer dashboard\n2. Click 'Post New Job'\n3. Fill in job details (title, description, budget, location)\n4. Nearby workers will be notified automatically!\n\nNeed help with anything specific?";
      }
      else if (lowerMessage.includes('find') || lowerMessage.includes('search')) {
        response = "Looking for workers? Click 'Find Workers' on your dashboard to see available professionals in your area. You can hire them directly or post a job for bidding.";
      }
      else {
        response = "SokoNet connects customers with skilled workers for various jobs. Customers can post jobs or directly hire workers. Workers can bid on jobs or get hired directly. What would you like to know about jobs?";
      }
    }
    else if (lowerMessage.includes('delivery') || lowerMessage.includes('location') || lowerMessage.includes('track')) {
      if (lowerMessage.includes('track') || lowerMessage.includes('where')) {
        response = "Our AI location detector helps track deliveries in real-time! Once a delivery starts, you'll see the worker's location on the map. The system uses GPS to provide accurate updates every few minutes.";
      }
      else {
        response = "SokoNet offers delivery tracking with AI-powered location detection. Workers can share their real-time location during deliveries, and customers can track progress on an interactive map. This ensures safe and efficient deliveries!";
      }
    }
    else if (lowerMessage.includes('payment') || lowerMessage.includes('pay') || lowerMessage.includes('money')) {
      response = "SokoNet uses secure escrow payments:\n• Funds are held safely until job completion\n• Automatic release upon customer approval\n• Protected payments for both parties\n• Support for mobile money and card payments\n\nYour money is always safe with us!";
    }
    else if (lowerMessage.includes('rating') || lowerMessage.includes('review') || lowerMessage.includes('feedback')) {
      response = "Ratings help build trust on SokoNet:\n• Rate workers after job completion\n• Rate customers for fair payment\n• 5-star rating system with reviews\n• Helps other users make informed decisions\n\nCheck your profile to see your ratings!";
    }
    else if (lowerMessage.includes('help') || lowerMessage.includes('support') || lowerMessage.includes('problem')) {
      response = "I'm here to help! You can ask me about:\n• Posting or finding jobs\n• Delivery tracking\n• Payment processes\n• Account settings\n• Platform features\n\nWhat specific help do you need?";
    }
    else if (lowerMessage.includes('account') || lowerMessage.includes('profile') || lowerMessage.includes('settings')) {
      response = "To manage your account:\n• Go to your profile/dashboard\n• Update location for better job matches\n• Add skills (for workers)\n• View your ratings and reviews\n• Manage payment methods\n\nNeed help with something specific?";
    }
    else if (lowerMessage.includes('thank') || lowerMessage.includes('thanks')) {
      response = "You're very welcome! I'm always here if you need any help with SokoNet. Have a great day! 😊";
    }
    else if (lowerMessage.includes('bye') || lowerMessage.includes('goodbye')) {
      response = "Goodbye! Don't hesitate to come back if you need help. Sokonet Helper is available 24/7! 👋";
    }
    else {
      // Fallback responses for unrecognized queries
      const fallbackResponses = [
        "I'm not sure I understand. Could you please rephrase your question? I'm here to help with jobs, deliveries, payments, and general SokoNet questions.",
        "I'd love to help! Try asking about posting jobs, finding workers, delivery tracking, or payment processes.",
        "That's interesting! While I specialize in SokoNet features, I can definitely help with questions about jobs, workers, deliveries, and payments.",
        "Let me help you with that. What would you like to know about using SokoNet?"
      ];
      response = fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
    }

    // Store bot response in history
    history.push({ role: 'bot', message: response, timestamp: new Date() });

    // Keep only last 20 messages to prevent memory issues
    if (history.length > 20) {
      history.splice(0, history.length - 20);
    }

    return response;
  }

  /**
   * Broadcast delivery updates to relevant parties
   */
  static broadcastDeliveryUpdate(io, delivery, updateType) {
    const customerRoom = `delivery-customer:${delivery.customerId}`;
    const workerRoom = delivery.workerId ? `delivery-worker:${delivery.workerId}` : null;

    const updateData = {
      deliveryId: delivery._id,
      status: delivery.status,
      currentLocation: delivery.currentLocation,
      timestamp: new Date(),
      updateType
    };

    // Notify customer
    io.to(customerRoom).emit('delivery:update', updateData);

    // Notify worker if assigned
    if (workerRoom) {
      io.to(workerRoom).emit('delivery:update', updateData);
    }

    console.log(`[Delivery] Broadcast ${updateType} for delivery ${delivery._id}`);
  }

  /**
   * Push rating notification
   */
  static notifyRating(io, userId, rating) {
    io.to(`user:${userId}`).emit('rating:new', {
      rating,
      message: `You received a ${rating.overallRating}★ rating`,
      timestamp: new Date()
    });
  }
}

function setupSocketHandlers(io) {
  const handlers = new SocketHandlers();
  handlers.setupHandlers(io);
  return handlers;
}

module.exports = setupSocketHandlers;

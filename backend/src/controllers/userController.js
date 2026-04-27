/**
 * User Controller
 * Handles authentication, profile management, user operations
 */

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const Recaptcha = require('google-recaptcha-v2');

class UserController {
  /**
   * Register new user with email verification
   */
  async register(req, res) {
    try {
      const { firstName, lastName, email, password, confirmPassword, recaptchaToken } = req.body;

      // Validate input
      if (!firstName || !email || !password || !confirmPassword) {
        return res.status(400).json({ success: false, message: 'All fields are required' });
      }

      if (password !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Passwords do not match' });
      }

      if (password.length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
      }

      // Verify reCAPTCHA
      if (recaptchaToken) {
        const recaptcha = new Recaptcha({
          secret: process.env.RECAPTCHA_SECRET_KEY
        });

        const isValid = await recaptcha.verify(recaptchaToken);
        if (!isValid) {
          return res.status(400).json({ success: false, message: 'reCAPTCHA verification failed' });
        }
      }

      // Check if user already exists
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return res.status(400).json({ success: false, message: 'Email already registered' });
      }

      // Hash password
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Generate and hash 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const hashedOtp = await bcrypt.hash(otp, 10);
      const otpExpiry = new Date(Date.now() + 5 * 60000); // 5 minutes

      // Create user
      const user = new User({
        firstName,
        lastName,
        email: email.toLowerCase(),
        password: hashedPassword,
        otpCode: hashedOtp,
        otpExpiry,
        userType: 'customer'
      });

      await user.save();

      // Send OTP email
      await this.sendOTPEmail(email, otp);

      res.status(201).json({
        success: true,
        message: 'Registration successful. Please verify your email.',
        userId: user._id
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Send OTP for email verification
   */
  async sendOTP(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({ success: false, message: 'Email required' });
      }

      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      // Generate and hash 6-digit OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const hashedOtp = await bcrypt.hash(otp, 10);
      const otpExpiry = new Date(Date.now() + 5 * 60000); // 5 minutes

      user.otpCode = hashedOtp;
      user.otpExpiry = otpExpiry;
      await user.save();

      // Send OTP email
      await this.sendOTPEmail(email, otp);

      res.json({
        success: true,
        message: 'OTP sent to email',
        // For testing only - remove in production
        otp: process.env.NODE_ENV === 'development' ? otp : undefined
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Verify OTP and complete email verification
   */
  async verifyOTP(req, res) {
    try {
      const { email, otp } = req.body;

      const user = await User.findOne({ email: email.toLowerCase() });

      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      // Check if OTP has expired
      if (user.otpExpiry < new Date()) {
        return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
      }

      // Verify OTP by comparing hashes
      const isValidOtp = await bcrypt.compare(otp, user.otpCode);
      if (!isValidOtp) {
        return res.status(400).json({ success: false, message: 'Invalid OTP' });
      }

      // Mark email as verified
      user.isEmailVerified = true;
      user.otpCode = null;
      user.otpExpiry = null;
      await user.save();

      // Generate JWT token
      const token = jwt.sign(
        { userId: user._id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      res.json({
        success: true,
        token,
        user: {
          _id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          userType: user.userType,
          isEmailVerified: user.isEmailVerified
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Login with email and password
   */
  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ success: false, message: 'Email and password required' });
      }

      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      // Check password
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ success: false, message: 'Invalid credentials' });
      }

      // Check if email is verified
      if (!user.isEmailVerified) {
        return res.status(400).json({ success: false, message: 'Please verify your email first' });
      }

      // Generate JWT token
      const token = jwt.sign(
        { userId: user._id, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      res.json({
        success: true,
        token,
        user: {
          _id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          userType: user.userType,
          isEmailVerified: user.isEmailVerified
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Send OTP email using Nodemailer
   */
  async sendOTPEmail(email, otp) {
    const transporter = nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'SokoNet Email Verification',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Welcome to SokoNet!</h2>
          <p>Please verify your email address by entering the following code:</p>
          <div style="background: #f3f4f6; padding: 20px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 4px;">${otp}</span>
          </div>
          <p>This code will expire in 5 minutes.</p>
          <p>If you didn't request this, please ignore this email.</p>
          <br>
          <p>Best regards,<br>SokoNet Team</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
  }

  /**
   * Get user profile
   */
  async getProfile(req, res) {
    try {
      const user = await User.findById(req.user.userId)
        .select('-otpCode -otpExpiry -password');

      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      res.json({ success: true, user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Update profile
   */
  async updateProfile(req, res) {
    try {
      const { firstName, lastName, bio, avatar, userType, skills } = req.body;

      const user = await User.findByIdAndUpdate(
        req.user.userId,
        {
          firstName,
          lastName,
          bio,
          avatar,
          userType,
          ...(skills && { skills }),
          updatedAt: new Date()
        },
        { new: true, runValidators: true }
      );

      res.json({ success: true, user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Update location
   */
  async updateLocation(req, res) {
    try {
      const { latitude, longitude, address, city } = req.body;

      const user = await User.findByIdAndUpdate(
        req.user.userId,
        {
          location: {
            type: 'Point',
            coordinates: [longitude, latitude]
          },
          address,
          city,
          updatedAt: new Date()
        },
        { new: true }
      );

      res.json({ success: true, user });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Get nearby workers
   */
  async getNearbyWorkers(req, res) {
    try {
      const { latitude, longitude, radius = 10 } = req.query;

      const workers = await User.find({
        userType: { $in: ['worker', 'business'] },
        isActive: true,
        isBlocked: false,
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [parseFloat(longitude), parseFloat(latitude)]
            },
            $maxDistance: parseFloat(radius) * 1000
          }
        }
      })
      .select('firstName lastName avatar averageRating skills location')
      .limit(30);

      res.json({ success: true, workers });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Get worker stats (earnings, completion rate, etc.)
   */
  async getWorkerStats(req, res) {
    try {
      const Job = require('../models/Job');

      const completedJobs = await Job.countDocuments({
        acceptedWorkerId: req.user.userId,
        status: 'completed'
      });

      const totalJobs = await Job.countDocuments({
        acceptedWorkerId: req.user.userId
      });

      const user = await User.findById(req.user.userId);

      res.json({
        success: true,
        stats: {
          completedJobs,
          totalJobs,
          completionRate: totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 0,
          averageRating: user.averageRating,
          totalEarnings: user.totalEarnings,
          escrowBalance: user.escrowBalance,
          trustScore: user.trustScore
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Hire worker - send notification email
   */
  async hireWorker(req, res) {
    try {
      const { workerId, message } = req.body;

      const worker = await User.findById(workerId);
      if (!worker) {
        return res.status(404).json({ success: false, message: 'Worker not found' });
      }

      // Send hire notification email to worker
      await this.sendHireNotificationEmail(worker.email, worker.firstName, message);

      res.json({ success: true, message: 'Hire notification sent successfully' });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Send hire notification email
   */
  async sendHireNotificationEmail(email, firstName, message) {
    const transporter = nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'SokoNet - Employer Interest Notification',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #2563eb;">Great News, ${firstName}!</h2>
          <p>An employer on SokoNet is interested in your services.</p>
          <div style="background: #f0f9ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #2563eb;">
            <p style="margin: 0; color: #1e40af;">${message}</p>
          </div>
          <p>The employer will get back to you soon with more details about the opportunity.</p>
          <p>Make sure your profile is up to date and your contact information is current to increase your chances of getting hired!</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/worker/dashboard"
               style="background: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
              Update Your Profile
            </a>
          </div>
          <p style="color: #6b7280; font-size: 14px;">
            Tip: Having a strong LinkedIn profile can help you get more opportunities. Consider optimizing your professional presence!
          </p>
          <br>
          <p>Best regards,<br>SokoNet Team</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
  }

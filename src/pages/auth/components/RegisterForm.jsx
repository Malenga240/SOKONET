/**
 * Register Form Component
 */

import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { FaEye, FaEyeSlash, FaCheck, FaTimes } from 'react-icons/fa';
import ReCAPTCHA from 'react-google-recaptcha';

export default function RegisterForm({ onSubmit, onFlip, loading }) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [recaptchaToken, setRecaptchaToken] = useState(null);
  const recaptchaRef = useRef(null);

  const passwordStrength = {
    length: formData.password.length >= 8,
    uppercase: /[A-Z]/.test(formData.password),
    lowercase: /[a-z]/.test(formData.password),
    number: /\d/.test(formData.password),
    special: /[!@#$%^&*(),.?":{}|<>]/.test(formData.password)
  };

  const getPasswordStrength = () => {
    const score = Object.values(passwordStrength).filter(Boolean).length;
    if (score <= 2) return { level: 'weak', color: 'text-red-400', bg: 'bg-red-500' };
    if (score <= 4) return { level: 'medium', color: 'text-yellow-400', bg: 'bg-yellow-500' };
    return { level: 'strong', color: 'text-green-400', bg: 'bg-green-500' };
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Please enter a valid email';

    if (!formData.password) newErrors.password = 'Password is required';
    else if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';

    if (!formData.confirmPassword) newErrors.confirmPassword = 'Please confirm your password';
    else if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = 'Passwords do not match';

    if (!recaptchaToken) newErrors.recaptcha = 'Please complete the reCAPTCHA';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit({ ...formData, recaptchaToken });
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleRecaptchaChange = (token) => {
    setRecaptchaToken(token);
    if (errors.recaptcha) {
      setErrors(prev => ({ ...prev, recaptcha: '' }));
    }
  };

  const strength = getPasswordStrength();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="h-full flex flex-col"
    >
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold text-white mb-2">Create Account</h2>
        <p className="text-blue-100">Join the SokoNet community</p>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-white mb-2">
              First Name
            </label>
            <input
              type="text"
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              placeholder="John"
              className={`w-full px-4 py-3 bg-white/20 border rounded-lg text-white placeholder-blue-200 outline-none transition-all duration-200 ${
                errors.firstName ? 'border-red-400' : 'border-white/30 focus:border-white'
              }`}
            />
            {errors.firstName && (
              <p className="text-red-300 text-sm mt-1">{errors.firstName}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-white mb-2">
              Last Name
            </label>
            <input
              type="text"
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              placeholder="Doe"
              className="w-full px-4 py-3 bg-white/20 border border-white/30 rounded-lg text-white placeholder-blue-200 outline-none focus:border-white transition-all duration-200"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-white mb-2">
            Email Address
          </label>
          <input
            type="email"
            value={formData.email}
            onChange={(e) => handleInputChange('email', e.target.value)}
            placeholder="your@email.com"
            className={`w-full px-4 py-3 bg-white/20 border rounded-lg text-white placeholder-blue-200 outline-none transition-all duration-200 ${
              errors.email ? 'border-red-400' : 'border-white/30 focus:border-white'
            }`}
          />
          {errors.email && (
            <p className="text-red-300 text-sm mt-1">{errors.email}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-white mb-2">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              placeholder="Create a strong password"
              className={`w-full px-4 py-3 pr-12 bg-white/20 border rounded-lg text-white placeholder-blue-200 outline-none transition-all duration-200 ${
                errors.password ? 'border-red-400' : 'border-white/30 focus:border-white'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-blue-200 hover:text-white"
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>

          {formData.password && (
            <div className="mt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-blue-100">Password Strength:</span>
                <span className={`text-sm font-semibold ${strength.color}`}>
                  {strength.level.charAt(0).toUpperCase() + strength.level.slice(1)}
                </span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-300 ${strength.bg}`}
                  style={{
                    width: strength.level === 'weak' ? '33%' :
                           strength.level === 'medium' ? '66%' : '100%'
                  }}
                ></div>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                <div className={`flex items-center ${passwordStrength.length ? 'text-green-300' : 'text-blue-200'}`}>
                  {passwordStrength.length ? <FaCheck className="mr-1" /> : <FaTimes className="mr-1" />}
                  8+ characters
                </div>
                <div className={`flex items-center ${passwordStrength.uppercase ? 'text-green-300' : 'text-blue-200'}`}>
                  {passwordStrength.uppercase ? <FaCheck className="mr-1" /> : <FaTimes className="mr-1" />}
                  Uppercase
                </div>
                <div className={`flex items-center ${passwordStrength.lowercase ? 'text-green-300' : 'text-blue-200'}`}>
                  {passwordStrength.lowercase ? <FaCheck className="mr-1" /> : <FaTimes className="mr-1" />}
                  Lowercase
                </div>
                <div className={`flex items-center ${passwordStrength.number ? 'text-green-300' : 'text-blue-200'}`}>
                  {passwordStrength.number ? <FaCheck className="mr-1" /> : <FaTimes className="mr-1" />}
                  Number
                </div>
                <div className={`flex items-center ${passwordStrength.special ? 'text-green-300' : 'text-blue-200'} col-span-2`}>
                  {passwordStrength.special ? <FaCheck className="mr-1" /> : <FaTimes className="mr-1" />}
                  Special character (!@#$%^&*)
                </div>
              </div>
            </div>
          )}

          {errors.password && (
            <p className="text-red-300 text-sm mt-1">{errors.password}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-white mb-2">
            Confirm Password
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              placeholder="Confirm your password"
              className={`w-full px-4 py-3 pr-12 bg-white/20 border rounded-lg text-white placeholder-blue-200 outline-none transition-all duration-200 ${
                errors.confirmPassword ? 'border-red-400' : 'border-white/30 focus:border-white'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-blue-200 hover:text-white"
            >
              {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-300 text-sm mt-1">{errors.confirmPassword}</p>
          )}
        </div>

        <div className="flex justify-center">
          <ReCAPTCHA
            ref={recaptchaRef}
            sitekey={process.env.REACT_APP_RECAPTCHA_SITE_KEY || "6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"} // Test key
            onChange={handleRecaptchaChange}
            theme="dark"
          />
        </div>
        {errors.recaptcha && (
          <p className="text-red-300 text-sm text-center">{errors.recaptcha}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-white text-blue-600 py-3 rounded-lg font-semibold hover:bg-blue-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
        >
          {loading ? (
            <div className="flex items-center justify-center">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2"></div>
              Creating Account...
            </div>
          ) : (
            'Create Account'
          )}
        </button>
      </form>

      <div className="text-center mt-6">
        <p className="text-blue-100">
          Already have an account?{' '}
          <button
            onClick={onFlip}
            className="text-white font-semibold hover:underline"
          >
            Sign In
          </button>
        </p>
      </div>
    </motion.div>
  );
}
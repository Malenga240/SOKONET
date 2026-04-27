import React, { useState, useEffect } from 'react';
import { FiPackage, FiMapPin, FiClock, FiCheckCircle, FiTruck } from 'react-icons/fi';
import DeliveryTracker from '../components/DeliveryTracker';
import axios from '../../utils/axios';

const DeliveryTracking = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDelivery, setSelectedDelivery] = useState(null);
  const [showTracker, setShowTracker] = useState(false);

  useEffect(() => {
    fetchDeliveries();
  }, []);

  const fetchDeliveries = async () => {
    try {
      // In a real app, this would fetch from your API
      // For demo purposes, we'll create mock data
      const mockDeliveries = [
        {
          id: 'DEL-001',
          status: 'in_transit',
          pickupLocation: 'Westlands, Nairobi',
          dropoffLocation: 'Karen, Nairobi',
          estimatedDelivery: '2:30 PM',
          workerName: 'John Kamau',
          workerPhone: '+254712345678',
          items: ['Laptop', 'Documents'],
          trackingNumber: 'SN2024001'
        },
        {
          id: 'DEL-002',
          status: 'delivered',
          pickupLocation: 'CBD, Nairobi',
          dropoffLocation: 'Kilimani, Nairobi',
          estimatedDelivery: 'Completed',
          workerName: 'Sarah Wanjiku',
          workerPhone: '+254798765432',
          items: ['Groceries', 'Medicine'],
          trackingNumber: 'SN2024002'
        },
        {
          id: 'DEL-003',
          status: 'preparing',
          pickupLocation: 'Parklands, Nairobi',
          dropoffLocation: 'Langata, Nairobi',
          estimatedDelivery: '4:15 PM',
          workerName: 'Michael Oduya',
          workerPhone: '+254723456789',
          items: ['Electronics', 'Clothing'],
          trackingNumber: 'SN2024003'
        }
      ];

      setDeliveries(mockDeliveries);
    } catch (error) {
      console.error('Error fetching deliveries:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'preparing':
        return <FiPackage className="w-5 h-5 text-yellow-500" />;
      case 'in_transit':
        return <FiTruck className="w-5 h-5 text-blue-500" />;
      case 'delivered':
        return <FiCheckCircle className="w-5 h-5 text-green-500" />;
      default:
        return <FiPackage className="w-5 h-5 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'preparing':
        return 'bg-yellow-100 text-yellow-800';
      case 'in_transit':
        return 'bg-blue-100 text-blue-800';
      case 'delivered':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleTrackDelivery = (delivery) => {
    setSelectedDelivery(delivery);
    setShowTracker(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading deliveries...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <FiPackage className="text-blue-600" />
                Delivery Tracking
              </h1>
              <p className="text-gray-600 mt-1">Track your deliveries with AI-powered location detection</p>
            </div>
            <div className="bg-blue-50 px-4 py-2 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs">🤖</span>
                </div>
                <span className="text-sm font-medium text-blue-900">AI Location Detection Active</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Deliveries List */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {deliveries.length === 0 ? (
          <div className="text-center py-12">
            <FiPackage className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-600 mb-2">No deliveries found</h3>
            <p className="text-gray-500">You don't have any active deliveries at the moment.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {deliveries.map((delivery) => (
              <div key={delivery.id} className="bg-white rounded-lg shadow-lg overflow-hidden">
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      {getStatusIcon(delivery.status)}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Delivery #{delivery.trackingNumber}
                        </h3>
                        <p className="text-sm text-gray-600">Order ID: {delivery.id}</p>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getStatusColor(delivery.status)}`}>
                      {delivery.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                    <div className="flex items-center gap-2">
                      <FiMapPin className="w-4 h-4 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">From</p>
                        <p className="text-sm font-medium">{delivery.pickupLocation}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <FiMapPin className="w-4 h-4 text-red-400" />
                      <div>
                        <p className="text-xs text-gray-500">To</p>
                        <p className="text-sm font-medium">{delivery.dropoffLocation}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <FiClock className="w-4 h-4 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">Estimated</p>
                        <p className="text-sm font-medium">{delivery.estimatedDelivery}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <FiTruck className="w-4 h-4 text-gray-400" />
                      <div>
                        <p className="text-xs text-gray-500">Delivery Person</p>
                        <p className="text-sm font-medium">{delivery.workerName}</p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-gray-600 mb-1">Items:</p>
                        <p className="text-sm font-medium">{delivery.items.join(', ')}</p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          onClick={() => handleTrackDelivery(delivery)}
                          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition flex items-center gap-2"
                        >
                          <FiMapPin className="w-4 h-4" />
                          Track Live
                        </button>
                        <button className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50 transition">
                          Contact Driver
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delivery Tracker Modal */}
      {showTracker && selectedDelivery && (
        <DeliveryTracker
          deliveryId={selectedDelivery.id}
          onClose={() => {
            setShowTracker(false);
            setSelectedDelivery(null);
          }}
        />
      )}
    </div>
  );
};

export default DeliveryTracking;
import React, { useState, useEffect, useRef } from 'react';
import { FiMapPin, FiNavigation, FiClock, FiCheckCircle, FiTruck, FiPackage } from 'react-icons/fi';
import GoogleMapReact from 'google-map-react';
import io from 'socket.io-client';

const DeliveryTracker = ({ deliveryId, onClose }) => {
  const [deliveryStatus, setDeliveryStatus] = useState({
    status: 'preparing',
    currentLocation: null,
    pickupLocation: null,
    dropoffLocation: null,
    estimatedTime: null,
    workerInfo: null,
    startTime: null
  });

  const [mapCenter, setMapCenter] = useState({ lat: -1.2864, lng: 36.8172 }); // Nairobi coordinates
  const [mapZoom, setMapZoom] = useState(12);
  const socketRef = useRef(null);

  useEffect(() => {
    // Initialize socket connection for delivery tracking
    socketRef.current = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000');

    socketRef.current.on('connect', () => {
      console.log('Connected to delivery tracking socket');
      // Join delivery room
      socketRef.current.emit('delivery:start', {
        deliveryId,
        workerId: 'worker-123', // This would come from props/context
        customerId: 'customer-456', // This would come from props/context
        pickupLocation: { lat: -1.2864, lng: 36.8172 },
        dropoffLocation: { lat: -1.2921, lng: 36.8219 }
      });
    });

    socketRef.current.on('delivery:started', (data) => {
      setDeliveryStatus(prev => ({
        ...prev,
        status: 'in_transit',
        pickupLocation: data.pickupLocation,
        dropoffLocation: data.dropoffLocation,
        startTime: new Date()
      }));
      // Center map on pickup location
      setMapCenter(data.pickupLocation);
    });

    socketRef.current.on('delivery:location-update', (data) => {
      setDeliveryStatus(prev => ({
        ...prev,
        currentLocation: data.location,
        status: data.status
      }));
      // Update map center to follow delivery
      setMapCenter(data.location);
    });

    socketRef.current.on('delivery:completed', (data) => {
      setDeliveryStatus(prev => ({
        ...prev,
        status: 'delivered'
      }));
    });

    // Simulate AI location detection (in real app, this would come from GPS)
    const simulateLocationUpdates = () => {
      const interval = setInterval(() => {
        if (deliveryStatus.status === 'in_transit') {
          // Simulate movement towards dropoff
          const currentLat = deliveryStatus.currentLocation?.lat || deliveryStatus.pickupLocation?.lat || -1.2864;
          const currentLng = deliveryStatus.currentLocation?.lng || deliveryStatus.pickupLocation?.lng || 36.8172;
          const targetLat = deliveryStatus.dropoffLocation?.lat || -1.2921;
          const targetLng = deliveryStatus.dropoffLocation?.lng || 36.8219;

          // Simple interpolation towards target
          const newLat = currentLat + (targetLat - currentLat) * 0.1;
          const newLng = currentLng + (targetLng - currentLng) * 0.1;

          const newLocation = { lat: newLat, lng: newLng };

          // Emit location update
          socketRef.current?.emit('delivery:location-update', {
            deliveryId,
            location: newLocation,
            status: 'in_transit'
          });
        }
      }, 5000); // Update every 5 seconds

      return interval;
    };

    const locationInterval = simulateLocationUpdates();

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      clearInterval(locationInterval);
    };
  }, [deliveryId]);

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

  const getStatusText = (status) => {
    switch (status) {
      case 'preparing':
        return 'Preparing your delivery';
      case 'in_transit':
        return 'Out for delivery';
      case 'delivered':
        return 'Delivered successfully';
      default:
        return 'Status unknown';
    }
  };

  const calculateETA = () => {
    if (!deliveryStatus.startTime || deliveryStatus.status === 'delivered') return null;

    const elapsed = Date.now() - deliveryStatus.startTime.getTime();
    const estimatedTotal = 20 * 60 * 1000; // 20 minutes estimated delivery time
    const remaining = Math.max(0, estimatedTotal - elapsed);

    return Math.ceil(remaining / (60 * 1000)); // minutes
  };

  // Map markers
  const PickupMarker = () => (
    <div className="bg-green-500 text-white p-2 rounded-full shadow-lg">
      <FiMapPin className="w-4 h-4" />
    </div>
  );

  const DropoffMarker = () => (
    <div className="bg-red-500 text-white p-2 rounded-full shadow-lg">
      <FiMapPin className="w-4 h-4" />
    </div>
  );

  const WorkerMarker = () => (
    <div className="bg-blue-500 text-white p-2 rounded-full shadow-lg animate-pulse">
      <FiNavigation className="w-4 h-4" />
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-blue-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {getStatusIcon(deliveryStatus.status)}
            <div>
              <h2 className="text-lg font-semibold">Delivery Tracking</h2>
              <p className="text-sm opacity-90">Order #{deliveryId}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="hover:bg-white hover:bg-opacity-20 p-2 rounded-full transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col md:flex-row">
          {/* Map Section */}
          <div className="flex-1 h-96 md:h-auto">
            <GoogleMapReact
              bootstrapURLKeys={{ key: process.env.REACT_APP_GOOGLE_MAPS_API_KEY || '' }}
              center={mapCenter}
              zoom={mapZoom}
              options={{
                zoomControl: true,
                mapTypeControl: false,
                scaleControl: false,
                streetViewControl: false,
                rotateControl: false,
                fullscreenControl: false
              }}
            >
              {deliveryStatus.pickupLocation && (
                <PickupMarker
                  lat={deliveryStatus.pickupLocation.lat}
                  lng={deliveryStatus.pickupLocation.lng}
                />
              )}
              {deliveryStatus.dropoffLocation && (
                <DropoffMarker
                  lat={deliveryStatus.dropoffLocation.lat}
                  lng={deliveryStatus.dropoffLocation.lng}
                />
              )}
              {deliveryStatus.currentLocation && deliveryStatus.status === 'in_transit' && (
                <WorkerMarker
                  lat={deliveryStatus.currentLocation.lat}
                  lng={deliveryStatus.currentLocation.lng}
                />
              )}
            </GoogleMapReact>
          </div>

          {/* Status Panel */}
          <div className="w-full md:w-80 p-6 bg-gray-50">
            <div className="space-y-6">
              {/* Current Status */}
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                  {getStatusIcon(deliveryStatus.status)}
                  <span className="font-semibold text-gray-900">
                    {getStatusText(deliveryStatus.status)}
                  </span>
                </div>
                {deliveryStatus.status === 'in_transit' && calculateETA() && (
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <FiClock className="w-4 h-4" />
                    <span>ETA: {calculateETA()} minutes</span>
                  </div>
                )}
              </div>

              {/* Delivery Details */}
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-3">Delivery Details</h3>
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="bg-green-100 p-2 rounded-full">
                      <FiMapPin className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Pickup Location</p>
                      <p className="text-xs text-gray-600">
                        {deliveryStatus.pickupLocation
                          ? `${deliveryStatus.pickupLocation.lat.toFixed(4)}, ${deliveryStatus.pickupLocation.lng.toFixed(4)}`
                          : 'Loading...'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="bg-red-100 p-2 rounded-full">
                      <FiMapPin className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Delivery Address</p>
                      <p className="text-xs text-gray-600">
                        {deliveryStatus.dropoffLocation
                          ? `${deliveryStatus.dropoffLocation.lat.toFixed(4)}, ${deliveryStatus.dropoffLocation.lng.toFixed(4)}`
                          : 'Loading...'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* AI Location Detection Info */}
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs">🤖</span>
                  </div>
                  <span className="font-semibold text-blue-900 text-sm">AI Location Detection</span>
                </div>
                <p className="text-xs text-blue-700">
                  Our AI system uses GPS tracking and machine learning to provide real-time delivery updates and optimize routes for faster, safer deliveries.
                </p>
              </div>

              {/* Worker Info */}
              {deliveryStatus.workerInfo && (
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="font-semibold text-gray-900 mb-3">Your Delivery Person</h3>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                      <span className="text-gray-600 font-semibold">
                        {deliveryStatus.workerInfo.name?.[0] || 'W'}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {deliveryStatus.workerInfo.name || 'Worker'}
                      </p>
                      <p className="text-xs text-gray-600">
                        ⭐ {deliveryStatus.workerInfo.rating || '4.5'} ({deliveryStatus.workerInfo.reviews || '50'} reviews)
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeliveryTracker;
/**
 * Workers List Page
 * Shows nearby workers that customers can hire directly
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiMapPin, FiStar, FiMail, FiPhone, FiBriefcase, FiExternalLink } from 'react-icons/fi';
import axios from '../../utils/axios';
import { toast } from 'react-toastify';

export default function WorkersList() {
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [showHireModal, setShowHireModal] = useState(false);
  const [hiring, setHiring] = useState(false);

  useEffect(() => {
    fetchNearbyWorkers();
  }, []);

  const fetchNearbyWorkers = async () => {
    try {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;

        const res = await axios.get(`/users/nearby-workers?latitude=${latitude}&longitude=${longitude}&radius=10`);
        setWorkers(res.data.workers);
        setLoading(false);
      });
    } catch (error) {
      console.error('Error fetching workers:', error);
      setLoading(false);
    }
  };

  const handleHireClick = (worker) => {
    setSelectedWorker(worker);
    setShowHireModal(true);
  };

  const handleSendHireEmail = async () => {
    if (!selectedWorker) return;

    setHiring(true);
    try {
      // Send hire notification email to worker
      await axios.post('/users/hire-worker', {
        workerId: selectedWorker._id,
        message: `Hello ${selectedWorker.firstName}, an employer is interested in your services and will get back to you soon.`
      });

      toast.success('Hire notification sent to worker!');
      setShowHireModal(false);
      setSelectedWorker(null);
    } catch (error) {
      toast.error('Failed to send hire notification');
    } finally {
      setHiring(false);
    }
  };

  const openECitizen = () => {
    // Open E-Citizen website for business registration
    window.open('https://www.ecitizen.go.ke/', '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">Find Workers</h1>
          <p className="text-gray-600">Connect with skilled professionals in your area</p>
        </div>

        {/* E-Citizen Button */}
        <div className="mb-6">
          <button
            onClick={openECitizen}
            className="flex items-center px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            <FiExternalLink className="mr-2" />
            Register Business on E-Citizen
          </button>
          <p className="text-sm text-gray-500 mt-2">Quick access to register your business with the government</p>
        </div>

        {/* Workers Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map((worker) => (
            <div key={worker._id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
              {/* Worker Avatar */}
              <div className="flex items-center mb-4">
                <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mr-4">
                  {worker.avatar ? (
                    <img src={worker.avatar} alt={worker.firstName} className="w-16 h-16 rounded-full object-cover" />
                  ) : (
                    <span className="text-2xl font-bold text-gray-600">
                      {worker.firstName?.[0]}{worker.lastName?.[0]}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">
                    {worker.firstName} {worker.lastName}
                  </h3>
                  <div className="flex items-center text-sm text-gray-600">
                    <FiStar className="mr-1 text-yellow-500" />
                    <span>{worker.averageRating || 'New'}</span>
                  </div>
                </div>
              </div>

              {/* Skills */}
              <div className="mb-4">
                <h4 className="text-sm font-semibold text-gray-700 mb-2">Skills</h4>
                <div className="flex flex-wrap gap-2">
                  {worker.skills?.slice(0, 3).map((skill, index) => (
                    <span
                      key={index}
                      className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full"
                    >
                      {skill}
                    </span>
                  ))}
                  {worker.skills?.length > 3 && (
                    <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                      +{worker.skills.length - 3} more
                    </span>
                  )}
                </div>
              </div>

              {/* Location */}
              <div className="flex items-center text-sm text-gray-600 mb-4">
                <FiMapPin className="mr-1" />
                <span>Nearby</span>
              </div>

              {/* Action Buttons */}
              <div className="flex space-x-2">
                <button
                  onClick={() => handleHireClick(worker)}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
                >
                  <FiBriefcase className="mr-2" />
                  Hire
                </button>
                <button className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
                  <FiMail />
                </button>
              </div>
            </div>
          ))}
        </div>

        {workers.length === 0 && (
          <div className="text-center py-12">
            <FiBriefcase className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No workers found</h3>
            <p className="text-gray-500">Try adjusting your location or check back later.</p>
          </div>
        )}

        {/* Hire Modal */}
        {showHireModal && selectedWorker && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <h2 className="text-xl font-bold text-gray-800 mb-4">Hire Worker</h2>

              <div className="flex items-center mb-4">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mr-3">
                  {selectedWorker.avatar ? (
                    <img src={selectedWorker.avatar} alt={selectedWorker.firstName} className="w-12 h-12 rounded-full object-cover" />
                  ) : (
                    <span className="font-bold text-gray-600">
                      {selectedWorker.firstName?.[0]}{selectedWorker.lastName?.[0]}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-semibold text-gray-800">
                    {selectedWorker.firstName} {selectedWorker.lastName}
                  </h3>
                  <p className="text-sm text-gray-600">Professional Worker</p>
                </div>
              </div>

              <p className="text-gray-600 mb-6">
                Send a hire notification to this worker. They will be notified that an employer is interested and will get back to you soon.
              </p>

              <div className="flex space-x-3">
                <button
                  onClick={() => setShowHireModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendHireEmail}
                  disabled={hiring}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {hiring ? 'Sending...' : 'Send Notification'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
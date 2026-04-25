import React, { useState } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api.js';

/**
 * ProfilePictureUpload Component
 * Handles profile picture upload and deletion for doctors and patients
 * 
 * @param {string} userType - 'doctor' or 'patient'
 * @param {string} currentPictureUrl - Current profile picture URL
 * @param {function} onUploadSuccess - Callback after successful upload
 */
export default function ProfilePictureUpload({ userType, currentPictureUrl, onUploadSuccess }) {
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState(currentPictureUrl);
  const fileInputRef = React.useRef(null);

  const handleFileSelect = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file (JPG, PNG, GIF)');
      return;
    }

    // Validate file size (2MB limit)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('File size must be less than 2MB');
      return;
    }

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('file', file);

      // Call appropriate endpoint
      const endpoint = 
        userType === 'doctor' 
          ? '/api/profile/doctor/picture' 
          : '/api/profile/patient/picture';

      const response = await api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // Create preview URL
      const previewUrl = URL.createObjectURL(file);
      setPreview(previewUrl);

      toast.success('Profile picture updated successfully!');
      if (onUploadSuccess) {
        onUploadSuccess(response.data.profilePictureUrl);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.response?.data?.message || 'Failed to upload picture');
    } finally {
      setLoading(false);
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDelete = async () => {
    if (!currentPictureUrl) {
      toast.info('No picture to delete');
      return;
    }

    if (!window.confirm('Delete profile picture?')) return;

    try {
      setLoading(true);
      const endpoint = 
        userType === 'doctor' 
          ? '/api/profile/doctor/picture' 
          : '/api/profile/patient/picture';

      await api.delete(endpoint);
      setPreview(null);
      toast.success('Profile picture deleted');

      if (onUploadSuccess) {
        onUploadSuccess(null);
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete picture');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 p-6 bg-white rounded-lg border border-gray-200">
      {/* Picture Preview */}
      <div className="relative w-32 h-32">
        {preview ? (
          <img
            src={preview}
            alt="Profile"
            className="w-full h-full rounded-full object-cover border-4 border-blue-100"
          />
        ) : (
          <div className="w-full h-full rounded-full bg-gray-100 flex items-center justify-center border-4 border-gray-200">
            <Camera className="w-8 h-8 text-gray-400" />
          </div>
        )}

        {/* Upload Button Overlay */}
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          className="absolute bottom-0 right-0 p-2 bg-blue-500 text-white rounded-full hover:bg-blue-600 disabled:opacity-50 shadow-lg transition"
          title="Upload picture"
        >
          <Upload className="w-4 h-4" />
        </button>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={loading}
      />

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2 transition"
        >
          <Upload className="w-4 h-4" />
          {loading ? 'Uploading...' : 'Choose Picture'}
        </button>

        {preview && (
          <button
            onClick={handleDelete}
            disabled={loading}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 flex items-center gap-2 transition"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        )}
      </div>

      {/* File Info */}
      <p className="text-sm text-gray-500 text-center">
        JPG, PNG, or GIF • Max 2MB
      </p>
    </div>
  );
}

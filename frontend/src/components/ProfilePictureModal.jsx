import React, { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

/**
 * ProfilePictureModal - Full screen profile picture preview
 * Shows high-resolution profile picture with download option
 */
export default function ProfilePictureModal({ 
  isOpen, 
  pictureUrl, 
  pictureId,
  doctorName, 
  onClose 
}) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);

  if (!isOpen) return null;

  const handleImageError = () => {
    console.error('Failed to load image:', pictureUrl);
    setImageError(true);
    setImageLoading(false);
  };

  const handleImageLoad = () => {
    console.log('Image loaded successfully:', pictureUrl);
    setImageLoading(false);
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-xl font-bold text-gray-800">{doctorName}</h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={24} className="text-gray-500" />
          </button>
        </div>

        {/* Image Container */}
        <div className="flex-1 flex items-center justify-center bg-gray-50 overflow-auto min-h-[300px]">
          {imageError ? (
            <div className="flex flex-col items-center gap-3 text-red-600">
              <AlertCircle size={48} />
              <p className="text-center">Failed to load profile picture</p>
              <p className="text-sm text-gray-500">{pictureUrl}</p>
            </div>
          ) : (
            <>
              {imageLoading && (
                <div className="flex items-center justify-center">
                  <div className="animate-pulse flex flex-col items-center gap-4">
                    <div className="w-32 h-32 bg-gray-200 rounded-lg"></div>
                    <p className="text-gray-600">Loading image...</p>
                  </div>
                </div>
              )}
              <img
                src={pictureUrl}
                alt={doctorName}
                onLoad={handleImageLoad}
                onError={handleImageError}
                className={`max-w-full max-h-full object-scale-down p-8 ${imageLoading ? 'hidden' : ''}`}
              />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 text-center bg-gray-50">
          <p className="text-xs text-gray-500">Profile Picture Preview</p>
        </div>
      </div>
    </div>
  );
}

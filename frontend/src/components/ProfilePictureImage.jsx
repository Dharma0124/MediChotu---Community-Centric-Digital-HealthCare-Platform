import React, { useState, useEffect } from 'react';
import { AlertCircle } from 'lucide-react';

/**
 * ProfilePictureImage - Renders profile picture with error handling and debugging
 * Shows placeholder if image fails to load
 */
export default function ProfilePictureImage({
  pictureId,
  firstName,
  lastName,
  className = 'w-full h-full object-cover',
  fallbackClass = 'w-full h-full flex items-center justify-center font-bold text-white bg-gradient-to-br from-orange-400 to-red-500',
  onClick = () => {},
  showDebug = false,
}) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const [debugInfo, setDebugInfo] = useState('');

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8080';
  const imageUrl = pictureId 
    ? `${apiBase}/api/uploads/profile-pictures/${pictureId}`
    : null;

  useEffect(() => {
    if (pictureId) {
      console.log('🔍 ProfilePictureImage Component:',{
        pictureId,
        apiBase,
        finalUrl: imageUrl,
        firstName,
        lastName,
      });
    }
  }, [pictureId, apiBase, imageUrl, firstName, lastName]);

  const handleImageError = (e) => {
    console.error('❌ Profile picture failed to load:', {
      url: imageUrl,
      pictureId,
      apiBase,
      status: e.target?.status,
      statusText: e.target?.statusText,
      error: e.message,
      event: e.type,
      networkError: e instanceof TypeError ? 'Network/CORS Error' : 'Other Error',
      timestamp: new Date().toISOString(),
    });
    setImageError(true);
    setImageLoading(false);
  };

  const handleImageLoad = (e) => {
    console.log('✅ Profile picture loaded successfully:', {
      url: imageUrl,
      pictureId,
      naturalWidth: e.target?.naturalWidth,
      naturalHeight: e.target?.naturalHeight,
      size: `${Math.round(e.target?.naturalWidth)}x${Math.round(e.target?.naturalHeight)}`,
    });
    setImageError(false);
    setImageLoading(false);
  };

  const initials = `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase();

  if (!pictureId) {
    // No picture ID - show fallback
    return (
      <div className={fallbackClass} onClick={onClick} title="No profile picture">
        {initials || 'U'}
      </div>
    );
  }

  if (imageError) {
    // Image failed to load - show fallback
    return (
      <div 
        className={`${fallbackClass} cursor-default`}
        title={`Failed to load picture for ${firstName} ${lastName}`}
        onClick={onClick}
      >
        <div className="flex flex-col items-center gap-1">
          <AlertCircle size={16} />
          <span className="text-xs">{initials}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {imageLoading && (
        <div className={`${fallbackClass} animate-pulse`}>
          <div className="w-4 h-4 bg-white rounded-full"></div>
        </div>
      )}
      <img
        src={imageUrl}
        alt={`Dr. ${firstName} ${lastName}`}
        className={className}
        onLoad={handleImageLoad}
        onError={handleImageError}
        onClick={onClick}
        style={{ display: imageLoading ? 'none' : 'block' }}
      />
      {showDebug && debugInfo && (
        <div 
          className="fixed bottom-4 right-4 bg-gray-900 text-white p-2 rounded text-xs font-mono max-w-xs z-20"
          style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}
        >
          {debugInfo}
        </div>
      )}
    </>
  );
}

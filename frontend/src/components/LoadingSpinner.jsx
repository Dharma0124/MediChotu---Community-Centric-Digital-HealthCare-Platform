import React from 'react';
import { Loader2, Stethoscope } from 'lucide-react';

/**
 * Project-themed loading spinner components
 * Matches MediChotu healthcare design with orange/blue colors
 */

export function PageSpinner({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="text-center space-y-6">
        {/* Animated stethoscope icon - medical/healthcare themed */}
        <div className="flex justify-center">
          <Stethoscope
            size={64}
            className="text-blue-600 animate-bounce"
            strokeWidth={1.5}
          />
        </div>
        
        {/* Message */}
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-slate-900">{message}</h2>
          <p className="text-sm text-slate-500">Please wait a moment...</p>
        </div>

        {/* Loading dots */}
        <div className="flex justify-center gap-1.5">
          <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
          <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
          <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
        </div>
      </div>
    </div>
  );
}

export function DashboardSpinner() {
  return <PageSpinner message="Loading Your Dashboard" />;
}

export function InlineSpinner({ message = 'Loading...' }) {
  return (
    <div className="flex items-center gap-2 text-slate-600">
      <Loader2 size={16} className="animate-spin text-orange-500" />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

export function MiniSpinner({ size = 'sm' }) {
  const sizeMap = {
    xs: 12,
    sm: 16,
    md: 24,
    lg: 32,
  };

  return (
    <Loader2
      size={sizeMap[size]}
      className="animate-spin text-orange-500"
    />
  );
}

/**
 * Full overlay spinner for modal/blocking operations
 */
export function OverlaySpinner({ message = 'Loading...' }) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-8 flex flex-col items-center gap-4 max-w-sm">
        <Loader2 size={40} className="text-orange-500 animate-spin" />
        <p className="text-slate-700 font-medium">{message}</p>
      </div>
    </div>
  );
}

/**
 * Skeleton shimmer animation
 */
export function SkeletonShimmer({ width = 'w-full', height = 'h-4' }) {
  return (
    <div className={`${width} ${height} bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 rounded animate-pulse`} />
  );
}

export default PageSpinner;

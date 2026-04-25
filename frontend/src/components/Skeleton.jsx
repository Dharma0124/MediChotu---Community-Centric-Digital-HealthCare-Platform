import React from 'react';

/**
 * Skeleton component with CSS shimmer animation (no external packages)
 * Used for loading placeholders
 */
export function SkeletonLoader({ width = 'w-full', height = 'h-4', className = '' }) {
  return (
    <div className={`${width} ${height} ${className} bg-gray-200 rounded animate-pulse`}
      style={{
        background: 'linear-gradient(90deg, #e5e7eb 25%, #f3f4f6 50%, #e5e7eb 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 2s infinite'
      }} />
  );
}

/**
 * Skeleton card for appointment/booking placeholders
 */
export function SkeletonCard({ count = 3 }) {
  return (
    <>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 border border-gray-200 rounded-lg mb-3 bg-white">
          <SkeletonLoader width="w-3/4" height="h-5" className="mb-3" />
          <SkeletonLoader width="w-1/2" height="h-4" className="mb-2" />
          <SkeletonLoader width="w-2/3" height="h-4" />
        </div>
      ))}
    </>
  );
}

/**
 * Skeleton for doctor card (profile preview)
 */
export function SkeletonDoctorCard({ count = 3 }) {
  return (
    <>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="p-4 border border-gray-200 rounded-lg bg-white">
            {/* Avatar */}
            <SkeletonLoader width="w-12" height="h-12" className="rounded-full mb-3" />
            {/* Name */}
            <SkeletonLoader width="w-3/4" height="h-5" className="mb-2" />
            {/* Specialty */}
            <SkeletonLoader width="w-1/2" height="h-4" className="mb-3" />
            {/* Stats */}
            <div className="flex gap-3">
              <SkeletonLoader width="w-1/3" height="h-4" />
              <SkeletonLoader width="w-1/3" height="h-4" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Skeleton for dashboard stats/charts
 */
export function SkeletonStats() {
  return (
    <>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="p-4 border border-gray-200 rounded-lg bg-white">
            <SkeletonLoader width="w-1/2" height="h-4" className="mb-2" />
            <SkeletonLoader width="w-3/4" height="h-6" />
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Generic skeleton line (for lists)
 */
export function SkeletonLine() {
  return (
    <>
      <style>{`
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
      <div className="flex gap-3 mb-3 items-center">
        <SkeletonLoader width="w-10" height="h-10" className="rounded-full flex-shrink-0" />
        <div className="flex-1">
          <SkeletonLoader width="w-3/4" height="h-4" className="mb-1" />
          <SkeletonLoader width="w-1/2" height="h-3" />
        </div>
      </div>
    </>
  );
}

export default SkeletonLoader;

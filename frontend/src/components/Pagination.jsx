import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MiniSpinner } from './LoadingSpinner';

/**
 * Pagination component - supports both "Load More" button and page numbers
 */
export function Pagination({ 
  currentPage = 1, 
  totalPages = 1, 
  onPageChange = () => {}, 
  mode = 'loadmore' // 'loadmore' or 'pages'
}) {
  if (mode === 'loadmore') {
    return (
      <div className="flex justify-center my-6">
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="px-6 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
        >
          Load More
        </button>
      </div>
    );
  }

  // Page number mode
  const pageNumbers = [];
  const maxPagesToShow = 5;
  let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
  let endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);
  
  if (endPage - startPage < maxPagesToShow - 1) {
    startPage = Math.max(1, endPage - maxPagesToShow + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  return (
    <div className="flex justify-center items-center gap-2 my-6">
      {/* Previous Button */}
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="p-2 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ChevronLeft size={20} />
      </button>

      {/* First page if not shown */}
      {startPage > 1 && (
        <>
          <button
            onClick={() => onPageChange(1)}
            className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-100"
          >
            1
          </button>
          {startPage > 2 && <span className="px-2">...</span>}
        </>
      )}

      {/* Page numbers */}
      {pageNumbers.map(page => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          className={`px-3 py-1 rounded border transition-colors ${
            page === currentPage
              ? 'bg-indigo-500 text-white border-indigo-500'
              : 'border-gray-300 hover:bg-gray-100'
          }`}
        >
          {page}
        </button>
      ))}

      {/* Last page if not shown */}
      {endPage < totalPages && (
        <>
          {endPage < totalPages - 1 && <span className="px-2">...</span>}
          <button
            onClick={() => onPageChange(totalPages)}
            className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-100"
          >
            {totalPages}
          </button>
        </>
      )}

      {/* Next Button */}
      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="p-2 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  );
}

/**
 * Simple "Load More" button component
 */
export function LoadMoreButton({ 
  onClick = () => {}, 
  loading = false, 
  hasMore = true,
  label = 'Load More'
}) {
  return (
    <div className="flex justify-center my-6">
      <button
        onClick={onClick}
        disabled={!hasMore || loading}
        className="px-6 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <MiniSpinner size="sm" />
            Loading...
          </span>
        ) : (
          label
        )}
      </button>
    </div>
  );
}

/**
 * Pagination info component (shows "1-10 of 50 items")
 */
export function PaginationInfo({ 
  itemsPerPage = 10, 
  currentPage = 1, 
  totalItems = 0 
}) {
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);
  
  return (
    <div className="text-sm text-gray-600 text-center mb-4">
      Showing {startItem} to {endItem} of {totalItems} items
    </div>
  );
}

export default Pagination;

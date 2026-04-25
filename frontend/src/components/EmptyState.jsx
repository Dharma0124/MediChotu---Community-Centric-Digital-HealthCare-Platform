import React from 'react';
import { Calendar, Users, Bell, FileText, Search, ClipboardList } from 'lucide-react';

/**
 * EmptyState component with SVG illustrations and actionable messages
 * Type options: 'appointments', 'doctors', 'notifications', 'reviews', 'search', 'patients'
 */
export function EmptyState({ 
  type = 'appointments', 
  title = '', 
  message = '', 
  action = null,
  iconColor = '#6366f1'
}) {
  const configs = {
    appointments: {
      title: 'No appointments yet',
      message: 'Book your first appointment with a healthcare provider to get started',
      icon: Calendar
    },
    doctors: {
      title: 'No doctors found',
      message: 'Try adjusting your filters or search criteria',
      icon: Users
    },
    notifications: {
      title: 'No notifications',
      message: 'You\'re all caught up! Check back later for updates',
      icon: Bell
    },
    reviews: {
      title: 'No reviews yet',
      message: 'Complete an appointment to share your feedback',
      icon: FileText
    },
    search: {
      title: 'No results found',
      message: 'Try a different search term or filter',
      icon: Search
    },
    patients: {
      title: 'No patients assigned',
      message: 'Patients will appear here as appointments are booked',
      icon: Users
    },
    schedule: {
      title: 'No scheduled appointments',
      message: 'Your schedule will appear once appointments are booked',
      icon: ClipboardList
    }
  };

  const config = configs[type] || configs.appointments;
  const Icon = title ? null : config.icon;
  const displayTitle = title || config.title;
  const displayMessage = message || config.message;

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      {Icon && (
        <div className="mb-4 p-4 rounded-full" style={{ backgroundColor: `${iconColor}20` }}>
          <Icon size={48} color={iconColor} strokeWidth={1.5} />
        </div>
      )}
      
      <h3 className="text-xl font-semibold text-gray-800 mb-2">
        {displayTitle}
      </h3>
      
      <p className="text-gray-600 max-w-md mb-6">
        {displayMessage}
      </p>

      {action && (
        <button
          onClick={action.onClick}
          className="px-6 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

/**
 * Empty state specifically for appointments list
 */
export function EmptyAppointments({ onBookClick }) {
  return (
    <EmptyState
      type="appointments"
      action={onBookClick ? { label: 'Book Now', onClick: onBookClick } : null}
      iconColor="#3b82f6"
    />
  );
}

/**
 * Empty state for doctor search results
 */
export function EmptyDoctors({ onSearch }) {
  return (
    <EmptyState
      type="search"
      title="No doctors found"
      message="Try adjusting your specialty, location, or availability filters"
      action={onSearch ? { label: 'Clear Filters', onClick: onSearch } : null}
      iconColor="#8b5cf6"
    />
  );
}

/**
 * Empty state for notifications
 */
export function EmptyNotifications() {
  return (
    <EmptyState
      type="notifications"
      iconColor="#f59e0b"
    />
  );
}

/**
 * Empty state for patient list
 */
export function EmptyPatients() {
  return (
    <EmptyState
      type="patients"
      iconColor="#10b981"
    />
  );
}

export default EmptyState;

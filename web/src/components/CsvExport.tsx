import { useState } from 'react';
import api from '../lib/api';

interface CsvExportProps {
  invitationId: string;
}

export default function CsvExport({ invitationId }: CsvExportProps) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    try {
      setExporting(true);
      setError('');

      // Call the export endpoint which returns CSV data
      const response = await api.get(`/api/host/invitations/${invitationId}/rsvps/export`, {
        responseType: 'blob',
      });

      // Create a download link
      const blob = new Blob([response.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `invitation-${invitationId}-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Export error:', err);
      setError(err.response?.data?.message || 'Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Export Data</h2>
        <p className="text-sm text-gray-600 mt-1">
          Download your guest list, RSVPs, and guestbook wishes as CSV
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Export Options */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center text-2xl">
            📊
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-gray-900 mb-1">Complete Data Export</h3>
            <p className="text-sm text-gray-600 mb-4">
              Export includes:
            </p>
            <ul className="text-sm text-gray-600 space-y-1 mb-4 list-disc list-inside">
              <li>Guest party information (names, contacts, household codes)</li>
              <li>RSVP responses (status, guest count, meal preferences)</li>
              <li>Event attendance details per guest</li>
              <li>Guestbook wishes (pending, approved, rejected)</li>
            </ul>
            <p className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border border-gray-200">
              <strong>Note:</strong> CSV exports are safe for Excel and Google Sheets. 
              All cells are properly formatted to prevent formula injection attacks. 
              Sensitive data like household codes are included for host reference only.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-200">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="w-full px-6 py-3 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-lg font-semibold hover:from-emerald-700 hover:to-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
          >
            {exporting ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>Generating CSV...</span>
              </>
            ) : (
              <>
                <span>⬇️</span>
                <span>Download Complete Export (CSV)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Additional Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <div className="flex-shrink-0 text-blue-600 text-xl">ℹ️</div>
          <div>
            <h4 className="text-sm font-semibold text-blue-900 mb-1">
              Using the CSV Export
            </h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Open in Excel, Google Sheets, or any spreadsheet software</li>
              <li>• Use for guest list management and seating arrangements</li>
              <li>• Import into your email or CRM system for follow-ups</li>
              <li>• Generate name cards and place settings</li>
              <li>• Calculate final guest counts and meal requirements</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Privacy Notice */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
        <div className="flex gap-3">
          <div className="flex-shrink-0 text-amber-600 text-xl">🔒</div>
          <div>
            <h4 className="text-sm font-semibold text-amber-900 mb-1">
              Privacy & Security
            </h4>
            <p className="text-sm text-amber-800">
              This export contains personal information including names, email addresses, 
              phone numbers, and household codes. Please store this file securely and 
              do not share it publicly or with unauthorized parties. Delete the file 
              when no longer needed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

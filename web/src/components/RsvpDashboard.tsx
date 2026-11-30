import { useState, useEffect } from 'react';
import api from '../lib/api';

interface RsvpEntry {
  id: string;
  isAttending: boolean;
  totalAttendingCount: number;
  mealPreference?: string | null;
  accommodationNeeded: boolean;
  customAnswer?: string | null;
  dietaryNotes?: string | null;
  wishesMessage?: string | null;
  respondedAt: string;
  guestParty: {
    id: string;
    householdName: string;
  };
  eventAttendance: Array<{
    eventId: string;
    isAttending: boolean;
    attendingCount: number;
  }>;
}

interface RsvpSummary {
  totalHouseholds: number;
  respondedHouseholds: number;
  pendingHouseholds: number;
  attendingHouseholds: number;
  declinedHouseholds: number;
  attendingHeads: number;
  accommodationRequests: number;
}

interface RsvpDashboardProps {
  invitationId: string;
  events: Array<{ id: string; name?: string; event_name?: string }>;
}

export default function RsvpDashboard({ invitationId, events }: RsvpDashboardProps) {
  const [responses, setResponses] = useState<RsvpEntry[]>([]);
  const [summary, setSummary] = useState<RsvpSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');

  useEffect(() => {
    loadRsvps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId]);

  const loadRsvps = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get(`/api/host/invitations/${invitationId}/rsvps`);
      setResponses(response.data.responses || []);
      setSummary(response.data.summary || null);
    } catch (err: any) {
      console.error('Load RSVPs error:', err);
      setError(err.response?.data?.message || 'Failed to load RSVPs');
    } finally {
      setLoading(false);
    }
  };

  // Filter RSVPs
  const filteredRsvps = responses.filter((rsvp) => {
    if (statusFilter === 'ATTENDING' && !rsvp.isAttending) return false;
    if (statusFilter === 'DECLINED' && rsvp.isAttending) return false;
    if (statusFilter !== 'all' && statusFilter !== 'ATTENDING' && statusFilter !== 'DECLINED') return false;

    if (eventFilter !== 'all') {
      const attendingEvent = rsvp.eventAttendance?.some(
        (ea) => ea.eventId === eventFilter && ea.isAttending
      );
      if (!attendingEvent) {
        return false;
      }
    }

    return true;
  });

  // Use summary from backend if available, otherwise calculate from responses
  const attendingCount = summary?.attendingHouseholds ?? responses.filter((r) => r.isAttending).length;
  const declinedCount = summary?.declinedHouseholds ?? responses.filter((r) => !r.isAttending).length;
  const totalGuestCount = summary?.attendingHeads ?? responses
    .filter((r) => r.isAttending)
    .reduce((sum, r) => sum + (r.totalAttendingCount || 0), 0);

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-rose-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading RSVPs...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">RSVP Dashboard</h2>
        <p className="text-sm text-gray-600 mt-1">
          {responses.length} {responses.length === 1 ? 'response' : 'responses'} received
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
          <div className="text-sm font-medium text-emerald-700">Attending</div>
          <div className="text-3xl font-bold text-emerald-900 mt-2">{attendingCount}</div>
          <div className="text-xs text-emerald-600 mt-1">{totalGuestCount} total guests</div>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-700">Declined</div>
          <div className="text-3xl font-bold text-gray-900 mt-2">{declinedCount}</div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="text-sm font-medium text-blue-700">Total Responses</div>
          <div className="text-3xl font-bold text-blue-900 mt-2">{responses.length}</div>
          {summary && (
            <div className="text-xs text-blue-600 mt-1">{summary.pendingHouseholds} pending</div>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status Filter
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="ATTENDING">Attending</option>
              <option value="DECLINED">Declined</option>
            </select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Event Filter
            </label>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm"
            >
              <option value="all">All Events</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name || event.event_name || 'Untitled Event'}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setStatusFilter('all');
                setEventFilter('all');
              }}
              className="px-4 py-2 text-sm text-gray-600 hover:text-gray-900 font-medium"
            >
              Clear Filters
            </button>
          </div>
        </div>

        <div className="mt-3 text-sm text-gray-600">
          Showing {filteredRsvps.length} of {responses.length} responses
        </div>
      </div>

      {/* RSVP List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {filteredRsvps.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <div className="text-4xl mb-3">📋</div>
            <p className="font-medium">No RSVPs found</p>
            <p className="text-sm mt-1">
              {responses.length === 0
                ? 'No responses received yet'
                : 'Try adjusting your filters'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Household
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Guest Count
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Event Attendance
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Meal Preference
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Submitted
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredRsvps.map((rsvp) => {
                  const eventNameMap = new Map(events.map(e => [e.id, e.event_name]));
                  
                  return (
                    <tr key={rsvp.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {rsvp.guestParty.householdName}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {rsvp.isAttending ? (
                          <span className="px-2 py-1 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full">
                            ✓ Attending
                          </span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-full">
                            ✗ Declined
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {rsvp.totalAttendingCount || 0}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {rsvp.eventAttendance && rsvp.eventAttendance.length > 0 ? (
                          <div className="space-y-1">
                            {rsvp.eventAttendance.map((ea) => (
                              <div key={ea.eventId} className="flex items-center gap-2">
                                <span className={ea.isAttending ? 'text-emerald-600' : 'text-gray-400'}>
                                  {ea.isAttending ? '✓' : '—'}
                                </span>
                                <span className="text-xs">
                                  {eventNameMap.get(ea.eventId) || 'Unknown Event'}
                                  {ea.isAttending && ea.attendingCount > 0 && ` (${ea.attendingCount})`}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {rsvp.mealPreference || <span className="text-gray-400">—</span>}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {new Date(rsvp.respondedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

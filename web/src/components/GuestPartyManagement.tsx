import { useState, useEffect } from 'react';
import api from '../lib/api';
import ConfirmModal from './ConfirmModal';

interface GuestParty {
  id: string;
  householdName: string;
  maxGuests: number;
  email?: string | null;
  phone?: string | null;
  plainCode?: string;
  source?: string;
  invitedEventIds?: string[];
  members?: Array<{
    id: string;
    name: string;
    relationship?: string | null;
    ageGroup?: string | null;
  }>;
  rsvp?: {
    id: string;
    isAttending: boolean;
    totalAttendingCount: number;
    respondedAt: string;
    eventAttendance: Array<{
      eventId: string;
      isAttending: boolean;
      attendingCount: number;
    }>;
  } | null;
  createdAt: string;
}

interface GuestPartyManagementProps {
  invitationId: string;
  invitationSlug: string;
  events: Array<{ id: string; name?: string; event_name?: string }>;
}

export default function GuestPartyManagement({
  invitationId,
  invitationSlug,
  events,
}: GuestPartyManagementProps) {
  const [guests, setGuests] = useState<GuestParty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [confirmDeleteGuestId, setConfirmDeleteGuestId] = useState<string | null>(null);

  // Form state
  const [householdName, setHouseholdName] = useState('');
  const [maxGuests, setMaxGuests] = useState(1);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>([]);

  useEffect(() => {
    loadGuests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId]);

  const loadGuests = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get(`/api/host/invitations/${invitationId}/guests`);
      setGuests(response.data.guests || []);
    } catch (err: any) {
      console.error('Load guests error:', err);
      setError(err.response?.data?.message || 'Failed to load guest list');
    } finally {
      setLoading(false);
    }
  };

  const handleAddGuest = async () => {
    try {
      setError('');
      await api.post(`/api/host/invitations/${invitationId}/guests`, {
        householdName: householdName.trim(),
        maxGuests,
        email: email.trim() || null,
        phone: phone.trim() || null,
        invitedEventIds: selectedEventIds.length > 0 ? selectedEventIds : undefined,
      });
      
      // Reset form
      setHouseholdName('');
      setMaxGuests(1);
      setEmail('');
      setPhone('');
      setSelectedEventIds([]);
      setShowAddModal(false);
      
      // Reload guests
      await loadGuests();
    } catch (err: any) {
      console.error('Add guest error:', err);
      setError(err.response?.data?.message || 'Failed to add guest');
    }
  };

  const handleDeleteGuest = async (guestId: string) => {
    try {
      setError('');
      await api.delete(`/api/host/invitations/${invitationId}/guests/${guestId}`);
      await loadGuests();
    } catch (err: any) {
      console.error('Delete guest error:', err);
      setError(err.response?.data?.message || 'Failed to delete guest');
    }
  };

  const copyMagicLink = (plainCode: string) => {
    const magicLink = `${window.location.origin}/i/${invitationSlug}?guest=${plainCode}`;
    navigator.clipboard.writeText(magicLink);
    setCopiedCode(plainCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const toggleEventSelection = (eventId: string) => {
    setSelectedEventIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId]
    );
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-rose-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading guest list...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Guest Management</h2>
          <p className="text-sm text-gray-600 mt-1">
            {guests.length} guest {guests.length === 1 ? 'party' : 'parties'} invited
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-rose-600 text-white rounded-lg font-medium hover:bg-rose-700 transition flex items-center gap-2"
        >
          <span>➕</span>
          <span>Add Guest Party</span>
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Guest List */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        {guests.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <div className="text-4xl mb-3">👥</div>
            <p className="font-medium">No guests added yet</p>
            <p className="text-sm mt-1">Click "Add Guest Party" to invite your first guests</p>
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
                    Guests
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    RSVP Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Magic Link
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {guests.map((guest) => (
                  <tr key={guest.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {guest.householdName}
                      </div>
                      {guest.members && guest.members.length > 0 && (
                        <div className="text-xs text-gray-500 mt-1">
                          {guest.members.map((m) => m.name).join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {guest.maxGuests} {guest.maxGuests === 1 ? 'guest' : 'guests'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {guest.email && <div>{guest.email}</div>}
                      {guest.phone && <div>{guest.phone}</div>}
                      {!guest.email && !guest.phone && <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {guest.rsvp?.isAttending === true && (
                        <span className="px-2 py-1 text-xs font-medium bg-emerald-100 text-emerald-700 rounded-full">
                          ✓ Attending
                        </span>
                      )}
                      {guest.rsvp?.isAttending === false && (
                        <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-700 rounded-full">
                          ✗ Declined
                        </span>
                      )}
                      {!guest.rsvp && (
                        <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-500 rounded-full">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {guest.plainCode ? (
                        <div className="flex items-center gap-2">
                          <code className="px-2 py-0.5 rounded bg-gray-100 text-gray-800 text-xs font-mono">
                            {guest.plainCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyMagicLink(guest.plainCode!)}
                            className="text-xs px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg font-medium transition"
                          >
                            {copiedCode === guest.plainCode ? '✓ Copied' : '🔗 Copy Link'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">No code</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <button
                        onClick={() => setConfirmDeleteGuestId(guest.id)}
                        className="text-red-600 hover:text-red-800 font-medium"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Guest Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Guest Party"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] p-6 text-[#0F2D56] animate-scaleIn"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-3.5 mb-5">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#0F2D56]">Add Guest Party</h3>
                <p className="text-xs text-[#4A5B78] mt-0.5">
                  Create a personalized household invite pass &amp; event permissions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#4A5B78] hover:text-[#0F2D56] flex items-center justify-center text-sm transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F2D56] mb-1">
                  Household Name *
                </label>
                <input
                  type="text"
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-sm text-[#0F2D56] placeholder-[#4A5B78]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#B58E24]"
                  placeholder="The Smith Family"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F2D56] mb-1">
                  Maximum Guests
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={maxGuests}
                  onChange={(e) => setMaxGuests(parseInt(e.target.value) || 1)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-sm text-[#0F2D56] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#B58E24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F2D56] mb-1">
                  Email (optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-sm text-[#0F2D56] placeholder-[#4A5B78]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#B58E24]"
                  placeholder="email@example.com"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F2D56] mb-1">
                  Phone (optional)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-sm text-[#0F2D56] placeholder-[#4A5B78]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#B58E24]"
                  placeholder="+91 98765 43210"
                />
              </div>

              {events.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#0F2D56] mb-2">
                    Invited to Events (optional)
                  </label>
                  <div className="space-y-2 p-3 bg-[#FAF9F6] border border-[#D4AF37]/30 rounded-xl">
                    {events.map((event) => (
                      <label key={event.id} className="flex items-center gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedEventIds.includes(event.id)}
                          onChange={() => toggleEventSelection(event.id)}
                          className="w-4 h-4 accent-[#0F2D56] border-[#D4AF37]/50 rounded focus:ring-[#D4AF37]"
                        />
                        <span className="text-xs font-medium text-[#0F2D56]">
                          {event.name || event.event_name || 'Untitled Event'}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2.5 mt-6 pt-3 border-t border-[#D4AF37]/25">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex-1 px-4 py-2.5 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] rounded-full text-xs font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddGuest}
                disabled={!householdName.trim()}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] border border-[#F3E5AB] rounded-full text-xs font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Add Guest
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        open={confirmDeleteGuestId !== null}
        title="Delete Guest Party"
        message="Delete this guest party? This cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onCancel={() => setConfirmDeleteGuestId(null)}
        onConfirm={() => {
          const targetId = confirmDeleteGuestId;
          setConfirmDeleteGuestId(null);
          if (targetId) void handleDeleteGuest(targetId);
        }}
      />
    </div>
  );
}

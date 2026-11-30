import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import GuestPartyManagement from '../components/GuestPartyManagement';
import RsvpDashboard from '../components/RsvpDashboard';
import GuestbookModeration from '../components/GuestbookModeration';
import CsvExport from '../components/CsvExport';

type TabType = 'guests' | 'rsvps' | 'guestbook' | 'export';

export default function InvitationManagement() {
  const { id } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<TabType>('guests');
  const [invitation, setInvitation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadInvitation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadInvitation = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get(`/api/host/invitations/${id}`);
      setInvitation(response.data.invitation);
    } catch (err: any) {
      console.error('Load invitation error:', err);
      setError(err.response?.data?.message || 'Failed to load invitation');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-rose-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading invitation...</p>
        </div>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <p className="text-gray-900 font-semibold mb-2">Failed to load invitation</p>
          <p className="text-gray-600 text-sm mb-4">{error}</p>
          <Link
            to="/dashboard"
            className="px-4 py-2 bg-rose-600 text-white rounded-lg font-medium hover:bg-rose-700 transition inline-block"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const events = invitation.events || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link
              to="/dashboard"
              className="text-gray-600 hover:text-gray-900 transition flex items-center space-x-1 font-medium text-sm"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span>Dashboard</span>
            </Link>
            <span className="text-gray-300">|</span>
            <div>
              <h1 className="font-semibold text-gray-900 truncate max-w-[200px] sm:max-w-md">
                {invitation.title || 'Untitled Invitation'}
              </h1>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <Link
              to={`/invitations/${id}/edit`}
              className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900 font-medium"
            >
              ✏️ Edit Content
            </Link>
            {invitation.isPublished && invitation.slug && (
              <a
                href={`/i/${invitation.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition"
              >
                👁️ View Live
              </a>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tab Navigation */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1 mb-8 flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('guests')}
            className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg text-sm font-medium transition text-center ${
              activeTab === 'guests'
                ? 'bg-rose-50 text-rose-700 font-semibold shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            👥 Guest Management
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rsvps')}
            className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg text-sm font-medium transition text-center ${
              activeTab === 'rsvps'
                ? 'bg-rose-50 text-rose-700 font-semibold shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            📋 RSVP Dashboard
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guestbook')}
            className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg text-sm font-medium transition text-center ${
              activeTab === 'guestbook'
                ? 'bg-rose-50 text-rose-700 font-semibold shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            💌 Guestbook
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg text-sm font-medium transition text-center ${
              activeTab === 'export'
                ? 'bg-rose-50 text-rose-700 font-semibold shadow-sm'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            📊 Export Data
          </button>
        </div>

        {/* Tab Content */}
        <div>
          {activeTab === 'guests' && (
            <GuestPartyManagement
              invitationId={id || ''}
              invitationSlug={invitation.slug}
              events={events}
            />
          )}
          {activeTab === 'rsvps' && (
            <RsvpDashboard invitationId={id || ''} events={events} />
          )}
          {activeTab === 'guestbook' && (
            <GuestbookModeration invitationId={id || ''} />
          )}
          {activeTab === 'export' && <CsvExport invitationId={id || ''} />}
        </div>
      </div>
    </div>
  );
}

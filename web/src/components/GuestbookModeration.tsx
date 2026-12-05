import { useState, useEffect } from 'react';
import api from '../lib/api';
import ConfirmModal from './ConfirmModal';

interface GuestbookWish {
  id: string;
  guestName: string;
  relation?: string;
  message: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

interface GuestbookModerationProps {
  invitationId: string;
}

export default function GuestbookModeration({ invitationId }: GuestbookModerationProps) {
  const [wishes, setWishes] = useState<GuestbookWish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('PENDING');
  const [confirmDeleteWishId, setConfirmDeleteWishId] = useState<string | null>(null);

  useEffect(() => {
    loadWishes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationId]);

  const loadWishes = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await api.get(`/api/host/invitations/${invitationId}/guestbook`);
      setWishes(response.data.wishes || []);
    } catch (err: any) {
      console.error('Load wishes error:', err);
      setError(err.response?.data?.message || 'Failed to load guestbook wishes');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (wishId: string) => {
    try {
      setError('');
      await api.patch(`/api/host/invitations/${invitationId}/guestbook/${wishId}`, {
        status: 'APPROVED',
      });
      await loadWishes();
    } catch (err: any) {
      console.error('Approve wish error:', err);
      setError(err.response?.data?.message || 'Failed to approve wish');
    }
  };

  const handleReject = async (wishId: string) => {
    try {
      setError('');
      await api.patch(`/api/host/invitations/${invitationId}/guestbook/${wishId}`, {
        status: 'REJECTED',
      });
      await loadWishes();
    } catch (err: any) {
      console.error('Reject wish error:', err);
      setError(err.response?.data?.message || 'Failed to reject wish');
    }
  };

  const handleDelete = async (wishId: string) => {
    try {
      setError('');
      await api.delete(`/api/host/invitations/${invitationId}/guestbook/${wishId}`);
      await loadWishes();
    } catch (err: any) {
      console.error('Delete wish error:', err);
      setError(err.response?.data?.message || 'Failed to delete wish');
    }
  };

  const filteredWishes = wishes.filter((wish) => {
    if (statusFilter === 'all') return true;
    return wish.status === statusFilter;
  });

  const pendingCount = wishes.filter((w) => w.status === 'PENDING').length;
  const approvedCount = wishes.filter((w) => w.status === 'APPROVED').length;
  const rejectedCount = wishes.filter((w) => w.status === 'REJECTED').length;

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-rose-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Loading guestbook wishes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Guestbook Moderation</h2>
        <p className="text-sm text-gray-600 mt-1">
          {wishes.length} {wishes.length === 1 ? 'wish' : 'wishes'} submitted
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="text-sm font-medium text-amber-700">Pending Review</div>
          <div className="text-3xl font-bold text-amber-900 mt-2">{pendingCount}</div>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
          <div className="text-sm font-medium text-emerald-700">Approved</div>
          <div className="text-3xl font-bold text-emerald-900 mt-2">{approvedCount}</div>
        </div>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="text-sm font-medium text-gray-700">Rejected</div>
          <div className="text-3xl font-bold text-gray-900 mt-2">{rejectedCount}</div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-800 text-sm">
          {error}
        </div>
      )}

      {/* Filter */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-4">
          <label className="text-sm font-medium text-gray-700">Status Filter:</label>
          <div className="flex gap-2">
            <button
              onClick={() => setStatusFilter('PENDING')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                statusFilter === 'PENDING'
                  ? 'bg-amber-100 text-amber-700 border border-amber-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Pending ({pendingCount})
            </button>
            <button
              onClick={() => setStatusFilter('APPROVED')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                statusFilter === 'APPROVED'
                  ? 'bg-emerald-100 text-emerald-700 border border-emerald-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Approved ({approvedCount})
            </button>
            <button
              onClick={() => setStatusFilter('REJECTED')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                statusFilter === 'REJECTED'
                  ? 'bg-gray-200 text-gray-700 border border-gray-400'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Rejected ({rejectedCount})
            </button>
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                statusFilter === 'all'
                  ? 'bg-blue-100 text-blue-700 border border-blue-300'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              All ({wishes.length})
            </button>
          </div>
        </div>
      </div>

      {/* Wishes List */}
      <div className="space-y-4">
        {filteredWishes.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center text-gray-500">
            <div className="text-4xl mb-3">💌</div>
            <p className="font-medium">No wishes found</p>
            <p className="text-sm mt-1">
              {wishes.length === 0
                ? 'No guestbook wishes submitted yet'
                : `No ${statusFilter.toLowerCase()} wishes`}
            </p>
          </div>
        ) : (
          filteredWishes.map((wish) => (
            <div
              key={wish.id}
              className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="text-sm font-semibold text-gray-900">{wish.guestName}</div>
                    {wish.relation && (
                      <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                        {wish.relation}
                      </div>
                    )}
                    {wish.status === 'PENDING' && (
                      <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
                        ⏳ Pending
                      </span>
                    )}
                    {wish.status === 'APPROVED' && (
                      <span className="text-xs font-medium bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full">
                        ✓ Approved
                      </span>
                    )}
                    {wish.status === 'REJECTED' && (
                      <span className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                        ✗ Rejected
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-gray-700 leading-relaxed mb-3">{wish.message}</p>

                  <div className="text-xs text-gray-500">
                    Submitted {new Date(wish.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {wish.status === 'PENDING' && (
                    <>
                      <button
                        onClick={() => handleApprove(wish.id)}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition"
                      >
                        ✓ Approve
                      </button>
                      <button
                        onClick={() => handleReject(wish.id)}
                        className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition"
                      >
                        ✗ Reject
                      </button>
                    </>
                  )}
                  {wish.status === 'APPROVED' && (
                    <button
                      onClick={() => handleReject(wish.id)}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition"
                    >
                      Unapprove
                    </button>
                  )}
                  {wish.status === 'REJECTED' && (
                    <button
                      onClick={() => handleApprove(wish.id)}
                      className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition"
                    >
                      Approve
                    </button>
                  )}
                  <button
                    onClick={() => setConfirmDeleteWishId(wish.id)}
                    className="px-4 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        open={confirmDeleteWishId !== null}
        title="Delete Wish"
        message="Permanently delete this wish? This cannot be undone."
        confirmLabel="Delete"
        variant="danger"
        onCancel={() => setConfirmDeleteWishId(null)}
        onConfirm={() => {
          const targetId = confirmDeleteWishId;
          setConfirmDeleteWishId(null);
          if (targetId) void handleDelete(targetId);
        }}
      />
    </div>
  );
}

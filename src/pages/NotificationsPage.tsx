import React from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { markAllNotificationsRead, markNotificationRead } from '../services/firestoreService';

export const NotificationsPage: React.FC = () => {
  const { notifications, unreadCount, refreshAll } = useData();

  const handleMarkOne = async (id: string) => {
    await markNotificationRead(id);
    await refreshAll();
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead(notifications);
    await refreshAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500 mt-1">
            {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void handleMarkAll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 self-start"
          >
            <CheckCheck className="w-4 h-4" /> Mark All as Read
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="w-6 h-6 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-500">You are all caught up. No notifications yet.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex items-start justify-between gap-4 ${n.read ? 'bg-white' : 'bg-blue-50/40'}`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{n.title}</span>
                  {!n.read && <span className="text-blue-600 font-medium">· Unread</span>}
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">{n.createdAt.slice(0, 16).replace('T', ' ')}</span>
                  {n.link && (
                    <Link to={n.link} className="text-blue-600 hover:underline font-medium">
                      View record
                    </Link>
                  )}
                </div>
              </div>
              {!n.read && (
                <button
                  type="button"
                  onClick={() => void handleMarkOne(n.id)}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { updateUserRoleAdmin } from '../services/firestoreService';
import type { UserProfile, UserRole } from '../types/models';

export const AdminPage: React.FC = () => {
  const { profile, isAdmin } = useAuth();
  const { adminUsers, projects, tasks, issues, refreshAll } = useData();
  const [busyUid, setBusyUid] = useState<string | null>(null);

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Administrator access is required to manage users, roles, and organization governance.
      </div>
    );
  }

  const handleRoleChange = async (user: UserProfile, role: UserRole) => {
    if (!profile) return;
    setBusyUid(user.uid);
    try {
      await updateUserRoleAdmin(profile, user.uid, user.displayName, role, user.active);
      await refreshAll();
    } finally {
      setBusyUid(null);
    }
  };

  const handleToggleActive = async (user: UserProfile) => {
    if (!profile || user.uid === profile.uid) return;
    setBusyUid(user.uid);
    try {
      await updateUserRoleAdmin(profile, user.uid, user.displayName, user.role, !user.active);
      await refreshAll();
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Admin Panel</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage user accounts, assign RBAC roles, and review organization-wide metrics.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Registered Users</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">{adminUsers.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Projects</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">{projects.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Tasks</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">{tasks.length}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Tracked Issues</p>
          <p className="mt-2 text-3xl font-semibold font-mono tabular-nums text-slate-900">{issues.length}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">User & Role Management</h2>
          <p className="text-xs text-slate-500">Role changes are enforced immediately by Firestore security rules.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="px-5 py-3">User</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Account</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminUsers.map((u) => (
                <tr key={u.uid}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-slate-900">{u.displayName}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">{u.department || 'General'}</td>
                  <td className="px-4 py-3.5">
                    <select
                      value={u.role}
                      disabled={busyUid === u.uid}
                      onChange={(e) => void handleRoleChange(u, e.target.value as UserRole)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      <option value="member">Team Member</option>
                      <option value="manager">Project Manager</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium">
                    <span className={u.active ? 'text-emerald-700' : 'text-red-600'}>
                      {u.active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {u.uid !== profile?.uid && (
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() => void handleToggleActive(u)}
                        className="text-xs font-medium text-slate-700 hover:text-blue-600 disabled:opacity-50"
                      >
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

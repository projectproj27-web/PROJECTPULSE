import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  calculateProjectHealth,
  calculateWorkload,
  DEFAULT_ORG_SETTINGS,
  detectDelaysAndRisks,
} from '../lib/analytics';
import {
  fetchActivityLogs,
  fetchAllUsersAdmin,
  fetchDirectory,
  fetchIssuesForUser,
  fetchMilestonesForUser,
  fetchNotifications,
  fetchOrgSettings,
  fetchProjectsForUser,
  fetchTasksForUser,
} from '../services/firestoreService';
import type {
  ActivityLog,
  AppNotification,
  DelayRisk,
  DirectoryEntry,
  HealthBreakdown,
  Issue,
  Milestone,
  OrgSettings,
  Project,
  Task,
  UserProfile,
  WorkloadEntry,
} from '../types/models';

interface DataContextValue {
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  issues: Issue[];
  directory: DirectoryEntry[];
  adminUsers: UserProfile[];
  notifications: AppNotification[];
  activityLogs: ActivityLog[];
  settings: OrgSettings;
  healthByProject: Record<string, HealthBreakdown>;
  delayRisks: DelayRisk[];
  workload: WorkloadEntry[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, authReady } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<OrgSettings>(DEFAULT_ORG_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    if (!profile) {
      setProjects([]);
      setTasks([]);
      setMilestones([]);
      setIssues([]);
      setNotifications([]);
      setActivityLogs([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [projData, taskData, msData, issueData, dirData, notifData, logData, orgData, usersData] =
        await Promise.all([
          fetchProjectsForUser(profile),
          fetchTasksForUser(profile),
          fetchMilestonesForUser(profile),
          fetchIssuesForUser(profile),
          fetchDirectory(),
          fetchNotifications(profile.uid),
          profile.role !== 'member' ? fetchActivityLogs(profile) : Promise.resolve([]),
          fetchOrgSettings(),
          profile.role === 'admin' ? fetchAllUsersAdmin() : Promise.resolve([]),
        ]);

      setProjects(projData);
      setTasks(taskData);
      setMilestones(msData);
      setIssues(issueData);
      setDirectory(dirData);
      setNotifications(notifData);
      setActivityLogs(logData);
      setSettings(orgData);
      setAdminUsers(usersData);
    } catch (err) {
      console.error('Workspace load failed:', err);
      setError('Unable to load some workspace data. Please refresh or check your permissions.');
    } finally {
      setLoading(false);
    }
  }, [profile]);

  useEffect(() => {
    if (authReady && profile) {
      void refreshAll();
    }
  }, [authReady, profile, refreshAll]);

  const healthByProject = useMemo(() => {
    const map: Record<string, HealthBreakdown> = {};
    for (const p of projects) {
      map[p.id] = calculateProjectHealth(p, tasks, milestones, issues, settings);
    }
    return map;
  }, [projects, tasks, milestones, issues, settings]);

  const delayRisks = useMemo(
    () => detectDelaysAndRisks(projects, tasks, milestones, issues, settings),
    [projects, tasks, milestones, issues, settings],
  );

  const workload = useMemo(
    () => calculateWorkload(directory, tasks, settings),
    [directory, tasks, settings],
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  return (
    <DataContext.Provider
      value={{
        projects,
        tasks,
        milestones,
        issues,
        directory,
        adminUsers,
        notifications,
        activityLogs,
        settings,
        healthByProject,
        delayRisks,
        workload,
        unreadCount,
        loading,
        error,
        refreshAll,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { addDays, format, subDays } from 'date-fns';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ActivityLog,
  AppNotification,
  Comment,
  DirectoryEntry,
  Issue,
  Milestone,
  OrgSettings,
  Project,
  Task,
  UserProfile,
  UserRole,
} from '../types/models';
import { DEFAULT_ORG_SETTINGS } from '../lib/analytics';

const clean = <T extends Record<string, unknown>>(obj: T): T => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
};

export async function logActivity(
  actor: UserProfile,
  action: string,
  entityType: string,
  entityId: string,
  entityLabel: string,
  previousValue?: string,
  newValue?: string,
): Promise<void> {
  try {
    await addDoc(
      collection(db, 'activityLogs'),
      clean({
        userId: actor.uid,
        userName: actor.displayName,
        userRole: actor.role,
        action,
        entityType,
        entityId,
        entityLabel: entityLabel.slice(0, 200),
        previousValue: previousValue ? previousValue.slice(0, 500) : undefined,
        newValue: newValue ? newValue.slice(0, 500) : undefined,
        createdAt: new Date().toISOString(),
      }),
    );
  } catch (error) {
    console.error('Audit log write skipped:', error);
  }
}

export async function createNotification(
  userId: string,
  type: string,
  title: string,
  message: string,
  link?: string,
): Promise<void> {
  try {
    await addDoc(
      collection(db, 'notifications'),
      clean({
        userId,
        type,
        title: title.slice(0, 160),
        message: message.slice(0, 500),
        link,
        read: false,
        createdAt: new Date().toISOString(),
      }),
    );
  } catch (error) {
    console.error('Notification write skipped:', error);
  }
}

export async function fetchDirectory(): Promise<DirectoryEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'directory'), limit(100)));
    return snap.docs.map((d) => d.data() as DirectoryEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'directory');
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleAdmin(
  actor: UserProfile,
  targetUid: string,
  targetName: string,
  newRole: UserRole,
  active: boolean,
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const userRef = doc(db, 'users', targetUid);
    const snap = await getDoc(userRef);
    const prevRole = snap.exists() ? (snap.data() as UserProfile).role : 'unknown';

    const batch = writeBatch(db);
    batch.update(userRef, { role: newRole, active, updatedAt: now });
    batch.update(doc(db, 'directory', targetUid), { role: newRole, active, updatedAt: now });
    await batch.commit();

    await logActivity(
      actor,
      'ROLE_UPDATED',
      'user',
      targetUid,
      targetName,
      `role=${prevRole}`,
      `role=${newRole}, active=${active}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  updates: { displayName: string; department: string; jobTitle: string },
): Promise<void> {
  const now = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), { ...updates, updatedAt: now });
    batch.update(doc(db, 'directory', uid), { ...updates, updatedAt: now });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchProjectsForUser(profile: UserProfile): Promise<Project[]> {
  try {
    const col = collection(db, 'projects');
    const q =
      profile.role === 'admin' || profile.role === 'manager'
        ? query(col, limit(100))
        : query(col, where('memberIds', 'array-contains', profile.uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Project, 'id'>) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function saveProject(
  actor: UserProfile,
  data: Omit<Project, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const now = new Date().toISOString();
  try {
    const memberSet = Array.from(new Set([...data.memberIds, data.managerId, actor.uid])).slice(0, 50);
    if (existingId) {
      const ref = doc(db, 'projects', existingId);
      const prev = (await getDoc(ref)).data() as Project | undefined;
      await updateDoc(
        ref,
        clean({
          ...data,
          memberIds: memberSet,
          updatedAt: now,
        }),
      );
      await logActivity(
        actor,
        'PROJECT_UPDATED',
        'project',
        existingId,
        data.title,
        prev?.status,
        data.status,
      );
      if (prev && prev.status !== data.status) {
        for (const uid of memberSet) {
          if (uid !== actor.uid) {
            await createNotification(
              uid,
              'project_status',
              `Project status changed: ${data.code}`,
              `${data.title} moved from ${prev.status} to ${data.status}.`,
              `/projects/${existingId}`,
            );
          }
        }
      }
      return existingId;
    }

    const ref = await addDoc(
      collection(db, 'projects'),
      clean({
        ...data,
        memberIds: memberSet,
        createdBy: actor.uid,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await logActivity(actor, 'PROJECT_CREATED', 'project', ref.id, data.title, '', data.status);
    for (const uid of memberSet) {
      if (uid !== actor.uid) {
        await createNotification(
          uid,
          'project_assigned',
          `Added to project ${data.code}`,
          `You have been assigned to "${data.title}".`,
          `/projects/${ref.id}`,
        );
      }
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'projects');
  }
}

export async function deleteProjectAdmin(actor: UserProfile, project: Project): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', project.id));
    await logActivity(actor, 'PROJECT_DELETED', 'project', project.id, project.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${project.id}`);
  }
}

export async function fetchTasksForUser(profile: UserProfile): Promise<Task[]> {
  try {
    const col = collection(db, 'tasks');
    const q =
      profile.role === 'admin' || profile.role === 'manager'
        ? query(col, limit(200))
        : query(col, where('memberIds', 'array-contains', profile.uid), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Task, 'id'>) }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tasks');
  }
}

export async function saveTask(
  actor: UserProfile,
  data: Omit<Task, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const now = new Date().toISOString();
  try {
    const memberIds = Array.from(new Set([...data.memberIds, data.assigneeId])).slice(0, 50);
    if (existingId) {
      const ref = doc(db, 'tasks', existingId);
      const prev = (await getDoc(ref)).data() as Task | undefined;
      await updateDoc(ref, clean({ ...data, memberIds, updatedAt: now }));
      await logActivity(
        actor,
        'TASK_UPDATED',
        'task',
        existingId,
        data.title,
        prev ? `${prev.status} (${prev.progress}%)` : '',
        `${data.status} (${data.progress}%)`,
      );
      if (prev && prev.assigneeId !== data.assigneeId) {
        await createNotification(
          data.assigneeId,
          'task_assigned',
          `Task assigned: ${data.title}`,
          `Assigned under ${data.projectTitle} (due ${data.dueDate}).`,
          `/tasks`,
        );
      }
      return existingId;
    }

    const ref = await addDoc(
      collection(db, 'tasks'),
      clean({
        ...data,
        memberIds,
        createdBy: actor.uid,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await logActivity(actor, 'TASK_CREATED', 'task', ref.id, data.title, '', data.status);
    if (data.assigneeId !== actor.uid) {
      await createNotification(
        data.assigneeId,
        'task_assigned',
        `New task: ${data.title}`,
        `Assigned under ${data.projectTitle} · Due ${data.dueDate}.`,
        `/tasks`,
      );
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'tasks');
  }
}

export async function updateTaskStatusAndProgress(
  actor: UserProfile,
  task: Task,
  status: Task['status'],
  progress: number,
): Promise<void> {
  const now = new Date().toISOString();
  const safeProgress = status === 'Completed' ? 100 : Math.min(100, Math.max(0, Math.round(progress)));
  try {
    await updateDoc(doc(db, 'tasks', task.id), {
      status,
      progress: safeProgress,
      updatedAt: now,
    });
    await logActivity(
      actor,
      'TASK_PROGRESS_UPDATED',
      'task',
      task.id,
      task.title,
      `${task.status} (${task.progress}%)`,
      `${status} (${safeProgress}%)`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${task.id}`);
  }
}

export async function deleteTask(actor: UserProfile, task: Task): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tasks', task.id));
    await logActivity(actor, 'TASK_DELETED', 'task', task.id, task.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${task.id}`);
  }
}

export async function fetchMilestonesForUser(profile: UserProfile): Promise<Milestone[]> {
  try {
    const col = collection(db, 'milestones');
    const q =
      profile.role === 'admin' || profile.role === 'manager'
        ? query(col, limit(100))
        : query(col, where('memberIds', 'array-contains', profile.uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Milestone, 'id'>) }))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'milestones');
  }
}

export async function saveMilestone(
  actor: UserProfile,
  data: Omit<Milestone, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const now = new Date().toISOString();
  try {
    if (existingId) {
      await updateDoc(doc(db, 'milestones', existingId), clean({ ...data, updatedAt: now }));
      await logActivity(actor, 'MILESTONE_UPDATED', 'milestone', existingId, data.title, '', data.status);
      return existingId;
    }
    const ref = await addDoc(
      collection(db, 'milestones'),
      clean({
        ...data,
        createdBy: actor.uid,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await logActivity(actor, 'MILESTONE_CREATED', 'milestone', ref.id, data.title, '', data.status);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'milestones');
  }
}

export async function deleteMilestone(actor: UserProfile, ms: Milestone): Promise<void> {
  try {
    await deleteDoc(doc(db, 'milestones', ms.id));
    await logActivity(actor, 'MILESTONE_DELETED', 'milestone', ms.id, ms.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `milestones/${ms.id}`);
  }
}

export async function fetchIssuesForUser(profile: UserProfile): Promise<Issue[]> {
  try {
    const col = collection(db, 'issues');
    const q =
      profile.role === 'admin' || profile.role === 'manager'
        ? query(col, limit(100))
        : query(col, where('memberIds', 'array-contains', profile.uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Issue, 'id'>) }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'issues');
  }
}

export async function saveIssue(
  actor: UserProfile,
  data: Omit<Issue, 'id' | 'reportedBy' | 'reportedByName' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const now = new Date().toISOString();
  try {
    if (existingId) {
      await updateDoc(doc(db, 'issues', existingId), clean({ ...data, updatedAt: now }));
      await logActivity(actor, 'ISSUE_UPDATED', 'issue', existingId, data.title, '', data.status);
      return existingId;
    }
    const ref = await addDoc(
      collection(db, 'issues'),
      clean({
        ...data,
        reportedBy: actor.uid,
        reportedByName: actor.displayName,
        createdAt: now,
        updatedAt: now,
      }),
    );
    await logActivity(actor, 'ISSUE_REPORTED', 'issue', ref.id, data.title, '', data.severity);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'issues');
  }
}

export async function updateIssueMember(
  actor: UserProfile,
  issueId: string,
  title: string,
  status: Issue['status'],
  resolutionNotes: string,
): Promise<void> {
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'issues', issueId), { status, resolutionNotes, updatedAt: now });
    await logActivity(actor, 'ISSUE_UPDATED', 'issue', issueId, title, '', status);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${issueId}`);
  }
}

export async function fetchComments(
  profile: UserProfile,
  entityType: 'task' | 'project' | 'issue',
  entityId: string,
): Promise<Comment[]> {
  try {
    const q = query(
      collection(db, 'comments'),
      where('entityType', '==', entityType),
      where('entityId', '==', entityId),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Comment, 'id'>) }))
      .filter((c) => profile.role !== 'member' || c.memberIds.includes(profile.uid))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'comments');
  }
}

export async function addComment(
  actor: UserProfile,
  entityType: 'task' | 'project' | 'issue',
  entityId: string,
  projectId: string,
  memberIds: string[],
  body: string,
): Promise<void> {
  try {
    await addDoc(collection(db, 'comments'), {
      entityType,
      entityId,
      projectId,
      authorId: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role,
      body: body.trim().slice(0, 2000),
      memberIds: Array.from(new Set([...memberIds, actor.uid])).slice(0, 50),
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'comments');
  }
}

export async function fetchNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }));
  } catch {
    // Fallback without composite index order if index still building
    try {
      const q = query(collection(db, 'notifications'), where('userId', '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'notifications');
    }
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function fetchActivityLogs(profile: UserProfile): Promise<ActivityLog[]> {
  if (profile.role === 'member') return [];
  try {
    const snap = await getDocs(query(collection(db, 'activityLogs'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}

export async function fetchOrgSettings(): Promise<OrgSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'organization'));
    if (snap.exists()) return snap.data() as OrgSettings;
    return DEFAULT_ORG_SETTINGS;
  } catch {
    return DEFAULT_ORG_SETTINGS;
  }
}

export async function saveOrgSettings(actor: UserProfile, settings: OrgSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'organization'), {
      ...settings,
      updatedBy: actor.uid,
      updatedAt: new Date().toISOString(),
    });
    await logActivity(
      actor,
      'SETTINGS_UPDATED',
      'settings',
      'organization',
      settings.organizationName,
      '',
      `delayThreshold=${settings.delayRiskThresholdDays}d, overload=${settings.overloadHoursThreshold}h`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/organization');
  }
}

/**
 * Explicit user-triggered workspace seed (runs only when user clicks "Load Sample Workspace").
 * Uses realistic dates relative to today so charts, health scores, calendar, and delay alerts are meaningful.
 */
export async function seedSampleWorkspace(actor: UserProfile): Promise<void> {
  const now = new Date();
  const iso = now.toISOString();
  const d = (offset: number) => format(offset >= 0 ? addDays(now, offset) : subDays(now, Math.abs(offset)), 'yyyy-MM-dd');

  const p1Id = 'proj-campus-erp';
  const p2Id = 'proj-cloud-migration';
  const p3Id = 'proj-mobile-portal';

  const batch = writeBatch(db);

  batch.set(doc(db, 'projects', p1Id), {
    title: 'Campus ERP Modernization',
    code: 'PP-101',
    description: 'Upgrade student records, attendance tracking, and departmental reporting onto a unified web platform.',
    objective: 'Reduce manual administrative reporting cycles by 60% before the next semester.',
    status: 'Active',
    priority: 'High',
    department: 'Academic Systems',
    managerId: actor.uid,
    managerName: actor.displayName,
    memberIds: [actor.uid],
    startDate: d(-35),
    endDate: d(28),
    createdBy: actor.uid,
    createdAt: iso,
    updatedAt: iso,
  });

  batch.set(doc(db, 'projects', p2Id), {
    title: 'Cloud Infrastructure Migration',
    code: 'PP-102',
    description: 'Migrate legacy on-premise workloads to managed containers with automated backup verification.',
    objective: 'Achieve 99.9% uptime SLA and cut infrastructure maintenance overhead by 35%.',
    status: 'At Risk',
    priority: 'Critical',
    department: 'Platform Engineering',
    managerId: actor.uid,
    managerName: actor.displayName,
    memberIds: [actor.uid],
    startDate: d(-45),
    endDate: d(12),
    createdBy: actor.uid,
    createdAt: iso,
    updatedAt: iso,
  });

  batch.set(doc(db, 'projects', p3Id), {
    title: 'Student Self-Service Portal',
    code: 'PP-103',
    description: 'Responsive mobile-first portal for schedules, lab bookings, and real-time notifications.',
    objective: 'Launch beta across three departments with 85%+ student satisfaction.',
    status: 'Delayed',
    priority: 'High',
    department: 'Digital Experience',
    managerId: actor.uid,
    managerName: actor.displayName,
    memberIds: [actor.uid],
    startDate: d(-50),
    endDate: d(-4),
    createdBy: actor.uid,
    createdAt: iso,
    updatedAt: iso,
  });

  const sampleTasks: Array<Omit<Task, 'id'>> = [
    {
      projectId: p1Id,
      projectTitle: 'Campus ERP Modernization',
      title: 'Finalize RBAC permission matrix',
      description: 'Define admin, manager, and contributor access rules for all modules.',
      status: 'Completed',
      priority: 'High',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 2,
      progress: 100,
      estimatedHours: 8,
      startDate: d(-30),
      dueDate: d(-14),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      projectId: p1Id,
      projectTitle: 'Campus ERP Modernization',
      title: 'Build attendance analytics export',
      description: 'Implement CSV and printable PDF reporting templates.',
      status: 'In Progress',
      priority: 'Medium',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 3,
      progress: 65,
      estimatedHours: 14,
      startDate: d(-14),
      dueDate: d(6),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      projectId: p1Id,
      projectTitle: 'Campus ERP Modernization',
      title: 'Conduct faculty UAT walkthrough',
      description: 'Verify key reporting workflows with department heads.',
      status: 'To Do',
      priority: 'High',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 2,
      progress: 10,
      estimatedHours: 6,
      startDate: d(4),
      dueDate: d(16),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      projectId: p2Id,
      projectTitle: 'Cloud Infrastructure Migration',
      title: 'Provision staging cluster & VPC rules',
      description: 'Configure isolated staging environment and firewall allowlists.',
      status: 'Completed',
      priority: 'Critical',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 3,
      progress: 100,
      estimatedHours: 12,
      startDate: d(-40),
      dueDate: d(-20),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      projectId: p2Id,
      projectTitle: 'Cloud Infrastructure Migration',
      title: 'Run database cutover rehearsal',
      description: 'Time full snapshot restore and verify referential integrity.',
      status: 'In Progress',
      priority: 'Critical',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 4,
      progress: 35,
      estimatedHours: 16,
      startDate: d(-15),
      dueDate: d(-2),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
    {
      projectId: p3Id,
      projectTitle: 'Student Self-Service Portal',
      title: 'Integrate SSO login callback',
      description: 'Verify token refresh and session expiry across mobile browsers.',
      status: 'Under Review',
      priority: 'High',
      assigneeId: actor.uid,
      assigneeName: actor.displayName,
      weight: 3,
      progress: 80,
      estimatedHours: 10,
      startDate: d(-20),
      dueDate: d(-6),
      memberIds: [actor.uid],
      createdBy: actor.uid,
      createdAt: iso,
      updatedAt: iso,
    },
  ];

  sampleTasks.forEach((t, idx) => {
    batch.set(doc(db, 'tasks', `task-seed-${idx + 1}`), t);
  });

  batch.set(doc(db, 'milestones', 'ms-seed-1'), {
    projectId: p1Id,
    projectTitle: 'Campus ERP Modernization',
    title: 'Phase 1 Security & Auth Sign-off',
    description: 'RBAC rules reviewed and approved by IT governance.',
    dueDate: d(-10),
    status: 'Completed',
    progress: 100,
    memberIds: [actor.uid],
    createdBy: actor.uid,
    createdAt: iso,
    updatedAt: iso,
  });

  batch.set(doc(db, 'milestones', 'ms-seed-2'), {
    projectId: p2Id,
    projectTitle: 'Cloud Infrastructure Migration',
    title: 'Production Cutover Readiness Gate',
    description: 'Zero critical blockers and verified rollback drill.',
    dueDate: d(5),
    status: 'In Progress',
    progress: 50,
    memberIds: [actor.uid],
    createdBy: actor.uid,
    createdAt: iso,
    updatedAt: iso,
  });

  batch.set(doc(db, 'issues', 'issue-seed-1'), {
    projectId: p2Id,
    projectTitle: 'Cloud Infrastructure Migration',
    title: 'Legacy backup restore exceeded maintenance window',
    description: 'Dry-run took 48 minutes vs 25-minute target window.',
    severity: 'Critical',
    status: 'In Progress',
    reportedBy: actor.uid,
    reportedByName: actor.displayName,
    assignedTo: actor.uid,
    assignedToName: actor.displayName,
    resolutionNotes: 'Testing parallel snapshot extraction to cut restore duration.',
    escalated: true,
    memberIds: [actor.uid],
    createdAt: iso,
    updatedAt: iso,
  });

  batch.set(doc(db, 'issues', 'issue-seed-2'), {
    projectId: p3Id,
    projectTitle: 'Student Self-Service Portal',
    title: 'Session refresh delay on mobile Safari',
    description: 'Occasional 4-second delay during cold wake.',
    severity: 'High',
    status: 'Open',
    reportedBy: actor.uid,
    reportedByName: actor.displayName,
    escalated: false,
    memberIds: [actor.uid],
    createdAt: iso,
    updatedAt: iso,
  });

  await batch.commit();
  await logActivity(actor, 'SAMPLE_WORKSPACE_LOADED', 'workspace', 'seed', 'Loaded 3 sample projects, 6 tasks, 2 milestones, 2 issues');
}

export type UserRole = 'admin' | 'manager' | 'member';

export type ProjectStatus =
  | 'Planning'
  | 'Active'
  | 'On Hold'
  | 'At Risk'
  | 'Delayed'
  | 'Completed'
  | 'Archived';

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type TaskStatus =
  | 'To Do'
  | 'In Progress'
  | 'Under Review'
  | 'Completed'
  | 'Archived';

export type MilestoneStatus = 'Upcoming' | 'In Progress' | 'Completed' | 'Overdue';

export type IssueSeverity = 'Low' | 'Medium' | 'High' | 'Critical';

export type IssueStatus = 'Open' | 'Assigned' | 'In Progress' | 'Resolved' | 'Closed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  department?: string;
  jobTitle?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DirectoryEntry {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  department?: string;
  jobTitle?: string;
  active: boolean;
  updatedAt: string;
}

export interface Project {
  id: string;
  title: string;
  code: string;
  description?: string;
  objective?: string;
  status: ProjectStatus;
  priority: PriorityLevel;
  department?: string;
  managerId: string;
  managerName: string;
  memberIds: string[];
  startDate: string;
  endDate: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  projectTitle: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: PriorityLevel;
  assigneeId: string;
  assigneeName: string;
  weight: number;
  progress: number;
  estimatedHours: number;
  startDate: string;
  dueDate: string;
  dependsOnTaskId?: string;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  projectId: string;
  projectTitle: string;
  title: string;
  description?: string;
  dueDate: string;
  status: MilestoneStatus;
  progress: number;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Issue {
  id: string;
  projectId: string;
  projectTitle: string;
  taskId?: string;
  title: string;
  description?: string;
  severity: IssueSeverity;
  status: IssueStatus;
  reportedBy: string;
  reportedByName: string;
  assignedTo?: string;
  assignedToName?: string;
  resolutionNotes?: string;
  escalated: boolean;
  memberIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  entityType: 'task' | 'project' | 'issue';
  entityId: string;
  projectId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
  memberIds: string[];
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  previousValue?: string;
  newValue?: string;
  createdAt: string;
}

export interface OrgSettings {
  organizationName: string;
  healthWeights: {
    taskCompletion: number;
    deadlineAdherence: number;
    milestoneProgress: number;
    issueImpact: number;
    dependencyHealth: number;
  };
  delayRiskThresholdDays: number;
  overloadHoursThreshold: number;
  updatedBy?: string;
  updatedAt: string;
}

export interface HealthBreakdown {
  score: number;
  label: 'On Track' | 'At Risk' | 'Delayed' | 'Completed';
  progressPct: number;
  plannedPct: number;
  overdueTasks: number;
  openIssues: number;
  criticalIssues: number;
  overdueMilestones: number;
  reasons: string[];
  indicators: {
    label: string;
    value: number;
    max: number;
  }[];
}

export interface DelayRisk {
  id: string;
  projectId: string;
  projectTitle: string;
  taskId?: string;
  taskTitle?: string;
  kind: 'Confirmed Delay' | 'Detected Risk';
  level: 'Low' | 'Medium' | 'High' | 'Critical';
  reason: string;
  recommendation: string;
}

export interface WorkloadEntry {
  user: DirectoryEntry;
  activeTasks: number;
  overdueTasks: number;
  highPriorityTasks: number;
  estimatedHours: number;
  utilizationPct: number;
  status: 'Available' | 'Balanced' | 'Overloaded';
}

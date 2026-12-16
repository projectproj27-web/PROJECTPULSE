import type {
  DelayRisk,
  DirectoryEntry,
  HealthBreakdown,
  Issue,
  Milestone,
  OrgSettings,
  Project,
  Task,
  WorkloadEntry,
} from '../types/models';

export const DEFAULT_ORG_SETTINGS: OrgSettings = {
  organizationName: 'ProjectPulse Enterprise',
  healthWeights: {
    taskCompletion: 30,
    deadlineAdherence: 25,
    milestoneProgress: 15,
    issueImpact: 20,
    dependencyHealth: 10,
  },
  delayRiskThresholdDays: 7,
  overloadHoursThreshold: 32,
  updatedAt: new Date().toISOString(),
};

export function isOverdueDate(dateStr: string, status?: string): boolean {
  if (!dateStr) return false;
  if (status === 'Completed' || status === 'Archived' || status === 'Closed' || status === 'Resolved') {
    return false;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return !Number.isNaN(target.getTime()) && target.getTime() < today.getTime();
}

export function daysUntilDate(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 999;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Automatic weighted project progress formula:
 * Sum(Task Weight * Task Completion %) / Sum(Task Weights)
 */
export function calculateProjectProgress(tasks: Task[]): number {
  const activeTasks = tasks.filter((t) => t.status !== 'Archived');
  if (activeTasks.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const t of activeTasks) {
    const w = t.weight > 0 ? t.weight : 1;
    const p = Math.min(100, Math.max(0, t.progress));
    weightedSum += w * p;
    totalWeight += w;
  }
  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
}

export function calculatePlannedProgress(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`).getTime();
  const end = new Date(`${endDate}T00:00:00`).getTime();
  const now = new Date().setHours(0, 0, 0, 0);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  if (now <= start) return 0;
  if (now >= end) return 100;
  return Math.round(((now - start) / (end - start)) * 100);
}

/**
 * Explainable Smart Project Health Score (0-100)
 */
export function calculateProjectHealth(
  project: Project,
  allTasks: Task[],
  allMilestones: Milestone[],
  allIssues: Issue[],
  settings: OrgSettings = DEFAULT_ORG_SETTINGS,
): HealthBreakdown {
  const tasks = allTasks.filter((t) => t.projectId === project.id && t.status !== 'Archived');
  const milestones = allMilestones.filter((m) => m.projectId === project.id);
  const issues = allIssues.filter((i) => i.projectId === project.id);

  const progressPct = project.status === 'Completed' ? 100 : calculateProjectProgress(tasks);
  const plannedPct = calculatePlannedProgress(project.startDate, project.endDate);
  const overdueTasks = tasks.filter((t) => isOverdueDate(t.dueDate, t.status)).length;
  const openIssues = issues.filter((i) => i.status !== 'Resolved' && i.status !== 'Closed');
  const criticalIssues = openIssues.filter((i) => i.severity === 'Critical' || i.escalated).length;
  const overdueMilestones = milestones.filter(
    (m) => m.status !== 'Completed' && isOverdueDate(m.dueDate, m.status),
  ).length;

  const w = settings.healthWeights;
  const reasons: string[] = [];

  if (project.status === 'Completed') {
    return {
      score: 100,
      label: 'Completed',
      progressPct: 100,
      plannedPct,
      overdueTasks: 0,
      openIssues: openIssues.length,
      criticalIssues,
      overdueMilestones: 0,
      reasons: ['Project marked Completed with all deliverables finalized.'],
      indicators: [
        { label: 'Task Completion', value: w.taskCompletion, max: w.taskCompletion },
        { label: 'Deadline Adherence', value: w.deadlineAdherence, max: w.deadlineAdherence },
        { label: 'Milestone Progress', value: w.milestoneProgress, max: w.milestoneProgress },
        { label: 'Issue Impact', value: w.issueImpact, max: w.issueImpact },
        { label: 'Dependency Health', value: w.dependencyHealth, max: w.dependencyHealth },
      ],
    };
  }

  // 1. Task completion vs planned
  const scheduleGap = Math.max(0, plannedPct - progressPct);
  const taskScore = Math.max(
    0,
    Math.round(w.taskCompletion * (tasks.length === 0 ? 0.8 : Math.max(0, 1 - scheduleGap / 100))),
  );
  if (scheduleGap >= 15) {
    reasons.push(`Actual progress (${progressPct}%) trails planned progress (${plannedPct}%) by ${scheduleGap} pts.`);
  }

  // 2. Deadline adherence
  const overdueRatio = tasks.length > 0 ? overdueTasks / tasks.length : 0;
  const deadlinePenalty = project.status === 'Delayed' || isOverdueDate(project.endDate, project.status) ? 0.5 : 0;
  const deadlineScore = Math.max(0, Math.round(w.deadlineAdherence * Math.max(0, 1 - overdueRatio * 1.4 - deadlinePenalty)));
  if (overdueTasks > 0) {
    reasons.push(`${overdueTasks} overdue task${overdueTasks > 1 ? 's' : ''} impacting deadline adherence.`);
  }
  if (isOverdueDate(project.endDate, project.status)) {
    reasons.push(`Project target end date (${project.endDate}) has passed.`);
  }

  // 3. Milestone progress
  const completedMilestones = milestones.filter((m) => m.status === 'Completed').length;
  const milestoneRatio = milestones.length > 0 ? completedMilestones / milestones.length : 0.75;
  const milestonePenalty = overdueMilestones * 0.25;
  const milestoneScore = Math.max(0, Math.round(w.milestoneProgress * Math.max(0, milestoneRatio - milestonePenalty)));
  if (overdueMilestones > 0) {
    reasons.push(`${overdueMilestones} milestone${overdueMilestones > 1 ? 's are' : ' is'} overdue.`);
  }

  // 4. Issue impact
  const issuePenalty = openIssues.length * 0.12 + criticalIssues * 0.28;
  const issueScore = Math.max(0, Math.round(w.issueImpact * Math.max(0, 1 - issuePenalty)));
  if (criticalIssues > 0) {
    reasons.push(`${criticalIssues} critical or escalated blocker${criticalIssues > 1 ? 's are' : ' is'} unresolved.`);
  } else if (openIssues.length > 0) {
    reasons.push(`${openIssues.length} open issue${openIssues.length > 1 ? 's' : ''} awaiting resolution.`);
  }

  // 5. Dependency health
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const blockedTasks = tasks.filter((t) => {
    if (!t.dependsOnTaskId || t.status === 'Completed') return false;
    const dep = taskMap.get(t.dependsOnTaskId);
    return dep && dep.status !== 'Completed';
  }).length;
  const depScore = Math.max(0, Math.round(w.dependencyHealth * Math.max(0, 1 - blockedTasks * 0.35)));
  if (blockedTasks > 0) {
    reasons.push(`${blockedTasks} task${blockedTasks > 1 ? 's' : ''} waiting on incomplete dependencies.`);
  }

  const totalScore = Math.min(100, Math.max(0, taskScore + deadlineScore + milestoneScore + issueScore + depScore));

  let label: HealthBreakdown['label'] = 'On Track';
  if (totalScore < 55 || project.status === 'Delayed') {
    label = 'Delayed';
  } else if (totalScore < 78 || project.status === 'At Risk') {
    label = 'At Risk';
  }

  if (reasons.length === 0) {
    reasons.push('All weighted tasks, milestones, and blockers are tracking within healthy thresholds.');
  }

  return {
    score: totalScore,
    label,
    progressPct,
    plannedPct,
    overdueTasks,
    openIssues: openIssues.length,
    criticalIssues,
    overdueMilestones,
    reasons,
    indicators: [
      { label: 'Task Completion', value: taskScore, max: w.taskCompletion },
      { label: 'Deadline Adherence', value: deadlineScore, max: w.deadlineAdherence },
      { label: 'Milestone Progress', value: milestoneScore, max: w.milestoneProgress },
      { label: 'Issue Impact', value: issueScore, max: w.issueImpact },
      { label: 'Dependency Health', value: depScore, max: w.dependencyHealth },
    ],
  };
}

/**
 * Early Delay Detection Engine
 * Distinguishes Confirmed Delays from Detected Risks
 */
export function detectDelaysAndRisks(
  projects: Project[],
  tasks: Task[],
  milestones: Milestone[],
  issues: Issue[],
  settings: OrgSettings = DEFAULT_ORG_SETTINGS,
): DelayRisk[] {
  const alerts: DelayRisk[] = [];
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  for (const project of projects) {
    if (project.status === 'Completed' || project.status === 'Archived') continue;

    // Confirmed delay: past end date
    if (isOverdueDate(project.endDate, project.status)) {
      alerts.push({
        id: `proj-delay-${project.id}`,
        projectId: project.id,
        projectTitle: project.title,
        kind: 'Confirmed Delay',
        level: 'Critical',
        reason: `Project passed its scheduled end date (${project.endDate}) while still ${project.status}.`,
        recommendation: 'Re-baseline the schedule with stakeholders and prioritize remaining critical-path tasks.',
      });
    } else {
      const pTasks = tasks.filter((t) => t.projectId === project.id && t.status !== 'Archived');
      const actual = calculateProjectProgress(pTasks);
      const planned = calculatePlannedProgress(project.startDate, project.endDate);
      if (planned - actual >= 18) {
        alerts.push({
          id: `proj-gap-${project.id}`,
          projectId: project.id,
          projectTitle: project.title,
          kind: 'Detected Risk',
          level: planned - actual >= 30 ? 'High' : 'Medium',
          reason: `Progress gap detected: actual ${actual}% vs planned ${planned}% (${planned - actual} pts behind).`,
          recommendation: 'Review stalled tasks and redistribute workload before the next milestone check-in.',
        });
      }
    }
  }

  for (const task of tasks) {
    if (task.status === 'Completed' || task.status === 'Archived') continue;

    if (isOverdueDate(task.dueDate, task.status)) {
      alerts.push({
        id: `task-overdue-${task.id}`,
        projectId: task.projectId,
        projectTitle: task.projectTitle,
        taskId: task.id,
        taskTitle: task.title,
        kind: 'Confirmed Delay',
        level: task.priority === 'Critical' || task.priority === 'High' ? 'High' : 'Medium',
        reason: `Overdue since ${task.dueDate} (${task.progress}% complete, assigned to ${task.assigneeName}).`,
        recommendation: 'Check blocker status with assignee and adjust due date or add support.',
      });
    } else {
      const daysLeft = daysUntilDate(task.dueDate);
      if (daysLeft <= settings.delayRiskThresholdDays && task.progress < 70) {
        alerts.push({
          id: `task-risk-${task.id}`,
          projectId: task.projectId,
          projectTitle: task.projectTitle,
          taskId: task.id,
          taskTitle: task.title,
          kind: 'Detected Risk',
          level: daysLeft <= 2 ? 'High' : 'Medium',
          reason: `Due in ${daysLeft} day${daysLeft === 1 ? '' : 's'} with only ${task.progress}% completion.`,
          recommendation: 'Request a progress update today or temporarily offload lower-priority work.',
        });
      }
    }

    if (task.dependsOnTaskId) {
      const dep = taskMap.get(task.dependsOnTaskId);
      if (dep && dep.status !== 'Completed') {
        alerts.push({
          id: `task-dep-${task.id}`,
          projectId: task.projectId,
          projectTitle: task.projectTitle,
          taskId: task.id,
          taskTitle: task.title,
          kind: 'Detected Risk',
          level: isOverdueDate(dep.dueDate, dep.status) ? 'High' : 'Low',
          reason: `Blocked by incomplete dependency "${dep.title}" (${dep.progress}% complete).`,
          recommendation: 'Expedite the prerequisite task before scheduling completion of this item.',
        });
      }
    }
  }

  for (const ms of milestones) {
    if (ms.status !== 'Completed' && isOverdueDate(ms.dueDate, ms.status)) {
      alerts.push({
        id: `ms-overdue-${ms.id}`,
        projectId: ms.projectId,
        projectTitle: ms.projectTitle,
        kind: 'Confirmed Delay',
        level: 'High',
        reason: `Milestone "${ms.title}" missed its ${ms.dueDate} deadline.`,
        recommendation: 'Hold a recovery review with the project manager and update dependent milestones.',
      });
    }
  }

  for (const issue of issues) {
    if ((issue.severity === 'Critical' || issue.escalated) && issue.status !== 'Resolved' && issue.status !== 'Closed') {
      alerts.push({
        id: `issue-crit-${issue.id}`,
        projectId: issue.projectId,
        projectTitle: issue.projectTitle,
        kind: 'Detected Risk',
        level: 'Critical',
        reason: `Unresolved ${issue.severity.toLowerCase()} blocker: "${issue.title}".`,
        recommendation: 'Assign an owner with immediate escalation visibility until verified resolution.',
      });
    }
  }

  const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
  return alerts.sort((a, b) => order[a.level] - order[b.level]);
}

/**
 * Team Workload Analysis Engine
 */
export function calculateWorkload(
  directory: DirectoryEntry[],
  tasks: Task[],
  settings: OrgSettings = DEFAULT_ORG_SETTINGS,
): WorkloadEntry[] {
  const threshold = settings.overloadHoursThreshold || 32;
  return directory
    .filter((u) => u.active)
    .map((user) => {
      const assigned = tasks.filter(
        (t) => t.assigneeId === user.uid && t.status !== 'Completed' && t.status !== 'Archived',
      );
      const estimatedHours = assigned.reduce((sum, t) => sum + (Number(t.estimatedHours) || 0), 0);
      const overdueTasks = assigned.filter((t) => isOverdueDate(t.dueDate, t.status)).length;
      const highPriorityTasks = assigned.filter(
        (t) => t.priority === 'High' || t.priority === 'Critical',
      ).length;
      const utilizationPct = Math.round((estimatedHours / threshold) * 100);
      const status: WorkloadEntry['status'] =
        utilizationPct > 100 || overdueTasks >= 2
          ? 'Overloaded'
          : utilizationPct >= 45 || assigned.length >= 2
            ? 'Balanced'
            : 'Available';

      return {
        user,
        activeTasks: assigned.length,
        overdueTasks,
        highPriorityTasks,
        estimatedHours,
        utilizationPct,
        status,
      };
    })
    .sort((a, b) => b.utilizationPct - a.utilizationPct);
}

/**
 * Safe CSV export with RFC-4180 quoting and spreadsheet formula neutralization
 */
export function exportToCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escapeCell = (val: string | number | boolean | null | undefined): string => {
    let str = val === null || val === undefined ? '' : String(val);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

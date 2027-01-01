import { WorkItemCategory, WorkItemStatus } from '@prisma/client';

export const WORK_ITEM_MOVES: Record<WorkItemStatus, WorkItemStatus[]> = {
  NOT_STARTED: ['READY', 'BLOCKED'],
  READY: ['IN_PROGRESS', 'BLOCKED'],
  IN_PROGRESS: ['PENDING_INSPECTION', 'BLOCKED'],
  PENDING_INSPECTION: ['APPROVED', 'REJECTED', 'REWORK_REQUIRED'],
  REJECTED: ['IN_PROGRESS', 'BLOCKED'],
  REWORK_REQUIRED: ['IN_PROGRESS', 'BLOCKED'],
  APPROVED: ['COMPLETED'],
  COMPLETED: [],
  BLOCKED: ['NOT_STARTED', 'READY', 'IN_PROGRESS'],
};

export const WORKER_WORK_ITEM_MOVES: Record<string, WorkItemStatus[]> = {
  READY: ['IN_PROGRESS'],
  IN_PROGRESS: ['PENDING_INSPECTION'],
  REWORK_REQUIRED: ['IN_PROGRESS'],
  REJECTED: ['IN_PROGRESS'],
};

export const CHECKLIST_BY_CATEGORY: Record<WorkItemCategory, string[]> = {
  GENERAL: ['Work matches the approved scope', 'Finish is acceptable', 'Work area is clean'],
  ELECTRICAL: ['Circuits tested', 'Fixtures are secure', 'Electrical inspection recorded'],
  PLUMBING: ['Pressure test passed', 'No leaks found', 'Plumbing inspection recorded'],
  CONCEALMENT: ['Hidden work was inspected', 'Surface is ready to close'],
  FINISHING: ['Surfaces are complete', 'Visible finish is acceptable'],
};

export function canMoveWorkItem(from: WorkItemStatus, to: WorkItemStatus) {
  return (WORK_ITEM_MOVES[from] ?? []).includes(to);
}

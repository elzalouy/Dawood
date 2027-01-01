import { canMoveWorkItem, CHECKLIST_BY_CATEGORY, WORKER_WORK_ITEM_MOVES } from './work-item-machine';

describe('Work item machine', () => {
  it('allows only the mapped management moves', () => {
    expect(canMoveWorkItem('READY', 'IN_PROGRESS')).toBe(true);
    expect(canMoveWorkItem('IN_PROGRESS', 'PENDING_INSPECTION')).toBe(true);
    expect(canMoveWorkItem('APPROVED', 'COMPLETED')).toBe(true);
    expect(canMoveWorkItem('NOT_STARTED', 'COMPLETED')).toBe(false);
    expect(canMoveWorkItem('PENDING_INSPECTION', 'COMPLETED')).toBe(false);
  });

  it('lets workers start, submit, and restart rework only', () => {
    expect(WORKER_WORK_ITEM_MOVES.READY).toEqual(['IN_PROGRESS']);
    expect(WORKER_WORK_ITEM_MOVES.IN_PROGRESS).toEqual(['PENDING_INSPECTION']);
    expect(WORKER_WORK_ITEM_MOVES.REWORK_REQUIRED).toEqual(['IN_PROGRESS']);
    expect(WORKER_WORK_ITEM_MOVES.REJECTED).toEqual(['IN_PROGRESS']);
    expect(WORKER_WORK_ITEM_MOVES.APPROVED).toBeUndefined();
  });

  it('seeds a checklist for every work category', () => {
    expect(CHECKLIST_BY_CATEGORY.ELECTRICAL.length).toBeGreaterThan(0);
    expect(CHECKLIST_BY_CATEGORY.PLUMBING.length).toBeGreaterThan(0);
    expect(CHECKLIST_BY_CATEGORY.CONCEALMENT.length).toBeGreaterThan(0);
  });
});

import { TaskStatus } from "@prisma/client";

export const allowedTaskTransitions: Record<TaskStatus, TaskStatus[]> = {
  PENDING: [TaskStatus.PROCESSING, TaskStatus.FAILED],
  PROCESSING: [TaskStatus.SUCCESS, TaskStatus.FAILED],
  SUCCESS: [],
  FAILED: [],
};

export function canTransitionTaskStatus(from: TaskStatus, to: TaskStatus) {
  return allowedTaskTransitions[from].includes(to);
}

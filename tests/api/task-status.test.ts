import { TaskStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { canTransitionTaskStatus } from "@/lib/task-status";

describe("task status machine", () => {
  it("allows valid transitions", () => {
    expect(canTransitionTaskStatus(TaskStatus.PENDING, TaskStatus.PROCESSING)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.PENDING, TaskStatus.FAILED)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.PROCESSING, TaskStatus.SUCCESS)).toBe(true);
    expect(canTransitionTaskStatus(TaskStatus.PROCESSING, TaskStatus.FAILED)).toBe(true);
  });

  it("blocks terminal state transitions", () => {
    expect(canTransitionTaskStatus(TaskStatus.SUCCESS, TaskStatus.PROCESSING)).toBe(false);
    expect(canTransitionTaskStatus(TaskStatus.FAILED, TaskStatus.SUCCESS)).toBe(false);
  });
});

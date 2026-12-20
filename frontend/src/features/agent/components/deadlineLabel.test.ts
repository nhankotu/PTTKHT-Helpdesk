import { expect, it } from "vitest";
import { deadlineLabel } from "./deadlineLabel";

const deadlineAt = "2026-12-19T05:15:00Z";
const now = Date.parse(deadlineAt);
const metric = "FIRST_RESPONSE";

it("shows remaining and overdue time for active targets", () => {
  expect(
    deadlineLabel({ metric, deadlineAt, state: "WARNING" }, now - 900000),
  ).toBe("Còn 15 phút");
  expect(
    deadlineLabel({ metric, deadlineAt, state: "RUNNING" }, now - 3720000),
  ).toBe("Còn 1 giờ 2 phút");
  expect(
    deadlineLabel({ metric, deadlineAt, state: "OVERDUE" }, now + 1000),
  ).toBe("Trễ < 1 phút");
});

it("never counts down completed targets", () => {
  expect(deadlineLabel({ metric, deadlineAt, state: "LATE" }, now)).toBe(
    "Đã trễ hạn",
  );
  expect(deadlineLabel({ metric, deadlineAt, state: "ON_TIME" }, now)).toBe(
    "Đúng hạn",
  );
});

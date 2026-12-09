import { test } from "node:test";
import assert from "node:assert/strict";
import {
  goalProgress,
  localDay,
  makeEntry,
  recordedMinutes,
  roadmapProgress,
  shiftDay,
  streak,
} from "../lib/model";

const day = "2026-12-08";
test("sums completed activity minutes without double-counting overlapping intervals across midnight", () => {
  const timed = (time: string, minutes: number, date = day) =>
    makeEntry("activity", time, { date, time, minutes, status: "done" });
  assert.equal(
    recordedMinutes([
      timed("09:00", 45),
      timed("09:25", 50),
      timed("23:30", 60),
      timed("00:00", 45, shiftDay(day, 1)),
      makeEntry("task", "A planned task", {
        date: day,
        minutes: 600,
        status: "done",
      }),
    ]),
    150,
  );
});
test("roadmap and linked goals derive progress from actual milestones", () => {
  const goal = makeEntry("goal", "Build a studio", {
    data: { metric: "Milestones", target: 2 },
  });
  const completedAt = new Date().toISOString();
  const base = {
    phase: "Setup",
    description: "",
    minutes: 0,
    date: null,
    checklist: [],
  };
  const roadmap = makeEntry("roadmap", "Studio roadmap", {
    goalId: goal.id,
    data: {
      milestones: [
        {
          ...base,
          id: crypto.randomUUID(),
          title: "Select a space",
          optional: false,
          completedAt,
        },
        {
          ...base,
          id: crypto.randomUUID(),
          title: "Set up equipment",
          optional: false,
          completedAt: null,
        },
        {
          ...base,
          id: crypto.randomUUID(),
          title: "Decorate",
          optional: true,
          completedAt: null,
        },
      ],
    },
  });
  assert.equal(roadmapProgress(roadmap), 50);
  assert.deepEqual(goalProgress(goal, [roadmap]), {
    current: 1,
    target: 2,
    metric: "Milestones",
    percentage: 50,
  });
  assert.equal(
    goalProgress(goal, [{ ...roadmap, status: "trash" }]).percentage,
    0,
  );
});
test("keeps calendar dates stable and calculates grace for the current streak", () => {
  const timestamp = new Date("2026-12-08T22:00:00Z");
  assert.equal(localDay(timestamp, "Asia/Kolkata"), "2026-12-09");
  assert.equal(localDay(timestamp, "America/New_York"), day);
  assert.equal(streak(["2026-12-06", "2026-12-07", "2026-12-07"], day), 2);
  assert.equal(shiftDay("2028-03-01", -1), "2028-02-29");
});
test("archived roadmaps preserve achieved progress history", () => {
  const goal = makeEntry("goal", "Finish a project", {
    data: { metric: "Milestones", target: 1 },
  });
  const archived = makeEntry("roadmap", "Old project", {
    status: "archived",
    goalId: goal.id,
    data: {
      milestones: [
        {
          id: crypto.randomUUID(),
          title: "Launch",
          phase: "Release",
          date: null,
          description: "",
          minutes: 0,
          optional: false,
          completedAt: new Date().toISOString(),
          checklist: [],
        },
      ],
    },
  });
  assert.equal(goalProgress(goal, [archived]).percentage, 100);
});

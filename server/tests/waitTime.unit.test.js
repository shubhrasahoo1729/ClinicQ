import {
  consultStats,
  estimateWaitMinutes,
  SAMPLE_SIZE,
} from "../src/services/waitTime.js";

describe("consultStats", () => {
  test("with no history, uses the default", () => {
    expect(consultStats([], 10)).toEqual({ avgMinutes: 10, samples: 0 });
  });

  test("blends history with the default, which counts as 3 extra consultations", () => {
    // (20 + 20 + 20 + 3 x 10) / (3 + 3) = 15
    const { avgMinutes, samples } = consultStats([20, 20, 20], 10);
    expect(avgMinutes).toBeCloseTo(15);
    expect(samples).toBe(3);
  });

  test("trusts history more as it grows, but never drops the default entirely", () => {
    const few = consultStats([20], 10).avgMinutes;
    const many = consultStats(Array(10).fill(20), 10).avgMinutes;

    expect(few).toBeLessThan(many);
    expect(many).toBeLessThan(20);
  });

  test("ignores impossible durations", () => {
    const { avgMinutes, samples } = consultStats([0.1, 500, 10], 10);
    expect(samples).toBe(1);
    expect(avgMinutes).toBeCloseTo(10);
  });

  test("uses only the most recent 10", () => {
    const durations = [...Array(SAMPLE_SIZE).fill(10), 100, 100]; // two old, very long ones at the end
    const { avgMinutes, samples } = consultStats(durations, 10);

    expect(samples).toBe(SAMPLE_SIZE);
    expect(avgMinutes).toBeCloseTo(10);
  });
});

describe("estimateWaitMinutes", () => {
  const NOW = new Date("2026-12-07T10:00:00Z").getTime();
  const minutesAgo = (m) => new Date(NOW - m * 60000);

  test("nobody ahead and nobody with the doctor means no wait", () => {
    expect(
      estimateWaitMinutes({ patientsAhead: 0, avgMinutes: 10, now: NOW }),
    ).toBe(0);
  });

  test("each patient ahead adds one average consultation", () => {
    expect(
      estimateWaitMinutes({ patientsAhead: 3, avgMinutes: 10, now: NOW }),
    ).toBe(30);
  });

  test("a patient in consultation counts only for their remaining time", () => {
    const current = { status: "in_consultation", startedAt: minutesAgo(4) };
    // 10 - 4 = 6 minutes left, plus 2 patients x 10 = 26
    expect(
      estimateWaitMinutes({
        patientsAhead: 2,
        avgMinutes: 10,
        current,
        now: NOW,
      }),
    ).toBe(26);
  });

  test("a consultation that overruns still counts for a small minimum", () => {
    const current = { status: "in_consultation", startedAt: minutesAgo(30) };
    expect(
      estimateWaitMinutes({
        patientsAhead: 0,
        avgMinutes: 10,
        current,
        now: NOW,
      }),
    ).toBe(2);
  });

  test("a patient who was called but has not started counts a full consultation", () => {
    const current = { status: "called", calledAt: minutesAgo(1) };
    expect(
      estimateWaitMinutes({
        patientsAhead: 1,
        avgMinutes: 10,
        current,
        now: NOW,
      }),
    ).toBe(20);
  });

  test("rounds to whole minutes", () => {
    expect(
      estimateWaitMinutes({ patientsAhead: 1, avgMinutes: 7.4, now: NOW }),
    ).toBe(7);
    expect(
      estimateWaitMinutes({ patientsAhead: 1, avgMinutes: 7.6, now: NOW }),
    ).toBe(8);
  });
});

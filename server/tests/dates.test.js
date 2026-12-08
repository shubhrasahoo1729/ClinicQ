import { todayIST, weekdayIST, timeIST } from "../src/utils/dates.js";

describe("Indian date handling", () => {
  test("uses the Indian date, not the UTC date", () => {
    // 20:00 UTC on 25 Nov is already 01:30 on 26 Nov in India
    const instant = new Date("2026-11-25T20:00:00Z");
    expect(todayIST(instant)).toBe("2026-11-26");
    expect(weekdayIST(instant)).toBe(4); // Thursday
  });

  test("the day changes exactly at midnight India time", () => {
    expect(todayIST(new Date("2026-11-25T18:29:59Z"))).toBe("2026-11-25");
    expect(todayIST(new Date("2026-11-25T18:30:00Z"))).toBe("2026-11-26");
  });
});

describe("Indian clock time", () => {
  test("timeIST gives the Indian time as HH:mm", () => {
    expect(timeIST(new Date("2026-11-25T12:30:00Z"))).toBe("18:00");
    expect(timeIST(new Date("2026-11-25T18:29:00Z"))).toBe("23:59");
    expect(timeIST(new Date("2026-11-25T18:30:00Z"))).toBe("00:00");
  });
});

import { describe, expect, it } from "vitest";
import { naturalReleaseSeconds, type Timbre } from "@/lib/audio";

describe("natural note release", () => {
  it("lets piano notes ring for at least half a second without the pedal", () => {
    expect(naturalReleaseSeconds("piano")).toBeGreaterThanOrEqual(0.5);
  });

  it("gives every melodic instrument a non-zero release", () => {
    const timbres: Timbre[] = ["piano", "pluck", "bow", "wind", "mallet", "organ", "reed"];
    for (const timbre of timbres) expect(naturalReleaseSeconds(timbre)).toBeGreaterThan(0);
  });
});

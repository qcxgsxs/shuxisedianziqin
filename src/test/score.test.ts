import { describe, expect, it } from "vitest";
import { aiRecordingTags, jianpu } from "@/lib/score";
describe("score", () => {
  it("middle C is 1", () => expect(jianpu(60)).toBe("1"));
  it("A4 is 6", () => expect(jianpu(69)).toBe("6"));
  it("C5 has upper dot", () => expect(jianpu(72)).toBe("1˙"));
  it("ai tags", () => expect(aiRecordingTags("钢琴", "小星星")).toEqual(["AI演奏", "钢琴", "小星星"]));
});

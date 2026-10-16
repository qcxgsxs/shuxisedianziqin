import { describe, expect, it } from "vitest";
import { matchesSearch, nextRecordingTitle } from "@/lib/naming";

describe("recording names", () => {
  it("first human piano recording is 钢琴演奏1", () => expect(nextRecordingTitle("钢琴", false, [])).toBe("钢琴演奏1"));
  it("numbers continue per kind", () => expect(nextRecordingTitle("钢琴", false, ["钢琴演奏1", "ai钢琴演奏5"])).toBe("钢琴演奏2"));
  it("AI recordings use ai prefix", () => expect(nextRecordingTitle("吉他", true, ["吉他演奏3"])).toBe("ai吉他演奏1"));
  it("search matches tags", () => expect(matchesSearch({ title: "x", tags: ["练习"] }, "练习")).toBe(true));
  it("search rejects non-match", () => expect(matchesSearch({ title: "x", tags: [] }, "y")).toBe(false));
});

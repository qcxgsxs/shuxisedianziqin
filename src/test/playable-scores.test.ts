import {describe,it,expect} from "vitest";
import {PUBLIC_SCORES,playableScoreSchema,scoreMeasures,scorePitch} from "@/lib/playable-scores";
describe("playable scores",()=>{
  it("validates all public scores",()=>{for(const score of PUBLIC_SCORES)expect(playableScoreSchema.safeParse(score).success).toBe(true);});
  it("shows notes in four-beat measures",()=>{const score=PUBLIC_SCORES[0];if(!score)throw new Error("missing score");const bars=scoreMeasures(score);expect(bars[0]?.map(n=>n.note.m)).toEqual([60,60,67,67]);expect(bars.flat().length).toBe(42);});
  it("transposes note pitch by octaves into instrument range",()=>{expect(scorePitch(60,76,100)).toBe(84);expect(scorePitch(96,36,81)).toBe(72);});
  it("rejects non-playable imported pitches",()=>{expect(playableScoreSchema.safeParse({...PUBLIC_SCORES[0],notes:[{m:200,d:1}]}).success).toBe(false);});
});
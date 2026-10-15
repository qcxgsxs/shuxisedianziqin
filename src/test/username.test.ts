import { describe, it, expect } from "vitest";
import { ADMIN_USERNAME, isValidUsername, usernameToEmail } from "@/lib/username";
import { INSTRUMENTS, getInstrument } from "@/lib/instruments";

describe("accounts", () => {
  it("admin username is qcxggd", () => expect(ADMIN_USERNAME).toBe("qcxggd"));
  it("username maps to stable email", () => expect(usernameToEmail(" Kiki ")).toBe("kiki@qcxg-piano.app"));
  it("rejects too-short username", () => expect(isValidUsername("ab")).toBe(false));
});

describe("instruments", () => {
  it("piano has 88 keys", () => {
    const l = getInstrument("piano")!.layout as { low: number; high: number };
    expect(l.high - l.low + 1).toBe(88);
  });
  it("guitar has 6 strings, violin 4, erhu 2", () => {
    const n = (id: string) => (getInstrument(id)!.layout as { strings: number[] }).strings.length;
    expect([n("guitar"), n("violin"), n("viola"), n("cello"), n("erhu")]).toEqual([6, 4, 4, 4, 2]);
  });
  it("harp has 47 strings and guzheng 21", () => {
    const n = (id: string) => (getInstrument(id)!.layout as { notes: number[] }).notes.length;
    expect([n("harp"), n("guzheng")]).toEqual([47, 21]);
  });
  it("every instrument has a background", () => INSTRUMENTS.forEach((i) => expect(i.bg).toBeTruthy()));
});

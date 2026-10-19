// Jianpu (numbered notation) label for a MIDI pitch, relative to C: 1–7, # for sharps, dots for octaves.
const DEG = ["1", "#1", "2", "#2", "3", "4", "#4", "5", "#5", "6", "#6", "7"];
export function jianpu(m: number) {
  const oct = Math.floor(m / 12) - 5; // C4 octave = no dots
  const d = DEG[((m % 12) + 12) % 12]!;
  return oct > 0 ? d + "˙".repeat(oct) : oct < 0 ? d + ".".repeat(-oct) : d;
}
export function aiRecordingTags(instrumentName: string, songTitle: string) {
  return [...new Set(["AI演奏", instrumentName, songTitle.trim()].filter(Boolean))];
}

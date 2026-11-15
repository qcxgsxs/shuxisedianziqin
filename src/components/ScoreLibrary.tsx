import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Play, Square, Upload, Download, Music2 } from "lucide-react";
import { Button } from "./ui/button";
import { PUBLIC_SCORES, playableScoreSchema, scoreMeasures, scorePitch } from "@/lib/playable-scores";
import { listSavedScores, importScore } from "@/lib/scores.functions";
import { useSession } from "@/hooks/useSession";
import { getInstrument, INSTRUMENTS, type Instrument } from "@/lib/instruments";
import { onNote, playNote, type Voice } from "@/lib/audio";
import { setHint } from "@/lib/hint";
import { jianpu } from "@/lib/score";
import { InstrumentPlayer, noteRange } from "./InstrumentPlayer";

export function ScoreLibrary({ instrument, showInstrument = false }: { instrument?: Instrument; showInstrument?: boolean }) {
  const { user } = useSession();
  const list = useServerFn(listSavedScores);
  const save = useServerFn(importScore);
  const saved = useQuery({ queryKey: ["scores", user?.id], queryFn: () => list(), enabled: !!user });
  const [selected, setSelected] = useState(PUBLIC_SCORES[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("全部");
  const [instrumentId, setInstrumentId] = useState("piano");
  const inst = instrument ?? getInstrument(instrumentId) ?? INSTRUMENTS[0];
  const all = [...PUBLIC_SCORES, ...(user ? saved.data ?? [] : [])];
  const score = all.find((item) => item.id === selected) ?? PUBLIC_SCORES[0];
  const query = search.trim().toLocaleLowerCase();
  const filtered = all.filter((item) =>
    `${item.title} ${item.composer}`.toLocaleLowerCase().includes(query) &&
    (difficulty === "全部" || item.difficulty === difficulty),
  );
  const [current, setCurrent] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [follow, setFollow] = useState(false);
  const [msg, setMsg] = useState("");
  const [tempo, setTempo] = useState(90);
  const [uploadBusy, setUploadBusy] = useState(false);
  const generation = useRef(0);
  const voices = useRef<Voice[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const detail = useRef<HTMLElement>(null);

  const stop = () => {
    generation.current++;
    voices.current.forEach((voice) => voice.stop());
    voices.current = [];
    setPlaying(false);
    setHint(null);
  };

  useEffect(() => {
    setTempo(score?.bpm ?? 90);
    setCurrent(-1);
    setFollow(false);
    stop();
  }, [selected, instrumentId]);
  useEffect(() => () => {
    generation.current++;
    voices.current.forEach((voice) => voice.stop());
    setHint(null);
  }, []);
  useEffect(() => {
    if (!follow || !score || !inst) return;
    const index = Math.max(0, current);
    const note = score.notes[index];
    if (!note) {
      setFollow(false);
      setHint(null);
      return;
    }
    const [low, high] = noteRange(inst);
    const pitch = scorePitch(note.m, low, high);
    setHint(pitch);
    return onNote((event) => {
      if (event.n !== pitch) return;
      if (index + 1 === score.notes.length) {
        setFollow(false);
        setHint(null);
        setMsg("整首练习完成！");
      } else {
        setCurrent(index + 1);
      }
    });
  }, [follow, current, score, inst]);

  if (!inst || !score) return null;

  const openScore = (id: string) => {
    setSelected(id);
    window.setTimeout(() => {
      detail.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      detail.current?.focus({ preventScroll: true });
    }, 0);
  };
  const sound = (index: number) => {
    const note = score.notes[index];
    if (!note) return;
    const [low, high] = noteRange(inst);
    const pitch = scorePitch(note.m, low, high);
    setCurrent(index);
    setHint(pitch);
    const voice = playNote(pitch, inst.timbre, 0.8, true, inst.sample, !!inst.sustain);
    voices.current.push(voice);
    setTimeout(() => voice.stop(), note.d * 60000 / tempo);
  };
  const perform = async () => {
    stop();
    setFollow(false);
    const run = generation.current;
    setPlaying(true);
    for (let index = 0; index < score.notes.length; index++) {
      if (generation.current !== run) return;
      sound(index);
      await new Promise((resolve) => setTimeout(resolve, (score.notes[index]?.d ?? 1) * 60000 / tempo));
    }
    if (run === generation.current) {
      setPlaying(false);
      setHint(null);
    }
  };
  const upload = async (input: File) => {
    setUploadBusy(true);
    setMsg("");
    try {
      if (input.size > 1_000_000) throw new Error("曲谱文件不能超过 1 MB");
      const parsed = playableScoreSchema.parse(JSON.parse(await input.text()));
      const row = await save({ data: parsed });
      await saved.refetch();
      setSelected(row.id);
      setMsg("曲谱已保存云端");
    } catch {
      setMsg("导入失败，请使用下载的曲谱格式并确认已登录");
    } finally {
      setUploadBusy(false);
      if (file.current) file.current.value = "";
    }
  };
  const exportScore = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(score, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${score.title}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="曲谱库" className="mx-auto max-w-5xl space-y-5 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">免费曲谱库</h2>
        {!showInstrument && <Button variant="photo" asChild><Link to="/scores"><Music2 />打开曲谱页</Link></Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          aria-label="搜索云端曲谱"
          className="ghost-input min-w-0 flex-1 basis-48"
          placeholder="输入歌名或歌手，自动列出相关谱子"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className="flex flex-wrap gap-1" role="group" aria-label="难度筛选">
          {["全部", "入门", "初级", "中级", "高级"].map((value) => (
            <Button key={value} variant="photo" size="sm" aria-pressed={difficulty === value} onClick={() => setDifficulty(value)}>{value}</Button>
          ))}
        </div>
      </div>
      <p role="status" className="text-sm">找到 {filtered.length} 首相关谱子，点曲名即可打开逐音弹奏。</p>
      <div className="flex flex-wrap gap-2" aria-label="曲谱搜索结果">
        {filtered.map((item) => (
          <Button variant="photo" className="h-auto flex-col py-2" key={item.id} aria-pressed={item.id === score.id} onClick={() => openScore(item.id)}>
            <span>{item.title} · {item.difficulty}</span>
            <span className="text-xs">{item.composer}</span>
          </Button>
        ))}
      </div>
      {!filtered.length && <p>没有找到相关谱子，请换个歌名或歌手。</p>}
      {saved.error && <p role="alert">云端曲谱暂时无法读取，请稍后重试。</p>}
      <header ref={detail} tabIndex={-1} aria-label="逐音弹奏页面" className="space-y-2 border-b border-outline pb-4 text-center">
        <p className="text-sm">逐音弹奏</p>
        <h3 className="text-3xl">{score.title}</h3>
        <p>{score.composer}</p>
        <p>1=C · {score.meter} · ♩={tempo} · {score.difficulty}</p>
      </header>
      {showInstrument && (
        <div className="flex flex-wrap justify-center gap-2" aria-label="曲谱演奏乐器">
          {INSTRUMENTS.filter((item) => item.layout.kind !== "drums").map((item) => (
            <Button variant="photo" size="sm" key={item.id} aria-pressed={item.id === inst.id} onClick={() => setInstrumentId(item.id)}>{item.name}</Button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button variant="photo" onClick={() => playing ? stop() : void perform()}>
          {playing ? <Square /> : <Play />}{playing ? "停止演奏" : "整首演奏"}
        </Button>
        <Button variant="photo" aria-pressed={follow} disabled={playing} onClick={() => { setFollow(!follow); setCurrent(0); if (follow) setHint(null); }}>
          {follow ? "退出跟弹" : "逐音跟弹"}
        </Button>
        <label className="flex items-center gap-2 text-sm">
          速度<input aria-label="曲谱演奏速度" type="range" min="30" max="240" value={tempo} onChange={(event) => setTempo(Number(event.target.value))} />{tempo}
        </label>
        <Button variant="photo" size="icon" aria-label="下载曲谱" title="下载曲谱" onClick={exportScore}><Download /></Button>
      </div>
      <div aria-label="逐音曲谱" className="flex flex-wrap gap-x-4">
        {scoreMeasures(score).map((bar, index) => (
          <div className="score-measure" key={index}>
            <span className="text-xs">{index + 1}</span>
            {bar.map(({ note, index: noteIndex }) => (
              <Button
                key={noteIndex}
                aria-label={`第${noteIndex + 1}个音 ${jianpu(note.m)}`}
                variant="photo"
                className={`score-note flex-col !rounded-sm !px-2 ${current === noteIndex ? "pressed" : ""}`}
                onClick={() => { stop(); setFollow(false); sound(noteIndex); }}
              >
                <span className="text-2xl">{jianpu(note.m)}</span>
                <span className="text-xs">{note.d >= 2 ? "—".repeat(Math.floor(note.d) - 1) : note.d < 1 ? "_" : "♩"}</span>
              </Button>
            ))}
          </div>
        ))}
      </div>
      {showInstrument && <InstrumentPlayer key={inst.id} inst={inst} />}
      <div className="grid gap-5 border-t border-outline pt-4 sm:grid-cols-2">
        <section><h4 className="mb-2 text-xl">歌词</h4><p className="whitespace-pre-line leading-7">{score.lyrics || "暂无歌词"}</p></section>
        <section><h4 className="mb-2 text-xl">演奏提示</h4><ul className="list-inside list-disc space-y-2">{score.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul></section>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t border-outline pt-4">
        {user ? (
          <>
            <Button variant="photo" disabled={uploadBusy} onClick={() => file.current?.click()}><Upload />{uploadBusy ? "保存中…" : "导入曲谱到云端"}</Button>
            <input hidden type="file" accept=".json,application/json" ref={file} onChange={(event) => { const input = event.target.files?.[0]; if (input) void upload(input); }} />
          </>
        ) : <Button variant="photo" asChild><Link to="/login">登录后导入云端曲谱</Link></Button>}
        <span className="text-sm">公版教学谱 · 个人导入</span>
      </div>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}

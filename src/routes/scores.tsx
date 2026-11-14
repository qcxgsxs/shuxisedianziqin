import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/Page";
import { ScoreLibrary } from "@/components/ScoreLibrary";
import { BG } from "@/lib/instruments";
export const Route=createFileRoute("/scores")({head:()=>({meta:[{title:"可演奏曲谱库 · 七彩星光电子琴"},{name:"description",content:"免费公版曲谱、逐音演奏、歌词、练习提示与个人云端曲谱。"},{property:"og:title",content:"可演奏曲谱库 · 七彩星光电子琴"},{property:"og:description",content:"逐音演奏与跟弹练习，查看歌词和难度。"},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary"}]}),component:()=> <Page bg={BG.home} back="/"><ScoreLibrary showInstrument/></Page>});
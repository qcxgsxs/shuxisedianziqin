import { useState, type ReactNode } from "react";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { ZoomIn, ZoomOut, RotateCw, RotateCcw, Lock, Unlock, RotateCcwSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

export function InstrumentView({ locked, onLock, children }: {locked:boolean; onLock:(locked:boolean)=>void; children:ReactNode}) {
  const [angle,setAngle] = useState(0);
  const [scale,setScale] = useState(1);
  return <TransformWrapper minScale={.18} maxScale={2.5} initialScale={1} disabled={locked} limitToBounds={false} doubleClick={{disabled:true}} onTransformed={(_,state)=>setScale(state.scale)}>
    {({zoomIn,zoomOut,resetTransform}) => <section aria-label="乐器位置调整" className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2 px-3">
        <Button variant="photo" size="icon" title="缩小" aria-label="缩小" disabled={locked} onClick={()=>zoomOut()}><ZoomOut /></Button>
        <span className="w-14 text-center text-sm" aria-label="缩放比例">{Math.round(scale*100)}%</span>
        <Button variant="photo" size="icon" title="放大" aria-label="放大" disabled={locked} onClick={()=>zoomIn()}><ZoomIn /></Button>
        <Button variant="photo" size="icon" title="向左旋转" aria-label="向左旋转" disabled={locked} onClick={()=>setAngle(a=>a-15)}><RotateCcw /></Button>
        <span className="w-12 text-center text-sm">{angle}°</span>
        <Button variant="photo" size="icon" title="向右旋转" aria-label="向右旋转" disabled={locked} onClick={()=>setAngle(a=>a+15)}><RotateCw /></Button>
        <Button variant="photo" size="icon" title="重置位置" aria-label="重置位置" disabled={locked} onClick={()=>{resetTransform();setAngle(0);}}><RotateCcwSquare /></Button>
        <Button variant="photo" aria-pressed={locked} onClick={()=>onLock(!locked)}>{locked ? <Unlock/> : <Lock/>}{locked ? "解除固定" : "固定并演奏"}</Button>
      </div>
      <div className={`instrument-stage ${locked ? "is-locked" : "is-adjusting"}`}>
        <TransformComponent wrapperClass="instrument-transform-wrapper" contentClass="instrument-transform-content">
          <div className="instrument-rotation" style={{transform:`rotate(${angle}deg)`}} inert={!locked}>{children}</div>
        </TransformComponent>
      </div>
    </section>}
  </TransformWrapper>;
}
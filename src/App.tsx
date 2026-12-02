import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, Ruler, Grid3X3, FileDown, Maximize, ChevronLeft, ChevronRight, RotateCw, Sun, Contrast, CheckCircle2, AlertTriangle, Trash2, Save } from 'lucide-react';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';

type Paper = {name:string,w:number,h:number};
type Tile = {row:number,col:number,x:number,y:number,w:number,h:number,id:string};
const papers:Paper[]=[{name:'A4',w:210,h:297},{name:'A3',w:297,h:420},{name:'A2',w:420,h:594},{name:'A1',w:594,h:841},{name:'A0',w:841,h:1189}];
const mm=(n:number)=>`${n.toFixed(1)} mm`;
const readImage=(file:File)=>new Promise<HTMLImageElement>((resolve,reject)=>{const u=URL.createObjectURL(file);const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=u;});
const safe=(n:number)=>Math.max(1,Math.round(n*100)/100);

export default function App(){
 const [image,setImage]=useState<HTMLImageElement|null>(null),[imageUrl,setImageUrl]=useState('');
 const [paperName,setPaperName]=useState('A1'),[customW,setCustomW]=useState(841),[customH,setCustomH]=useState(594),[orientation,setOrientation]=useState<'landscape'|'portrait'>('landscape');
 const [calMm,setCalMm]=useState(50),[calPx,setCalPx]=useState(189),[calibrated,setCalibrated]=useState(false),[savedCalibration,setSavedCalibration]=useState(0);
 const [scale,setScale]=useState(1),[overlap,setOverlap]=useState(5),[brightness,setBrightness]=useState(100),[contrast,setContrast]=useState(100),[rotation,setRotation]=useState(0);
 const [tiles,setTiles]=useState<Tile[]>([]),[active,setActive]=useState(0),[tracing,setTracing]=useState(false),[showGrid,setShowGrid]=useState(false),[warning,setWarning]=useState('');
 const canvasRef=useRef<HTMLCanvasElement>(null),fileRef=useRef<HTMLInputElement>(null);
 const paper=useMemo(()=>{const p=papers.find(x=>x.name===paperName)||{name:'Custom',w:customW,h:customH};return orientation==='landscape'?{...p,w:Math.max(p.w,p.h),h:Math.min(p.w,p.h)}:{...p,w:Math.min(p.w,p.h),h:Math.max(p.w,p.h)}},[paperName,customW,customH,orientation]);
 const pxPerMm=calPx/calMm;
 const usableMm={w:Math.max(20,(window.innerWidth-24)/pxPerMm),h:Math.max(20,(window.innerHeight-180)/pxPerMm)};
 const displayTileMm={w:usableMm.w*scale,h:usableMm.h*scale};
 const sourceDims=useMemo(()=>{if(!image)return null;const swap=rotation%180!==0;return {w:swap?image.height:image.width,h:swap?image.width:image.height}},[image,rotation]);
 const generate=()=>{
  if(!image||!calibrated){setWarning('Upload an image and verify your ruler calibration first.');return;}
  const capacityW=Math.max(1,usableMm.w*scale),capacityH=Math.max(1,usableMm.h*scale);
  const cols=Math.ceil(paper.w/capacityW),rows=Math.ceil(paper.h/capacityH);
  const tw=paper.w/cols,th=paper.h/rows;const arr:Tile[]=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const x=c*tw,y=r*th;arr.push({row:r,col:c,x,y,w:tw,h:th,id:`${r+1}${String.fromCharCode(65+c)}`})}
  setTiles(arr);setActive(0);setWarning('');
 };
 useEffect(()=>{if(!image||!canvasRef.current||!sourceDims)return;const c=canvasRef.current,ctx=c.getContext('2d');if(!ctx)return;
  const tile=tiles[active];const dpr=window.devicePixelRatio||1;const targetW=tile?tile.w/scale*pxPerMm:Math.min(720,window.innerWidth-40);const targetH=tile?tile.h/scale*pxPerMm:Math.min(500,window.innerHeight*.55);const cssW=tracing?Math.min(window.innerWidth-16,targetW):Math.min(720,window.innerWidth-40,targetW);const cssH=tracing?Math.min(window.innerHeight-80,targetH):Math.min(500,window.innerHeight*.55,targetH);
  c.width=cssW*dpr;c.height=cssH*dpr;c.style.width=cssW+'px';c.style.height=cssH+'px';ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,cssW,cssH);
  ctx.save();ctx.filter=`brightness(${brightness}%) contrast(${contrast}%)`;
  const sw=sourceDims.w,sh=sourceDims.h;
  // Rotate source into an offscreen canvas, then crop without stretching.
  const off=document.createElement('canvas');off.width=sw;off.height=sh;const ox=off.getContext('2d')!;
  ox.translate(sw/2,sh/2);ox.rotate(rotation*Math.PI/180);ox.drawImage(image,-image.width/2,-image.height/2);
  const targetAspect=tile?tile.w/tile.h:paper.w/paper.h;const imgAspect=sw/sh;
  let cropW=sw,cropH=sh;if(imgAspect>targetAspect)cropW=sh*targetAspect;else cropH=sw/targetAspect;
  const tileX=tile?tile.x/paper.w:0,tileY=tile?tile.y/paper.h:0,tileW=tile?tile.w/paper.w:1,tileH=tile?tile.h/paper.h:1;
  const sx=(sw-cropW)/2+tileX*cropW,sy=(sh-cropH)/2+tileY*cropH;
  const sW=tileW*cropW,sH=tileH*cropH;
  // Preserve the whole image's aspect ratio in the paper mapping; tile viewport is a window onto that mapping.
  const scaleFit=Math.min(cssW/(tile?.w||paper.w),cssH/(tile?.h||paper.h));
  const dw=(tile?.w||paper.w)*scaleFit,dh=(tile?.h||paper.h)*scaleFit;
  ctx.drawImage(off,sx,sy,sW,sH,(cssW-dw)/2,(cssH-dh)/2,dw,dh);ctx.restore();
  if(showGrid){ctx.strokeStyle='rgba(30,100,200,.35)';ctx.lineWidth=1;for(let x=0;x<cssW;x+=24){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,cssH);ctx.stroke()}for(let y=0;y<cssH;y+=24){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(cssW,y);ctx.stroke()}}
  if(tile){ctx.strokeStyle='#1976d2';ctx.lineWidth=2;ctx.strokeRect(1,1,cssW-2,cssH-2);ctx.fillStyle='#1976d2';ctx.font='bold 14px sans-serif';ctx.fillText(tile.id,10,22)}
 },[image,tiles,active,tracing,brightness,contrast,rotation,showGrid,paper,sourceDims,scale,pxPerMm]);
 useEffect(()=>{const onResize=()=>{setWarning('Viewport changed. Verify calibration again before tracing.');setCalibrated(false)};window.addEventListener('resize',onResize);return()=>window.removeEventListener('resize',onResize)},[]);
 const upload=async(e:React.ChangeEvent<HTMLInputElement>)=>{const f=e.target.files?.[0];if(!f)return;if(!/^image\/(jpeg|png|webp)$/.test(f.type)){setWarning('Please choose JPG, PNG or WebP.');return}const im=await readImage(f);setImage(im);setImageUrl(URL.createObjectURL(f));setTiles([]);setWarning('');};
 const calibrate=()=>{if(calPx<=0||calMm<=0)return;setCalibrated(true);setSavedCalibration(Date.now());setWarning('Calibration saved. Check the on-screen square with a ruler before tracing.')};
 const drawImageData=async(tile?:Tile):Promise<string>=>{
  if(!image)throw new Error('No image');const c=document.createElement('canvas');const W=3000,H=Math.round(W*paper.h/paper.w);c.width=W;c.height=H;const ctx=c.getContext('2d')!;
  const sw=sourceDims!.w,sh=sourceDims!.h;const off=document.createElement('canvas');off.width=sw;off.height=sh;const ox=off.getContext('2d')!;ox.translate(sw/2,sh/2);ox.rotate(rotation*Math.PI/180);ox.drawImage(image,-image.width/2,-image.height/2);
  const ar=paper.w/paper.h;let cw=sw,ch=sh;if(sw/sh>ar)cw=sh*ar;else ch=sw/ar;
  const x=tile?tile.x/paper.w*cw:0,y=tile?tile.y/paper.h*ch:0,w=tile?tile.w/paper.w*cw:cw,h=tile?tile.h/paper.h*ch:ch;
  ctx.filter=`brightness(${brightness}%) contrast(${contrast}%)`;ctx.drawImage(off,(sw-cw)/2+x,(sh-ch)/2+y,w,h,0,0,tile?W*tile.w/paper.w:W,tile?H*tile.h/paper.h:H);
  return c.toDataURL('image/png');
 };
 const exportFull=async()=>{if(!image)return;const data=await drawImageData();const doc=new jsPDF({orientation:paper.w>paper.h?'landscape':'portrait',unit:'mm',format:[paper.w,paper.h]});doc.addImage(data,'PNG',0,0,paper.w,paper.h);doc.save(`TraceScale-${paperName}-complete.pdf`)};
 const exportTiles=async()=>{if(!image||!tiles.length)return;const zip=new JSZip();for(const t of tiles){const data=await drawImageData(t);zip.file(`${t.id}.png`,data.split(',')[1],{base64:true})}const blob=await zip.generateAsync({type:'blob'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='TraceScale-tiles.zip';a.click();URL.revokeObjectURL(a.href)};
 const exportTilePdf=async()=>{if(!image||!tiles.length)return;for(const t of tiles){const data=await drawImageData(t);const doc=new jsPDF({orientation:t.w>t.h?'landscape':'portrait',unit:'mm',format:[t.w,t.h]});doc.addImage(data,'PNG',0,0,t.w,t.h);doc.save(`TraceScale-${t.id}.pdf`)}};
 const exportOverview=()=>{if(!tiles.length)return;const doc=new jsPDF({orientation:paper.w>paper.h?'landscape':'portrait',unit:'mm',format:[paper.w,paper.h]});doc.setFontSize(18);doc.text('TraceScale tile overview',12,16);doc.setFontSize(9);tiles.forEach(t=>{const x=12+t.x/paper.w*(paper.w-24),y=28+t.y/paper.h*(paper.h-40),w=t.w/paper.w*(paper.w-24),h=t.h/paper.h*(paper.h-40);doc.rect(x,y,w,h);doc.text(t.id,x+2,y+5)});doc.save('TraceScale-overview.pdf')};
 const startTrace=()=>{if(!calibrated){setWarning('Calibration must be verified first.');return}setTracing(true)};
 const current=tiles[active];
 if(tracing)return <div className="trace"><canvas ref={canvasRef}/><div className="tracebar"><button onClick={()=>setActive(Math.max(0,active-1))} disabled={active===0}><ChevronLeft/></button><b>{current?.id||'Preview'} / {tiles.length}</b><button onClick={()=>setActive(Math.min(tiles.length-1,active+1))} disabled={active===tiles.length-1}><ChevronRight/></button><button onClick={()=>setTracing(false)}>Exit</button></div></div>;
 return <main className="app">
  <header><div className="brand"><div className="logo"><Ruler size={22}/></div><div><h1>TraceScale</h1><p>Accurate screen-to-paper tracing</p></div></div><span className="local">LOCAL PROJECT · NO ACCOUNT</span></header>
  <section className="intro"><h2>Turn screen drawings into accurately scaled paper drawings.</h2><p>Upload, calibrate with a ruler, divide your drawing into tiles, then trace each section.</p></section>
  {warning&&<div className="notice"><AlertTriangle size={18}/>{warning}<button onClick={()=>setWarning('')}>×</button></div>}
  <div className="layout">
   <section className="panel"><div className="step"><span>01</span><div><h3>Upload your drawing</h3><p>JPG, PNG or WebP. The source image is kept proportional.</p></div></div>
    <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload}/>
    <button className="primary wide" onClick={()=>fileRef.current?.click()}><Upload size={18}/> Choose image</button>
    {image&&<><div className="preview"><img src={imageUrl} style={{filter:`brightness(${brightness}%) contrast(${contrast}%)`,transform:`rotate(${rotation}deg)`}}/></div><div className="controls"><label>Brightness <span>{brightness}%</span><input type="range" min="40" max="180" value={brightness} onChange={e=>setBrightness(+e.target.value)}/></label><label>Contrast <span>{contrast}%</span><input type="range" min="40" max="180" value={contrast} onChange={e=>setContrast(+e.target.value)}/></label><button className="secondary" onClick={()=>setRotation((rotation+90)%360)}><RotateCw size={16}/> Rotate 90°</button></div></>}
   </section>
   <section className="panel"><div className="step"><span>02</span><div><h3>Choose paper</h3><p>Select the final sheet size and orientation.</p></div></div>
    <div className="fields"><label>Paper size<select value={paperName} onChange={e=>setPaperName(e.target.value)}>{papers.map(p=><option key={p.name}>{p.name}</option>)}<option>Custom</option></select></label>
    {paperName==='Custom'&&<div className="twocol"><label>Width (mm)<input type="number" value={customW} onChange={e=>setCustomW(+e.target.value)}/></label><label>Height (mm)<input type="number" value={customH} onChange={e=>setCustomH(+e.target.value)}/></label></div>}
    <label>Orientation<select value={orientation} onChange={e=>{setOrientation(e.target.value as any);setCalibrated(false);setWarning('Orientation changed. Recalibrate and verify with a ruler.')}}><option value="landscape">Landscape</option><option value="portrait">Portrait</option></select></label>
    <div className="paperinfo"><b>{paper.name} · {orientation}</b><strong>{paper.w} × {paper.h} mm</strong></div></div>
   </section>
   <section className="panel"><div className="step"><span>03</span><div><h3>Calibrate your screen</h3><p>Use a physical ruler. Never rely on assumed device pixel density.</p></div></div>
    <div className="calibration"><div className="cal-square" style={{width:Math.max(60,Math.min(210,calPx))+'px',height:Math.max(60,Math.min(210,calPx))+'px'}}><span>{calMm} mm</span></div><p>Place a ruler against the square and adjust its displayed width until it measures exactly {calMm} mm.</p></div>
    <div className="twocol"><label>Square size (mm)<select value={calMm} onChange={e=>{setCalMm(+e.target.value);setCalibrated(false)}}><option value="25">25 mm</option><option value="50">50 mm</option><option value="100">100 mm</option></select></label><label>Displayed size (CSS px)<input type="number" min="20" max="500" value={calPx} onChange={e=>{setCalPx(+e.target.value);setCalibrated(false)}}/></label></div>
    <button className="primary wide" onClick={calibrate}><CheckCircle2 size={18}/> Save measured calibration</button>
    <p className="hint">Usable display estimate: {safe(usableMm.w)} × {safe(usableMm.h)} mm. Browser chrome, status/navigation bars, Android display scaling and safe areas can change this. Recheck after rotation or viewport changes.</p>
    {calibrated&&<div className="success"><CheckCircle2 size={16}/> Calibration saved · {new Date(savedCalibration).toLocaleTimeString()}</div>}
   </section>
   <section className="panel"><div className="step"><span>04</span><div><h3>Scale and divide</h3><p>Generate a numbered tile map that preserves the image proportions.</p></div></div>
    <label className="field">Drawing scale<select value={scale} onChange={e=>setScale(+e.target.value)}><option value="0.5">1:2 · Half size</option><option value="1">1:1 · Actual size</option><option value="2">2:1 · Double size</option></select></label>
    <label className="field">Tile overlap ({overlap} mm)<input type="range" min="0" max="20" value={overlap} onChange={e=>setOverlap(+e.target.value)}/></label>
    <div className="paperinfo"><span>Estimated usable tile at 1:1</span><b>{safe(usableMm.w)} × {safe(usableMm.h)} mm</b></div>
    <button className="primary wide" onClick={generate} disabled={!image||!calibrated}><Grid3X3 size={18}/> Generate tiles</button>
    {tiles.length>0&&<><div className="success"><CheckCircle2 size={16}/> {tiles.length} tiles generated</div><div className="tilegrid" style={{gridTemplateColumns:`repeat(${Math.min(6,Math.max(...tiles.map(t=>t.col+1)))},1fr)`}}>{tiles.map((t,i)=><button key={t.id} className={active===i?'selected':''} onClick={()=>setActive(i)}>{t.id}</button>)}</div><p className="hint">Tile {current?.id}: paper position X {mm(current?.x||0)}, Y {mm(current?.y||0)} · size {mm(current?.w||0)} × {mm(current?.h||0)}</p></>}
   </section>
  </div>
  {tiles.length>0&&<section className="panel verify"><div className="step"><span>05</span><div><h3>Verify and trace</h3><p>Confirm the calibration square with a ruler before beginning.</p></div></div>
   <div className="verifyrow"><div className="mini-square" style={{width:Math.max(60,Math.min(160,calPx))+'px',height:Math.max(60,Math.min(160,calPx))+'px'}}></div><div><b>50 mm reference square</b><p>Check its physical size on the tablet. If it is not exact, adjust calibration and regenerate tiles.</p><p className="hint">Current tile display is a preview. Physical size depends on the measured calibration and available viewport.</p></div></div>
   <label className="check"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/> Show grid overlay in tracing mode</label>
   <div className="previewbox"><canvas ref={canvasRef}/><div className="previewmeta">Tile {current?.id} · {current?.w.toFixed(1)} × {current?.h.toFixed(1)} mm · Position {current?.x.toFixed(1)}, {current?.y.toFixed(1)} mm</div></div>
   <div className="actions"><button className="primary" onClick={startTrace}><Maximize size={18}/> Full-screen tracing</button><button className="secondary" onClick={()=>setActive(Math.max(0,active-1))}><ChevronLeft/> Previous</button><button className="secondary" onClick={()=>setActive(Math.min(tiles.length-1,active+1))}>Next <ChevronRight/></button></div>
  </section>}
  {tiles.length>0&&<section className="panel"><div className="step"><span>06</span><div><h3>Export</h3><p>PDF dimensions are defined in millimetres. Print at 100% / Actual size.</p></div></div>
   <div className="exports"><button className="secondary" onClick={exportFull}><FileDown/> Complete {paper.name} PDF</button><button className="secondary" onClick={exportTilePdf}><FileDown/> Individual tile PDFs</button><button className="secondary" onClick={exportTiles}><FileDown/> Tile images ZIP</button><button className="secondary" onClick={exportOverview}><Grid3X3/> Numbered overview PDF</button></div>
   <div className="notice subtle"><AlertTriangle size={18}/> In the print dialog, select “Actual size” or 100%. Disable “Fit”, “Shrink oversized pages” and any printer scaling. Check the printed calibration square with a ruler.</div>
  </section>}
  <footer>TraceScale · Runs locally in your browser · Projects are not uploaded to a server</footer>
 </main>
}

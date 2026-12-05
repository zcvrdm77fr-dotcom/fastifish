import { families, lures, waters, methods, tips, sample, clamp } from './lure-models.js';
import { buildModel, paintModel } from './lure-renderer.js';

const byId=id=>document.getElementById(id);
const view=byId('view'), ctx=view.getContext('2d'), trace=byId('trace'), graph=trace.getContext('2d');
const waterSelect=byId('water'), methodSelect=byId('method'), familySelect=byId('family'), lureSelect=byId('lure');
const fmt=(n,d=1)=>n.toLocaleString('fi-FI',{minimumFractionDigits:d,maximumFractionDigits:d});
const addOption=(box,key,name)=>box.add(new Option(name,key));
for(const [key,w] of Object.entries(waters)) addOption(waterSelect,key,w.name);
for(const [key,label] of Object.entries(methods)) addOption(methodSelect,key,label);
addOption(familySelect,'all','Kaikki tyypit');
for(const [key,label] of Object.entries(families)) addOption(familySelect,key,label);

let lure=lures[0],mesh=buildModel(lure),water=waters.lake,tech='steady',speed=1;
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches,inspect=false;
let t=0,rotor=0,yaw=.23,pitch=.17,last=0,frame=0,dirty=true;
const thumbnails=new Map();
function makeCard(model){
  const button=document.createElement('button');
  button.type='button';button.className='card';button.dataset.id=model.id;
  const canvas=document.createElement('canvas');
  canvas.width=206;canvas.height=90;canvas.setAttribute('aria-hidden','true');
  if(!thumbnails.has(model.id)){
    const c=document.createElement('canvas');c.width=206;c.height=90;
    paintModel(c.getContext('2d'),buildModel(model),{cx:103,cy:40,scale:69,yaw:.24,pitch:.20,roll:.18,rotor:.45});
    thumbnails.set(model.id,c);
  }
  canvas.getContext('2d').drawImage(thumbnails.get(model.id),0,0);
  const title=document.createElement('strong'),meta=document.createElement('small');
  title.textContent=model.name;meta.textContent=families[model.family]+' · '+model.cm+' cm';
  button.append(canvas,title,meta);button.onclick=()=>choose(model);
  return button;
}
function restart(){t=0;rotor=0;last=0;schedule();}
function choose(model){
  lure=model;mesh=buildModel(model);lureSelect.value=model.id;
  byId('familyLabel').textContent=families[model.family];byId('modelName').textContent=model.name;
  byId('dimensions').textContent=model.cm+' cm / '+model.g+' g';byId('motionTip').textContent=tips[model.family];
  const strip=byId('cards');
  for(const card of strip.children){
    const active=card.dataset.id===model.id;
    card.setAttribute('aria-pressed',String(active));
    if(active)strip.scrollLeft+=card.getBoundingClientRect().left-strip.getBoundingClientRect().left-strip.clientWidth/2+card.offsetWidth/2;
  }
  restart();
}
function filter(){
  const visible=lures.filter(m=>familySelect.value==='all'||m.family===familySelect.value);
  lureSelect.replaceChildren();
  for(const model of visible)addOption(lureSelect,model.id,model.name);
  byId('cards').replaceChildren(...visible.map(makeCard));
  choose(visible.includes(lure)?lure:visible[0]);
}
familySelect.onchange=filter;lureSelect.onchange=()=>choose(lures.find(m=>m.id===lureSelect.value));
waterSelect.onchange=()=>{water=waters[waterSelect.value];restart();};
methodSelect.onchange=()=>{tech=methodSelect.value;restart();};
byId('speed').oninput=e=>{speed=Number(e.target.value);byId('speedOut').textContent=fmt(speed)+'×';restart();};
function updateButtons(){
  byId('play').textContent=running?'Pysäytä uitto':'Käynnistä uitto';
  byId('mode').textContent=inspect?'Takaisin uintiin':'Tutki mallia';
  byId('mode').setAttribute('aria-pressed',String(inspect));
}
byId('play').onclick=()=>{if(inspect){inspect=false;running=true;}else running=!running;last=0;updateButtons();schedule();};
byId('mode').onclick=()=>{inspect=!inspect;last=0;updateButtons();schedule();};
byId('reset').onclick=()=>{yaw=.23;pitch=.17;schedule();};
let drag=null;
view.onpointerdown=e=>{if(drag||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);};
view.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;yaw+=(e.clientX-drag.x)*.012;pitch=clamp(pitch+(e.clientY-drag.y)*.009,-1.45,1.45);drag.x=e.clientX;drag.y=e.clientY;schedule();};
view.onlostpointercapture=()=>{drag=null;};
view.onkeydown=e=>{
  const delta={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.13],ArrowDown:[0,-.13]}[e.key];
  if(delta){e.preventDefault();yaw+=delta[0];pitch=clamp(pitch+delta[1],-1.45,1.45);schedule();}
};
function fit(canvas,context){
  const {width:w,height:h}=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
  }
  context.setTransform(dpr,0,0,dpr,0,0);return [w,h];
}
function backdrop(w,h,m){
  const g=ctx.createLinearGradient(0,0,w*.35,h);g.addColorStop(0,inspect?'#344346':water.top);
  g.addColorStop(1,inspect?'#111d20':water.bottom);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.save();
  if(inspect){
    ctx.strokeStyle='#d2e7d31a';ctx.lineWidth=1;
    for(let i=0;i<w;i+=28){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.stroke();}
    for(let i=0;i<h;i+=28){ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke();}
  }else{
    // A following camera holds the lure in view. Surface and bed slide past
    // in the fixed scene as depth changes, while particles show relative flow.
    const surface=h*(.52-m.depth*.73),bed=h*(.52+(water.limit-m.depth)*.73);
    ctx.fillStyle='#cef7e4';
    for(let i=0;i<5;i++){
      const x=w*((i+.3)/5)+Math.sin(t*.25+i)*9;
      ctx.globalAlpha=.026;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+w*.07,0);
      ctx.lineTo(x-w*.16,h);ctx.lineTo(x-w*.33,h);ctx.fill();
    }
    if(surface>0){
      ctx.globalAlpha=.24;ctx.fillStyle='#c9ebe1';ctx.beginPath();ctx.moveTo(0,0);
      for(let x=0;x<=w+7;x+=7)ctx.lineTo(x,surface+Math.sin(x*.027+t*2)*water.chop*9);
      ctx.lineTo(w,0);ctx.fill();
    }
    if(bed<h){ctx.globalAlpha=.68;ctx.fillStyle='#27332b';ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=w+6;x+=6)ctx.lineTo(x,bed+5*Math.sin(x*.032+t*.9));
      ctx.lineTo(w,h);ctx.fill();}
    ctx.fillStyle=water.motes;
    for(let i=0;i<58;i++){
      const x=((i*.618*w+(t*(11+water.current*44+speed*8))*(.6+(i%7)*.09))%w+w)%w;
      const y=((i*.383*h+Math.sin(t*.7+i)*3)%h+h)%h;
      ctx.globalAlpha=.15+(i%5)*.045;ctx.beginPath();ctx.arc(x,y,.6+i%3*.45,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}
function chart(m){
  const [w,h]=fit(trace,graph),left=38,right=w-12,top=12,bottom=h-21;
  graph.clearRect(0,0,w,h);graph.font='11px monospace';graph.strokeStyle='#405053';graph.fillStyle='#bed0c5';
  for(let i=0;i<=2;i++){const y=top+(bottom-top)*i/2;graph.fillText(fmt(water.limit*i/2,water.limit%2===1&&i===1?1:0)+' m',0,y+4);
    graph.beginPath();graph.moveTo(left,y);graph.lineTo(right,y);graph.stroke();}
  graph.fillText('−8 s',left,h-2);graph.fillText('nyt',right-19,h-2);
  graph.beginPath();graph.strokeStyle='#d8f46c';graph.lineWidth=2;
  for(let i=0;i<=80;i++){const time=t-8+i*.1;if(time<-.00001)continue;
    const d=sample(lure,water,tech,speed,Math.max(0,time)).depth;
    graph.lineTo(left+(right-left)*i/80,top+(bottom-top)*d/water.limit);}
  graph.stroke();graph.lineWidth=1;graph.fillStyle='#d8f46c';graph.beginPath();
  graph.arc(right,top+(bottom-top)*m.depth/water.limit,3.8,0,Math.PI*2);graph.fill();
  byId('depth').textContent=fmt(m.depth,2);byId('waterInfo').textContent=water.name+' · pohja '+fmt(water.limit,0)+' m';
}
function draw(){
  const [w,h]=fit(view,ctx),m=sample(lure,water,tech,speed,t);
  backdrop(w,h,m);
  const zoom=Math.min(w*.33,h*.62)*(inspect?1.06:1);
  const cx=w*.5+(inspect?0:m.surge*zoom*.46),cy=h*.53+(inspect?0:(m.lateral*.22+Math.sin(t*2)*water.chop*.018)*zoom);
  paintModel(ctx,mesh,{cx,cy,scale:zoom,yaw:yaw+(inspect?0:m.yaw),pitch,roll:inspect?.13:m.roll,
    tail:inspect?0:m.tail,rotor,tilt:inspect?0:m.pitch});
  chart(m);
}
function tick(now){
  frame=0;if(document.hidden)return;
  const active=running&&!inspect;
  if(dirty||!last||now-last>=38){
    if(last&&active){
      const dt=Math.min(.09,(now-last)/1000);t+=dt;
      rotor+=dt*13*sample(lure,water,tech,speed,t).flow;
    }
    last=now;draw();dirty=false;
  }
  if(active)frame=requestAnimationFrame(tick);
}
function schedule(){dirty=true;if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);}
new ResizeObserver(schedule).observe(view);
new ResizeObserver(schedule).observe(trace);
document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)schedule();});
updateButtons();filter();

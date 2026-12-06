import SunCalc from 'suncalc';

export const speciesNames = { hauki: 'Hauki', kuha: 'Kuha', ahven: 'Ahven', taimen: 'Taimen' } as const;
export type Species = keyof typeof speciesNames;
export type Clarity = 'clear' | 'stained' | 'murky';
export type Water = 'lake' | 'sea';
export interface Point { lat: number; lon: number }
export interface Weather {
  at: string; pressure: number | null; pressure3h: number | null;
  wind: number | null; direction: number | null; cloud: number | null;
  waterTemp: number | null; waterSource: 'marine' | 'measured' | null;
}
export interface Context extends Point {
  at: Date; species: Species; weather: Weather | null; clarity: Clarity;
  /** Bearing from the angler towards open water. Null for an unknown shore. */
  shore: number | null;
}
export interface Factor { name: string; weight: number; fit: number | null }
type Weights = readonly [number,number,number,number,number];
interface Profile { temperature: number; cloud: number; wind: number; weights: Weights; lures: readonly string[] }
const profiles: Record<Species, Profile> = {
  hauki: {temperature:14,cloud:73,wind:4.5,weights:[24,21,30,19,6],lures:['Shad','Spinnerbait','Lusikka','Hidas jerkki']},
  kuha: {temperature:19,cloud:80,wind:3,weights:[23,14,30,24,9],lures:['Kapea jigi','Syvännevaappu','Värinäpelti','Leijuva jigi']},
  ahven: {temperature:17,cloud:43,wind:3.5,weights:[24,18,31,21,6],lures:['Pikkujigi','Lippa','Blade','Ned-jigi']},
  taimen: {temperature:10,cloud:58,wind:4,weights:[22,24,34,15,5],lures:['Minnow-vaappu','Heittoperho','Meritaimenlusikka','Hitaasti uppoava vaappu']}
};
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const bell=(distance:number,scale:number)=>Math.exp(-0.5*(distance/scale)**2);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
export function evaluate(c:Context) {
  const p=profiles[c.species], w=c.weather;
  const sun=SunCalc.getPosition(c.at,c.lat,c.lon).altitude*180/Math.PI;
  const moon=SunCalc.getMoonIllumination(c.at);
  const lowLight=sun<8||(w?.cloud??0)>68;
  const delta=finite(w?.pressure)&&finite(w?.pressure3h)?w.pressure-w.pressure3h:null;
  const direction=finite(w?.direction)&&finite(c.shore)?(1+Math.cos((w.direction-c.shore)*Math.PI/180))/2:null;
  const windFit=finite(w?.wind)?bell(w.wind-p.wind,4)*(direction===null?1:0.80+0.20*direction):null;
  const fits=[delta===null?null:bell(delta+.6,3),windFit,
    finite(w?.waterTemp)?bell(w.waterTemp-p.temperature,6.5):null,
    finite(w?.cloud)?bell(w.cloud-p.cloud,42):null,(1+Math.cos(4*Math.PI*moon.phase))/2];
  const names=['Paineen muutos · 3 h','Tuuli ja rantakulma','Veden lämpötila','Pilvisyys','Kuun vaihe'];
  const factors:Factor[]=fits.map((fit,i)=>({name:names[i],weight:p.weights[i],fit}));
  const coverage=factors.reduce((sum,f)=>sum+(f.fit===null?0:f.weight),0);
  const score=coverage>=45?Math.round(100*factors.reduce((sum,f)=>sum+(f.fit??0)*f.weight,0)/coverage):null;
  const stimulus=c.clarity==='murky'&&(lowLight||(w?.pressure??1013)<1005);
  const colors=stimulus?['UV-chartreuse','Oranssi–musta','Pinkki']:
    c.clarity==='clear'&&!lowLight?['Muikku','Hopea','Luonnonvihreä']:
    lowLight?['Tumma siluetti','Kupari','Helmiäinen']:['Ahvenraita','Kulta','Oliivi'];
  const ranks=[.65,(c.clarity==='murky'?.9:.30),(w?.wind??0)>5?.88:.51,score===null?.38:clamp(1-score/100)*1.6];
  const tips=['Tasainen veto ja lyhyt pysäytys','Anna värinän erottua vedessä','Hallitse uintisyvyys napakoilla nostoilla','Pidennä taukoa ja hidasta uittoa'];
  const lures=p.lures.map((name,i)=>({name,priority:ranks[i],tip:tips[i]})).sort((a,b)=>b.priority-a.priority)
    .slice(0,3).map((l,i)=>({...l,color:colors[i]}));
  return {score,coverage,factors,delta,moon:Math.round(moon.fraction*100),phase:moon.phase,lowLight,lures};
}

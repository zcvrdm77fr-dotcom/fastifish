// Generic designs with illustrative dimensions. Each row sets length (cm),
// mass (g), body height/length, thickness/length and nominal swimming depth (m).
export const families = {
  plug: 'Vaaput', jerk: 'Jerkit', shad: 'Lapiopyrstöt', grub: 'Toukkajigit',
  spoon: 'Lusikat', spinner: 'Lipat', popper: 'Popperit', blade: 'Värinäpellit'
};
const designs = {
  plug: [['Salakka',9,11,.17,.13,1.3],['Syvänne',8,18,.29,.2,3.8],['Muikku',12,16,.14,.12,1.8],['Pullea',5,9,.34,.23,.8]],
  jerk: [['Sivuliuku',12,45,.24,.13,.8],['Pitkä veto',16,68,.16,.12,1.2],['Leveäkylki',10,37,.32,.14,1.5],['Välähdys',8,19,.2,.11,.5]],
  shad: [['Harjapyrstö',10,14,.2,.12,1.8],['Kuore',7,8,.14,.09,1.1],['Syväpyrstö',15,38,.22,.14,3.4],['Pikkuahven',8,12,.26,.13,1.5]],
  grub: [['Kierre',6,7,.16,.14,1.2],['Leveä sirppi',9,15,.22,.16,2.1],['Häive',5,4,.13,.11,.7],['Iso toukka',12,26,.21,.18,2.9]],
  spoon: [['Kupari',8,18,.29,.07,1.6],['Solakka',10,21,.18,.05,1.3],['Leveä lehti',7,23,.39,.09,2.2],['Pikkulusikka',4,7,.31,.06,.8]],
  spinner: [['Hopealehti',6,7,.23,.13,1],['Pajunlehti',9,16,.16,.11,1.7],['Pyörre',7,13,.34,.17,1.4],['Pikkuvälke',4,4,.25,.12,.6]],
  popper: [['Pintaisku',7,11,.25,.2,.05],['Kupinsuu',9,17,.32,.23,.06],['Salakkapop',6,6,.17,.14,.04],['Iso pärske',12,32,.29,.21,.08]],
  blade: [['Värinä',6,13,.3,.04,2],['Syväpelti',8,27,.34,.06,3.4],['Hopeanuoli',7,16,.21,.04,2.3],['Minipelti',4,6,.27,.05,1.1]]
};
const finishes = [
  ['#487733','#c0d34f','#ed812e'],['#38617b','#b6dce4','#efe5b2'],
  ['#89593f','#e9ab64','#ece1b1'],['#2b5c5b','#9cdbbc','#e4ede3']
];
export const lures = Object.entries(designs).flatMap(([family, rows], group) =>
  rows.map(([name,cm,g,height,width,depth], i) => ({
    id: family+'-'+i, family, name, cm, g, height, width, depth, variant:i,
    colors: finishes[(i+group)%finishes.length]
  }))
);
export const waters = {
  lake:{name:'Kirkas järvi', limit:8, current:.04, chop:.12, top:'#397879', bottom:'#0a292d', motes:'#a3ddbc'},
  river:{name:'Virtajoki', limit:3, current:.72, chop:.31, top:'#49766a', bottom:'#153b35', motes:'#cfedc2'},
  bay:{name:'Samea lahti', limit:2, current:.12, chop:.16, top:'#787740', bottom:'#323c25', motes:'#e0d098'},
  sea:{name:'Tuulinen rannikko', limit:6, current:.32, chop:.85, top:'#406a82', bottom:'#172d46', motes:'#c8e3fc'}
};
export const methods = {
  steady:'Tasainen kelaus', stops:'Kelaus ja tauko', twitch:'Vapanykäisyt',
  jig:'Pohjapomputus', sweep:'Pitkät vedot'
};
export const tips = {
  plug:'Turpalevy ohjaa vaappua alas vedossa. Vertaa pienen ja suuren levyn vaikutusta samalla kelausnopeudella.',
  jerk:'Tarkkaile sivuliukua vapanykäisyjen välissä. Ylhäältä katsottuna suunnanvaihdot erottuvat parhaiten.',
  shad:'Kapea pyrstönvarsi joustaa ja lapio siirtää vettä sivulta toiselle. Tauolla painotettu pää vie jigiä alas.',
  grub:'Sirppipyrstö elää muuta runkoa enemmän. Kokeile hidasta vetoa ja vaihda sitten pohjapomputukseen.',
  spoon:'Kaareva metallilevy keinuu ja välähtää kääntyessään. Tauolla lusikka vajoaa ja heijastus vaihtaa kylkeä.',
  spinner:'Lippa pyörii akselin ympäri, kun vesi virtaa sen ohi. Vertaa pyörintää järvessä ja virtajoessa tauon aikana.',
  popper:'Kuppimainen suu työntää pintavettä nykäisyssä. Seuraa, miten viehe jää kellumaan vetojen välissä.',
  blade:'Ohut, painotettu metallirunko värisee tiheästi vedossa. Tauolla pelti laskeutuu ja seuraava veto nostaa sen jälleen.'
};
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const tau=2*Math.PI;
const rates={plug:3.1,jerk:1.2,shad:3.4,grub:4,spoon:1.9,spinner:5.2,popper:1.3,blade:6.4};
// A repeatable demonstration, not a hydrodynamic forecast. World units for depth are metres.
export function sample(lure,water,tech,speed,t) {
  const phase = ((t % 4)+4)%4, wave=tau*t/2.5;
  let drive=1, lift=0, drop=0, sweep=0;
  if(tech==='stops'){drive=clamp((2.5-phase)*4,0,1);drop=clamp(phase-2.25,0,1.4);lift=.12*drive;}
  if(tech==='twitch'){const beat=t%1.35;drive=.38+1.3*Math.exp(-beat*4);sweep=Math.sin(tau*t/2.7)*Math.exp(-beat*1.6);lift=.32*Math.exp(-beat*2.7);}
  if(tech==='jig'){const hop=(1-Math.cos(wave))/2;lift=hop*(.7+speed*.4);drive=.3+Math.max(0,Math.sin(wave));}
  if(tech==='sweep'){drive=.75+.63*Math.sin(wave);sweep=.7*Math.cos(wave);lift=.4*(1+Math.sin(wave));}
  const floating=['plug','popper'].includes(lure.family);
  const flow=speed*drive+water.current;
  const frequency=rates[lure.family]*(.48+speed*.44+water.current*.35)*(1+.045*lure.variant);
  const oscillation=Math.sin(tau*t*frequency), energy=clamp(flow*.76,.03,1.5);
  let depth=lure.depth*(floating?.58+.34*flow:1.25-.18*flow)+water.current*.22+
    (floating?-drop*.56:drop*.72)-lift+Math.sin(t*2.7)*water.chop*.12;
  if(tech==='jig'&&!floating) depth=water.limit-.10-lift;
  if(lure.family==='popper') depth=.045+.025*drive+.018*Math.sin(t*3);
  depth=clamp(depth,.03,water.limit-.05);
  const yaw=oscillation*energy*(lure.family==='jerk'?.32:.10)+sweep*(lure.family==='jerk'?.85:.30);
  const roll=oscillation*energy*({spoon:.92,blade:.29,plug:.31}[lure.family]??.11);
  const pitch=lure.family==='popper'?.10*drive:clamp(.17*(1-drive)-.20*lift,-.5,.4);
  return {depth,yaw,roll,pitch,tail:oscillation*energy,drive,flow,
    lateral:Math.sin(t*4.1)*water.current*.12+sweep*.40+yaw*.22,
    surge:Math.sin(wave)*.13+(drive-1)*.14};
}

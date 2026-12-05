'use client';
import {useEffect,useRef,useState,useMemo} from 'react';
import dynamic from 'next/dynamic';
import {Fish,LocateFixed,Radio,Waves,BookmarkPlus,CloudSun,RefreshCw,MapPinned,CloudOff} from 'lucide-react';
import {evaluate,speciesNames,type Clarity,type Species,type Weather,type Water,type Point} from '../lib/fishingEngine';
import {cloud,gps,measured,cachedWeather,fetchWeather,type Catch} from '../lib/cloud';
import {saveLocal,localRows,synchronize,claimGuest,enrichGuest} from '../lib/diary';
import LiveFeed from './LiveFeed';
const HeatMap=dynamic(()=>import('./HeatMap'),{ssr:false,loading:()=> <p>Kartta latautuu…</p>});
const preset:Point={lat:61.50,lon:23.75};
const fmt=(n:number|null,digits=0)=>n===null?'—':n.toLocaleString('fi-FI',{maximumFractionDigits:digits});
const time=(at:string)=>new Date(at).toLocaleTimeString('fi-FI',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Helsinki'});
const message=(err:unknown)=>err instanceof Error?err.message:'Toiminto epäonnistui.';
function tempValue(s:string){
  const n=Number(s.replace(',','.'));return s.trim()&&Number.isFinite(n)&&n>=-2&&n<=35?n:null;
}
export default function RadarDashboard(){
  const [place,setPlace]=useState(preset),[locationName,setLocationName]=useState('Tampere · oletusalue');
  const [species,setSpecies]=useState<Species>('hauki'),[clarity,setClarity]=useState<Clarity>('clear');
  const [water,setWater]=useState<Water>('lake'),[shore,setShore]=useState(''),[temperature,setTemperature]=useState('');
  const [weather,setWeather]=useState<Weather|null>(null),[stamp,setStamp]=useState(0),[revision,setRevision]=useState(0);
  const [weatherMsg,setWeatherMsg]=useState('Haetaan säätä…'),[picked,setPicked]=useState(''),[weight,setWeight]=useState('');
  const [share,setShare]=useState(false),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState('');
  const [owner,setOwner]=useState('device'),[email,setEmail]=useState(''),[rows,setRows]=useState<Catch[]>([]),[map,setMap]=useState(false);
  const [online,setOnline]=useState(true),[guestCount,setGuestCount]=useState(0),[authReady,setAuthReady]=useState(false);
  const currentOwner=useRef(owner),captureLock=useRef(false);
  useEffect(()=>{
    function status(){setOnline(navigator.onLine);}status();
    window.addEventListener('online',status);window.addEventListener('offline',status);
    if('serviceWorker' in navigator&&process.env.NODE_ENV==='production')void navigator.serviceWorker.register('/tutka/sw.js',{scope:'/tutka/'}).catch(()=>{});
    let alive=true;
    const sub=cloud?.auth.onAuthStateChange((_event,session)=>{
      if(!alive)return;
      const id=session?.user.id??'device';
      if(currentOwner.current!==id){currentOwner.current=id;setRows([]);setShare(false);setMap(false);setFeedback('');}
      setOwner(id);setAuthReady(true);
    });
    if(!cloud)setAuthReady(true);
    return ()=>{alive=false;sub?.data.subscription.unsubscribe();window.removeEventListener('online',status);window.removeEventListener('offline',status);};
  },[]);
  useEffect(()=>{
    let alive=true;
    async function refresh(){
      setStamp(Date.now());
      const cached=cachedWeather(place,water,new Date());
      setWeather(cached);setWeatherMsg(cached?'Välimuistin tuntiennuste':'Haetaan säätä…');
      try{
        const result=await fetchWeather(place,water,new Date(),true);
        if(alive){setWeather(result);setWeatherMsg(result?(navigator.onLine?'Open-Meteo · tuntiennuste':'Offline · tallennettu tuntiennuste'):'Tämän tunnin sää puuttuu.');}
      }catch{if(alive)setWeatherMsg('Sääyhteys ei vastaa.');}
    }
    void refresh();const timer=setInterval(()=>void refresh(),900000);
    return ()=>{alive=false;clearInterval(timer);};
  },[place,water,online,revision]);
  useEffect(()=>{
    if(!authReady)return;
    let alive=true;
    async function reload(){
      const local=await localRows(owner);if(alive)setRows(local);
      if(owner!=='device'){const guests=await localRows('device');if(alive)setGuestCount(guests.length);}
    }
    async function sync(){try{await reload();await synchronize(owner);if(alive)await reload();}catch(e){if(alive)setFeedback(message(e));}}
    void sync();const id=setInterval(()=>{if(!document.hidden&&navigator.onLine)void sync();},60000);
    return ()=>{alive=false;clearInterval(id);};
  },[owner,online,revision,authReady]);
  const model=useMemo(()=>stamp?evaluate({species,at:new Date(stamp),...place,clarity,shore:shore===''?null:Number(shore),
    weather:measured(weather,tempValue(temperature),new Date(stamp))}):null,[species,stamp,place,clarity,shore,weather,temperature]);
  const suggestions=model?.lures??[];
  const selected=suggestions.find(l=>l.name===picked)??suggestions[0];
  async function locate(){
    try{const p=await gps();setPlace(p);setLocationName('Oma GPS-sijainti');setWeather(null);setFeedback('Sijainti päivitetty.');}
    catch(e){setFeedback(message(e));}
  }
  async function capture(){
    if(!authReady||captureLock.current||!selected)return;
    const kg=Number(weight.replace(',','.')),temp=tempValue(temperature);
    if(weight.trim()&&(!Number.isFinite(kg)||kg<.001||kg>100)){setFeedback('Anna paino välillä 0,001–100 kg tai jätä se tyhjäksi.');return;}
    if(temperature.trim()&&temp===null){setFeedback('Anna veden lämpötila välillä −2…35 °C tai jätä kenttä tyhjäksi.');return;}
    captureLock.current=true;setBusy(true);
    try{
      const p=await gps();if(currentOwner.current!==owner)throw Error('Käyttäjä vaihtui. Kirjaa saalis uudelleen.');
      const at=new Date(),record:Catch={id:crypto.randomUUID(),owner,at:at.toISOString(),...p,species,
        weight:weight.trim()?Math.round(kg*1000):null,lure:selected.name+' · '+selected.color,water,
        weather:measured(cachedWeather(p,water,at),temp,at),share:owner!=='device'&&share,synced:false};
      await saveLocal(record);
      if(currentOwner.current===owner){setRows(await localRows(owner));setWeight('');setPlace(p);setLocationName('Oma GPS-sijainti');
        setFeedback('Saalis tallennettu laitteelle.');setRevision(n=>n+1);}
      if(owner==='device'&&navigator.onLine&&record.weather?.pressure==null){
        const captured=await fetchWeather(p,water,at);
        if(captured&&currentOwner.current===owner){await enrichGuest({...record,weather:measured(captured,temp,at)});setRevision(n=>n+1);}
      }
    }catch(e){setFeedback(message(e));}finally{captureLock.current=false;setBusy(false);}
  }
  const pending=rows.filter(r=>!r.synced).length;
  return <main className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
    <header className="flex items-center justify-between border-b border-slate-700 py-3"><a className="brand" href="/">Fast<i>Fishing</i></a><span className="chip">{online?<Radio size={16}/>:<CloudOff size={16}/>} {online?'Verkossa':'Offline'}</span></header>
    <div className="mb-6 mt-10"><p className="eyebrow">Kalapäiväkirja 2.0</p><h1>AI-Syöntitutka</h1><p className="hint">Valitse kohdekala. Vertaa olosuhteita ja kirjaa ottiviehe heti tärpin jälkeen.</p></div>
    <div className="bar"><span><MapPinned size={18}/> {locationName}</span><button onClick={locate}><LocateFixed size={19}/> Paikanna</button><button aria-label="Päivitä sää" onClick={()=>setRevision(n=>n+1)}><RefreshCw size={18}/></button></div>
    <div className="species" role="group" aria-label="Kohdekala">{(Object.keys(speciesNames) as Species[]).map(s=><button aria-pressed={s===species} key={s} onClick={()=>setSpecies(s)}>{speciesNames[s]}</button>)}</div>
    <div className="grid gap-4 lg:grid-cols-2"><section className="card"><p className="eyebrow"><CloudSun size={18}/> Olosuhteet</p><h2>{speciesNames[species]} · syönti-indeksi</h2>
      <div className="meter" role="meter" aria-label="Syönti-indeksi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={model?.score??undefined} aria-valuetext={model?.score==null?'Sääaineisto ei riitä':model.score+' prosenttia'}><b>{model?.score??'—'}</b><span>%</span></div>
      <div className="track"><div style={{width:(model?.score??0)+'%'}}/></div>
      <p className="hint">{weatherMsg}{weather&&' · '+time(weather.at)}. Mallin peitto {model?.coverage??0} %.</p>
      <dl className="metrics"><div><dt>Paine / 3 h</dt><dd>{fmt(weather?.pressure??null)} hPa / {fmt(model?.delta??null,1)}</dd></div><div><dt>Tuuli</dt><dd>{fmt(weather?.wind??null,1)} m/s · {fmt(weather?.direction??null)}°</dd></div><div><dt>Vesi</dt><dd>{fmt(tempValue(temperature)??weather?.waterTemp??null,1)} °C</dd></div><div><dt>Pilvisyys / kuun valo</dt><dd>{fmt(weather?.cloud??null)} % / {fmt(model?.moon??null)} %</dd></div></dl>
      <details><summary>Mistä prosentti syntyy?</summary><p>Mallin prosentti kuvaa olosuhteiden soveltuvuutta. Saalistodennäköisyyden mittaamiseen tarvittaisiin myös saaliittomat reissut. Puuttuvan tekijän paino jaetaan tunnetuille tekijöille.</p>
        <ul>{model?.factors.map(f=><li key={f.name}>{f.name} · paino {f.weight} % · sopivuus {f.fit===null?'ei tietoa':Math.round(f.fit*100)+' %'}</li>)}</ul></details>
    </section><section className="card"><p className="eyebrow"><Waves size={18}/> Viehesuositukset</p><h2>Kolme ottiviehettä</h2>
      <label>Veden kirkkaus<select value={clarity} onChange={e=>setClarity(e.target.value as Clarity)}><option value="clear">Kirkas</option><option value="stained">Humuksinen</option><option value="murky">Samea</option></select></label>
      <div className="grid gap-2">{suggestions.map((l,i)=><button key={l.name} className="lure" aria-pressed={selected?.name===l.name} onClick={()=>setPicked(l.name)}><strong>{i+1}. {l.name} · {l.color}</strong><small>{l.tip}</small></button>)}</div>
      <details><summary>Vesistö ja oma mittaus</summary><label>Vesistö<select value={water} onChange={e=>{setWater(e.target.value as Water);setWeather(null);}}><option value="lake">Sisävesi</option><option value="sea">Merivesi</option></select></label>
        <label>Mitattu veden lämpötila (°C)<input value={temperature} inputMode="decimal" onChange={e=>setTemperature(e.target.value)}/></label>
        <label>Rannalta avovedelle<select value={shore} onChange={e=>setShore(e.target.value)}><option value="">Ei tiedossa / vene</option>{['Pohjoinen','Koillinen','Itä','Kaakko','Etelä','Lounas','Länsi','Luode'].map((l,i)=><option key={l} value={i*45}>{l}</option>)}</select></label>
        <p>Sisävesillä voit syöttää oman mittauksen. Merellä käytetään saatavilla olevaa pintavesimallia.</p></details>
    </section></div>
    <section className="card mt-4"><p className="eyebrow"><Fish size={18}/> Oma kalapäiväkirja</p><h2>Kirjaa saalis</h2>
      <div className="grid items-end gap-3 sm:grid-cols-2"><label>Paino kiloina (valinnainen)<input inputMode="decimal" value={weight} onChange={e=>setWeight(e.target.value)}/></label>
      <label className="check"><input type="checkbox" checked={share} disabled={owner==='device'} onChange={e=>setShare(e.target.checked)}/> Jaa karkea alue anonyymisti</label></div>
      <button className="cta" disabled={busy||!authReady||!selected} onClick={capture}><BookmarkPlus/>{busy?'Haetaan GPS-paikkaa…':'Kirjaa '+speciesNames[species].toLowerCase()+' GPS:llä'}</button>
      <p className="hint">{owner==='device'?'Laitteen yksityinen päiväkirja':'Oma pilvipäiväkirja'} · {rows.length} saalista · {pending} vain laitteella.</p>
      <p role="status">{feedback}</p>
      <details><summary>Pilvisynkronointi ja kirjautuminen</summary>{owner==='device'?<form onSubmit={async e=>{e.preventDefault();if(!cloud){setFeedback('Supabase-yhteyttä ei ole määritetty.');return;}
        const {error}=await cloud.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:location.origin+'/tutka/'}});setFeedback(error?'Kirjautumislinkin lähetys epäonnistui.':'Avaa sähköpostiisi lähetetty kirjautumislinkki.');}}>
        <label>Sähköposti<input type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><button>Lähetä kirjautumislinkki</button></form>:
        <><button onClick={()=>void cloud?.auth.signOut({scope:'local'}).then(({error})=>setFeedback(error?'Uloskirjautuminen epäonnistui.':'Kirjauduit ulos.'))}>Kirjaudu ulos</button>
        {guestCount>0&&<button onClick={async()=>{try{await claimGuest(owner);setRevision(n=>n+1);}catch(e){setFeedback(message(e));}}}>Siirrä {guestCount} laitteen saalista omalle tilille</button>}</>}
        <p>Tarkka paikka jää omaan päiväkirjaasi. Laitteella aiemmin kirjatut saaliit siirtyvät tilille vain omalla valinnallasi.</p></details>
      <ul className="records">{rows.slice(0,20).map(r=><li key={r.id}><strong>{speciesNames[r.species]}{r.weight!==null&&' · '+fmt(r.weight/1000,3)+' kg'}</strong>
        <span>{new Date(r.at).toLocaleString('fi-FI')} · {r.lure} · {fmt(r.weather?.pressure??null)} hPa · {r.synced?'synkronoitu':'laitteella'}</span></li>)}</ul>
    </section><div className="mt-4 grid gap-4 lg:grid-cols-2"><section className="card"><h2>Omat ottipaikat</h2><p className="hint">Lämpökartta näyttää omien kirjaustesi tihentymät. Kartan avaaminen hakee taustakartan OpenStreetMapilta.</p>
      <button aria-expanded={map} onClick={()=>setMap(!map)}><MapPinned/>{map?'Sulje kartta':'Avaa lämpökartta'}</button>{map&&<HeatMap rows={rows}/>}</section>
      <section className="card"><p className="eyebrow"><Radio size={18}/> Live-syönti</p><h2>Lähialueen saaliit</h2><LiveFeed owner={owner} place={place}/></section></div>
    <footer>Säätiedot <a href="https://open-meteo.com/">Open-Meteo</a> · Kuun vaihe SunCalc</footer></main>;
}

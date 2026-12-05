'use client';
import {useEffect,useState} from 'react';
import {cloud,type Live} from '../lib/cloud';
import {speciesNames,type Point} from '../lib/fishingEngine';

export default function LiveFeed({owner,place}:{owner:string;place:Point}){
  const [rows,setRows]=useState<Live[]>([]),[state,setState]=useState(''),[now,setNow]=useState(Date.now);
  useEffect(()=>{
    const api=cloud;setRows([]);if(!api||owner==='device'){setState('Kirjaudu nähdäksesi alueen jaetut saaliit.');return;}
    let gone=false,serial=0,timer:ReturnType<typeof setTimeout>;
    async function read(){
      const n=++serial;
      const {data,error}=await api!.rpc('radar_nearby',{lat:+place.lat.toFixed(2),lon:+place.lon.toFixed(2)});
      if(gone||serial!==n)return;
      if(error){setState('Yhteys katkesi. Yritetään uudelleen.');return;}
      setRows((data??[]) as Live[]);setNow(Date.now());setState('');
    }
    function refresh(){clearTimeout(timer);timer=setTimeout(()=>void read(),250);}
    const channel=api.channel('fastfishin:radar',{config:{private:true}})
      .on('broadcast',{event:'changed'},refresh);
    void api.realtime.setAuth().then(()=>{
      if(!gone)channel.subscribe(status=>{if(status==='SUBSCRIBED')refresh();});
    }).catch(()=>{if(!gone)void read();});
    void read();
    const clock=setInterval(()=>{if(!document.hidden)void read();},60000);
    window.addEventListener('online',refresh);
    return ()=>{gone=true;clearTimeout(timer);clearInterval(clock);window.removeEventListener('online',refresh);void api.removeChannel(channel);};
  },[owner,place.lat,place.lon]);
  return <div><p className="hint">Viimeiset 24 tuntia. Julkisen 5 km ruudun keskipiste on enintään 10 km valitusta paikasta. Ajat pyöristetään viiteen minuuttiin.</p>
    {state&&<p role="status">{state}</p>}{!state&&!rows.length&&<p>Alueella ei ole vielä jaettuja saaliita.</p>}
    <ul className="records">{rows.map(e=><li key={e.event_id}><strong>{speciesNames[e.species]} {e.weight_g!==null&&'· '+(e.weight_g/1000).toLocaleString('fi-FI')+' kg'}</strong>
    <span>noin {Math.max(0,Math.floor((now-Date.parse(e.time_bucket))/60000))} min sitten</span></li>)}</ul></div>;
}

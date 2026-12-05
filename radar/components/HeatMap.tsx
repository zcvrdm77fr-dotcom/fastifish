'use client';
import {useEffect,useRef} from 'react';
import L from 'leaflet';
import 'leaflet.heat';
import type {Catch} from '../lib/cloud';

export default function HeatMap({rows}:{rows:Catch[]}){
  const node=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null);
  useEffect(()=>{
    if(!node.current)return;
    const m=L.map(node.current,{minZoom:4,maxZoom:18,scrollWheelZoom:false}).setView([63,26],5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m);
    map.current=m;
    const size=new ResizeObserver(()=>m.invalidateSize());size.observe(node.current);
    return ()=>{size.disconnect();m.remove();map.current=null;};
  },[]);
  useEffect(()=>{
    const m=map.current;if(!m||!rows.length)return;
    const points:L.LatLngTuple[]=rows.map(r=>[r.lat,r.lon]);
    const layer=L.heatLayer(points,{radius:28,blur:20,minOpacity:.55,maxZoom:13,gradient:{.2:'#2196ff',.55:'#73efff',.82:'#b6ff78',1:'#ffda58'}}).addTo(m);
    m.fitBounds(L.latLngBounds(points),{padding:[36,36],maxZoom:13});
    return ()=>{layer.remove();};
  },[rows]);
  return <div ref={node} className="map" aria-label="Omien saaliiden lämpökartta"/>;
}

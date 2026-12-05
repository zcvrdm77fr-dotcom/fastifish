// Run only against the disposable CLI stack, never a remote project.
import {createClient} from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const url=process.env.API_URL??'http://127.0.0.1:54321';
assert(['localhost','127.0.0.1'].includes(new URL(url).hostname));
const key=process.env.PUBLISHABLE_KEY||process.env.ANON_KEY;
assert(key,'local CLI key');
const clients=[];
async function user(){
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {data,error}=await client.auth.signUp({email:'radar-'+randomUUID()+'@example.com',password:randomUUID()+'Aa!'});
 assert.ifError(error);assert(data.session);clients.push(client);return {client,id:data.user.id};
}
const a=await user(),b=await user();
try{
 let onEvent,ready,failed;
 const subscribed=new Promise((ok,no)=>{ready=ok;failed=no;});
 const received=new Promise(ok=>{onEvent=ok;});
 const timer=setTimeout(()=>failed(Error('Realtime join timeout')),15000);
 await b.client.realtime.setAuth((await b.client.auth.getSession()).data.session.access_token);
 b.client.channel('fastfishin:radar',{config:{private:true}}).on('broadcast',{event:'changed'},e=>onEvent(e.payload))
   .subscribe(s=>{if(s==='SUBSCRIBED')ready();if(s==='CHANNEL_ERROR'||s==='TIMED_OUT')failed(Error(s));});
 await subscribed;clearTimeout(timer);
 const base={owner_id:a.id,id:randomUUID(),caught_at:new Date().toISOString(),latitude:61.50123,longitude:23.75123,
   species:'kuha',weight_g:2360,water_kind:'lake',lure:'Kapea jigi',weather:{pressure:1010},share_live:false};
 const diary=a.client.from('radar_catches');
 const first=await diary.insert(base);assert.ifError(first.error);
 const shared={...base,id:randomUUID(),share_live:true};
 for(let i=0;i<2;i++){
   const saved=await diary.upsert(shared,{onConflict:'owner_id,id',ignoreDuplicates:true});assert.ifError(saved.error);
 }
 const own=await diary.select('id');assert.ifError(own.error);assert.equal(own.data.length,2);
 const other=await b.client.from('radar_catches').select('id');assert.ifError(other.error);assert.equal(other.data.length,0);
 const nearby=await b.client.rpc('radar_nearby',{lat:61.5,lon:23.75});assert.ifError(nearby.error);assert.equal(nearby.data.length,1);assert.equal(nearby.data[0].weight_g,2400);assert.notEqual(nearby.data[0].event_id,shared.id);
 const event=await Promise.race([received,new Promise((_,no)=>{const timeout=setTimeout(()=>no(Error('Realtime invalidation timeout')),30000);timeout.unref();})]);
 // Realtime can add its own message UUID to the otherwise empty payload.
 assert(Object.keys(event).every(k=>k==='id'));
 if(event.id){assert.match(event.id,/^[0-9a-f-]{36}$/i);assert.notEqual(event.id,shared.id);assert.notEqual(event.id,nearby.data[0].event_id);}
 const invalid=await fetch(url+'/functions/v1/weather',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({lat:0,lon:0,water:'sea'})});
 assert.equal(invalid.status,400);
 console.log('Verified local Auth, PostgREST retry, owner isolation, actual Realtime projection and weather Edge routing.');
}finally{
 for(const c of clients){await c.removeAllChannels();await c.auth.signOut({scope:'local'});c.realtime.disconnect();}
}

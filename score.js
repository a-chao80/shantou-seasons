'use strict';
// The clock belongs to Web Audio. Seeking or pausing a picture never seeks the score.
const score=(()=>{
  const toggle=document.querySelector('#audio');
  let active=true,ctx,master,body,lead,halo,fx,air,stemFilter,duck;
  let playing=null,room=null,ambient=-1,term=-1,reading=false,held=false;
  let airToken=0,lastCue=-1e4,serial=0,starting=false,expanding=false;
  const cache=new Map(),voices=new Set();
  try{active=localStorage.getItem('shantou.sound')!=='off'}catch{}
  function reflect(){
    const on=active&&!!ctx;
    toggle.setAttribute('aria-pressed',String(on));
    toggle.title=on?'关闭声音':'开启声音';
    toggle.setAttribute('aria-label',toggle.title);
  }
  reflect();
  function gain(node,value=1){
    const g=ctx.createGain();g.gain.value=value;g.connect(node);return g;
  }
  function approach(param,to,time){
    const now=ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(to,now,time);
  }
  // Only mix controls change during a gesture. Both instruments keep counting.
  function balance(){
    if(!ctx)return;
    approach(lead.gain,held? 0.075:reading? 0.44:.93,held? 0.12:.21);
    approach(body.gain,held? 0.87:reading? 0.74:.94,.16);
    approach(stemFilter.frequency,held?1320:15000,.13);
    approach(halo.gain,held?1:.08,held? 0.18:.25);
    approach(air.gain,held? 0.48:reading? 0.26:.39,.24);
  }
  function hold(next){if(held!==next){held=next;balance()}}
  function read(next){reading=next;balance()}
  function load(bank,key){
    const raw=bank?.[key];
    if(!ctx||!raw)return Promise.resolve(null);
    const id=(bank===starter?'starter.':'full.')+key;
    if(!cache.has(id)){
      const s=atob(raw),bytes=new Uint8Array(s.length);
      for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
      cache.set(id,ctx.decodeAudioData(bytes.buffer).catch(()=>null));
    }
    return cache.get(id);
  }
  function voice(buf,node,volume,when,loop=0,offset=0){
    const source=ctx.createBufferSource(),g=gain(node,volume);
    source.buffer=buf;
    if(loop){
      source.loop=true;
      // Some decoders leave MP3 encoder delay and trailing padding intact.
      const pad=buf.duration>loop+.025?1105/32000:0;
      source.loopStart=pad;source.loopEnd=Math.min(pad+loop,buf.duration);
      offset+=pad;
    }
    source.connect(g);
    const handle={source,g};
    source.onended=()=>{voices.delete(handle);source.disconnect();g.disconnect()};
    source.start(when,offset);
    return handle;
  }
  function retire(handle,time){
    if(!handle)return;
    approach(handle.g.gain,0,time);
    handle.source.stop(ctx.currentTime+time*7);
  }
  function launch(pair,length){
    const now=ctx.currentTime+.025,old=playing;
    const phase=old?(now-old.start)%old.length:0;
    const parts=pair.map((buf,i)=>voice(buf,i?lead:body,old?0:1,now,length,phase));
    playing={start:now-phase,length,parts};
    if(old){
      for(const v of parts)approach(v.g.gain,1,.19);
      for(const v of old.parts)retire(v,.19);
    }
  }
  function instruments(bank){return Promise.all(['body','lead'].map(key=>load(bank,key)))}
  async function extend(){
    if(!ctx||!globalThis.scoreCuts)return;
    landscape(term);
    if(!playing||playing.length===30||expanding)return;
    expanding=true;
    const pair=await instruments(scoreCuts);
    if(pair.every(Boolean))launch(pair,30);
    expanding=false;
  }
  async function start(){
    if(playing||starting)return;
    starting=true;
    const bank=globalThis.scoreCuts||starter;
    let pair=await instruments(bank);
    if(pair.every(Boolean))launch(pair,bank===starter?7.5:30);
    else if(bank!==starter){
      pair=await instruments(starter);
      if(pair.every(Boolean))launch(pair,7.5);
    }
    starting=false;extend();
  }
  function init(){
    ctx=new (window.AudioContext||window.webkitAudioContext)();
    const limit=ctx.createDynamicsCompressor();
    limit.threshold.value=-8;limit.knee.value=6;limit.ratio.value=5;
    limit.attack.value=.003;limit.release.value=.16;limit.connect(ctx.destination);
    master=gain(limit,0);approach(master.gain,1,.13);
    duck=gain(master);stemFilter=ctx.createBiquadFilter();
    stemFilter.frequency.value=15000;stemFilter.Q.value=-4;stemFilter.connect(duck);
    body=gain(stemFilter);lead=gain(duck);fx=gain(master);air=gain(master,.39);
    // Four beating harmonics, sustained for as long as the finger stays down.
    halo=gain(master,0);
    for(const [hz,level] of [[220,.054],[220.59,.022],[440,.038],[441.57,.017],[660,.02],[881,.014]]){
      const tone=ctx.createOscillator();
      tone.frequency.value=hz;tone.connect(gain(halo,level));tone.start();
    }
    balance();
    for(const key of Object.keys(starter))if(!['body','lead'].includes(key))load(starter,key);
  }
  function unlock(){
    if(!active||document.hidden)return;
    try{
      if(!ctx){init();reflect()}
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      start();landscape(term);
    }catch(err){console.warn('音频初始化失败',err)}
  }
  function hush(){
    serial++;
    for(const v of voices)retire(v,.024);
    voices.clear();
  }
  function accent(){
    const p=duck.gain,now=ctx.currentTime;
    approach(p,.63,.035);p.setTargetAtTime(1,now+.18,.22);
  }
  async function hit(name,volume=1,strong=false,offset=0){
    if(!active||!ctx||document.hidden)return;
    const token=serial,clock=performance.now();
    const buf=await load(starter[name]?starter:globalThis.scoreCuts,name);
    if(!buf||token!==serial||!active||document.hidden||performance.now()-clock>200)return;
    if(strong)accent();
    if(offset<buf.duration)voices.add(voice(buf,fx,volume,ctx.currentTime,0,offset));
  }
  async function landscape(i){
    term=i;
    if(!ctx||!active||!globalThis.scoreCuts)return;
    const index=entries[i]?.sound??-1;
    if(ambient===index)return;
    ambient=index;
    const token=++airToken;
    const clip=index<0?null:await load(scoreCuts,'air'+index);
    if(token!==airToken)return;
    retire(room,.34);room=null;
    if(clip){
      room=voice(clip,air,0,ctx.currentTime,clip.duration);
      approach(room.g.gain,1,.34);
    }
  }
  // Each impact is triggered once on forward crossing, on the film's 24 fps grid.
  const contacts=[
    [0,'fly'],[51,'china'],[61,'whirl'],[193,'mist'],[222,'rain'],
    [342,'lift'],[353,'shell'],[518,'cake'],[541,'moon'],[655,'ice'],[677,'sugar'],[718,'touch'],
    [792,'sky'],[808,'foam'],[878,'wind'],[908,'return'],[920,'touch'],[940,'drop']
  ];
  const details=[1.25,2.5,4.81,6.23,7.51,8.74,10,13.77,15,16.11,17.52,18.75,21.25,23.74,25,26.29,28.76]
    .map((t,i)=>[72+t*24,'material'+i]);
  // Deep links sometimes start halfway into the rising breath before the impact.
  function join(frame){
    if(frame===343)hit('lift',1,false,1/24);
    if(frame===523)hit('cake',1,false,5/24);
    if(frame===674)hit('ice',1,false,19/24);
  }
  function cross(a,b){
    if(!active||b<=a)return;
    for(const [f,key] of contacts)if(a<f&&f<=b)hit(key,1,['rain','shell','moon','sugar','touch'].includes(key));
    for(const [f,key] of details)if(a<f&&f<=b)hit(key,.78);
  }
  function tap(i){
    const now=performance.now();
    if(now-lastCue<115)return;
    lastCue=now;hit('china',i%2? 0.52:.42);
  }
  function scrub(a,b){
    if(!active||!ctx||a===b)return;
    const now=performance.now();
    const event=contacts.find(([f])=>Math.min(a,b)<f&&Math.max(a,b)>=f);
    if(event&&now-lastCue>85){
      hush();lastCue=now;hit(b<a?'return':event[1],.72);return;
    }
    if(Math.floor((a-72)/30)!==Math.floor((b-72)/30))tap(Math.floor(b/30));
  }
  function toggleSound(){
    if(!ctx&&active){unlock();return}
    active=!active;reflect();
    try{localStorage.setItem('shantou.sound',active?'on':'off')}catch{}
    if(active)unlock();else hush();
    if(master)approach(master.gain,active?1:0,.018);
  }
  function visibility(){
    if(!ctx)return;
    if(document.hidden){hush();ctx.suspend().catch(()=>{})}
    else if(active)unlock();
  }
  return {unlock,hush,join,cross,scrub,tap,hold,read,landscape,extend,visibility,toggleSound,get enabled(){return active&&!!ctx}};
})();



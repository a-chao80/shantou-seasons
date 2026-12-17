'use strict';
// User activation opens a single audio context. The music is played by the dial.
const sounds=(()=>{
  const button=document.querySelector('#audio');
  const files=new Map();
  let ctx,active,enabled=false,wanted=-1,sequence=0,voice,element;
  function toggleUI(state){
    enabled=state;
    button.setAttribute('aria-pressed',state);
    button.title=state?'关闭声音':'开启声音';
    button.setAttribute('aria-label',button.title);
  }
  function retire(){
    if(!active)return;
    const {track,level}=active,t=ctx.currentTime;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(.00001,t,.17);
    track.stop(t+.98);active=null;
  }
  function pluck(i){
    if(!ctx||ctx.state!=='running')return;
    const at=ctx.currentTime;
    if(voice){voice.gain.cancelScheduledValues(at);voice.gain.setTargetAtTime(.00001,at,.056)}
    const g=ctx.createGain();g.connect(ctx.destination);voice=g;
    const pitch=[293.66,329.63,369.99,440,493.88,587.33,659.26,739.99,659.26,587.33,493.88,440][i%12];
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(.115,at+.006);
    g.gain.exponentialRampToValueAtTime(.00001,at+1.22);
    for(const [ratio,strength,decay] of [[1,1,.54],[1.004,.58,.34],[2.68,.23,.18],[4.21,.11,.09]]){
      const osc=ctx.createOscillator(),level=ctx.createGain();
      level.gain.setValueAtTime(strength,at);level.gain.exponentialRampToValueAtTime(.0001,at+decay*2);
      osc.frequency.value=pitch*ratio;osc.connect(level);level.connect(g);osc.start();osc.stop(at+1.25);
    }
  }
  async function change(bed,index){
    if(!enabled)return;
    pluck(index);
    if(wanted===bed)return;
    wanted=bed;const id=++sequence,src='assets/audio/'+bed+'.mp3';
    try {
      if(location.protocol==='file:'||!ctx){
        if(!element){element=new Audio();element.loop=true}
        element.src=src;await element.play();return;
      }
      if(!files.has(bed)){
        const data=fetch(src).then(res=>{if(!res.ok)throw Error();return res.arrayBuffer()})
          .then(bytes=>ctx.decodeAudioData(bytes));
        files.set(bed,data);
      }
      const buffer=await files.get(bed);
      if(!enabled||id!==sequence)return;
      retire();
      const track=ctx.createBufferSource(),level=ctx.createGain();
      track.buffer=buffer;track.loop=true;track.connect(level);level.connect(ctx.destination);
      level.gain.value=0;level.gain.setTargetAtTime(1,ctx.currentTime,.17);
      track.start();active={track,level};
    }catch{
      files.delete(bed);
      if(id!==sequence)return;
      retire();wanted=-1;toggleUI(false);notify('声音暂未开启，轻点再试');
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!enabled)return;
    if(document.hidden){ctx?.suspend();element?.pause()}
    else{ctx?.resume();element?.play().catch(()=>toggleUI(false))}
  });
  return {change,toggle(bed,index){
    if(enabled){sequence++;wanted=-1;toggleUI(false);retire();element?.pause();ctx?.suspend();return}
    const Engine=window.AudioContext||window.webkitAudioContext;
    if(!ctx&&Engine)ctx=new Engine();
    if(ctx)ctx.resume().catch(()=>notify('请轻点声音按钮再试一次'));
    toggleUI(true);change(bed,index);
  }};
})();


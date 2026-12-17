'use strict';
const $=s=>document.querySelector(s), film=$('#reel'),still=$('#still'),draw=still.getContext('2d',{alpha:false});
const {stops,hold,end,fps,start}=timeline;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), body=document.body;
const book=$('#book'),paper=$('#paper'),track=$('#track'),ring=$('#ring');
const wrap=n=>(n%24+24)%24, clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const ease=x=>clamp(x,0,1)**2*(3-2*clamp(x,0,1));
const hashTerm=()=>entries.findIndex(e=>e.no===location.hash.slice(1));
const asset=(c,i)=>'media/'+c+String(i).padStart(2,'0')+'.jpg';
const hand=new Map([[4,['雨滴','落进工夫茶']],[9,['荔枝','剥开果壳']],[15,['酥饼','合成月亮']],[20,['青花碗','迎来冬至']],[23,['牛肉丸','二十四味归碗']]]);
let flowTimer=0,readyToPlay=false,sliding=false;
const dwell=1250; // One filmed solar term at 24 fps.
let current=-2,at=0,mode='idle',ticket=0,goal=0,anim=0,arrival=0,year=false;
let gesture=null,failed=false,busyTimer=0;
const pics=new Map();
function loadPic(i){
  if(pics.has(i))return pics.get(i);
  const img=new Image();
  img.decoding='async';img.src=asset('p',i+1);
  const promise=img.decode().then(()=>img).catch(()=>{pics.delete(i);return null});
  pics.set(i,promise);
  if(pics.size>6)pics.delete(pics.keys().next().value);
  return promise;
}
function notify(message,delay=2000){
  clearTimeout(notify.job);$('#notice').textContent=message;
  if(delay)notify.job=setTimeout(()=>$('#notice').textContent='',delay);
}
function setHash(n){
  const val=entries[n]?'#'+entries[n].no:n===24?'#end':'';
  if(location.hash!==val)try{history.replaceState(null,'',location.pathname+location.search+val)}catch{}
}
function display(n){
  if(n===current)return;
  current=n;score.landscape(n);paintMenu();
  const e=entries[n];
  const name=e?e.term+' · '+e.dish:'汕头 · 四时食记';
  $('#name').textContent=name;document.title=e?name+' ｜ 汕头四时食记':name;
  $('#prev span').textContent=entries[n<=0?23:n-1].term;
  $('#next span').textContent=n===23?'归碗':entries[n===24?0:n+1].term;
  $('#read').hidden=!e;ring.hidden=!e;
  $('#position').textContent=e?e.no:n===24?'24':'序';
  for(let i=0;i<24;i++){
    const b=ring.children[i];b.setAttribute('aria-current',String(i===n));b.tabIndex=i===n?0:-1;
  }
  body.classList.toggle('action',hand.has(n));
  $('#glow').style.backgroundImage='url('+asset('p',n+1)+')';
  controls();
}
function controls(){
  const pause=mode==='run'||mode==='repeat',wait=mode==='hold';
  score.hold(wait||!!(pause&&gesture?.holding));
  const act=hand.get(current);
  const hint=wait?'松手'+(act?.[1]||'继续'):pause?'轻点暂留':mode==='drag'?'松手继续':
    mode==='paused'?'轻点继续 · 拖动慢看':current<0?'轻点开席':current===24?'轻点回到立春':
    act?'按住'+act[0]+' · 松手'+act[1]:'轻点碗心 · 横拖慢看';
  $('#hint').textContent=hint;
  $('#plate').setAttribute('aria-label',hint);
  body.classList.toggle('busy',mode==='drag'||pause);
}
function position(frame){
  at=clamp(frame,0,end);
  const i=at<72?-1:at>=961?24:Math.min(23,Math.floor((at-72)/30));
  display(i);
  let k=23;while(k>0&&stops[k]>at)k--;
  const t=clamp(k+(at-stops[k])/((stops[k+1]??end)-stops[k]),0,23);
  track.value=t;
  track.setAttribute('aria-valuetext',entries[i]?.term||(i<0?'开场':'归于一碗'));
  $('#rail').style.setProperty('--x',t/23);
}
// A single restart belongs to the last interaction, including the end card.
// Never seek or restart Web Audio here. A fresh gesture supersedes the previous timer.
function cancelFlow(){clearTimeout(flowTimer)}
function available(){
  return readyToPlay&&!failed&&!document.hidden&&!book.open&&!gesture&&!sliding&&!reduced.matches;
}
function follow(delay=dwell){
  cancelFlow();
  if(!available()||!['idle','paused','repeat'].includes(mode))return;
  const id=ticket;
  flowTimer=setTimeout(()=>{
    if(id!==ticket||!available())return;
    const from=current===24||current<0&&mode==='idle'?0:at;
    setHash(-1);run(from,end,true,true);
  },current===24?1750:delay);
}
function stop(){
  cancelFlow();
  ticket++;pending=null;cancelAnimationFrame(anim);cancelAnimationFrame(arrival);
  clearTimeout(busyTimer);film.pause();notify('');
  year=false;mode='idle';
}
function live(show){body.classList.toggle('live',show)}
function atFrame(n){return n<0?start:n===24?end:stops[n]}
function park(n){
  position(atFrame(n));setHash(n);controls();
  if(entries[n]&&film.readyState>=2&&!navigator.connection?.saveData)loadPic(n+1);
}
function capture(){
  if(!body.classList.contains('live')||film.readyState<2)return;
  draw.drawImage(film,0,0,720,1280);live(false);
}
// A direct jump between non-neighbouring terms has no equivalent cut in the film.
// Unroll the new landscape from the rim, then let the gold pointer catch up.
function iris(image,id,dir){
  if(reduced.matches){draw.drawImage(image,0,0);return}
  const before=document.createElement('canvas');before.width=720;before.height=1280;
  before.getContext('2d').drawImage(still,0,0);
  const t0=performance.now();
  function step(t){
    if(id!==ticket)return;
    const q=clamp((t-t0)/545,0,1),u=ease(q);
    if(q===1){draw.drawImage(image,0,0);return}
    draw.drawImage(before,0,0);draw.save();draw.beginPath();
    for(let j=0;j<=108;j++){
      const a=j*Math.PI/54;
      const r=5+866*u+Math.sin(q*Math.PI)*(22*Math.sin(a*4+q*5)+11*Math.sin(a*7-q*6));
      const x=360+Math.sin(a)*r,y=581+Math.cos(a)*r;
      if(j)draw.lineTo(x,y);else draw.moveTo(x,y);
    }
    draw.closePath();draw.strokeStyle='rgba(246,217,168,'+(.44*(1-u))+')';
    draw.shadowBlur=21;draw.shadowColor='#f7c986';draw.lineWidth=2;draw.stroke();draw.clip();draw.shadowBlur=0;
    draw.translate(360,581);draw.rotate(dir*(1-u)*.092);
    draw.scale(1.13-.13*u,1.13-.13*u);draw.drawImage(image,-360,-581);draw.restore();
    arrival=requestAnimationFrame(step);
  }
  arrival=requestAnimationFrame(step);
}
async function jump(n,instant=false,quiet=false){
  capture();const old=current;stop();score.hush();const id=ticket;
  n=clamp(n,-1,24);
  const f=atFrame(n);
  if(!quiet)score.unlock();
  const waiting=loadPic(n);
  park(n);
  const img=await waiting;
  if(id!==ticket)return;
  follow();
  if(!img){
    if(film.readyState>=1&&!failed){film.currentTime=f/fps;live(true)}
    else notify('画面还在路上，请稍后重试');
    return;
  }
  // Let the held action supply its own attack once. The jump is just porcelain.
  if(!quiet)score.tap(n);
  live(false);
  if(instant||old===n)draw.drawImage(img,0,0);
  else iris(img,id,wrap(n-old)>12?-1:1);
}
function freeze(){
  const f=film.seeking?at:film.currentTime*fps;
  stop();position(f);mode='paused';controls();setHash(current);follow();
}
function complete(){
  const repeat=goal===end;
  const target=goal;const held=mode==='run'&&gesture?.holding;
  stop();
  if(held&&gesture){
    mode='hold';position(target);film.currentTime=(target+.03)/fps;live(true);controls();
    return;
  }
  const index=target===end?24:stops.indexOf(target);
  if(index>=0&&index<=24){
    park(index);
    if(repeat&&!reduced.matches&&!document.hidden){
      setHash(-1);mode='repeat';controls();

    }
    follow();
    const id=ticket;
    loadPic(index).then(img=>{if(id===ticket&&img){draw.drawImage(img,0,0);live(false)}});
  }else{position(target);mode='paused';controls();follow()}
}
function run(from,to,continuous=false,silentStart=false){
  if(failed){jump(current>=24?0:current+1);return}
  stop();if(!silentStart)score.unlock();
  year=continuous;mode='run';goal=to;
  const id=ticket;position(from);controls();
  let shown=false,previous=from-.01;
  const watch=()=>{
    if(id!==ticket||mode!=='run')return;
    if(!film.seeking&&film.readyState>=2){
      const f=film.currentTime*fps;
      if(Math.abs(f-from)<7||shown||f>=from&&f<=goal+2){
        if(!shown){shown=true;live(true);score.join(from);clearTimeout(busyTimer);notify('')}
        const next=Math.min(f,goal);
        if(next>previous){score.cross(previous,next);previous=next}
        if(f>=goal-.06){complete();return}
        position(f);
      }
    }
    anim=requestAnimationFrame(watch);
  };
  busyTimer=setTimeout(()=>{if(id===ticket&&!shown)notify('正在接上这一味…',0)},550);
  if(Math.abs(film.currentTime*fps-from)>.07)film.currentTime=from/fps;
  function problem(){
    if(id!==ticket)return;
    stop();position(from);mode='paused';controls();notify('轻点继续播放');
  }
  film.play().catch(problem);
  anim=requestAnimationFrame(watch);
}
function target(f){return stops.find(x=>x>f+.1)??end}
function forward(){
  score.unlock();
  if(current===24&&(mode==='idle'||mode==='repeat')){jump(0);return}
  if(mode==='run'){freeze();return}
  const f=at;
  if(reduced.matches&&mode==='idle'){jump(current===23?24:current+1);return}
  run(f,end,true);
}
function goNext(){
  score.unlock();
  if(mode==='run'||mode==='hold'){jump(current===24?0:current+1);return}
  if(current===24){jump(0);return}
  if(reduced.matches){jump(current===23?24:current+1);return}
  run(at,stops[current+1]??end);
}
function goBack(){score.unlock();jump(current<=0?23:current-1)}
film.addEventListener('ended',()=>{if(mode==='run')complete()});
film.addEventListener('error',()=>{failed=true;stop();jump(current<0?0:current,true,true);
  notify('暂时无法播放动态，仍可翻阅二十四味',3800)});
film.addEventListener('waiting',()=>{
  clearTimeout(busyTimer);
  if(mode==='run')busyTimer=setTimeout(()=>{if(mode==='run')notify('正在接上这一味…',0)},700);
});
film.addEventListener('playing',()=>{clearTimeout(busyTimer);notify('')});

// Scrubbing is bidirectional. Queue at most one seek so a fast thumb cannot swamp a phone decoder.
let pending=null;
function seek(f){
  pending=f;
  if(film.readyState===0||film.seeking||failed)return;
  pending=null;
  film.currentTime=(f+.035)/fps;
}
film.addEventListener('seeked',()=>{
  if(!['drag','paused'].includes(mode))return;
  live(true);if(pending!==null)seek(pending);
});
function scrub(value){
  if(mode!=='drag'){stop();score.unlock();mode='drag';controls()}
  const f=clamp(Math.round(value),0,end);score.scrub(at,f);position(f);
  if(!failed)seek(f);
  else {const n=current;loadPic(n).then(pic=>{if(pic&&n===current)draw.drawImage(pic,0,0)})}
}
function settle(){
  if(mode!=='drag')return;
  const hit=stops.indexOf(at);
  if(hit>=0||at===end)jump(at===end?24:hit,true,true);
  else{mode='paused';setHash(current);controls();follow()}
}
function inputFrame(){
  const v=Number(track.value),i=Math.floor(v);
  return stops[i]+(v-i)*((stops[i+1]||end)-stops[i]);
}
function settleTrack(){
  sliding=false;
  if(mode==='drag')jump(Math.round(Number(track.value)),true,true);
  else follow();
}
track.addEventListener('pointerdown',e=>{
  sliding=true;cancelFlow();track.setPointerCapture(e.pointerId);
  if(mode==='run')freeze();
});
track.addEventListener('input',()=>scrub(inputFrame()));
track.addEventListener('change',()=>{if(!sliding)settleTrack()});
track.addEventListener('pointerup',settleTrack);
track.addEventListener('pointercancel',settleTrack);
const wide=matchMedia('(min-aspect-ratio: 23/20) and (min-width: 530px), (min-width: 960px) and (min-aspect-ratio: 1/1)');
let menuSeason=-1;
function paintMenu(){
  if(!wide.matches)return;
  const q=current<0?0:Math.min(3,Math.floor(current/6));
  if(q!==menuSeason){
    menuSeason=q;
    const grid=$('#tastes');
    grid.replaceChildren();
    for(let k=q*6;k<q*6+6;k++){
      const item=entries[k],b=document.createElement('button');
      b.dataset.term=k;
      b.innerHTML='<img src="'+asset('t',k+1)+'" alt=""><strong>'+item.term+'</strong><span>'+item.dish+'</span>';
      b.onclick=()=>jump(k);
      grid.append(b);
    }
    Array.from($('#quarters').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===q)));
  }
  for(const b of $('#tastes').children)b.setAttribute('aria-current',String(Number(b.dataset.term)===current));
}
function makeDial(){
  for(const [i,name] of Array.from('春夏秋冬').entries()){
    const b=document.createElement('button');b.textContent=name;
    b.onclick=()=>jump(i*6);$('#quarters').append(b);
  }
  wide.addEventListener('change',paintMenu);
  entries.forEach((e,i)=>{
    const a=i*Math.PI/12,b=document.createElement('button');
    b.setAttribute('aria-label','转到'+e.term);b.dataset.i=i;
    b.style.left=(50+39.45*Math.sin(a))+'%';b.style.top=(45.365-22.19*Math.cos(a))+'%';
    ring.append(b);
    const tick=document.createElement('b');if(hand.has(i))tick.className='hot';$('#ticks').append(tick);
  });
}
const main=$('main');
main.addEventListener('pointerdown',e=>{
  if(e.button!==0||!e.isPrimary||gesture)return;
  cancelFlow();
  const firstSound=!score.enabled&&mode==='run'&&year;
  score.unlock();
  const r=$('#dial').getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.45365;
  const diff=Math.hypot(e.clientX-x,e.clientY-y)/r.width;
  const g=gesture={id:e.pointerId,firstSound:firstSound&&score.enabled,from:at,index:current,x:e.clientX,y:e.clientY,cx:x,cy:y,
    angle:Math.atan2(e.clientY-y,e.clientX-x),travel:0,ring:diff>.325&&diff<.47&&!!entries[current],
    term:e.target.closest('[data-i]')?.dataset.i,pressed:false,moved:false,holding:false,origin:mode};
  main.setPointerCapture(e.pointerId);
  if(failed||g.ring||reduced.matches||current===24)return;
  if(mode!=='idle'&&!(mode==='run'&&year&&entries[current]))return;
  g.timer=setTimeout(()=>{
    if(gesture!==g||g.moved)return;
    g.pressed=g.holding=true;
    if(g.origin==='run')g.from=atFrame(g.index);
    const f=hold[g.index]??Math.round(g.from+(target(g.from)-g.from)*.65);
    run(g.from,f);
  },164);
});
main.addEventListener('pointermove',e=>{
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(!g.moved&&Math.hypot(dx,dy)<9)return;
  if(!g.moved){
    clearTimeout(g.timer);g.moved=true;g.holding=false;
    if(g.pressed){score.hold(false);g.from=at;g.x=e.clientX;return}
  }
  if(g.ring){
    const a=Math.atan2(e.clientY-g.cy,e.clientX-g.cx);
    g.travel+=Math.atan2(Math.sin(a-g.angle),Math.cos(a-g.angle))*12/Math.PI;
    g.angle=a;
    const n=wrap(g.index+Math.round(g.travel));
    if(n!==current)jump(n,true);
  }else{
    const span=clamp(-dx/(.55*Math.min($('#dial').clientWidth,main.clientWidth)),-1,1);
    const edge=span<0?(stops.filter(x=>x<g.from-.2).at(-1)??0):target(g.from);
    scrub(g.from+Math.abs(span)*(edge-g.from));
  }
});
function release(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  clearTimeout(g.timer);gesture=null;
  if(g.moved){if(g.ring)follow();else settle();return}
  if(e.type==='pointercancel'){if(g.pressed&&mode==='run')freeze();else if(mode==='hold'){mode='paused';controls()}follow();return}
  if(g.pressed){
    const after=target(g.from);
    if(mode==='run'){goal=after;score.hold(false)}
    else run(at,after);
  }else if(g.term!==undefined)pick(Number(g.term));
  else if(!g.firstSound)forward();
  else follow();
}
main.addEventListener('pointerup',release);main.addEventListener('pointercancel',release);
main.addEventListener('click',e=>{
  if(e.detail)return;const v=e.target.dataset.i;if(v===undefined)forward();else pick(Number(v));
});
main.addEventListener('contextmenu',e=>e.preventDefault());
function pick(i){
  if(i===current+1&&mode==='idle')goNext();
  else jump(i);
}
main.addEventListener('wheel',e=>{
  if(book.open||e.ctrlKey||Math.abs(e.deltaY)<8||e.timeStamp-(main.lastWheel||-1000)<630)return;
  main.lastWheel=e.timeStamp;if(e.deltaY>0)goNext();else goBack();
},{passive:true});
function touchAction(fn){return ()=>{score.unlock();fn()}}
$('#audio').onclick=score.toggleSound;
$('#prev').onclick=goBack;$('#next').onclick=goNext;
$('#home').onclick=touchAction(()=>jump(-1));
$('#hint').onclick=forward;
document.addEventListener('keydown',e=>{
  if(!$('#feast').hidden||book.open||e.altKey||e.metaKey||e.ctrlKey||e.target===track)return;
  const fn={ArrowLeft:goBack,ArrowRight:goNext,Home:()=>jump(0),End:()=>jump(23)}[e.key];
  if(fn){e.preventDefault();score.unlock();fn()}
  if(e.code==='Space'&&e.target===body){e.preventDefault();forward()}
});
function showBook(i){
  cancelFlow();
  if(mode==='run')freeze();
  if(mode==='repeat'){stop();controls()}
  score.unlock();score.read(true);
  if(i===undefined) {
    paper.innerHTML='<h2 id="storyName">节气一览</h2>';
    for(let j=0;j<24;j+=6){
      const head=document.createElement('h3');head.textContent=entries[j].season+'令';paper.append(head);
      const tiles=document.createElement('div');tiles.className='tiles';
      for(let k=j;k<j+6;k++){
        const e=entries[k],b=document.createElement('button');
        b.innerHTML='<img alt="" src="'+asset('t',k+1)+'">'+e.term;
        b.setAttribute('aria-label',e.term+' · '+e.dish);b.setAttribute('aria-current',String(k===current));
        if(hand.has(k))b.className='special';
        b.onclick=()=>{book.close();score.unlock();jump(k)};
        tiles.append(b);
      }
      paper.append(tiles);
    }
    paper.insertAdjacentHTML('beforeend','<small>朱点节气 · 按住碗心，松手看变化</small>');
  }else{
    const e=entries[i];if(!e)return;
    paper.innerHTML='<img class="food" alt="" src="'+asset('t',i+1)+'"><h2 id="storyName">'+e.term+' · '+e.dish+'</h2>'+
      '<p class="punch">'+e.line1+e.line2+'</p><p>'+e.story+'</p><h3>'+e.kind+'</h3><p>'+e.note+'</p>'+
      (e.url?'<a href="'+e.url+'" target="_blank" rel="noopener noreferrer">'+e.credit+' ↗</a>':'')+
      '<button class="more">下一味　'+entries[wrap(i+1)].dish+' →</button>';
    $('.more').onclick=()=>{const j=wrap(i+1);jump(j,true,true);showBook(j)};
  }
  if(!book.open)book.showModal();book.scrollTop=0;$('#close').focus({preventScroll:true});
}
$('#read').onclick=()=>showBook(current);
$('#browse').onclick=()=>showBook();$('#close').onclick=()=>book.close();
book.addEventListener('click',e=>{if(e.target===book)book.close()});
book.addEventListener('close',()=>{score.read(false);follow()});
window.addEventListener('hashchange',()=>{if(book.open)book.close();jump(location.hash==='#end'?24:hashTerm(),false,true)});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelFlow();clearTimeout(gesture?.timer);gesture=null;sliding=false;
    if(mode==='run')freeze();
    if(mode==='repeat'){stop();controls()}
    if(mode==='hold'||mode==='drag'){mode='paused';controls()}
  }else follow(350);
  score.visibility();
});
function boot(){
  makeDial();
  const first=location.hash==='#end'?24:hashTerm();
  const homeAuto=first===-1&&!reduced.matches;
  const origin=homeAuto?0:atFrame(first)/fps;
  let painted=false,playable=false,metadata=false;
  let started=false;
  function opened(){
    if(started||!painted||!playable)return;
    started=readyToPlay=true;
    feast.end();
    if(homeAuto&&current===-1&&!failed&&!book.open){
      live(true);follow($('#feast').hidden?45:345);
    }else follow($('#feast').hidden?dwell:dwell+640);
    film.removeEventListener('progress',progress);
    // The opening phrase loops independently until the extended arrangement is decoded.
    const cues=document.createElement('script');
    cues.src='media/cues.js?b';cues.async=true;cues.onload=score.extend;
    document.head.append(cues);
  }
  function progress(){
    if(playable)return;
    const ranges=film.buffered;
    for(let i=0;i<ranges.length;i++){
      const a=ranges.start(i),b=ranges.end(i);
      if(a<=origin+.04){
        const from=Math.max(a,origin-1.2);
        feast.buffer((b-from)/(origin+.3-from));
      }
    }
  }
  function meta(){
    if(metadata)return;metadata=true;feast.mark(12);
    if(mode==='idle'&&current===first&&Math.abs(film.currentTime-origin)>.001)film.currentTime=origin;
    if(pending!==null&&(mode==='drag'||mode==='paused'))seek(pending);
    progress();
  }
  function ready(){
    if(playable||film.seeking||film.readyState<2)return;
    playable=true;opened();
  }
  function offline(){
    if(playable)return;
    playable=true;opened();
  }
  film.addEventListener('loadedmetadata',meta,{once:true});
  film.addEventListener('progress',progress);
  film.addEventListener('error',offline,{once:true});
  ['loadeddata','seeked','canplay'].forEach(ev=>film.addEventListener(ev,ready));
  jump(first,true,true).then(()=>{painted=true;feast.mark(28);opened()});
  if(film.error){failed=true;offline()}
  else{if(film.readyState>=1)meta();ready()}
  feast.page(()=>{showBook();playable=true;opened()});
}
boot();


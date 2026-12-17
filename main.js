'use strict';
const $ = sel=>document.querySelector(sel);
const wrap = n=>(n%24+24)%24;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const dial=$('#dial'),ring=$('#ring'),book=$('#book'),page=$('#page');
let current=-1, angle=0, frame=0, interval=0, auto=false, repeat=false;
const names=[],ticks=[];
const readHash=()=>Math.max(0,entries.findIndex(e=>e.no===location.hash.slice(1)));
const notify=message=>{
  $('#notice').textContent=message;
  clearTimeout(notify.timeout);
  notify.timeout=setTimeout(()=>$('#notice').textContent='',3200);
};
function makeDial(){
  let svg='<circle cx="300" cy="300" r="199" opacity=".7"/><circle cx="300" cy="300" r="202" opacity=".36"/><circle cx="300" cy="300" r="236" opacity=".72"/>';
  for(let i=0;i<144;i++){
    const level=i%36===0?3:i%6===0?2:i%3===0?1:0;
    const len=[7,12,20,23][level];
    svg+='<g transform="rotate('+i*2.5+' 300 300)"><path d="M300 72v'+len+'" stroke-width="'+[.83,1,1.6,1.7][level]+'" opacity="'+[.62,.75,.95,1][level]+'"/>';
    if(level>1)svg+='<path d="M300 60l3 4-3 4-3-4z" fill="currentColor" stroke="none"/>';
    svg+='</g>';
  }
  $('#engraving').innerHTML=svg;
  entries.forEach(({term},i)=>{
    const label=document.createElement('button');
    label.className='term';
    label.innerHTML='<span>'+term+'</span>';
    label.addEventListener('click',()=>pick(i));
    ring.append(label);names.push(label);
    const tick=document.createElement('button');
    tick.title=term;tick.ariaLabel='转到'+term;
    tick.tabIndex=-1;
    tick.addEventListener('click',()=>pick(i));
    $('#steps').append(tick);ticks.push(tick);
  });
}
// Keep the names upright while the brass dial turns underneath.
function rotate(to){
  angle=to;
  $('#engraving').style.transform='rotate('+(-15*angle)+'deg)';
  for(let i=0;i<24;i++){
    const a=(i-angle)*Math.PI/12;
    names[i].style.left=(50+44.7*Math.sin(a))+'%';
    names[i].style.top=(50-44.7*Math.cos(a))+'%';
  }
}
function settle(index,instant=false){
  cancelAnimationFrame(frame);
  const from=angle,delta=wrap(index-from+12)-12;
  if(instant||reduce.matches||Math.abs(delta)<.001){rotate(index);return}
  const start=performance.now(),ms=410+Math.abs(delta)*21;
  function run(now){
    const p=Math.min(1,(now-start)/ms);
    rotate(from+delta*(1-(1-p)**3.7));
    if(p<1) frame=requestAnimationFrame(run);
    else rotate(index);
  }
  frame=requestAnimationFrame(run);
}
const url=(kind,id,ext='jpg')=>'assets/'+kind+'/'+entries[id].no+'.'+ext;
function changeImage(target,src,kind){
  const parent=$(target);
  parent.dataset.wanted=src;
  if(parent.lastElementChild?.getAttribute('src')===src)return;
  const image=new Image();
  image.alt='';image.className=kind+' enter';
  image.onload=()=>{
    if(parent.dataset.wanted!==src)return;
    parent.append(image);
    while(parent.children.length>3)parent.firstElementChild.remove();
    const done=()=>{
      if(parent.lastElementChild===image)while(parent.firstElementChild!==image)parent.firstElementChild.remove();
    };
    if(reduce.matches)done();
    else image.addEventListener('animationend',done,{once:true});
  };
  image.onerror=()=>{if(parent.dataset.wanted===src)notify('景片未能加载，请检查网络')};
  image.src=src;
}
function select(n,{first=false,drag=false}={}){
  const id=wrap(n),e=entries[id];
  if(!drag)settle(id,first);
  if(id===current)return;
  const dir=wrap(id-current)<13?1:-1;
  current=id;
  document.title=e.term+' · '+e.dish+' ｜ 汕头四时食记';
  if(!first){
    try{history.replaceState(null,'','#'+e.no)}
    catch{if(location.hash!=='#'+e.no)location.hash=e.no}
  }
  names.forEach((btn,i)=>{
    btn.setAttribute('aria-current',i===id);ticks[i].setAttribute('aria-current',i===id);
    btn.tabIndex=i===id?0:-1;
  });
  $('#brush').src=url('names',id,'png');$('#brush').alt=e.term;
  $('.stamp').textContent=e.season+'令';
  $('#dish').textContent=e.dish;
  $('#poem').innerHTML='<span>'+e.line1+'</span><span>'+e.line2+'</span>';
  $('#plate').setAttribute('aria-label','读'+e.dish+'的故事');
  $('#prev span').textContent=entries[wrap(id-1)].term;
  $('#next span').textContent=entries[wrap(id+1)].term;
  $('#position').textContent=e.no;
  if(!first&&!reduce.matches&&!drag){
    [$('.heading'),$('#verse')].forEach((node,i)=>node.animate([
      {opacity:.2,transform:'translateY('+dir*(i?12:7)+'px)'},{opacity:1,transform:'none'}
    ],{duration:460,easing:'ease-out'}));
  }
  dial.style.setProperty('--arrival',-dir*14+'deg');
  changeImage('#plate',url('bowls',id),'food');
  changeImage('#scenery',url('scenes',id),'land');
  weather.change(id,first);
  sounds.change(e.sound,id);
  clearTimeout(select.next);
  select.next=setTimeout(()=>{
    for(const j of [wrap(id+1),wrap(id-1)])for(const k of ['names','scenes','bowls']){
      const item=new Image();item.fetchPriority='low';item.src=url(k,j,k==='names'?'png':'jpg');
    }
  },290);
}
function play(value){
  auto=value;clearInterval(interval);
  $('#play').setAttribute('aria-pressed',value);
  $('#play span:last-child').textContent=value?'暂停流转':'自动流转';
  $('#play').setAttribute('aria-label',value?'暂停流转':'自动流转');
  if(value)interval=setInterval(()=>{if(!document.hidden)select(current+1)},4800);
}
function pick(index){
  play(false);select(index);
}
function openPage(mode){
  if(!book.open){repeat=auto;play(false)}
  book.className=mode;
  const e=entries[current];
  if(mode==='overview'){
    page.innerHTML='<h2 id="bookTitle">节气一览</h2>';
    for(let s=0;s<4;s++){
      const section=document.createElement('section');
      section.innerHTML='<h3>'+entries[s*6].season+'</h3>';
      entries.slice(s*6,s*6+6).forEach((term,j)=>{
        const id=s*6+j;
        const b=document.createElement('button');
        b.setAttribute('aria-current',id===current);
        b.innerHTML='<img alt="" src="'+url('bowls',id)+'"><span>'+term.term+'</span><small>'+term.dish+'</small>';
        b.addEventListener('click',()=>{repeat=false;book.close();pick(id)});
        section.append(b);
      });
      page.append(section);
    }
  }else{
    page.innerHTML='<div class="sceneHead" style="background-image:url('+url('scenes',current)+')"><img src="'+url('bowls',current)+'" alt="'+e.dish+'"></div>'+
      '<div class="story"><h2 id="bookTitle">'+e.term+'<em>·</em>'+e.dish+'</h2><p>'+e.story+'</p>'+
      '<h3>'+e.kind+'</h3><p>'+e.note+'</p>'+
      (e.url?'<a target="_blank" rel="noopener noreferrer" href="'+e.url+'">'+e.credit+' ↗</a>':'')+
      '<button class="read another">下一味　'+entries[wrap(current+1)].dish+'　→</button></div>';
    $('.another').addEventListener('click',()=>{select(current+1);openPage('detail')});
  }
  if(!book.open)book.showModal();
  book.scrollTop=0;$('.close').focus({preventScroll:true});
}
function setupControls(){
  $('#next').onclick=()=>pick(current+1);
  $('#prev').onclick=()=>pick(current-1);
  $('#play').onclick=()=>play(!auto);
  $('#read').onclick=$('#plate').onclick=()=>openPage('detail');
  $('#browse').onclick=()=>openPage('overview');
  $('.close').onclick=()=>book.close();
  book.addEventListener('click',event=>{if(event.target===book)book.close()});
  book.addEventListener('close',()=>{if(repeat)play(true);repeat=false});
  window.addEventListener('hashchange',()=>{pick(readHash());if(book.open)book.close()});
  document.addEventListener('keydown',e=>{
    if(book.open||e.altKey||e.ctrlKey||e.metaKey)return;
    const byKey={ArrowRight:current+1,ArrowLeft:current-1,Home:0,End:23};
    if(e.key in byKey){
      e.preventDefault();pick(byKey[e.key]);
      if(ring.contains(document.activeElement))names[current].focus({preventScroll:true});
    }
  });
  $('#audio').onclick=()=>sounds.toggle(entries[current].sound,current);
}
// Following an arc scrubs the seasons. Horizontal swipes across the dish turn one page.
function gestures(){
  const area=$('main');
  let start=null,suppress=false,clearGesture;
  area.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0||event.target.closest('#read'))return;
    clearTimeout(clearGesture);suppress=false;
    const box=dial.getBoundingClientRect(),x=event.clientX,y=event.clientY;
    const cx=box.x+box.width/2,cy=box.y+box.height/2,r=Math.hypot(x-cx,y-cy)/box.width;
    const turn=r>.324&&r<.53;
    start={x,y,cx,cy,id:event.pointerId,turn,last:Math.atan2(y-cy,x-cx)};
  };
  area.onpointermove=event=>{
    if(!start||event.pointerId!==start.id)return;
    const {x,y,cx,cy,turn,last}=start;
    const dx=event.clientX-x,dy=event.clientY-y;
    if(!suppress){
      if(Math.hypot(dx,dy)<8)return;
      area.setPointerCapture(event.pointerId);suppress=true;play(false);
      cancelAnimationFrame(frame);dial.classList.add('dragging');
    }
    if(turn){
      const next=Math.atan2(event.clientY-cy,event.clientX-cx);
      const delta=Math.atan2(Math.sin(next-last),Math.cos(next-last));
      start.last=next;rotate(angle-delta*12/Math.PI);
      select(Math.round(angle),{drag:true});
    }else{
      rotate(current-Math.max(-1,Math.min(1,dx/148)));
    }
  };
  function lift(e){
    if(!start||e.pointerId!==start.id)return;
    const {x,y,turn}=start;
    dial.classList.remove('dragging');start=null;
    if(!suppress)return;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(!turn&&e.type==='pointerup'&&Math.abs(dx)>Math.max(28,Math.abs(dy)))pick(current-Math.sign(dx));
    else settle(current);
    clearGesture=setTimeout(()=>{suppress=false},180);
  }
  area.onpointerup=area.onpointercancel=lift;
  area.addEventListener('click',e=>{if(suppress&&e.detail){e.stopPropagation();e.preventDefault()}},true);
  area.addEventListener('wheel',e=>{
    if(book.open||e.ctrlKey||Math.abs(e.deltaY)<7||e.timeStamp-(area.lastWheel||-1000)<550)return;
    area.lastWheel=e.timeStamp;pick(current+Math.sign(e.deltaY));
  },{passive:true});
}
makeDial();setupControls();gestures();play(false);
select(readHash(),{first:true});



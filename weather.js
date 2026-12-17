'use strict';
const weather=(()=>{
  const el=document.getElementById('weather'),ctx=el.getContext('2d');
  let w,h,scale,clock=0,index=0,last=0,start=0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const points=Array.from({length:190},()=>Array.from({length:5},Math.random));
  function layout(){
    w=innerWidth;h=innerHeight;
    const dpr=Math.min(window.devicePixelRatio||1,1.65);
    scale=Math.min(w,h)/740;
    el.width=w*dpr;el.height=h*dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  addEventListener('resize',layout);
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||e.buttons)return;
    el.parentNode.style.setProperty('--wind-x',(e.clientX/w-.5)*-16+'px');
    el.parentNode.style.setProperty('--wind-y',(e.clientY/h-.5)*-12+'px');
  },{passive:true});
  function petal(x,y,r,a,tone){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.scale(r,r*(.25+Math.abs(Math.cos(a*1.87))*.6));
    const wash=ctx.createLinearGradient(-1,0,1,.35);
    wash.addColorStop(0,tone[0]);wash.addColorStop(.47,tone[1]);wash.addColorStop(1,tone[2]);
    ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(-1,.05);
    ctx.bezierCurveTo(-.53,-.69,.74,-1.12,1,-.22);
    ctx.lineTo(.86,-.06);ctx.bezierCurveTo(1.18,.42,.43,1.15,-1,.05);ctx.fill();ctx.restore();
  }
  // A touch on the table sends the current season outward. Keep it behind the text.
  const touches=[];
  addEventListener('pointerdown',e=>{
    if(reduced.matches||!e.isPrimary||!e.target.closest('main')||e.target.closest('button'))return;
    touches.push([clock,e.clientX,e.clientY,index]);
    if(touches.length>4)touches.shift();
  });
  function impressions(t,colors){
    while(touches.length&&t-touches[0][0]>1.85)touches.shift();
    for(const [when,x,y,id] of touches){
      const age=(t-when)/1.85,fall=1-age;
      if([1,2,4,6,10,11,13,15,16].includes(id)){
        for(let i=0;i<3;i++){
          const d=age-i*.096;
          if(d<=0)continue;
          const radius=(1-(1-d)**2)*192*scale;
          ctx.beginPath();ctx.ellipse(x,y,radius,radius*.82,0,0,Math.PI*2);
          ctx.lineWidth=scale*(1+i*.4);ctx.strokeStyle='#ccf1ef';
          ctx.globalAlpha=.71*fall*fall;ctx.stroke();
        }
      }else{
        for(let j=0;j<9;j++){
          const angle=2.4*j+when;
          const spread=scale*(76+53*Math.cos(angle*3))*(1-fall**3);
          const px=x+Math.cos(angle)*spread+age*34,py=y+Math.sin(angle)*spread+age*age*(id===18?-202:136)*scale;
          ctx.globalAlpha=fall*.94;
          if(id===0||id===23||id===12||id===9||id===22)petal(px,py,scale*(7+j),angle+age*6,colors);
          else{
            ctx.beginPath();ctx.arc(px,py,(1.9+j*.31)*scale,0,Math.PI*2);
            ctx.fillStyle=id===18?'#ff7d28':id===20?'#fffbea':'#ffd47d';ctx.fill();
          }
        }
      }
    }
  }
  function draw(time){
    requestAnimationFrame(draw);
    if(time-last<31)return;
    const dt=Math.min((time-last)*.001,.06);last=time;
    if(reduced.matches||document.hidden){ctx.clearRect(0,0,w,h);return}
    clock+=dt;
    const t=clock,k=index;
    ctx.clearRect(0,0,w,h);
    const rain=[1,2,4].includes(k), glow=k===18, sugar=k===20,pond=[6,10,11,13,15].includes(k);
    const flake=[0,6,9,12,13,15,22,23].includes(k);
    const colors=k===0||k===6||k===23?['#8f3141','#d37386','#ffd0b9']:k===15||k===13?['#773517','#e6962c','#ffe470']:['#284b17','#91ad49','#d2d665'];
    for(let i=0;i<(rain?155:sugar?160:glow?98:62);i++){
      const [a,b,c,d,e]=points[i];
      const factor=c*c;
      const speed=rain?(.55+.4*c):glow?-.15-.15*c:sugar?.086+.14*c:.013+.058*c;
      const y=((b+t*speed+256)%1)*(h+80)-40;
      const x=((a+256+(rain?-1:1)*t*(.012+factor*.03))%1)*(w+160)-80+Math.sin(5*c+t*.94)*27;
      if(flake&&i<12){
        ctx.globalAlpha=.36+.58*e;
        petal(x,y,(7+factor*15)*scale,3*e+t*(.6+.86*d),colors);continue;
      }
      ctx.globalAlpha=(.4+.6*e)*(.43+.35*Math.sin(13*e+t*1.4));
      if(rain){
        ctx.globalAlpha*=.39;
        const len=scale*(16+d*39);
        ctx.strokeStyle='#d4f6ff';ctx.lineWidth=.46+factor;ctx.beginPath();
        ctx.moveTo(x,y);ctx.lineTo(x+len*(k===2?.34:.13),y-len);ctx.stroke();
        if(i<16){
          const p=(d+t*.67)%1;
          ctx.globalAlpha=.31*(1-p);ctx.beginPath();
          ctx.ellipse(w*b,h*a,(2+p*89)*scale,(2+p*60)*scale,0,0,Math.PI*2);ctx.stroke();
        }
        continue;
      }
      if(pond&&i<28){
        ctx.globalAlpha*=.38;ctx.fillStyle=k===11||k===15?'#ffcb61':'#cdfeff';
        ctx.beginPath();ctx.ellipse(a*w+16*Math.sin(t*1.3+b*71),b*h+5*Math.sin(t*2),scale*(1+17*factor),scale*(.65+e),0,0,Math.PI*2);ctx.fill();
        continue;
      }
      const r=scale*(.56+factor*(glow?3:2.1));
      ctx.fillStyle=glow?'#ff9131':sugar?'#fff9ee':'#f9d494';
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
      if(d>.58||glow){ctx.globalAlpha*=.16;ctx.beginPath();ctx.arc(x,y,r*2.83,0,Math.PI*2);ctx.fill()}
    }
    if(k===2){
      const flash=(t-start)%9;
      ctx.fillStyle='#cceaff';ctx.globalAlpha=.21*Math.exp(-Math.pow((flash-1.15)*8,2));ctx.fillRect(0,0,w,h);
    }
    impressions(t,colors);
    ctx.globalAlpha=1;
  }
  layout();requestAnimationFrame(draw);
  return {change(id){index=id;start=clock}};
})();


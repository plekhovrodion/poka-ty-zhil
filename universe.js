'use strict'
const $=id=>document.getElementById(id)
const canvas=$('space'),ctx=canvas.getContext('2d',{alpha:false}),atlas=new Image()
const {cos,sin,PI,sqrt,abs,min,max,floor,pow}=Math,tau=PI*2
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
let w,h,mobile,ratio,tex,time=0,scene=0,scrollPhase=0,roll=0,velocity=0,mesh,kind,weekCount=0,px=0,py=0
let bg=document.createElement('canvas'),neb=bg.getContext('2d')
let seed=7282
const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
const particles=Array.from({length:2100},()=>[tau*rand(),tau*rand(),rand()])
const clamp=n=>min(1,max(0,n)),smooth=n=>clamp(n)**2*(3-2*clamp(n))
function glow(g,x,y,r,color,level=1){
 const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,'transparent')
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=level;g.fillStyle=l;g.fillRect(x-r,y-r,2*r,2*r);g.restore()
}
function size(){
 w=innerWidth;h=innerHeight;mobile=matchMedia('(max-width:760px),(max-aspect-ratio:4/5)').matches;ratio=min(2,devicePixelRatio||1)
 canvas.width=bg.width=w*ratio;canvas.height=bg.height=h*ratio
 for(const g of [ctx,neb])g.setTransform(ratio,0,0,ratio,0,0)
 neb.fillStyle='#020510';neb.fillRect(0,0,w,h)
 let x=w*(mobile?.55:.72),y=h*(mobile?.22:.42)
 glow(neb,x,y,max(w,h)*.79,'#123366',.76)
 glow(neb,w*.1,h*.99,h*.76,'#122956',.42)
 for(let i=0;i<230;i++){
  let X=rand()*w,Y=y+(x-X)*.42+(rand()-.5)*.51*h
  glow(neb,X,Y,15+rand()*h*.21,i%3?'#1a386b':'#39286d',.045)
 }
 for(let i=0;i<w*h/470;i++){
  let X=rand()*w,Y=rand()*h,k=rand()
  neb.fillStyle='rgba(195,218,255,'+(.14+.65*k)+')';neb.fillRect(X,Y,.35+k,.35+k)
  if(k>.984)glow(neb,X,Y,6,'#74aeff',.7)
 }
 mesh=null
}
size()
atlas.onload=()=>{
 let m=document.createElement('canvas');m.width=m.height=2048
 const g=m.getContext('2d');g.drawImage(atlas,0,0,2048,2048);tex=g.getImageData(0,0,2048,2048).data
}
atlas.src='planets.webp'
const buffer=document.createElement('canvas'),b=buffer.getContext('2d')
// Orthographic ray/sphere intersections. Cache normals and lighting for a spinning globe.
function makeGlobe(type){
 const earth=type===0,sat=type===2,N=mobile?520:750
 buffer.width=buffer.height=N
 let map=b.createImageData(N,N),d=map.data,a=new Uint32Array(N*N),diff=new Float32Array(N*N),rim=new Float32Array(N*N),twilight=new Float32Array(N*N)
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  let x=(i+.5)*2/N-1,y=(j+.5)*2/N-1,z=sqrt(1-x*x-y*y)
  if(!z)continue
  let k=j*N+i,lon=Math.atan2(x,z)/tau+.5,lat=Math.asin(y)/PI+.5
  a[k]=((earth?0:1024)+floor((sat?.09+lat*.40:lat)*1018+3))*2048+floor(lon*2048)
  let l=-x*.55-y*.8+z*(earth?.055:.34)
  diff[k]=.023+1.23*pow(max(0,l),.66)
  rim[k]=pow(1-z,3)*(.22+max(0,l))*1.6
  twilight[k]=earth?pow(1-z,7)*max(0,-x*.36-y*.94)**22:0
  d[k*4+3]=255
 }
 let last=-1
 return turn=>{
  const q=(floor((turn+0.086)*2048)&2047)
  if(last===q)return
  last=q
  for(let n=0,v=0;n<a.length;n++,v+=4){
   let u=a[n];if(!u)continue
   let k=((u&~2047)+((u+q)&2047))*4,l=diff[n],r=rim[n],s=twilight[n]
   let R=tex[k],G=tex[k+1],B=tex[k+2]
   if(sat){R=R*.62+89;G=G*.57+78;B=B*.52+64}
   d[v]=R*l*(earth?.79:1)+r*(earth?76:250)+s*640+3
   d[v+1]=G*l*(earth?.97:1)+r*(earth?174:176)+s*312+7
   d[v+2]=B*l*(earth?1.22:1)+r*(earth?255:116)+s*145+17
  }
  b.putImageData(map,0,0)
 }
}
function orb(x,y,r,light,dark){
 const grad=ctx.createRadialGradient(x-r*.52,y-r*.56,.03*r,x,y,r)
 grad.addColorStop(0,light);grad.addColorStop(.82,dark);grad.addColorStop(1,'#111627')
 ctx.fillStyle=grad;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
}
function ring(r,front){
 ctx.save();ctx.scale(1,.285)
 for(let n=0;n<128;n++){
  let R=(1.24+n*.0089)*r;if(n>87&&n<94)continue
  ctx.lineWidth=.009*r;ctx.strokeStyle='rgba(255,217,168,'+(.45+.12*cos(n*4)+.09*sin(n*.45)+.15*sin(n*.08))+')'
  ctx.beginPath();ctx.arc(0,0,R,front?0:PI,front?PI:tau);ctx.stroke()
 }
 ctx.restore()
}
function satellite(r,a,front){
 ctx.save();ctx.rotate(-.43);let A=1.49*r,B=.44*r
 ctx.beginPath();ctx.ellipse(0,0,A,B,0,front?0:PI,front?PI:tau);ctx.lineWidth=.85;ctx.strokeStyle=front?'#ffdebac2':'#a0c6ff6a';ctx.stroke()
 if((sin(a)>0)===front){
  let x=A*cos(a),y=B*sin(a),s=.061*r*(1+sin(a)*.3)
  glow(ctx,x,y,s*2.7,'#aad4ff',.32);orb(x,y,s,'#ffecce','#20243a')
 }
 if(front){let x=-A*.81,y=B*.586;glow(ctx,x,y,17,'#ff8945');ctx.fillStyle='#ffe2a6';ctx.beginPath();ctx.arc(x,y,3.8,0,tau);ctx.fill()}
 ctx.restore()
}
function globe(type,r,a){
 let earth=type===0,sat=type===2,rot=sat?-.38:earth?-.52:.16
 if(sat)r*=.635
 if(earth)satellite(r,a,false)
 ctx.save();ctx.rotate(rot)
 if(sat)ring(r,false)
 const haze=ctx.createRadialGradient(-r*.035,-r*.035,r*.93,0,0,r*1.52)
 haze.addColorStop(0,earth?'#92dbff':'#ffce98');haze.addColorStop(.17,earth?'#388df65c':'#f6a05d39');haze.addColorStop(1,'#14244400')
 ctx.fillStyle=haze;ctx.fillRect(-r*1.6,-r*1.6,3.2*r,3.2*r)
 if(tex){
  if(!mesh||kind!==type){mesh=makeGlobe(type);kind=type}
  mesh(time*.006+roll+scrollPhase*.12);ctx.drawImage(buffer,-r,-r,r*2,r*2)
 }else orb(0,0,r,'#7fafff','#04071a')
 if(earth){
  let x=-r*.36,y=-r*.94
  glow(ctx,x,y,r*.54,'#ff7032',.5);glow(ctx,x,y,r*.16,'#ffb25f');glow(ctx,x,y,r*.062,'#fffada')
  ctx.save();ctx.translate(x,y);ctx.rotate(-.36);ctx.scale(1,.035);glow(ctx,0,0,r*.66,'#ffbd76');ctx.restore()
 }
 if(sat)ring(r,true)
 ctx.restore()
 if(earth)satellite(r,a,true)
}
function heart(r){
 let beat=1+.1*((1+cos(time*tau*70/60))*.5)**8,u=sin(time*.48+scrollPhase)*.75
 glow(ctx,0,0,r*1.4,'#c3241c',.48)
 ctx.save();ctx.globalCompositeOperation='lighter'
 for(let [a,b,k] of particles){
  let x=16*sin(a)**3,y=-(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))+2,z=6*sin(b)*sin(a)
  let f=(.86+.14*cos(b))*beat*r/(17-.29*(x*sin(u)+z*cos(u)))
  ctx.fillStyle='rgba(255,'+floor(70+k*100)+',90,'+(.28+k*.65)+')'
  ctx.fillRect((x*cos(u)-z*sin(u))*f,y*f,1+k*2,1+k*2)
 }
 ctx.restore()
}
function solar(r){
 ctx.rotate(-.29)
 let a=time*.42+scrollPhase*6,R=r*1.16
 for(let j=1;j<=4;j++){ctx.strokeStyle=j===3?'#ffe9cb94':'#b0cfea30';ctx.beginPath();ctx.ellipse(0,0,R*j/3,R*j/6,0,0,tau);ctx.stroke()}
 glow(ctx,0,0,r*1.2,'#ef4e10',.64);glow(ctx,0,0,r*.58,'#ff9b37');glow(ctx,0,0,r*.3,'#ffcf6a')
 ctx.fillStyle='#fff2c2';ctx.beginPath();ctx.arc(0,0,r*.165,0,tau);ctx.fill()
 for(let j=1;j<=4;j++){let v=a*3/j+j*2,x=R*j/3*cos(v),y=R*j/6*sin(v);orb(x,y,j===3?r*.082:r*.039,j===3?'#a1eeff':'#ffba7d',j===3?'#2358a6':'#933f20')}
}
function weeks(r){
 let cols=52,rows=Math.ceil((weekCount+1)/cols),gap=min(2.42*r/cols,1.94*r/rows)
 for(let i=0;i<=weekCount;i++){
 let X=(i%cols-25.5)*gap,Y=(floor(i/cols)-(rows-1)/2)*gap,now=i===weekCount
 if(now)glow(ctx,X,Y,16,'#ff8b3c')
 ctx.fillStyle=now?'#ffb979':i>weekCount*clamp(1.38+scrollPhase*2.9)?'#263553':'#b9daff'
 ctx.beginPath();ctx.arc(X,Y,now?4+.5*sin(time*4):gap*.29,0,tau);ctx.fill()
 }
}
let lastFrame=0
function render(ts){
 requestAnimationFrame(render)
 if(document.hidden||ts-lastFrame<30)return
 const dt=min(.08,(ts-lastFrame)/1000);lastFrame=ts
 if(!reduced){time+=dt;roll+=velocity*dt;velocity*=.942}
 updateScene()
 ctx.drawImage(bg,0,0,w,h)
 let x=mobile?w/2:w*.739,y=mobile?h*.26:h*.49
 let r=mobile?min(w*.342,h*.17):min(h*.344,w*.204)
 if(!document.body.classList.contains('flight')&&mobile){r=min(r,h*.156);y=max(150,h*(h<=740?.245:.26))}
 if(mobile&&scene===8){y=h*.238;r*=.79}
 let u=scrollPhase,zoom=abs(u),sh=reduced?0:u
 for(let i=0;i<270;i++){
  let [a,b,k]=particles[i],z=1-((time*.014+k+scrollY*.0003)%1)
  let X=x+cos(a)*w*.68/(.26+z),Y=y+sin(b)*h*.58/(.26+z)
  ctx.strokeStyle='rgba(203,222,255,'+(.35+.26*sin(a+time))+')'
  ctx.lineWidth=1.6*k+.5;ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X+(X-x)*zoom**5*.75+.7,Y+(Y-y)*zoom**5*.75+.7);ctx.stroke()
 }
 ctx.save();ctx.globalAlpha=1-smooth((zoom-.29)/.21)
 ctx.translate(x+px*10-sh*r*.64,y+py*8-sh*r*.35)
 ctx.rotate(sh*.35)
 r*=1+sh*.78
 if(scene===3)heart(r)
 else if(scene===4)solar(r)
 else if(scene===7)weeks(r)
 else globe(scene===5?1:scene===6?2:0,r,2.38+time*.068+scrollPhase*1.85+roll*4)
 ctx.restore()
}

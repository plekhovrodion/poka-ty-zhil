'use strict'
const inputs=['dd','mm','yyyy','hours','minutes'].map($)
const chapters=Array.from($('story').children),names=['Начало','Сутки','Сердце','Солнце','Юпитер','Сатурн','Недели','Финал']
const num=n=>n.toLocaleString('ru-RU'),age=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:n<.01?4:2})
const word=(n,a,b,c)=>n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c
const niceDate=d=>d.toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'}).replace(' г.',' года')
let started=0,born,withTime=false,centers=[],svh=innerHeight,lastSec=0,days,years,offset,active=-1
const nav=names.map((name,i)=>{
 const b=document.createElement('button');b.setAttribute('aria-label',name);b.title=name
 b.onclick=()=>window.scrollTo({top:centers[i],behavior:reduced?'instant':'smooth'})
 $('trail').append(b);return b
})
function measure(){
 if(!started)return
 svh=chapters.at(-1).offsetHeight
 centers=chapters.map(s=>s.offsetTop+s.offsetHeight/2-svh/2)
}
window.addEventListener('resize',()=>{size();measure()})
history.scrollRestoration='manual'
$('more').onclick=()=>{
 withTime=!withTime;$('clock').hidden=!withTime
 $('more').textContent=withTime?'Убрать время':'+ Время рождения'
 $('more').setAttribute('aria-expanded',withTime)
 if(withTime&&inputs[2].value)inputs[3].focus()
 if(!withTime)inputs[3].value=inputs[4].value=''
 $('error').textContent=''
}
inputs.forEach((el,i)=>{
 el.oninput=()=>{
 let s=el.value.replace(/\D/g,'');$('error').textContent=''
 if(i===0&&s.length>=8){
  if(s.length>=12&&!withTime)$('more').click()
  inputs.forEach((x,j)=>x.value=s.slice([0,2,4,8,10][j],[2,4,8,10,12][j]));return
 }
 let len=i===2?4:2;el.value=s.slice(0,len);if(s.length===len&&i<(withTime?4:2))inputs[i+1].focus()
 }
 el.onkeydown=e=>{if(e.key==='Backspace'&&!el.value&&i)inputs[i-1].focus()}
 el.onfocus=()=>el.select()
 el.onblur=()=>{if(i!==2&&el.value)el.value=el.value.padStart(2,'0')}
})
document.querySelector('.inputs').onclick=e=>{if(e.target.tagName!=='INPUT')(inputs.slice(0,withTime?5:3).find(x=>!x.value)||inputs[0]).focus()}
$('audio').onclick=async()=>{
 let song=$('ambience');song.volume=.44
 if(song.paused){try{await song.play()}catch{return}}else song.pause()
 $('audioLabel').textContent=song.paused?'Без звука':'Музыка'
 $('audio').setAttribute('aria-pressed',!song.paused)
}
function home(){
 started=0;scene=0;scrollPhase=roll=velocity=0;active=-1
 $('story').hidden=$('trail').hidden=true;$('launch').hidden=false
 document.body.classList.remove('flight');window.scrollTo(0,0);size()
}
$('again').onclick=$('restart').onclick=home
function birthdayAfter(period){
 const n=floor(years/period)+1,when=new Date(born.getTime()+n*period*365.2425*86400000)
 return 'Следующий местный день рождения — '+niceDate(when)+'.'
}
document.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 let [d,m,y,hr,mi]=inputs.map(el=>Number(el.value)),date=new Date(y,m-1,d,hr,mi),now=Date.now()
 if(y<1900||!d||!m||date.getMonth()!==m-1||date.getDate()!==d||date>now||hr>23||mi>59||withTime&&(!inputs[3].value||!inputs[4].value)){
 $('error').textContent='Проверь дату с 1900 года по сегодня и время.';return
 }
 document.activeElement.blur();born=date;started=now;lastSec=0
 days=floor((now-born)/86400000);years=(now-born)/31556952000;weekCount=floor(days/7)
 $('birthday').textContent=niceDate(born)+(withTime?' · '+born.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'')
 $('origin').textContent='В этот день ты появился на свет. С тех пор Земля ни на секунду не останавливалась. Проследим твой путь вместе с ней.'
 $('days').textContent=num(days);$('dayUnit').textContent=word(days,'день','дня','дней')+' с рождения'
 $('laps').textContent=age(years);$('lapUnit').textContent=(Number.isInteger(+years.toFixed(2))?word(Math.round(years),'оборот','оборота','оборотов'):'оборота')+' вокруг Солнца'
 $('distance').textContent='Твой путь по орбите — около '+num(Math.round(years*940000000))+' км.'
 $('jupiter').textContent=age(years/11.862);$('saturn').textContent=age(years/29.457)
 $('jupText').textContent=birthdayAfter(11.862);$('satText').textContent=birthdayAfter(29.457)
 $('weeks').textContent=num(weekCount);$('weekUnit').textContent=word(weekCount,'полная неделя','полные недели','полных недель')
 $('story').hidden=$('trail').hidden=false;$('launch').hidden=true
 document.body.classList.add('flight');window.scrollTo(0,0);size();measure()
 canvas.animate([{opacity:.18},{opacity:1}],{duration:reduced?0:1000})
 roll=-.045;velocity=.28
}
function updateScene(){
 if(!started)return
 let now=Date.now(),secs=floor((now-born)/1000)
 if(lastSec!==secs){
  lastSec=secs
  $('seconds').textContent=num(secs)+' '+word(secs,'секунда','секунды','секунд')+' с рождения'+(withTime?'':' · считаем от полуночи')
  $('beats').textContent=num(floor(secs*70/60))
  $('final').textContent='Земля пролетела ещё около '+num(Math.round((now-started)*.02978))+' км. Ты вернулся к той же планете, но уже в другой точке её орбиты.'
 }
 const Y=max(0,scrollY)
 let pos=0
 for(let j=1;j<centers.length;j++){if(Y>=centers[j-1])pos=j-1+clamp((Y-centers[j-1])/(centers[j]-centers[j-1]))}
 let n=Math.round(pos);scene=n+1;scrollPhase=pos-n
 if(active!==n){nav.forEach((b,j)=>b.setAttribute('aria-current',j===n));active=n}
 chapters.forEach((section,j)=>{
 let u=pos-j,el=section.firstElementChild,alpha=1-smooth((abs(u)-.16)/.33)
 el.style.opacity=alpha;el.style.visibility=alpha===0?'hidden':'visible'
 if(!alpha)return
 const center=mobile?min(svh*.697,svh-48-el.offsetHeight/2):svh*.50
 el.style.transform='translate3d(0,'+(Y-centers[j]+center-svh*.50-(reduced?0:u*svh*.3))+'px,0)'
 })
}
let prevX
addEventListener('pointerdown',e=>{if(e.target.closest('button,input,form'))return;prevX=e.clientX})
addEventListener('pointermove',e=>{
 if(!reduced){px=e.clientX/w-.5;py=e.clientY/h-.5}
 if(prevX==null)return
 let change=(prevX-e.clientX)/w*.58;roll+=change;velocity=change*4;prevX=e.clientX
})
for(const evt of ['pointerup','pointercancel','blur'])addEventListener(evt,()=>prevX=null)
$('share').onclick=async()=>{
 let poster=document.createElement('canvas'),g=poster.getContext('2d')
 poster.width=1080;poster.height=1920
 g.fillStyle='#030717';g.fillRect(0,0,1080,1920)
 let d=mobile?.238:.49,sz=min(canvas.width,canvas.height*d*2),X=canvas.width*(mobile?.5:.739)-sz/2
 g.drawImage(canvas,X,canvas.height*d-sz/2,sz,sz,0,0,1080,1080)
 const shade=g.createLinearGradient(0,780,0,1080);shade.addColorStop(0,'#03071700');shade.addColorStop(1,'#030717');g.fillStyle=shade;g.fillRect(0,780,1080,300)
 function line(text,y,f,c='#fff6ed'){g.font='600 '+f+'px Onest, Arial';g.fillStyle=c;g.textAlign='center';g.fillText(text,540,y,960)}
 line('П О К А   Т Ы   Ж И Л',1010,38,'#ffb17a');line(num(days),1240,168);line($('dayUnit').textContent,1320,60)
 line('Мой возраст в годах других планет',1490,43,'#ffbb8b')
 line('Юпитер   '+$('jupiter').textContent+'     Сатурн   '+$('saturn').textContent,1585,51)
 line('ОРБИТА   /   '+new Date().toLocaleDateString('ru-RU'),1810,32,'#c4d6ee')
 const blob=await new Promise(resolve=>poster.toBlob(resolve,'image/png'))
 if(!blob)return
 const url=URL.createObjectURL(blob),card=$('postcard'),file=new File([blob],'orbita.png',{type:'image/png'})
 $('image').src=url
 $('save').href=url
 $('send').hidden=!navigator.canShare?.({files:[file]})
 $('send').onclick=async()=>{
  try{await navigator.share({files:[file],title:'Пока ты жил'})}
  catch(err){if(err.name!=='AbortError')$('save').focus()}
 }
 card.onclose=()=>{URL.revokeObjectURL(url);$('image').removeAttribute('src');$('save').removeAttribute('href');$('send').onclick=null}
 $('dismiss').onclick=()=>card.close()
 card.showModal()
}
requestAnimationFrame(render)
// Settle on a readable chapter if the gesture ended mid-transition.
let settle,holding=false
function settleFlight(){
 clearTimeout(settle)
 settle=setTimeout(()=>{
  if(!started||holding||abs(scrollPhase)<.235||reduced)return
  window.scrollTo({top:centers[active],behavior:'smooth'})
 },340)
}
addEventListener('scroll',settleFlight,{passive:true})
addEventListener('touchstart',()=>{holding=true},{passive:true})
for(const event of ['touchend','touchcancel'])addEventListener(event,()=>{holding=false;settleFlight()},{passive:true})

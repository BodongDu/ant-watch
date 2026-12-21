'use strict';
const $=s=>document.getElementById(s), api=window.MARKET_API, now=()=>Date.now()/1000;
const num=(n,sign=false)=>n==null||!Number.isFinite(n)?'—':(sign&&n>0?'+':'')+n.toFixed(2);
const pct=x=>num(x,true)+'%';
const hm=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const hk=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Hong_Kong',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const et=t=>hm.format(t*1000), local=t=>hk.format(t*1000);
function set(id,v,style){const e=$(id);e.textContent=v;if(style!==undefined)e.className=style}
const direction=n=>n>0?'pos':n<0?'neg':'';
let state,mode='line',cursor=null,lastID,fetching=false,toastTimer,sound,sw,sub,active=false;
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const apple=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const supported='Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator&&isSecureContext&&(!apple||installed);
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,12500)}
function beep(){if(!$('sound').checked||!sound)return;for(const [i,f] of [580,795].entries()){const osc=sound.createOscillator(),g=sound.createGain(),t=sound.currentTime+i*.18;osc.frequency.value=f;g.gain.setValueAtTime(.14,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);osc.connect(g).connect(sound.destination);osc.start(t);osc.stop(t+.33)}}
$('sound').onchange=async()=>{try{if($('sound').checked){sound=sound||new (window.AudioContext||window.webkitAudioContext)();await sound.resume();beep()}}catch{$('sound').checked=false;feedback('当前环境不支持提示音',true)}};
function render(){
 const q=state.quote;if(!q?.line?.length)throw Error('暂无分钟数据');
 const clock=Number(state.server)||now(),closed=q.stage==='closed'||clock>q.end+45;
 const stale=new Set(q.delayed||[]);
 if(clock-q.asof>115)stale.add('ANT');
 if(clock-q.benchTime>115)stale.add('QQQ');
 if(Math.abs(q.asof-q.benchTime)>95)stale.add(q.asof<q.benchTime?'ANT':'QQQ');
 const delayed=!closed&&(!q.live||stale.size>0);
 const which=[...stale].join('、')||'两路行情';
 const fresh=stale.size===1?(stale.has('QQQ')?'ANT':'QQQ'):'';
 const issue=which+' 报价滞后'+(fresh?'，'+fresh+' 仍在更新':'')+'。暂停判断，数据同步后自动恢复。';
 $('banner').hidden=!delayed;set('banner',issue);
 set('session',closed?'已收盘':q.stage==='pre'?'盘前':'盘中',closed?'off':'');
 set('date',q.day.slice(5).replace('-','/')+' 美东');set('updated','ANT '+local(q.asof)+' 港时');
 set('feedTimes','报价时间（港时）　ANT '+local(q.asof)+'　·　QQQ '+local(q.benchTime));
 set('price',num(q.price));set('move',num(q.price-q.prev,true)+'  ('+pct(q.pct)+')',direction(q.pct));
 document.title=num(q.price)+'  ANT · 盯盘';
 for(const [id,k] of [['hi','high'],['lo','low'],['prev','prev'],['qprice','qqq'],['vwap','vwap']])set(id,num(q[k]));
 set('qmove',pct(q.qpct),direction(q.qpct));set('gap',delayed?'等待同步':num(q.pct-q.qpct,true)+' 个百分点',delayed?'':direction(q.pct-q.qpct));
 for(const [id,price] of [['up',155.99],['mid',150],['down',146.08]])set(id,pct((price/q.price-1)*100));
 const pre=q.stage==='pre',bars=q.bars.slice(-2);
 while(bars.length<2)bars.unshift(null);
 for(const [i,b] of bars.entries()){
  set('t'+i,b?et(b.t):'—');
  for(const [n,k] of ['p','g','v'].entries()){
   const hit=b?.ok[n];let text='—';
   if(b&&n===0)text=num(b.p);if(b&&n===1)text=num(b.gap,true);
   if(n===2)text=pre?'盘前不计':b?.w?num(b.w):'—';
   set(k+i,(hit===true?'✓ ':'')+text,hit===true?'pass':hit===false?'fail':'wait')
  }
 }
 const today=state.events.filter(e=>e.id.startsWith(q.day));
 const current=today[0]?.kind;
 const passed=bars.filter(b=>b&&b.ok.slice(0,pre?2:3).every(Boolean)).length;
 let name='等待回调',desc='连续两根收在 $150 下方，且相对昨收的表现均弱于 QQQ。',style='';
 if(!pre)desc='还需连续两根收在正盘 VWAP 下方。绿色勾号表示该项达标。';
 if(passed) {name=passed+' / 2 根达标';desc=passed===2?'等待最新报价核验。':'等待连续两根已收盘的 5 分钟线同时满足条件。'}
 if(current==='pre'){name=pre?'盘前已预警':'盘前曾预警';style='pre';desc=pre?'正盘开盘后重新计数，盘前信号仅供观察。':'等待正盘两根 5 分钟线确认，须同时低于 VWAP。'}
 if(current==='confirm'){name='已触发回调确认';style='confirm';desc=et(today[0].t)+' 美东触发。'+(q.trigger==='confirm'?'当前条件仍满足。':'当前条件已变化，查看下方记录。')}
 if(current==='cancel'){name='此前信号已失效';style='cancel';desc='已连续两根收复 $155.99，本交易日停止重复提醒。'}
 if(!q.valid&&!current){name='等待完整数据';desc='等待两根同步收盘的 5 分钟线与所需成交量。'}
 if(!q.valid&&q.missing?.length){name='等待补齐收盘价';desc=q.missing.join('、')+' 缺少已收盘的 5 分钟数据。继续获取新报价，暂不触发提醒。'}
 if(delayed||closed){name=closed?'本时段已结束':'等待行情同步';desc=closed?'显示最近交易时段的行情和信号。':which+' 延迟，保留上次有效的收盘记录。';style=''}
 const native=[...new Set(bars.flatMap(b=>b?.via||[]))];
 $('via').hidden=!native.length;set('via',native.join('、')+' 缺失的分钟收盘价已用同一时段的 5 分钟收盘价核对。');
 set('signalName',name);set('signalDesc',desc);$('result').className='result '+style;
 const events=$('events');
 if(state.events.length){
  events.replaceChildren();
  for(const e of state.events){
   const row=document.createElement('div');row.className='event';
   const h=document.createElement('div');h.className='row';const b=document.createElement('b');b.textContent=e.title;
   const t=document.createElement('small');t.textContent=new Date((e.t+28800)*1000).toISOString().slice(5,10)+' '+local(e.t).slice(0,5);
   const p=document.createElement('p');p.textContent=e.body;h.append(b,t);row.append(h,p);events.append(row)
  }
  const event=state.events[0];
  if(lastID!==undefined&&event.id!==lastID&&!delayed&&!closed&&now()-event.t<185){toast(event.title+' · '+event.body);beep()}
 }
 lastID=state.events[0]?.id||'';draw();
}
const canvas=$('chart'),ctx=canvas.getContext('2d');
function draw(){
 if(!state?.quote?.line?.length)return;
 const q=state.quote,cmp=mode==='compare',w=canvas.clientWidth,h=canvas.clientHeight,ratio=window.devicePixelRatio||1;
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
 let rows=q.line;
 if(mode==='five'){const grouped=new Map();for(const r of rows){const t=Math.floor(r[0]/300)*300;if(t+300<=Math.min(q.asof,q.benchTime)&&r[0]===t+240)grouped.set(t,[t+300,...r.slice(1)])}rows=[...grouped.values()]}
 const data=rows.map(([t,p,b,v])=>[t,cmp?(p/q.prev-1)*100:p,cmp?(b?(b/q.qprev-1)*100:null):v]);
 if(!data.length){ctx.fillStyle='#c3ced7';ctx.fillText('等待首根 5 分钟线收盘',10,38);return}
 const curve=cmp||data.some(r=>r[2]!=null);
 const vals=data.flatMap(r=>r.slice(1).filter(x=>x!=null));let lo=Math.min(...vals),hi=Math.max(...vals);
 if(!cmp&&lo-150<Math.max(hi-lo,1.2)&&150-hi<Math.max(hi-lo,1.2)){lo=Math.min(lo,150);hi=Math.max(hi,150)}
 if(cmp){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 const pad=Math.max((hi-lo)*.105,.055);lo-=pad;hi+=pad;
 const end=w-(cmp?54:49),bottom=h-28,top=9,t0=data[0][0],t1=data.at(-1)[0];
 const X=t=>4+(t-t0)/Math.max(t1-t0,1)*(end-8),Y=p=>top+(hi-p)/(hi-lo)*(bottom-top);
 function stroke(x1,y1,x2,y2,color,dash=[]){ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([])}
 ctx.font='11px -apple-system, Arial, sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
 for(let i=0;i<5;i++){const v=hi-(hi-lo)*(i+.35)/4.7,y=Y(v);stroke(0,y,end,y,'#ffffff17');ctx.fillStyle='#a2b4c7';ctx.fillText(num(v)+(cmp?'%':''),w-1,y)}
 if(!cmp&&lo<=150&&hi>=150)stroke(0,Y(150),end,Y(150),'#ecc680ab',[5,4]);
 for(let i=0;i<(w<430?4:6);i++){const f=i/(w<430?3:5),t=t0+(t1-t0)*f;ctx.fillStyle='#a3b6c9';ctx.textAlign=f===0?'left':f===1?'right':'center';ctx.fillText(et(t),X(t),h-9)}
 function path(ix,color,fill){
  const points=data.filter(r=>r[ix]!=null);if(!points.length)return;
  ctx.beginPath();for(const [i,r] of points.entries()){const xx=X(r[0]),yy=Y(r[ix]);if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)}
  ctx.strokeStyle=color;ctx.lineWidth=fill?2.2:1.7;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
  const last=points.at(-1),x=X(last[0]),y=Y(last[ix]);
  if(fill){const g=ctx.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#46e1b537');g.addColorStop(1,'#46e1b500');ctx.lineTo(x,bottom);ctx.lineTo(X(points[0][0]),bottom);ctx.closePath();ctx.fillStyle=g;ctx.fill()}
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill()
 }
 path(2,'#f0bd75',false);path(1,'#57dfba',true);
 $('second').hidden=!curve&&(lo>150||hi<150);$('second').lastChild.textContent=cmp?'QQQ':curve?'VWAP':'150 观察线';
 $('second').firstChild.style.borderBottomStyle=curve?'solid':'dashed';
 const tip=$('tip');tip.hidden=cursor==null;
 if(cursor!=null){const row=data.reduce((a,b)=>Math.abs(X(a[0])-cursor)<Math.abs(X(b[0])-cursor)?a:b);
  const x=X(row[0]);stroke(x,0,x,bottom,'#dce9f47a',[3,3]);ctx.fillStyle='#ecfffa';ctx.beginPath();ctx.arc(x,Y(row[1]),4,0,Math.PI*2);ctx.fill();
  tip.textContent=et(row[0])+' ET\nANT  '+(cmp?pct(row[1]):'$'+num(row[1]))+(row[2]!=null?'\n'+(cmp?'QQQ  '+pct(row[2]):'VWAP  '+num(row[2])):'');
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x<w/2?x+9:x-tip.offsetWidth-9))+'px'
 }
}
for(const type of ['pointermove','pointerdown'])canvas.addEventListener(type,e=>{cursor=e.clientX-canvas.getBoundingClientRect().left;draw()});
for(const type of ['pointerleave','pointercancel','pointerup'])canvas.addEventListener(type,()=>{cursor=null;draw()});
new ResizeObserver(draw).observe(canvas);
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{mode=el.dataset.mode;cursor=null;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b===el));draw()});
async function request(path,body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),13000);
 try{
 const res=await fetch(api+'/api/'+path,{cache:'no-store',credentials:'omit',signal:ctrl.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const json=await res.json();if(!res.ok)throw Error(json.message||'服务暂不可用');return json
 }finally{clearTimeout(timer)}
}
async function refresh(manual=false){
 if(fetching)return;fetching=true;$('refreshBtn').disabled=true;
 try{const v=await request('state');if(!v.quote?.line?.length)throw Error('行情未就绪');state=v;render();if(manual)toast('已刷新 · '+local(v.quote.asof)+' 港时')}
 catch{set('session','连接中断','off');set('gap','等待同步','');set('banner','连接暂时中断，自动重试中。请勿依据旧报价判断。');$('banner').hidden=false;set('signalName','监测数据不可用');set('signalDesc','无法获取最新信号，请稍后重试。');set('updated','等待连接')}
 finally{fetching=false;$('refreshBtn').disabled=false}
}
$('refreshBtn').onclick=()=>refresh(true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});window.addEventListener('online',()=>refresh());
setInterval(()=>{if(!document.hidden)refresh()},15000);refresh();
function feedback(msg,error=false){set('feedback',msg,error?'error':'')}
function settings(){
 $('install').hidden=!apple||installed;
 $('pairArea').hidden=$('enable').hidden=active||!supported;
 $('registered').hidden=!active;
 $('notify').classList.toggle('on',active);
 set('notifyText',active?'提醒已开启':'开启提醒');
 set('pushInfo',active?'已绑定此设备。盘前预警、正盘回调确认与信号失效，每类每个交易日最多推送一次。':supported?'允许通知后，后台会在交易日发送预警、确认和失效提醒。关闭标签页后仍可接收，实际送达受系统设置影响。':'当前浏览器只能在页面打开时提示。请用支持 Web Push 的系统浏览器打开。')
}
function openDialog(rules){
 $('explain').hidden=!rules;$('settings').hidden=rules;set('sheetTitle',rules?'判定规则':'提醒设置');feedback('');settings();$('sheet').showModal()
}
$('rules').onclick=()=>openDialog(true);$('notify').onclick=$('help').onclick=()=>openDialog(false);
$('exit').onclick=()=>$('sheet').close();
$('sheet').onclick=e=>{if(e.target===$('sheet')&&e.clientX<$('sheet').getBoundingClientRect().left)$('sheet').close()};
function appKey(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0))}
async function push(action){
 const pin=$('pin').value.trim();
 if(action==='add'&&!/^\d{8}$/.test(pin))return feedback('请填写 8 位配对码。',true);
 if(!sw||!state?.key)return feedback('推送服务尚未就绪，请刷新页面。',true);
 const btns=[$('enable'),$('remove'),$('test')];btns.forEach(b=>b.disabled=true);feedback('正在连接推送服务…');
 try{
  if(action==='add'){
   const permission=await Notification.requestPermission();
   if(permission!=='granted')throw Error('未获得通知权限，请在系统或浏览器设置中允许通知。');
   sub=await sw.pushManager.getSubscription()||await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:appKey(state.key)})
  }
  if(!sub)throw Error('未找到有效订阅，请重新开启。');
  const r=await request('push',{action,sub,pin});
  if(action==='remove'){await sub.unsubscribe();sub=null;active=false}else{active=true;$('pin').value=''}
  settings();feedback(r.message);
 }catch(e){feedback(e.name==='Error'?e.message:'暂时无法连接推送服务，请检查浏览器权限或稍后重试。',true)}
 finally{btns.forEach(b=>b.disabled=false)}
}
$('enable').onclick=()=>push('add');$('test').onclick=()=>push('test');$('remove').onclick=()=>push('remove');
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(async reg=>{
  sw=reg;if(!supported)return;
  sub=await sw.pushManager.getSubscription();
  if(sub){active=(await request('push',{action:'status',sub})).active;settings()}
 }).catch(()=>feedback('浏览器未能连接推送服务。',true))
}

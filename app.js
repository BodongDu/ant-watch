'use strict';
let api=window.MARKET_API;
const $=s=>document.getElementById(s), now=()=>Date.now()/1000;
const num=(n,sign=false)=>n==null||!Number.isFinite(n)?'—':(sign&&n>0?'+':'')+n.toFixed(2);
const pct=x=>num(x,true)+'%';
const hm=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const hk=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Hong_Kong',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const et=t=>hm.format(t*1000), local=t=>hk.format(t*1000);
function set(id,v,style){const e=$(id);e.textContent=v;if(style!==undefined)e.className=style}
const direction=n=>n>0?'pos':n<0?'neg':'';
let state,mode='minute',antMode='minute',otherMode='line',cursor=null,lastID,fetching=false,toastTimer,sound,sw,sub,active=false;
const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const apple=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const supported='Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator&&isSecureContext&&(!apple||installed);
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,12500)}
function beep(){if(!$('sound').checked||!sound)return;for(const [i,f] of [580,795].entries()){const osc=sound.createOscillator(),g=sound.createGain(),t=sound.currentTime+i*.18;osc.frequency.value=f;g.gain.setValueAtTime(.14,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);osc.connect(g).connect(sound.destination);osc.start(t);osc.stop(t+.33)}}
$('sound').onchange=async()=>{try{if($('sound').checked){sound=sound||new (window.AudioContext||window.webkitAudioContext)();await sound.resume();beep()}}catch{$('sound').checked=false;feedback('当前环境不支持提示音',true)}};
const wan=v=>Number.isFinite(v)?(v/10000).toFixed(1):'—';
function flowPanel(q,delayed,closed,cancelled){
 const f=q.flow;
 const last=f?.recent?.at(-1),next=f?.next,phase=f?.phase||0;
 const labels=['$150','$149.27–150','跌破前低'];
 [...$('steps').children].forEach((node,i)=>{
  const hit=i<phase;
  node.className=hit?'done':i===phase&&f?.active&&!cancelled&&!delayed&&!closed?'watch':'';
  node.querySelector('i').textContent=hit?'✓':i+1;
  set('step'+(i+1),hit?et(f.steps[i])+' ET':i===2&&phase===2?'$'+num(f.floor):labels[i])
 });
 let name=['等待放量跌破','已放量跌破 $150','缩量反抽失败','反抽后再次放量破低'][phase];
 let desc=['至少 1.5 倍量，收阴且收在振幅下三分之一，同时低于 VWAP、弱于 QQQ。','观察能否缩量反抽至 $149.27–150，并再次收在 $150 下方。','等待放量收破 $'+num(f?.floor)+'，且弱于 QQQ。','三步均已出现。正盘收回 $150 将重置序列。'][phase];
 let style=phase===3?'finished':phase?'tracking':'';
 if(f?.hits?.includes('reclaim')){name='已收复 $150';desc='本轮破位序列重置，等待下一次放量跌破。'}
 if(!f?.ready){name='历史量能待核实';desc='暂无完整的同期基准，价格提醒独立运行。';style=''}
 else if(q.stage==='pre'){name='盘前仅监测价格';desc='正盘从美东 09:30 开始，首根成交量在 09:31 收盘后核对。'}
 else if(!last){name='等待首根收盘';desc='只使用已收盘的 1 分钟线。'}
 else if(!f.active){name='等待完整量价数据';desc='成交量、历史基准或同步价格不足，暂停判断。';style=''}
 if(cancelled){name='当日提醒已失效';desc='已收复 $155.99，下一交易日重新监测。';style=''}
 if(delayed||closed){name=closed?'正盘结束':'等待行情同步';desc=closed?'显示最后一组可用数据。':'本次暂不触发量价提醒。';style=''}
 set('flowName',name);set('flowDesc',desc);$('flowName').parentElement.className='flowStatus '+style;
 if(q.extended&&!closed&&!delayed&&!cancelled&&q.stage==='regular'&&f?.active){
  name='已远离首次破位区';desc='不再按首次跌破 $150 提醒。'+(f.support===2?'已出现下方反抽失败。':'跟踪 $145.60–146.08 反抽与 QQQ 的强弱。');
  set('flowName',name);set('flowDesc',desc);$('flowName').parentElement.className='flowStatus tracking'
 }
 const slot=last?last.t-60:next?.t;
 set('volTime',slot?et(slot)+'–'+et(slot+60)+' 美东':'1 分钟成交量');
 set('volBadge',last?'已收盘 · 万股':'开盘参考 · 万股');
 const med=last?last.median:next?.median;
 const vals=last?[wan(last.vol),wan(med),last.ratio==null?'—':num(last.ratio)+'×']:[wan(med),wan(med*1.5||null),wan(med*2||null)];
 const heads=last?['实际成交','同期中位数','成交量倍数']:['同期中位数','1.5 倍放量','2 倍放量'];
 heads.forEach((x,i)=>{set('label'+i,x);set('val'+i,vals[i],i===2&&last?.ratio>=1.5?'pos':'')});
 const info=[];
 if(last?.ratio>=2)info.push('强放量');else if(last?.ratio>=1.5)info.push('放量');
 if(last&&next?.median&&!closed)info.push('下一根 '+et(next.t)+'–'+et(next.t+60)+' 的 1.5 倍门槛为 '+wan(next.median*1.5)+' 万股');
 set('volNext',info.join(' · '));
 set('supportState',f?.support===2?'下方支撑反抽失败，QQQ 同跌。':f?.support===1?'已收破 $145.60，观察反抽。':'下方支撑观察区间 $145.60–146.08。');
 const body=$('benchRows');body.replaceChildren();
 for(const row of f?.opening||[]){
  const tr=document.createElement('tr');
  for(const x of [et(row.t)+'–'+et(row.t+60),wan(row.median),wan(row.median*1.5||null),wan(row.median*2||null)]){
   const td=document.createElement('td');td.textContent=x;tr.append(td)
  }
  body.append(tr)
 }
 $('volDetails').hidden=!body.childElementCount
}

const names={ANT:'Anthropic',NBIS:'Nebius Group',LITE:'Lumentum'};
const symbols=Object.keys(names);
const chosen=()=>symbols.includes(location.hash.slice(1))?location.hash.slice(1):'ANT';
let selected=chosen(),positions={},privateReady=false,profileRequest=0,editing='',positionIDs={};
const monitored=(sym=selected)=>state?.monitor?.items?.[sym];
function currentQuote(sym=selected){
 if(sym!=='ANT')return state?.watch?.[sym];
 const q=state?.quote,s=monitored('ANT');
 if(!q||!s||s.status==='closed'||s.asof<=q.asof||!s.price||s.asof>=q.end)return q;
 return {...q,price:s.price,source:s.source,asof:s.asof,pct:100*(s.price/q.prev-1),minuteAsOf:q.asof,live:state.server-s.asof<=115}
}
function showGuard(){
 const m=state?.monitor,g=monitored(),b=g?.book;
 const ok=!!m?.heartbeat&&Math.abs(state.server-m.heartbeat)<=40;
 const fresh=ok&&b&&state.server-b.asof<=115;
 $('book').hidden=!fresh;
 if(fresh){
  set('bid',num(b.bid));set('ask',num(b.ask));set('bookTime',local(b.asof))
 }
 $('guardInfo').hidden=!g;
 if(!g)return;
 const retry=g.lastAttempt&&state.server-g.lastAttempt<=150;
 const back=g.recovered&&state.server-g.recovered<90;
 const status={closed:'当前休市',disconnected:'行情源连接异常',book_only:'盘口更新 · 等待新成交',waiting:'等待新成交',minute_lag:'分钟线滞后',checking:'正在补查成交',ok:back?'成交已恢复':'自动巡检正常'};
 set('guardLabel',ok?status[g.status]||'正在核对':'后台巡检待恢复');
 $('guardInfo').classList.toggle('warn',!ok||!['ok','closed'].includes(g.status));
 const recheck=ok&&retry&&!['ok','closed'].includes(g.status);
 set('guardTime',ok?(recheck?'补查 '+local(g.lastAttempt):'巡检 '+local(m.heartbeat)):'自动重连中')
}
const isClosed=q=>q.stage==='closed'||state.server>q.end+45;
const isBehind=q=>!isClosed(q)&&(!q.live||state.server-q.asof>115);
const recentCheck=q=>q.checked&&state.server-q.checked<=50;
const lagLabel=q=>q?.stage==='pre'&&recentCheck(q)?'待新报价':'行情延迟';
function ageLabel(seconds){
 const age=Math.max(0,Math.floor(seconds));
 if(age<60)return age+' 秒前';
 if(age<3600)return Math.floor(age/60)+' 分 '+age%60+' 秒前';
 return Math.floor(age/3600)+' 小时前'
}
function showSources(q){
 const closed=isClosed(q);
 set('sourceLabel',(q.source||'Yahoo Finance')+' · '+(closed?'最近时段':ageLabel(state.server-q.asof)));
 set('checkedAt',q.checked?'核对 '+local(q.checked):'等待核对');
 const rows=$('sourceRows');rows.replaceChildren();
 const providers=q.feeds||[{source:q.source||'Yahoo Finance',asof:q.asof,checked:q.checked}];
 const cells=(strs,cls)=>{
  const row=document.createElement('div');row.className='providerRow '+cls;
  for(const str of strs){const span=document.createElement('span');span.textContent=str;row.append(span)}
  rows.append(row)
 };
 cells(['来源','报价时间','核对成功'],'providerHead');
 for(const f of [...providers].sort((a,b)=>b.asof-a.asof)){
  cells([f.source,local(f.asof),f.checked?local(f.checked):'—'],f.source===q.source?'chosenFeed':'')
 }
}
function tabs(){
 for(const sym of symbols){
  const q=currentQuote(sym);
  $('tab'+sym).setAttribute('aria-pressed',sym===selected);
  set('tabQuote'+sym,!q?'待更新':isBehind(q)?num(q.price)+'\n'+lagLabel(q):num(q.price)+'\n'+pct(q.pct),q&&!isBehind(q)?direction(q.pct):'late')
 }
}
function switchStock(){
 selected=chosen();cursor=null;$('tip').hidden=true;
 const long=selected!=='ANT';
 $('fastStrip').hidden=$('minuteMode').hidden=long;
 mode=long?otherMode:antMode;
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
 $('stopRibbon').hidden=$('book').hidden=$('guardInfo').hidden=true;
 $('marketSources').hidden=!long;
 for(const el of document.querySelectorAll('.signals,.flow,#antDetails'))el.hidden=long;
 $('position').hidden=$('details').hidden=!long;
 $('symbolName').firstChild.textContent=selected+' ';set('company',names[selected]);
 $('legendStock').lastChild.textContent=selected;
 $('chart').setAttribute('aria-label',selected+' 分时走势图，可触摸查询时点');
 document.title=selected+' · 美股盯盘';
 tabs();
 if(state&&currentQuote()?.line?.length)render();
 else{
  for(const id of ['price','move','prev','hi','lo','vwap','updated','lastClose','relative'])set(id,'—');
  set('session','等待行情','off');set('date','美东交易日');$('banner').hidden=true;
  $('chart').width=$('chart').width;
  if(long)renderPosition(null)
 }
}
window.addEventListener('hashchange',switchStock);
for(const sym of symbols)$('tab'+sym).onclick=()=>{location.hash=sym};
function renderLong(q){
 const closed=isClosed(q),delayed=isBehind(q),pre=q.stage==='pre';
 const missingBar=!closed&&!pre&&(q.minuteLive===false||state.server-(q.minuteAsOf??q.asof)>115);
 showSources(q);
 $('banner').hidden=!delayed&&!missingBar;
 const wait=monitored()?.status==='book_only'?'盘口仍在更新，最近成交尚未刷新。':recentCheck(q)?'已核对行情源，暂未收到更新的报价。':'暂时无法核实新报价，后台继续重试。';
 set('banner',delayed?wait+'上次报价为港时 '+local(q.asof)+'，已超过 115 秒。'+(pre?'盘前只观察价格。':'暂停正盘提醒。'):'最新报价已更新。分钟线数据滞后，正盘提醒暂停，恢复后自动继续。');
 set('session',closed?'已收盘':pre?'盘前':'盘中',closed||delayed||missingBar?'off':'');
 set('date',q.day.slice(5).replace('-','/')+' 美东');set('updated','报价 '+local(q.asof)+' 港时');
 set('price',num(q.price));set('move',num(q.price-q.prev,true)+'  ('+pct(q.pct)+')',direction(q.pct));
 for(const [id,k] of [['hi','high'],['lo','low'],['prev','prev'],['vwap','vwap']])set(id,num(q[k]));
 document.title=num(q.price)+'  '+selected+' · 盯盘';
 const bar=q.bars.at(-1);
 set('lastChecked',bar?et(bar.t)+' 美东':pre?'等待开盘':'等待完整行情');
 set('lastClose',bar?'$'+num(bar.p):'—');
 const match=q.line.findLast(row=>row[2]!=null);
 const good=match&&q.qprev&&(closed||state.server-match[0]<=115);
 const gap=good?100*(match[1]/q.prev-match[2]/q.qprev):null;
 set('relative',good?num(gap,true)+' 个百分点':'—',direction(gap));
 set('compareStatus',good?'对比双方在美东 '+et(match[0])+' 相对昨收的涨跌幅。':'暂无同一时点的 QQQ 报价，不影响个股提醒。');
 set('posStatus',closed?'本时段已结束。下一交易日继续跟踪。':pre?'盘前仅供观察。美东 09:35 起按正盘 5 分钟收盘价确认。':delayed||missingBar?'等待最新分钟线，暂停确认。':!bar?'等待首根正盘 5 分钟线收盘。':state.server-bar.t>415?'等待完整的 5 分钟收盘数据。':'最近确认时间为美东 '+et(bar.t)+'。盘中短暂触及不会触发。');
 renderPosition(q);draw()
}
function currentStop(){
 return selected!=='ANT'&&active&&privateReady?positions[selected]?.stop:null
}
const stopStamp=t=>new Date((t+28800)*1000).toISOString().slice(5,10)+' '+local(t).slice(0,5);
function renderStop(q,s){
 const enabled=s&&s.mode!=='off',line=s?.line;
 const stale=q&&!isClosed(q)&&(isBehind(q)||q.minuteLive===false||state.server-(q.minuteAsOf??q.asof)>115);
 const bar=q?.bars?.at(-1),pending=q?.stage==='regular'&&!isClosed(q)&&state.server-q.open>=415&&(!bar||state.server-bar.t>415);
 const delta=line&&q?100*(q.price-line)/q.price:null;
 let tone='idle',status='等待报价',note='',base='';
 if(!enabled){status=s?'已关闭':'未设置';note='可在「调整提醒」中单独开启。'}
 else if(!line){status='等待基准价';note='下一根有效的正盘 5 分钟收盘价将固定为基准，随后按下跌 '+s.value+'% 监测。'}
 else {
  base=s.mode==='fixed'?'固定美元价，跨日保留。':s.mode==='cost'?'参考成本 $'+num(s.base)+' 下方 '+s.value+'%。':'基准 $'+num(s.base)+' 下方 '+s.value+'% · '+stopStamp(s.baseTime)+' 港时固定';
  if(!q){note='行情恢复后继续核对。'}
  else if(isClosed(q)){status='已收盘';note='下一交易日继续监控。'}
  else if(q.stage==='pre'){status='盘前观察';note='正盘开盘后按 5 分钟收盘价确认。'}
  else if(stale||pending){status='暂停确认';note='等待有效的 5 分钟收盘数据。'}
  else if(s.hit){status='已触发';tone='hit';note='收盘重新站上线后恢复提醒。'}
  else if(q.price<=line){status='触线待确认';tone='warn';note='以正盘 5 分钟收盘为准，短暂触线不推送。'}
  else{tone=delta<=1?'warn':'normal';status=delta<=1?'接近止损线':'监控中';note='现价再跌 $'+num(q.price-line)+' 触线，5 分钟收盘确认。'}
  if(s.hit&&s.hitAt)note=stopStamp(s.hitAt)+' 港时触发。'+note
 }
 $('stopBox').dataset.tone=tone;
 $('stopNumbers').hidden=!enabled||!line;
 set('stopState',status);set('stopLine',line?'$'+num(line):'—');
 set('stopGapName',delta==null||delta>0?'距止损线':delta===0?'触及止损线':'收复还需');
 set('stopGap',delta==null||!q||isBehind(q)?'—':num(Math.abs(delta))+'%');
 set('stopClose',bar?'$'+num(bar.p):'—');
 set('stopBase',base);set('stopHint',note);
 $('stopRibbon').hidden=!enabled||!line;
 if(enabled&&line){
  $('stopRibbon').dataset.tone=tone;set('stopQuick','止损 $'+num(line));set('stopQuickState',status+' ›')
 }
}
$('stopRibbon').onclick=()=>$('stopBox').scrollIntoView({block:'center'});
function previewStop(changeMode=false){
 const m=$('stopMode').value,field=$('stopValue'),off=m==='off',fixed=m==='fixed';
 const old=positions[editing]?.stop,q=currentQuote(editing);
 const same=old?.mode===m;
 field.disabled=off;field.required=!off;$('stopValueWrap').hidden=off;
 field.min=fixed?'0.01':'0.1';field.max=fixed?'1000000':'99.99';
 set('stopUnit',fixed?'止损价（美元）':'下跌幅度 %');
 if(changeMode)field.value=off?'':same?old.value:fixed?old?.line??'':m==='cost'?8:4;
 if(off){set('stopPreview','仅关闭此设备上该股的止损，保留其他提醒。');return}
 const value=field.valueAsNumber,bar=q?.bars?.at(-1);
 const recent=bar&&q.stage==='regular'&&q.live&&q.minuteLive!==false&&state.server-bar.t<=415;
 const base=m==='cost'?$('cost').valueAsNumber:same&&old.base?old.base:recent?bar.p:null;
 if(!field.validity.valid||!Number.isFinite(value)){set('stopPreview',fixed?'请输入有效的美元价格。':'跌幅范围为 0.1% 至 99.99%。');return}
 if(!fixed&&!(base>0)){set('stopPreview',m==='cost'?'请先填写每股成本。':'下一根有效的正盘 5 分钟收盘价将固定为基准。');return}
 const line=fixed?value:Math.round((base*(1-value/100)+1e-9)*100)/100;
 const intro=m==='anchor'?'基准 $'+num(base)+(same&&old.base?' 已固定。':' 将按保存时最近一根正盘 5 分钟收盘价固定。'):'';
 const warn=q&&q.live&&q.price<=line?' 当前报价已触线，下一根有效收盘仍触线或更低时提醒。':'';
 set('stopPreview',intro+'止损线 $'+num(line)+'，只提醒，不下单。'+warn)
}
$('stopMode').onchange=()=>previewStop(true);
for(const id of ['cost','stopValue'])$(id).addEventListener('input',()=>previewStop());
function renderPosition(q){
 $('stopRibbon').hidden=true;
 if(selected==='ANT')return;
 const p=active&&privateReady&&positions[selected];
 $('privateInfo').hidden=!!p;$('privateData').hidden=!p;$('adjust').hidden=!active||!privateReady;
 set('adjust',p?'调整提醒 ›':'设置提醒 ›');
 const log=$('privateEvents');log.replaceChildren();
 if(!p){
  $('privateInfo').querySelector('b').textContent=!active?'持仓信息仅在配对设备显示':!privateReady?'正在同步设备设置':'尚未设置该股提醒';
  $('privateInfo').querySelector('p').textContent=!active?'如已开启手机提醒，请从原来的主屏幕图标或浏览器打开。':!privateReady?'连接恢复后自动重试。':'点击「设置提醒」填写参考成本、止损线和目标档位。';
  $('bindPhone').hidden=active;
 }else{
  const pl=q?(q.price/p.cost-1)*100:null;
  set('plLabel',(q&&isBehind(q)?'旧报价 · ':q?.stage==='pre'?'盘前 · ':'')+'估算盈亏');
  set('plValue',q?pct(pl):'—');
  $('plBox').className='result '+(pl<0?'confirm':pl>0?'cancel':'');
  set('plHint',!q?'等待个股报价。':pl<0?'距回本还需上涨 '+num((p.cost/q.price-1)*100)+'% · 每股差 $'+num(p.cost-q.price):pl===0?'价格与参考成本持平。':'每股高于参考成本 $'+num(q.price-p.cost)+'，未扣费用。');
  set('basis','$'+num(p.cost));renderStop(q,p.stop);
  p.targets.forEach((target,i)=>{
   const row=$('tier'+(i+1)),done=p.tier>i;
   row.classList.toggle('reached',done);
   row.children[0].textContent='+'+p.tiers[i]+'%';
   row.children[1].textContent='$'+num(target);
   row.children[2].textContent=done?'✓ 已确认':!q?'等待报价':q.price>=target?'待收盘确认':'还差 '+num((target/q.price-1)*100)+'%'
  });
  set('trailName','高点回撤 '+p.trail+'%');set('trailState',!p.peak?'首档确认后启动':p.warned?'已提醒，等待新高':'跨日跟踪中');
  set('peak',num(p.peak));set('threshold',num(p.pullback));
  set('drawdown',p.peak&&q?pct(100*(q.price/p.peak-1)):'—');
  set('trailHelp',p.peak?'以确认后的最高 5 分钟收盘价为基准。若再次创新高，回撤提醒价也会提高。':'首次收在 $'+num(p.targets[0])+' 或更高后，开始跟踪最高的正盘 5 分钟收盘价。');
  for(const e of p.history){
   const box=document.createElement('div');box.className=e.kind==='stop'?'event stopEvent':'event';
   const row=document.createElement('div');row.className='row';
   const label=document.createElement('b');label.textContent=e.title.replace(selected+' · ','');
   const time=document.createElement('small');time.textContent=new Date((e.t+28800)*1000).toISOString().slice(5,10)+' '+local(e.t).slice(0,5);
   const body=document.createElement('p');body.textContent=e.body.split('。')[0]+'。';
   row.append(label,time);box.append(row,body);log.append(box)
  }
 }
 if(!log.childElementCount){
  const empty=document.createElement('div');empty.className='empty';empty.textContent=p?'尚未触发提醒':'仅在已配置的设备查看';log.append(empty)
 }
}
function applyBook(book){
 for(const [sym,p] of Object.entries(book)){
  const latest=p.history[0];
  if(latest&&positionIDs[sym]!==undefined&&positionIDs[sym]!==latest.id&&Math.abs(now()-latest.t)<185){
   toast(latest.title+' · '+latest.body);beep()
  }
  positionIDs[sym]=latest?.id||''
 }
 positions=book;privateReady=true;renderPosition(currentQuote());if(selected!=='ANT')draw()
}
async function syncBook(){
 if(!active||!sub)return;
 const seq=++profileRequest;
 try{
  const v=await request('push',{action:'portfolio',sub});
  if(seq===profileRequest&&active)applyBook(v.positions)
 }catch{if(seq===profileRequest){privateReady=false;renderPosition(currentQuote());if(selected!=='ANT')draw()}}
}
$('bindPhone').onclick=()=>openDialog(false);
$('adjust').onclick=()=>{
 if(!active||!privateReady||selected==='ANT')return;
 editing=selected;
 const p=positions[editing];
 set('editTitle',editing+' · 提醒设置');set('editFeedback','');
 $('cost').value=p?.cost||'';$('trail').value=p?.trail??4;
 (p?.tiers||[5,10,15]).forEach((x,i)=>$('goal'+(i+1)).value=x);
 $('stopMode').value=p?.stop?.mode??'anchor';previewStop(true);
 $('editDialog').showModal();$('editDialog').scrollTop=0
};
$('editClose').onclick=()=>$('editDialog').close();
$('editDialog').onclose=()=>{$('editForm').reset();editing=''};
$('editForm').onsubmit=async e=>{
 e.preventDefault();if(!active||!sub||!editing)return;
 const tiers=[1,2,3].map(i=>$('goal'+i).valueAsNumber);
 if(!(tiers[0]<tiers[1]&&tiers[1]<tiers[2]))return set('editFeedback','三档盈利比例需要依次递增。');
 $('save').disabled=true;++profileRequest;
 try{
  const mode=$('stopMode').value;
  const stop={mode,value:mode==='off'?null:$('stopValue').valueAsNumber};
  const v=await request('push',{action:'configure',sub,symbol:editing,cost:$('cost').valueAsNumber,tiers,trail:$('trail').valueAsNumber,stop});
  ++profileRequest;
  if(active)applyBook(v.positions);
  $('editDialog').close();toast('已保存提醒设置。')
 }catch(err){set('editFeedback',err.name==='Error'?err.message:'未能确认保存结果，请检查数值与网络连接。')}
 finally{$('save').disabled=false}
};

function render(){
 window.dispatchEvent(new CustomEvent('market-data'));
 tabs();showGuard();
 if(selected!=='ANT'){
  const q=currentQuote();if(!q?.line?.length)throw Error('等待行情');
  return renderLong(q)
 }
 const q=state.quote,spot=currentQuote('ANT');if(!q?.line?.length)throw Error('暂无分钟数据');
 const clock=Number(state.server)||now(),closed=q.stage==='closed'||clock>q.end+45;
 const stale=new Set(q.delayed||[]);
 if(clock-q.asof>115)stale.add('ANT');
 if(clock-q.benchTime>115)stale.add('QQQ');
 if(Math.abs(q.asof-q.benchTime)>95)stale.add(q.asof<q.benchTime?'ANT':'QQQ');
 const delayed=!closed&&(!q.live||stale.size>0);
 const which=[...stale].join('、')||'两路行情';
 const fresh=stale.size===1?(stale.has('QQQ')?'ANT':'QQQ'):'';
 const issue=which+' 分钟线滞后'+(fresh?'，'+fresh+' 分钟线仍在更新':'')+'。暂停判断，数据同步后自动恢复。';
 $('banner').hidden=!delayed;set('banner',issue);
 set('session',closed?'已收盘':q.stage==='pre'?'盘前':'盘中',closed?'off':'');
 set('date',q.day.slice(5).replace('-','/')+' 美东');set('updated','成交 '+local(spot.asof)+' 港时');
 set('feedTimes','分钟线时间（港时）　ANT '+local(q.asof)+'　·　QQQ '+local(q.benchTime));
 set('price',num(spot.price));set('move',num(spot.price-q.prev,true)+'  ('+pct(spot.pct)+')',direction(spot.pct));
 document.title=num(spot.price)+'  ANT · 盯盘';
 for(const [id,k] of [['hi','high'],['lo','low'],['prev','prev'],['qprice','qqq'],['vwap','vwap']])set(id,num(q[k]));
 set('qmove',pct(q.qpct),direction(q.qpct));set('gap',delayed?'等待同步':num(q.pct-q.qpct,true)+' 个百分点',delayed?'':direction(q.pct-q.qpct));
 for(const [id,price] of [['up',155.99],['mid',150],['zone',149.27],['down',146.08],['baseLevel',145.60]])set(id,pct((price/spot.price-1)*100));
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
 const cancelled=today.some(e=>e.kind==='cancel');
 const latest=q.bars.at(-1),synchronized=q.synced&&q.interval===60&&clock-q.barEnd<60;
 const far=!pre&&(q.extended||spot.price<=146.08);
 const ready=synchronized&&!delayed&&!closed,eligible=ready&&clock-q.barEnd<=q.window;
 flowPanel(q,delayed,closed,cancelled);
 const lastVol=q.flow?.recent?.at(-1),volText=lastVol?.ratio!=null?' 同分钟量比 '+num(lastVol.ratio)+'×。':'';
 let name='等待 $150 破位',desc='已收盘的 1 分钟线跌破 $150，低于 VWAP 且弱于 QQQ 时预警。',style='';
 if(closed){name='本时段已结束';desc='显示上次收盘数据。'}
 else if(delayed||!synchronized){
  name=delayed?'行情滞后，暂停判断':'等待同步收盘';
  desc=delayed?which+' 分钟行情滞后。':q.missing?.length?q.missing.join('、')+' 缺少该分钟数据，暂停判断。':!pre&&clock<q.open+60?'正盘首根将在美东 09:31 收盘。':'等待 ANT 和 QQQ 同一分钟的完整收盘数据。'
 }
 else if(cancelled){name='当日信号已失效';desc='已连续两根 1 分钟线收复 $155.99。';style='cancel'}
 else if(pre){
  name=q.weakPair?'盘前偏弱':'盘前观察';style=q.weakPair?'pre':'';
  desc='连续两根 1 分钟收在 $150 下方且弱于 QQQ 时预警。正盘独立计数。'
 }
 else if(far){
  name='已远离 $150，留意反抽';style='pre';
  desc='已触及 $146.08 或更低，跳过首次破位提示。'+(q.flow?.hits?.includes('support')?'本分钟反抽 $145.60 未收复，QQQ 同跌。':spot.price<145.60?'观察 $145.60–146.08 反抽能否收复，以及 QQQ 是否同步走弱。':'观察能否收回 $146.08。')
 }
 else if(eligible&&q.trigger==='confirm'&&spot.price<150&&spot.price<latest.w){
  name='连续 2 分钟走弱';style='confirm';desc='两根收盘均低于 $150 和 VWAP，且弱于 QQQ。'+volText
 }
 else if(eligible&&q.trigger==='early'&&spot.price<150){
  name='首根 1 分钟破位预警';style='pre';desc='首根收低，下一分钟核对是否持续。'+volText
 }
 else if(spot.price>=150&&latest?.p<150){name='盘中已反弹至 $150';desc='最新成交回到观察线上，等待新一根收盘。'}
 else if(q.weakPair){name='弱势延续';desc='已在 $150 下方运行，等待新的反抽或收复。'+volText}
 else if(latest?.p<150){name='$150 下方观察';desc='等待新的破位或反抽。当前没有新的连续走弱确认。'+volText}
 const timing=latest?et(latest.t)+' 美东收盘':'等待收盘';
 set('fastHead',name);set('fastMeta',ready?timing:'1 分钟监测');$('fastStrip').dataset.tone=style;
 set('via',ready?timing+' · '+(eligible?'本分钟已核对':'本次提醒窗口已结束'):'');
 $('via').hidden=!ready;
 set('signalName',name);set('signalDesc',desc);$('result').className='result '+style;
 const events=$('events');
 if(state.events.length){
  events.replaceChildren();
  for(const e of state.events){
   const row=document.createElement('div');row.className='event';
   const h=document.createElement('div');h.className='row';const b=document.createElement('b');b.textContent=e.title;
   const t=document.createElement('small');t.textContent=new Date((e.t+28800)*1000).toISOString().slice(5,10)+' '+local(e.t).slice(0,5);
   const p=document.createElement('p');p.textContent=e.body;
   const meta=document.createElement('small');meta.textContent=e.at?'收盘 '+local(e.t)+' · 后台生成 '+local(e.at)+' · 相隔 '+(e.at-e.t)+' 秒':'旧版 5 分钟记录 · 仅有收盘时间';
   h.append(b,t);row.append(h,p,meta);events.append(row)
  }
  const event=state.events[0];
  if(lastID!==undefined&&event.id!==lastID&&!delayed&&!closed&&event.interval===60&&event.expires>clock){const together=state.events.filter(e=>e.t===event.t).map(e=>e.title.replace('ANT · ',''));toast('ANT · '+together.join(' / ')+' · '+event.body);beep()}
 }
 lastID=state.events[0]?.id||'';draw();
}
function minuteChart(q,w,h){
 const tip=$('tip'),right=w-47,bottom=h-23,base=bottom-34,top=12;
 const rows=(q.candles||[]).slice(w<380?-32:w<550?-48:-72);
 tip.hidden=true;
 $('legendStock').lastChild.textContent='ANT · 1 分K';
 $('second').hidden=!rows.some(r=>r[6]!=null);$('second').lastChild.textContent='VWAP';$('second').firstChild.style.borderBottomStyle='solid';
 if(!rows.length){ctx.fillStyle='#c3ced7';ctx.fillText('等待首根完整的 1 分钟 K 线',9,32);return}
 const last=rows.at(-1)[0],from=Math.max(rows[0][0],last-(w<380?31:w<550?47:71)*60);
 const shown=rows.filter(r=>r[0]>=from);
 let lo=Math.min(...shown.map(r=>r[3])),hi=Math.max(...shown.map(r=>Math.max(r[2],r[6]||0)));
 const pad=Math.max((hi-lo)*.1,.04);lo-=pad;hi+=pad;
 const count=Math.max(5,1+(last-from)/60),spacing=right/count,bw=Math.max(2,Math.min(13,spacing*.67));
 const X=t=>right-((last-t)/60+.5)*spacing,Y=v=>top+(hi-v)/(hi-lo)*(base-top);
 const line=(x,y,z,j,color,dash=[])=>{ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(x,y);ctx.lineTo(z,j);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([])};
 ctx.font='11px -apple-system, Arial, sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
 for(let i=0;i<4;i++){
  const val=hi-i*(hi-lo)/3,y=Y(val);line(0,y,right,y,'#ffffff1c');ctx.fillStyle='#acbed0';ctx.fillText(num(val),w-1,y)
 }
 for(const level of [150,146.08,145.60]){
  if(lo<level&&level<hi)line(0,Y(level),right,Y(level),'#f3ca8a8f',[4,4])
 }
 const maxVol=Math.max(...shown.map(r=>r[5]),1);
 let prev;
 for(const [t,o,m,l,c,v,vw] of shown){
  const x=X(t),color=c>=o?'#4de2b2':'#ff8385';
  line(x,Y(m),x,Y(l),color);ctx.fillStyle=color;
  ctx.fillRect(x-bw/2,Math.min(Y(o),Y(c)),bw,Math.max(1.4,Math.abs(Y(o)-Y(c))));
  const height=v/maxVol*25;ctx.fillStyle=color+'99';ctx.fillRect(x-bw/2,bottom-height,bw,height);
  if(vw&&prev?.[1]&&t-prev[0]===60)line(X(prev[0]),Y(prev[1]),x,Y(vw),'#ffca73');
  prev=[t,vw]
 }
 ctx.fillStyle='#acbed0';ctx.fillText('量',w-5,bottom-10);
 const n=Math.min(shown.length,w<380?4:6);
 for(let i=0;i<n;i++){
  const t=shown[Math.round((shown.length-1)*i/Math.max(1,n-1))][0];
  ctx.textAlign=i===n-1?'right':i===0?'left':'center';ctx.fillText(et(t),X(t),h-8)
 }
 if(cursor!=null){
  const [t,o,m,l,c,v]=shown.reduce((a,b)=>Math.abs(X(a[0])-cursor)<Math.abs(X(b[0])-cursor)?a:b);
  const x=X(t);line(x,2,x,bottom,'#e0edff8f',[4,3]);tip.hidden=false;
  tip.textContent=et(t)+' 美东收盘\n开 '+num(o)+'  高 '+num(m)+'\n低 '+num(l)+'  收 '+num(c)+'\n量 '+wan(v)+' 万股';
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x<w/2?x+9:x-tip.offsetWidth-9))+'px'
 }
}
$('fastStrip').onclick=()=>$('antSignals').scrollIntoView({block:'center'});
const canvas=$('chart'),ctx=canvas.getContext('2d');
function draw(){
 const q=currentQuote();if(!q?.line?.length)return;
 const ref=selected==='ANT'?150:q.prev,cmp=mode==='compare',w=canvas.clientWidth,h=canvas.clientHeight,ratio=window.devicePixelRatio||1;
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio);
 if(mode==='minute'&&selected==='ANT')return minuteChart(q,w,h);
 $('legendStock').lastChild.textContent=selected;
 let rows=q.line;
 if(mode!=='five'&&rows.at(-1)[0]<q.asof)rows=[...rows,[q.asof,q.price,null,null]];
 if(mode==='five'){const grouped=new Map();for(const r of rows){const t=Math.floor(r[0]/300)*300;if(t+300<=(selected==='ANT'?Math.min(q.minuteAsOf??q.asof,q.benchTime):('minuteAsOf' in q?q.minuteAsOf||0:q.asof))&&r[0]===t+240)grouped.set(t,[t+300,...r.slice(1)])}rows=[...grouped.values()]}
 const data=rows.map(([t,p,b,v])=>[t,cmp?(p/q.prev-1)*100:p,cmp?(b&&q.qprev?(b/q.qprev-1)*100:null):v]);
 if(!data.length){ctx.fillStyle='#c3ced7';ctx.fillText('等待首根 5 分钟线收盘',10,38);return}
 const curve=cmp||data.some(r=>r[2]!=null);
 const vals=data.flatMap(r=>r.slice(1).filter(x=>x!=null));let lo=Math.min(...vals),hi=Math.max(...vals);
 if(!cmp&&lo-ref<Math.max(hi-lo,1.2)&&ref-hi<Math.max(hi-lo,1.2)){lo=Math.min(lo,ref);hi=Math.max(hi,ref)}
 const stopPrice=!cmp&&currentStop()?.line;
 if(stopPrice>0&&lo-stopPrice<=Math.max(hi-lo,lo*.012)&&stopPrice-hi<=Math.max(hi-lo,hi*.012)){
  lo=Math.min(lo,stopPrice);hi=Math.max(hi,stopPrice)
 }
 if(cmp){lo=Math.min(lo,0);hi=Math.max(hi,0)}
 const pad=Math.max((hi-lo)*.105,.055);lo-=pad;hi+=pad;
 const end=w-(cmp?54:49),bottom=h-28,top=9,t0=data[0][0],t1=data.at(-1)[0];
 const X=t=>4+(t-t0)/Math.max(t1-t0,1)*(end-8),Y=p=>top+(hi-p)/(hi-lo)*(bottom-top);
 function stroke(x1,y1,x2,y2,color,dash=[]){ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();ctx.setLineDash([])}
 ctx.font='11px -apple-system, Arial, sans-serif';ctx.textAlign='right';ctx.textBaseline='middle';
 for(let i=0;i<5;i++){const v=hi-(hi-lo)*(i+.35)/4.7,y=Y(v);stroke(0,y,end,y,'#ffffff17');ctx.fillStyle='#a2b4c7';ctx.fillText(num(v)+(cmp?'%':''),w-1,y)}
 if(!cmp&&lo<=ref&&hi>=ref)stroke(0,Y(ref),end,Y(ref),'#ecc680ab',[5,4]);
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
 if(stopPrice>0&&lo<=stopPrice&&stopPrice<=hi){
  const y=Y(stopPrice);stroke(0,y,end,y,'#ff998d',[5,4]);
  const ty=Math.max(top+6,Math.min(bottom-6,y));ctx.textAlign='left';ctx.fillStyle='#492b36';ctx.fillRect(1,ty-8,83,16);
  ctx.fillStyle='#ffc1bb';ctx.fillText('止损 '+num(stopPrice),6,ty)
 }
 $('second').hidden=!curve&&(lo>ref||hi<ref);$('second').lastChild.textContent=cmp?'QQQ':curve?'VWAP':(selected==='ANT'?'150 观察线':'昨收');
 $('second').firstChild.style.borderBottomStyle=curve?'solid':'dashed';
 const tip=$('tip');tip.hidden=cursor==null;
 if(cursor!=null){const row=data.reduce((a,b)=>Math.abs(X(a[0])-cursor)<Math.abs(X(b[0])-cursor)?a:b);
  const x=X(row[0]);stroke(x,0,x,bottom,'#dce9f47a',[3,3]);ctx.fillStyle='#ecfffa';ctx.beginPath();ctx.arc(x,Y(row[1]),4,0,Math.PI*2);ctx.fill();
  tip.textContent=et(row[0])+' ET\n'+selected+'  '+(cmp?pct(row[1]):'$'+num(row[1]))+(row[2]!=null?'\n'+(cmp?'QQQ  '+pct(row[2]):'VWAP  '+num(row[2])):'');
  tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x<w/2?x+9:x-tip.offsetWidth-9))+'px'
 }
}
for(const type of ['pointermove','pointerdown'])canvas.addEventListener(type,e=>{cursor=e.clientX-canvas.getBoundingClientRect().left;draw()});
for(const type of ['pointerleave','pointercancel','pointerup'])canvas.addEventListener(type,()=>{cursor=null;draw()});
new ResizeObserver(draw).observe(canvas);
document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{mode=el.dataset.mode;if(selected==='ANT')antMode=mode;else otherMode=mode;cursor=null;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b===el));draw()});
async function request(path,body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),13000);
 try{
 const res=await fetch(api+'/api/'+path,{cache:'no-store',credentials:'omit',signal:ctrl.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const json=await res.json();if(!res.ok)throw Error(json.message||'服务暂不可用');return json
 }finally{clearTimeout(timer)}
}
let lastRelayCheck=0;
async function loadMarket(){
 try{return await request('state')}catch(err){
  if(location.hostname!=='bodongdu.github.io'||now()-lastRelayCheck<30)throw err;
  lastRelayCheck=now();
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),7000);
  try{
   const text=await (await fetch('./config.js?reconnect='+Date.now(),{cache:'no-store',credentials:'omit',signal:ctrl.signal})).text();
   const next=text.match(/'(https:\/\/[a-z0-9-]+\.trycloudflare\.com)'/)?.[1];
   if(!next||next===api)throw err;
   const check=await fetch(next+'/api/state',{cache:'no-store',credentials:'omit',signal:ctrl.signal});
   const v=await check.json();
   if(!check.ok||!v.key||(state?.key&&state.key!==v.key)||!v.monitor?.heartbeat||Math.abs(v.server-v.monitor.heartbeat)>40)throw err;
   api=next;return v
  }finally{clearTimeout(timer)}
 }
}
async function refresh(manual=false){
 if(fetching)return;fetching=true;$('refreshBtn').disabled=true;
 try{const v=await loadMarket();state=v;render();syncBook();if(manual)toast('已刷新 · '+local(currentQuote().asof)+' 港时')}
 catch{window.dispatchEvent(new CustomEvent('market-offline'));if(selected==='ANT'){set('fastHead','连接中断');set('fastMeta','等待更新');set('signalName','等待行情恢复');set('signalDesc','暂停显示新判断，保留最近报价。')}if(currentStop()?.line){set('stopState','网页离线');set('stopQuickState','网页离线 ›');set('stopHint','等待重新连接，暂时无法核实最新状态。');set('stopGap','—');$('stopBox').dataset.tone=$('stopRibbon').dataset.tone='idle'}$('book').hidden=true;set('guardLabel','连接异常');set('guardTime','自动重连中');if(selected!=='ANT')set('posStatus','页面连接中断，当前显示上次获取的报价。');set('session','连接中断','off');set('gap','等待同步','');set('banner','连接暂时中断，自动重试中。请勿依据旧报价判断。');$('banner').hidden=false;set('signalName','监测数据不可用');set('signalDesc','无法获取最新信号，请稍后重试。');set('flowName','连接中断');set('flowDesc','暂停显示实时信号，正在重试。');set('updated','等待连接');set('checkedAt','连接中断');set('sourceLabel','显示上次报价')}
 finally{fetching=false;$('refreshBtn').disabled=false}
}
$('refreshBtn').onclick=()=>refresh(true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});window.addEventListener('online',()=>refresh());
let tickCount=0;
setInterval(()=>{tickCount++;if(!document.hidden&&((selected==='ANT'&&state?.quote?.stage!=='closed')||tickCount%3===0))refresh()},5000);switchStock();refresh();
function feedback(msg,error=false){set('feedback',msg,error?'error':'')}
function settings(){
 $('install').hidden=!apple||installed;
 $('pairArea').hidden=$('enable').hidden=active||!supported;
 $('registered').hidden=!active;
 $('notify').classList.toggle('on',active);
 set('notifyText',active?'提醒已开启':'开启提醒');
 set('pushInfo',active?'已绑定此设备。纳指100 正盘确认转灯时会推送。ANT 使用 1 分钟收盘信号。NBIS、LITE 单独监控止损、盈利档位和高点回撤。关闭此设备推送会删除对应的个人设置和记录。':supported?'允许通知后，后台会在交易日发送预警、确认和失效提醒。关闭标签页后仍可接收，实际送达受系统设置影响。':'当前浏览器只能在页面打开时提示。请用支持 Web Push 的系统浏览器打开。')
}
function openDialog(rules){
 $('sheet').scrollTop=0;$('explain').hidden=!rules;$('settings').hidden=rules;set('sheetTitle',rules?'判定规则':'提醒设置');feedback('');settings();$('sheet').showModal()
}
$('flowRules').onclick=()=>{openDialog(true);$('volGuide').scrollIntoView({block:'nearest'})};$('rules').onclick=()=>openDialog(true);$('notify').onclick=$('help').onclick=()=>openDialog(false);
$('exit').onclick=()=>$('sheet').close();
$('sheet').onclick=e=>{if(e.target===$('sheet')&&e.clientX<$('sheet').getBoundingClientRect().left)$('sheet').close()};
function appKey(s){return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0))}
async function push(action){
 if(action==='remove'&&!confirm('关闭这台设备所有股票的通知，并删除它的成本、档位和提醒记录？'))return;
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
  if(active)syncBook();
  else{++profileRequest;positions={};positionIDs={};privateReady=false;renderPosition(currentQuote());draw()}
  settings();window.dispatchEvent(new CustomEvent('pair-change'));feedback(r.message);
 }catch(e){feedback(e.name==='Error'?e.message:'暂时无法连接推送服务，请检查浏览器权限或稍后重试。',true)}
 finally{btns.forEach(b=>b.disabled=false)}
}
$('enable').onclick=()=>push('add');$('test').onclick=()=>push('test');$('remove').onclick=()=>push('remove');
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(async reg=>{
  sw=reg;if(!supported)return;
  sub=await sw.pushManager.getSubscription();
  if(sub){active=(await request('push',{action:'status',sub})).active;settings();window.dispatchEvent(new CustomEvent('pair-change'));syncBook()}
 }).catch(()=>feedback('浏览器未能连接推送服务。',true))
}

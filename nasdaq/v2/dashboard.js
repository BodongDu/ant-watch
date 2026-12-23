'use strict';
const $=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q));
const icons={
 book:'M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
 external:'M5 19 19 5M6 5h13v13',calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18',
 check:'M5 12l5 5L20 7',expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',close:'M6 6l12 12M6 18 18 6',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M4 5l7 7 4-4 6 7M14 15h7V8',up:'M3 18l7-7 4 4 7-9M14 6h7v7',
 sliders:'M4 7h6m4 0h6M4 17h9m4 0h3M10 4v6m7 4v6',
 info:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 10.8v5.4m0-9v.1'
};
function addIcons(root=document){root.querySelectorAll('i[data-icon]:empty').forEach(el=>el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[el.dataset.icon]+'"/></svg>')}
const args=new URLSearchParams(location.search);
const option=args.get('rule'),initial=CANDIDATES.includes(option)?option:'WF';
const rank=['WF',RESULTS[initial].kind==='volatility'?initial:'50703',RESULTS[initial].kind==='reclaim'?initial:'20269'];
const meta={WF:{name:'逐年前推',short:'前推组合',tag:'主检验 · 每年重选',color:'#215fe1',tint:'#edf4ff',icon:'M3 16l5-5 5 4 8-10M14 5h7v7M3 21h18',desc:'每年用此前数据为六类规则打分，取前三类的最佳规则。每天收盘后等权合并目标仓位，次日开盘执行。'}};
for(const id of CANDIDATES){
 const {kind,params:p}=RESULTS[id];
 if(kind==='volatility'){
  meta[id]={name:'波动防护',short:'波动防护',tag:'事后筛选 · 防守 '+p[4]+'%',color:'#008579',tint:'#e5f8f5',icon:'M12 3 21 6v6q-1 6-9 10-8-4-9-10V6ZM8 12l3 3 5-6',
  desc:'NDX 收盘低于 '+p[0]+' 日和 '+p[3]+' 日均线，且 '+p[1]+' 日年化波动率达到 '+p[2]+'% 时减仓。收复任一均线后恢复。',add:'收复任一均线',cut:'破位且波动放大',low:p[4],field:[p[0]+' 日均线',p[3]+' 日均线',p[1]+' 日年化波动率']};
 }else{
  meta[id]={name:'均线修复',short:'均线修复',tag:'事后筛选 · 防守 '+p[3]+'%',color:'#7e4fd1',tint:'#f3edff',icon:'M2 18h20M2 10h9M4 15l5-3 4 2L21 4M15 4h6v6',
  desc:'NDX 低于 '+p[0]+' 日均线超过 '+p[2]+'%，且低于 '+p[1]+' 日均线时减仓。收复任一均线后恢复。',add:'收复任一均线',cut:'跌破双线且超阈值',low:p[3],field:[p[0]+' 日均线',p[1]+' 日均线']};
 }
}
const families={cross:'均线交叉',reclaim:'均线修复',volatility:'波动防护',weekly:'周五均线',momentum:'动量过滤',draw:'高点回撤'};
function describeOrder(o){
 if(chosen==='WF')return o[10].map(([id,target])=>kv(families[SUBRULES[id].kind]+' #'+id,target+'%')).join('');
 return o[10].map((v,j)=>kv(meta[chosen].field[j],j===2?pc(v):money(v))).join('')
}
let chosen=rank.includes(args.get('rule'))?args.get('rule'):rank[0],win=args.get('window')==='common'?'common':'transfer',
 mode='return',cal='strategy',overlay=false,marks=false,activeMonth='',currentPage=0,hover=-1;
const money=v=>v.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=(v,signed=false,d=2)=>{const n=Math.round((Math.abs(v)+1e-9)*10**d)/10**d;return (v<0&&n?'−':signed&&n?'+':'')+n.toFixed(d)};
const pc=(v,signed=false)=>fmt(v,signed)+'%';
const pct=v=>pc(v,true),date=(d,sep='.')=>String(d).replace(/(....)(..)(..)/,'$1'+sep+'$2'+sep+'$3');
const num=x=>x.toLocaleString('en-US');
const current=()=>RESULTS[chosen][win];
const key=(c,dashed=false)=>'<i class="key '+(dashed?'dashed':'')+'" style="--c:'+c+'"></i>';
const label=id=>RESULTS[id].symbol+' · '+meta[id].name+' #'+id;
const on=(attr,value)=>$$('[data-'+attr+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[attr]===value)));
const setURL=()=>{const u=new URL(location.href);if(chosen==='WF')u.searchParams.delete('rule');else u.searchParams.set('rule',chosen);if(win==='transfer')u.searchParams.delete('window');else u.searchParams.set('window',win);if(location.protocol!=='file:'&&u.href!==location.href)history.replaceState(null,'',u)};
function normalized(src,from){
 const start=from?src.findIndex(row=>row[0]>=from):0,base=start?src[start-1]:[0,1e7,1e7];
 const out={dates:[],return:[[],[]],drawdown:[[],[]],position:[[],[]],start},peak=[base[1],base[2]];
 for(let i=start;i<src.length;i++){
  const row=src[i];out.dates.push(row[0]);
  for(let j=0;j<=1;j++){
   peak[j]=Math.max(peak[j],row[j+1]);out.return[j].push((row[j+1]/base[j+1]-1)*100);
   out.drawdown[j].push((row[j+1]/peak[j]-1)*100);out.position[j].push(row[j+3]/100);
  }
 }
 out.totals=out.return.map(s=>s.at(-1));out.dd=out.drawdown.map(s=>Math.min(...s));out.annual=out.totals.map(v=>((1+v/100)**(252/out.dates.length)-1)*100);
 return out;
}
const cache={};
function path(id){return cache[win+id]??=normalized(RESULTS[id][win].series,0)}
const glyph=m=>'<span class="glyph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+m.icon+'"/></svg></span>';
function spark(id,arr){
 const c=meta[id].color,min=Math.min(...arr),max=Math.max(...arr);
 const steps=95,points=Array.from({length:steps},(_,i)=>{const j=Math.round(i*(arr.length-1)/(steps-1));return (i*170/(steps-1)).toFixed(1)+','+(48-(arr[j]-min)/(max-min)*43).toFixed(1)});
 const d='M'+points.join(' L');
 return '<svg class="spark" viewBox="-1 0 176 56" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="spark'+id+'" x2="0" y2="1"><stop stop-color="'+c+'" stop-opacity=".2"/><stop offset="1" stop-color="'+c+'" stop-opacity=".005"/></linearGradient></defs><path d="'+d+'V56H0Z" fill="url(#spark'+id+')"/><path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/><circle cx="170" cy="'+points.at(-1).split(',')[1]+'" r="3" fill="'+c+'"/></svg>'
}
function cards(){
 $('#cards').innerHTML=rank.map((id,i)=>{
  const m=meta[id],p=path(id);
  return '<button class="card" data-id="'+id+'" aria-pressed="'+(id===chosen)+'" style="--accent:'+m.color+';--tint:'+m.tint+'"><div class="cardTop">'+glyph(m)+'<div class="info"><b>'+m.name+'<span class="rule-id">#'+id+'</span></b><small>QQQ · '+m.tag+'</small></div><span class="check"><i data-icon="check"></i></span></div><div class="cardBase"><div><small>年化收益</small><strong>'+pct(p.annual[0])+'</strong></div>'+spark(id,p.return[0])+'</div></button>'
 }).join('');
 $$('.card').forEach(btn=>btn.onclick=()=>{chosen=btn.dataset.id;overlay=false;on('id',chosen);refresh()});
 addIcons($('#cards'))
}
const kv=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
function rule(){
 const m=meta[chosen],d=current(),cost=d.orders.reduce((a,r)=>a+r[3],0)/100;
 const trigger=(name,detail,value,side)=>'<div class="trigger '+side+'"><span class="ico"><i data-icon="'+(side==='sell'?'up':'down')+'"></i></span><div><b>'+name+'</b><small>'+detail+'</small></div><strong>'+value+'%</strong></div>';
 const p=path(chosen),delta=p.dd[0]-p.dd[1];
 const text='相较持有，最大回撤'+(delta>0?'减少':'增加')+' '+fmt(Math.abs(delta))+' 个百分点。持有最大回撤 '+pc(p.dd[1])+'。';
 $('#rule').innerHTML='<div class="rule-title"><h2><i data-icon="sliders"></i>交易规则</h2><span class="badge">NDX → QQQ</span></div><p class="rule-sub">'+m.desc+'</p><div class="rule-steps">'+(chosen==='WF'?'<div class="wfstep"><b>年度选参</b><span>按历史收益、回撤与调仓次数评分</span></div><div class="wfstep"><b>每日调仓判断</b><span>三个目标仓位的平均值取整</span></div>':trigger(m.add,'加仓至',99,'buy')+trigger(m.cut,'减仓至',m.low,'sell'))+'</div><dl class="rule-data">'+kv('成交次数',d.orders.length+' 笔')+kv('平均仓位',pc(d.mean))+kv('净夏普比率',fmt(d.sharpe))+kv('累计成本','$'+money(cost))+'</dl><div class="rule-note"><i data-icon="info"></i><p>'+text+'</p></div>';addIcons($('#rule'))
}
function metric(title,val,cls=''){return '<div class="metric"><span>'+title+'</span><strong class="'+cls+'">'+val+'</strong></div>'}
const refColor='#778ca9';
let plotState;
function chartHead(){
 const p=path(chosen,overlay),m=meta[chosen],a=p.totals[0],b=p.totals[1],diff=a-b;
 const metricLabels={'return':'累计收益',drawdown:'最大回撤',position:'期末仓位'};
 if(overlay){
  $('#metrics').innerHTML=rank.map(id=>{const t=path(id,true);return metric('#'+id+' '+(window.innerWidth<520?{return:'收益',drawdown:'回撤',position:'仓位'}[mode]:metricLabels[mode]),'<span style="color:'+meta[id].color+';font:inherit">'+(mode==='return'?pct(t.totals[0]):mode==='drawdown'?pc(t.dd[0]):pc(t.position[0].at(-1)))+'</span>')}).join('')+metric('QQQ 持有',mode==='return'?pct(b):pc(mode==='drawdown'?p.dd[1]:p.position[1].at(-1)))
 }else{
  $('#metrics').innerHTML=metric('累计收益',pct(a))+metric('持有收益',pct(b))+metric('超额<em>（百分点）</em><small class="narrow"> / 点</small>',fmt(diff,true),diff<0?'neg':'')+metric('最大回撤',pc(p.dd[0]))
 }
 $('#legends').innerHTML='<div class="legend">'+(overlay?rank.map(id=>'<span>'+key(meta[id].color)+meta[id].short+'</span>').join('')+'<span>'+key(refColor,true)+'持有</span>':'<span>'+key(m.color)+'策略</span><span>'+key(refColor,true)+'买入持有</span>')+'</div>';
 if(marks&&!overlay)$('#legends .legend').insertAdjacentHTML('beforeend','<span class="buylegend">▲ 买入</span><span class="selllegend">▼ 卖出</span>');
 $('#markers').hidden=overlay;$('#markers').setAttribute('aria-checked',String(marks));
 $('#overlay').setAttribute('aria-checked',String(overlay));on('mode',mode);
 const note=num(p.dates.length)+' 个交易日';
 $('#dateRange').textContent=date(p.dates[0])+' – '+date(p.dates.at(-1))+' · '+note;
 $('#zoomName').textContent=overlay?'三策略对比':label(chosen);draw()
}
function draw(){
 const root=$('#plot'),svg=$('#curve'),w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
 const p=path(chosen,overlay),n=p.dates.length;
 const series=overlay?rank.map(id=>({name:meta[id].short,color:meta[id].color,arr:path(id,true)[mode][0]})):
 [{name:'策略',color:meta[chosen].color,arr:p[mode][0]},{name:'买入持有',color:refColor,arr:p[mode][1],dashed:true}];
 if(overlay)series.push({name:'买入持有',color:refColor,arr:p[mode][1],dashed:true});
 const compact=w<510,L=compact?38:46,R=compact?9:14,T=15,B=28,W=w-L-R,H=h-T-B;
 const low=Math.min(0,...series.map(z=>Math.min(...z.arr))),high=Math.max(0,...series.map(z=>Math.max(...z.arr)));
 const step=[.5,1,2,2.5,3,4,5,6,8,10,15,20,25,30,40,50,75,100,125,150,200,250,500].find(j=>j>=(high-low)/(compact?4.6:6.5))||25;
 const min=low<0&&low>-step/4?-step/4:Math.floor(low/step)*step,max=Math.ceil(high/step)*step||0;
 const X=j=>L+W*j/(n-1),Y=v=>T+H*(max-v)/(max-min||1);
 const txt=(x,y,s,a='end')=>'<text x="'+x+'" y="'+y+'" font-size="'+(compact?10:11.5)+'" font-family="Arial,sans-serif" fill="#7b8ca4" text-anchor="'+a+'">'+s+'</text>';
 let html='<defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="'+series[0].color+'" stop-opacity=".17"/><stop offset="1" stop-color="'+series[0].color+'" stop-opacity=".012"/></linearGradient></defs>';
 for(let v=Math.ceil(min/step)*step;v<=max+.001;v+=step){
  html+='<path d="M'+L+' '+Y(v)+'h'+W+'" stroke="'+(v===0?'#cdd7e4':'#e3e9f2')+'" '+(v===0?'':'stroke-dasharray="3 4"')+'/>'+txt(L-9,Y(v)+3.8,v+'%')
 }
 const count=compact?3:Math.min(8,Math.floor(W/100));
 for(let k=0;k<=count;k++){const j=Math.round(k*(n-1)/count);html+=txt(X(j),h-4,date(p.dates[j],'-').slice(0,7),!k?'start':k===count?'end':'middle')}
 const lines=series.map((row,k)=>{
  const coords=row.arr.map((v,j)=>X(j).toFixed(2)+','+Y(v).toFixed(2)).join(' ');
  if(!overlay&&k===0){
   const baseline=Y(mode==='drawdown'?0:min);html+='<polygon points="'+L+','+baseline+' '+coords+' '+(w-R)+','+baseline+'" fill="url(#fill)"/>'
  }
  return '<polyline points="'+coords+'" fill="none" stroke="'+row.color+'" stroke-width="'+(row.dashed?1.6:compact?1.7:1.95)+'" stroke-linejoin="round" stroke-linecap="round" '+(row.dashed?'stroke-dasharray="5 4"':'')+'/>'+'<circle cx="'+X(n-1)+'" cy="'+Y(row.arr.at(-1))+'" r="3.6" fill="'+row.color+'" stroke="white" stroke-width="1.5"/>'
 });
 html+=lines.reverse().join('');
 const orderMap=new Map();
 if(marks&&!overlay){
  for(const o of current().orders){
   const j=o[0],buy=o[1]>0;
   orderMap.set(j,o);const x=X(j),y=Y(series[0].arr[j]);
   html+='<path transform="translate('+x+','+y+') scale('+(buy?1:-1)+')" d="M0 1 L-4.8 10 H4.8 Z" fill="'+(buy?'#008873':'#e16d30')+'" stroke="white" stroke-width=".9"/>'
  }
 }
 html+='<g id="cross" visibility="hidden"><path id="hair" stroke="#667b98" stroke-dasharray="4 3" d="M0 '+T+'v'+H+'"/>'+series.map((s,i)=>'<circle id="p'+i+'" r="4.2" cy="0" fill="'+s.color+'" stroke="white" stroke-width="2"/>').join('')+'</g>';
 svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.innerHTML=html;
 plotState={w,h,L,W,X,Y,series,n,p,orderMap};hideTip()
}
function hideTip(){hover=-1;$('#tip').hidden=true;$('#cross')?.setAttribute('visibility','hidden')}
function showTip(pos){
 const {w,h,X,Y,series,n,p,orderMap}=plotState;
 const idx=Math.min(n-1,Math.max(0,pos));hover=idx;
 const g=$('#cross'),tip=$('#tip'),x=X(idx);
 g.setAttribute('visibility','visible');g.setAttribute('transform','translate('+x+',0)');
 let html='<small>'+date(p.dates[idx],'-')+'</small>';
 series.forEach((s,i)=>{
  const v=s.arr[idx];$('#p'+i).setAttribute('cy',Y(v));
  html+='<div><i style="--c:'+s.color+'"></i>'+s.name+'<b>'+pc(v,mode==='return')+'</b></div>'
 });
 if(!overlay&&mode==='return')html+='<div>超额<b>'+fmt(series[0].arr[idx]-series[1].arr[idx],true)+' 个百分点</b></div>';
 const o=orderMap.get(idx);if(o)html+='<span>'+reasons[o[8]]+' · '+(o[1]>0?'买入':'卖出')+' '+num(Math.abs(o[1]))+' 份 · $'+(o[2]/1000).toFixed(2)+'</span>';
 tip.innerHTML=html;tip.hidden=false;
 tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x>w*.55?x-12-tip.offsetWidth:x+12))+'px';tip.style.top='3px'
}
function follow(e){
 const {L,W,n,orderMap,X}=plotState;
 const x=e.clientX-$('#plot').getBoundingClientRect().left;let pos=Math.round((x-L)/W*(n-1));
 if(orderMap.size){
  let distance=7;for(const j of orderMap.keys()){const d=Math.abs(x-X(j));if(d<distance){pos=j;distance=d}}
 }
 showTip(pos)
}
$('#plot').onpointermove=follow;$('#plot').onpointerdown=follow;
$('#plot').onpointerleave=e=>{if(e.pointerType==='mouse')hideTip()};
$('#plot').onkeydown=e=>{if(e.key==='Escape')hideTip();else if(['Home','End','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const n=plotState.n;showTip(e.key==='Home'?0:e.key==='End'||hover===-1?n-1:hover+(e.key==='ArrowLeft'?-1:1))}};
document.addEventListener('pointerdown',e=>{if(!$('#plot').contains(e.target))hideTip()});
function periods(src){
 const o={};
 src.forEach((r,i)=>{
  const str=String(r[0]),y=str.slice(0,4),mo=str.slice(4,6);
  for(const k of [y,y+mo]){
   if(!o[k])o[k]={base:i?src[i-1].slice(1,3):[1e7,1e7]};
   const b=o[k].base;
   o[k].strategy=100*(r[1]/b[0]-1);o[k].benchmark=100*(r[2]/b[1]-1);o[k].alpha=o[k].strategy-o[k].benchmark
  }
 });
 return o
}
function heatmap(){
 const data=periods(current().series),months=Object.keys(data).filter(k=>k.length===6),years=Object.keys(data).filter(k=>k.length===4);
 if(!months.includes(activeMonth))activeMonth=months.at(-1);
 const head=Array.from({length:12},(_,k)=>String(k+1).padStart(2,'0'));const alpha=cal==='alpha';on('cal',cal);
 $('#calLabel').textContent=label(chosen)+' · '+(alpha?'超额单位为百分点':'月度复利收益');
 $('.scale span:first-child').textContent=alpha?'落后':'亏损';$('.scale span:last-child').textContent=alpha?'领先':'盈利';
 let t='<div class="year labels"><span>年份</span>'+head.map(s=>'<span>'+Number(s)+' 月</span>').join('')+'<span>年内合计</span></div>';
 for(const y of years){
  const cells=head.map(m=>{
   const id=y+m,mo=Number(m)+'月';if(!data[id])return '<span class="empty" data-m="'+mo+'">—</span>';
   const r=data[id][cal],bg=r>=0?'10,163,130':'228,106,85';
   return '<button aria-label="'+y+'年'+mo+' '+fmt(r,true)+(alpha?' 个百分点':'%')+'" data-m="'+mo+'" data-month="'+id+'" style="background:rgba('+bg+','+(.054+Math.min(.31,Math.abs(r)/(alpha?4:8)*.31))+');color:'+(r>=0?'#086456':'#9b3c2e')+'">'+fmt(r,true)+(alpha?'':'%')+'</button>'
  }).join('');
  const val=data[y][cal];t+='<div class="year"><span>'+y+'</span>'+cells+'<span style="color:'+(val>=0?'#087760':'#a24631')+'">'+fmt(val,true)+(alpha?'':'%')+'</span></div>'
 }
 $('#heatmap').innerHTML=t;
 function select(id){activeMonth=id;on('month',id);const q=data[id];$('#monthDetail').innerHTML='<strong>'+id.slice(0,4)+' 年 '+Number(id.slice(4))+' 月</strong><span>策略<b>'+pct(q.strategy)+'</b></span><span>持有<b>'+pct(q.benchmark)+'</b></span><span>超额<b>'+fmt(q.alpha,true)+' 个百分点</b></span>'}
 $$('[data-month]').forEach(b=>b.onclick=()=>select(b.dataset.month));select(activeMonth)
}
const reasons={open:'首次建仓',change:'信号换档',income:'股息再投资',partial:'分批执行'};
const tHeads=['成交日期','方向','成交价（美元）','份额','成交额（美元）','成本（美元）','收盘仓位'];
const side=o=>o[1]>0?'买入':'卖出';
function orderVals(o){return [date(current().series[o[0]][0],'-'),side(o),(o[2]/1000).toFixed(2),Math.abs(o[1]),(Math.abs(o[1])*o[2]/1000).toFixed(2),(o[3]/100).toFixed(2),pc(current().series[o[0]][3]/100)]}
function entries(){
 const sideValue=$('#sideFilter').value,year=$('#yearFilter').value;
 return current().orders.filter(o=>(sideValue==='all'||(o[1]>0)===(sideValue==='buy'))&&(year==='all'||String(current().series[o[0]][0]).startsWith(year))).reverse()
}
function showOrder(o){
 const vals=orderVals(o),r=current().series[o[0]];
 $('#orderBody').innerHTML='<h3>'+vals[0]+'　'+vals[1]+' '+num(vals[3])+' 份</h3><p>'+label(chosen)+'</p><dl class="rule-data">'+kv('成交原因',reasons[o[8]])+kv('信号日期',date(o[6],'-'))+kv('NDX 信号日收盘',money(o[9]))+describeOrder(o)+kv('执行方式',o[5]?'条件限价':'开盘成交')+(o[5]?kv('委托限价','$'+(o[5]/1000).toFixed(2)):'')+kv('模拟成交价','$'+vals[2])+kv('成交金额','$'+money(+vals[4]))+kv('佣金与滑点','$'+vals[5])+kv('目标仓位',o[4]+'%')+kv('收盘实际仓位',vals[6])+kv('收盘持有份额',num(o[7]))+kv('收盘净资产','$'+money(r[1]/100))+'</dl><p>实际仓位会因价格波动、整股取整与分批成交偏离目标。</p>';
 $('#orderInfo').showModal()
}
function trades(reset=false){
 if(reset){
  const years=[...new Set(current().orders.map(o=>String(current().series[o[0]][0]).slice(0,4)))].reverse();
  $('#yearFilter').innerHTML='<option value="all">全部年份</option>'+years.map(y=>'<option value="'+y+'">'+y+' 年</option>').join('');
  $('#sideFilter').value='all';currentPage=0
 }
 const list=entries(),n=list.length,pageSize=6,np=Math.max(1,Math.ceil(n/pageSize));currentPage=Math.max(0,Math.min(currentPage,np-1));const start=currentPage*pageSize;
 $('#tradeCount').textContent=current().orders.length+' 笔';$('#tradeLabel').textContent=label(chosen)+' · 点开查看信号';
 $('#tradeTable').innerHTML='<div class="tradeRow head">'+tHeads.map((t,i)=>'<span>'+(i===2?'成交价 ($)':i===6?'收盘仓位':t)+'</span>').join('')+'<span></span></div>'+
  list.slice(start,start+pageSize).map((o,i)=>{
   const vals=orderVals(o);vals[1]='<strong class="'+(o[1]<0?'out':'')+'">'+vals[1]+'</strong>';vals[3]=num(vals[3]);vals[4]=money(+vals[4]);
   return '<button class="tradeRow" data-order="'+(i+start)+'">'+vals.map(v=>'<span>'+v+'</span>').join('')+'<i data-icon="right"></i></button>'
  }).join('')+(n?'':'<p style="text-align:center;padding:20px">该筛选条件下没有成交</p>');
 addIcons($('#tradeTable'));$$('[data-order]').forEach(el=>el.onclick=()=>showOrder(list[+el.dataset.order]));
 $('#pageLabel').textContent=n?(start+1)+'–'+Math.min(start+pageSize,n)+' / 共 '+n+' 笔':'0 笔';
 $('#pageN').textContent=(currentPage+1)+' / '+np;$('#prev').disabled=!currentPage;$('#next').disabled=currentPage>=np-1;$('#save').disabled=n===0
}
function csv(){
 const rows=[['策略编号','ETF代码','信号日',...tHeads,'目标仓位','收盘份额','成交原因','NDX 信号收盘'],...entries().map(o=>[chosen,RESULTS[chosen].symbol,date(o[6],'-'),...orderVals(o),o[4]+'%',o[7],reasons[o[8]],o[9]])];
 const text=rows.map(arr=>arr.join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
 link.download=RESULTS[chosen].symbol+'-'+chosen+'-'+win+'-'+$('#yearFilter').value+'-'+$('#sideFilter').value+'.csv';
 link.href=url;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
let roll='alpha',rollIndex=114;
function review(){
 const a=path(chosen),d=current(),m=meta[chosen],e=a.totals[0]-a.totals[1],g=RESULTS[chosen],isWF=chosen==='WF';
 const passed=d.tests.every(Boolean);
 $('#snapshot').innerHTML='<div><span class="blueDot"></span><b>持有 QQQ</b><span>年化 <b>'+pct(a.annual[1])+'</b></span><span>回撤 <b>'+pc(a.dd[1])+'</b></span></div><a href="#review">'+(isWF?'主检验':'事后筛选')+' · '+(passed?'历史达标':'未达标')+' <i data-icon="right"></i></a>';
 addIcons($('#snapshot'));
 $('#verdict').textContent=m.name+' · '+d.tests.filter(Boolean).length+' / 3 通过';
 $('#criteria').innerHTML=[['累计超额',fmt(e,true)+' 个百分点','目标 +10 至 +20 个百分点'],['策略年化',pct(a.annual[0]),'目标 18% 至 25%'],['最大回撤',pc(a.dd[0]),'幅度上限 25%']].map(([k,v,s],i)=>'<div><div>'+k+'<em class="'+(d.tests[i]?'pass':'fail')+'">'+(d.tests[i]?'通过':'未通过')+'</em></div><b>'+v+'</b><small>'+s+'</small></div>').join('');
 const text=isWF?'每年只用之前的行情重新选参，跨年保留实际仓位。这段历史在第一轮已经看过。':'该参数来自全段历史筛选，不能作为独立验证。相邻 '+g.neighbors.length+' 组参数中有 '+g.neighbors.filter(n=>n.passed).length+' 组在全段仍达标。';
 $('#constraint').textContent=text;
 const diag=(title,val,info)=>'<div><small>'+title+'</small><b>'+val+'</b><p>'+info+'</p></div>';
 $('#evidence').innerHTML=diag('只把后续换仓推迟一天',fmt(d.stress.same,true)+' 个百分点','首次建仓日不变，观察累计超额。')+diag('首日按开盘金额建仓',fmt(d.stress.notional,true)+' 个百分点','双方按各自目标金额折算整股，减少跳空造成的起始仓位偏差。')+diag('移除 '+d.att.best+' 年的收益',fmt(d.att.omit*100,true)+' 个百分点','剔除超额最高的年份后，将其余年份分别复利，再相减。');
 $('#otherPeriod').innerHTML='<div><strong>区间外检查</strong><span>未计入上方排名</span></div>'+(isWF?'<p>逐年前推至少需要 11 年历史，未在 2001–2003 年模拟该组合。</p>':'<p>2001–2003 年，策略累计收益 <b>'+pct(g.dotcom.total*100)+'</b>，最大回撤 <b>'+pc(-g.dotcom.mdd*100)+'</b>。持有 QQQ 最大回撤 '+pc(-g.dotcom.holdDD*100)+'。</p>')+'<p>承接全期账户，2026 年 12 月 1–22 日的 16 个交易日内，策略 <b>'+pct(g.follow.strat*100)+'</b>，持有 QQQ '+pct(g.follow.hold*100)+'。该段过短，无法确认稳定性。</p>';
 rolling();
}
function choiceList(){
 const rows=CANDIDATES.map(id=>{
  const d=RESULTS[id].transfer,p=normalized(d.series,0);
  const cell=(k,val)=>'<span data-caption="'+k+'">'+val+'</span>';
  return '<button class="optionRow" data-pick="'+id+'" aria-pressed="'+(id===chosen)+'"><b>'+meta[id].name+' #'+id+'</b>'+cell('超额',fmt(d.stress.base,true))+cell('年化',pct(p.annual[0]))+cell('回撤',pc(p.dd[0]))+cell('成本翻倍',fmt(d.stress.double,true))+cell('整体延后',fmt(d.stress.delay,true))+'<i data-icon="right"></i></button>'
 }).join('');
 $('#choices').innerHTML='<div class="optionRow headers"><b>方案</b><span>超额</span><span>年化</span><span>回撤</span><span>成本翻倍</span><span>整体延后</span></div>'+rows;
 addIcons($('#choices'));
 $$('[data-pick]').forEach(q=>q.onclick=()=>{
  chosen=q.dataset.pick;rank[RESULTS[chosen].kind==='volatility'?1:2]=chosen;
  win='transfer';overlay=false;activeMonth='';$('#candidates').close();cards();refresh();$('#overview').scrollIntoView({behavior:'instant'});
 });
}
$('#browse').onclick=()=>{choiceList();$('#candidates').showModal()};
function rolling(){
 const arr=RESULTS[chosen].rolling;
 const vals=arr.map(r=>roll==='alpha'?r[7]:r[3]-r[6]);
 const n=vals.filter(v=>v>0).length,top=Math.max(...vals,0),bottom=Math.min(0,...vals),span=top-bottom||1,zero=top/span*100;
 on('roll',roll);
 $('#rollLead').innerHTML=meta[chosen].name+'在 <b>'+n+' / '+vals.length+'</b> 个窗口'+(roll==='alpha'?'领先持有':'的最大回撤小于持有')+'。全部窗口中有 '+arr.filter(r=>r[8]).length+' 个窗口可能同时满足年化和超额要求，三项全部通过的有 '+arr.filter(r=>r[9]).length+' 个。';
 const root=$('#rolling');
 root.innerHTML='<div class="zero" style="top:'+zero+'%"></div>'+vals.map((v,i)=>'<button data-index="'+i+'" aria-label="'+date(arr[i][0],'-')+' 起 '+fmt(v,true)+' 个百分点"><i style="top:'+(zero-Math.max(0,v)*100/span)+'%;height:'+Math.abs(v)*100/span+'%;background:'+(v>=0?'#139787':'#cb7b62')+'"></i></button>').join('');
 function show(i){
  rollIndex=i;
  const r=arr[i];root.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
  root.querySelector('[data-index="'+i+'"]').setAttribute('aria-pressed','true');
  $('#rollTip').innerHTML='<b>'+date(r[0])+' – '+date(r[1])+'</b><span>策略 '+pct(r[4])+'</span><span>持有 '+pct(r[2])+'</span><span>'+(roll==='alpha'?'超额 ':'回撤改善 ')+fmt(vals[i],true)+' 个百分点</span><span>年化 '+pc(r[5])+'</span><span>最大回撤 '+pc(-r[6])+'</span>';
 }
 show(rollIndex);
 $$('#rolling button').forEach(b=>{
  b.onclick=b.onfocus=()=>show(+b.dataset.index);
  b.onpointerenter=e=>{if(e.pointerType==='mouse')show(+b.dataset.index)};
  b.onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();const item=e.key==='ArrowRight'?b.nextElementSibling:b.previousElementSibling;if(item?.matches('button'))item.focus()}};
 });
 root.onpointermove=e=>{if(e.pointerType!=='mouse'){const box=root.getBoundingClientRect();show(Math.max(0,Math.min(arr.length-1,Math.floor(arr.length*(e.clientX-box.left)/box.width))))}}
}
$$('[data-roll]').forEach(b=>b.onclick=()=>{roll=b.dataset.roll;rolling()});
function stress(){
 const labels={base:'基础假设',double:'双倍成本',delay:'整体延后一天',same:'仅延迟换仓',notional:'按金额建仓',joint:'双倍＋延后',cash:'股息不单投'};
 const data=rank.flatMap(id=>Object.values(RESULTS[id][win].stress)),lo=Math.min(-.1,...data)*1.05,hi=Math.max(.1,...data)*1.05;
 const zero=-lo/(hi-lo)*100;
 $('#stressWindow').textContent=win==='transfer'?'2016 年以来':'最后 17 个月';
 let html='<div class="stressKey">'+rank.map(id=>'<span><i class="dot" style="--c:'+meta[id].color+'"></i>'+meta[id].short+'</span>').join('')+'</div>';
 for(const [k,t] of Object.entries(labels)){
  const item=rank.map(id=>({id,color:meta[id].color,v:RESULTS[id][win].stress[k]}));
  html+='<div class="stressBar"><span>'+t+'</span><div class="stem" style="--z:'+zero+'%">'+item.map(s=>'<i style="--c:'+s.color+';--w:'+Math.abs(s.v)/(hi-lo)*100+'%;margin-left:'+(zero+Math.min(0,s.v)*100/(hi-lo))+'%" title="'+meta[s.id].name+' '+fmt(s.v,true)+' 个百分点"></i>').join('')+'</div><strong>'+item.map(s=>'<b style="--c:'+s.color+'">'+fmt(s.v,true)+'</b>').join('')+'</strong></div>'
 }
 $('#stressChart').innerHTML=html;
 const d=current();
 $('#stressFoot').textContent=meta[chosen].name+'在成本翻倍且整体延后一天时，累计超额为 '+fmt(d.stress.joint,true)+' 个百分点。基础假设下，年化算术超额的 95% 分块重采样区间为 '+pc(d.ci[0],true)+' 至 '+pc(d.ci[1],true)+'。';
}
function refresh(){
 const m=meta[chosen];document.documentElement.style.setProperty('--accent',m.color);document.documentElement.style.setProperty('--tint',m.tint);
 on('window',win);chartHead();rule();heatmap();trades(true);review();stress();setURL()
}
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;chartHead()});
$$('[data-window]').forEach(b=>b.onclick=()=>{if(b.dataset.window===win)return;win=b.dataset.window;activeMonth='';cards();refresh()});
$$('[data-cal]').forEach(b=>b.onclick=()=>{cal=b.dataset.cal;heatmap()});
$('#markers').onclick=()=>{marks=!marks;chartHead()};
$('#overlay').onclick=()=>{overlay=!overlay;chartHead()};
$('#next').onclick=()=>{currentPage++;trades()};$('#prev').onclick=()=>{currentPage--;trades()};
$('#save').onclick=csv;$('#yearFilter').onchange=$('#sideFilter').onchange=()=>{currentPage=0;trades()};
$('#about').onclick=$('#bottomAbout').onclick=()=>$('#guide').showModal();
$('#expand').onclick=()=>{$('#zoomMount').append($('#chartPanel'));$('#zoom').showModal();draw()};
$('#zoom').onclose=()=>{$('.layout').prepend($('#chartPanel'));draw();$('#expand').focus({preventScroll:true})};
$$('dialog').forEach(d=>{
 d.querySelector('.close').onclick=()=>d.close();
 d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()})
});
const nav=$$('nav a');
function updateNav(){
 const el=nav.filter(a=>$(a.hash).getBoundingClientRect().top<120).at(-1);
 const active=innerHeight+scrollY>=document.documentElement.scrollHeight-4?nav.at(-1):(el||nav[0]);
 nav.forEach(a=>{if(a===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
window.addEventListener('scroll',updateNav,{passive:true});
addIcons();cards();refresh();updateNav();
new ResizeObserver(()=>draw()).observe($('#plot'));
if(nav.some(a=>a.hash===location.hash))requestAnimationFrame(()=>{const dest=$(location.hash);dest.scrollIntoView({behavior:'instant'});updateNav()});

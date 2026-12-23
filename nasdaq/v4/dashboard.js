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
const money=v=>v.toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmt=(v,signed=false,d=2)=>{const n=Math.round((Math.abs(v)+1e-9)*10**d)/10**d;return (v<0&&n?'−':signed&&n?'+':'')+n.toFixed(d)};
const pc=(v,signed=false)=>fmt(v,signed)+'%';
const pct=v=>pc(v,true),date=(d,sep='.')=>String(d).replace(/(....)(..)(..)/,'$1'+sep+'$2'+sep+'$3');
const num=x=>x.toLocaleString('en-US');
const key=(c,dashed=false)=>'<i class="key '+(dashed?'dashed':'')+'" style="--c:'+c+'"></i>';
const on=(attr,value)=>$$('[data-'+attr+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[attr]===value)));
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
const kv=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
function metric(title,val,cls=''){return '<div class="metric"><span>'+title+'</span><strong class="'+cls+'">'+val+'</strong></div>'}
const refColor='#778ca9';
let plotState;
const cases=Object.fromEntries(STUDY.cases.map(c=>[c.id,c])),B=STUDY.hold;
let chosen=Object.hasOwn(cases,args.get('rule'))?args.get('rule'):'T01',mode='return',cal='strategy',overlay=false,marks=false,activeMonth='',currentPage=0,hover=-1,win='test';
let rank=[],meta={};
const current=()=>cases[chosen],label=k=>k+' · '+cases[k].title+' / '+cases[k].profile;
const cache={},ex=v=>fmt(v*100,true),per=v=>pc(v*100),signed=v=>pct(v*100);
const reasons={1:'初始建仓',2:'基础仓位变化',3:'高水位保护',4:'股息再投资',5:'跟踪基准持股数',6:'限价恢复仓位',7:'触价买入',8:'保护后回补',9:'触价卖出'};
const describeOrder=o=>kv('基础仓位信号',o[10]+'%')+kv('收盘风险上限',o[11]+'%');
function path(id){
 if(cache[id])return cache[id];
 const c=cases[id];c.series=STUDY.base.map(([d,b,h],i)=>[d,c.daily[i][0],b,c.daily[i][1],h]);
 const z=normalized(c.series,0);
 z.volatility=[1,2].map(k=>{
  const ret=c.series.map((r,i)=>r[k]/(i?c.series[i-1][k]:1e7)-1);
  return ret.map((v,i)=>{
   if(i<62)return null;
   const a=ret.slice(i-62,i+1),avg=a.reduce((x,y)=>x+y,0)/63;
   return Math.sqrt(a.reduce((s,y)=>s+(y-avg)**2,0)*252/62)*100
  });
 });
 cache[id]=z;return z
}
function choose(k){
 chosen=k;const u=new URL(location.href);u.searchParams.set('rule',k);history.replaceState(null,'',u);
 refresh()
}
function cards(){
 rank=['T01','T11','T12'];if(!rank.includes(chosen))rank[2]=chosen;
 const colors=['#285ddc','#007f75','#ae621c'];
 $('#picks').innerHTML=rank.map((k,i)=>{
  const c=cases[k],color=colors[i],name=k==='T01'?'预定主策略':k==='T11'?'组合信号':k==='T12'?'固定乘数':'并行方案';
  meta[k]={color,short:k,name:c.title};
  return '<button data-pick="'+k+'" style="--tone:'+color+'" aria-pressed="'+(chosen===k)+'"><div class="row"><b>'+k+'　'+c.title+'</b><small>'+name+'</small></div><div class="cardNums"><span>年化收益<b>'+per(c.cagr)+'</b></span><span>最大回撤<b>'+per(-c.mdd)+'</b></span><span>年化波动<b>'+per(c.vol)+'</b></span></div></button>'
 }).join('');
 $$('#picks button').forEach(b=>b.onclick=()=>choose(b.dataset.pick))
}
function chartHead(){
 const c=current(),p=path(chosen);
 let metrics=metric('累计收益',signed(c.total))+metric('持有收益',signed(B.total))+metric('超额 / 百分点',ex(c.extra),c.extra<0?'neg':'')+metric('年化波动',per(c.vol));
 if(mode==='volatility')metrics=metric('全期波动',per(c.vol))+metric('持有波动',per(B.vol))+metric('波动降幅',per(1-c.vol/B.vol))+metric('下行波动',per(c.down));
 if(mode==='drawdown')metrics=metric('最大回撤',per(-c.mdd))+metric('持有回撤',per(-B.mdd))+metric('改善 / 百分点',ex(B.mdd-c.mdd))+metric('最长水下期',c.diag.longest+' 日');
 if(mode==='position')metrics=metric('平均仓位',per(c.exposure))+metric('期末仓位',pc(p.position[0].at(-1)))+metric('成交笔数',c.trades)+metric('成本 / 美元',num(Math.round(c.fees)));
 $('#metrics').innerHTML=metrics;
 $('#legends').innerHTML='<div class="legend">'+(overlay?rank:[chosen]).map(k=>'<span>'+key(meta[k].color)+k+'</span>').join('')+'<span>'+key(refColor,true)+'持有 QQQ</span></div>';
 if(marks&&!overlay)$('#legends .legend').insertAdjacentHTML('beforeend','<span class="buylegend">▲ 买入</span><span class="selllegend">▼ 卖出</span>');
 $('#markers').hidden=overlay;$('#markers').setAttribute('aria-checked',String(marks));
 $('#overlay').setAttribute('aria-checked',String(overlay));on('mode',mode);
 $('#dateRange').textContent=mode==='volatility'?'滚动 63 交易日年化波动 · 满 63 日起显示':'2016.01.04 – 2026.11.30　·　2,743 个交易日';
 $('#zoomName').textContent=overlay?'三方案对照':label(chosen);draw()
}
const baseText={
 gap:'QQQ 近 10 日平均开盘跳空低于 −0.2%，同时 NDX 在 126 日线下方、10 日线及上方。',
 stress:'NDX 的 5 日波动超过 84 日波动的 1.6 倍，同时跌破 42 日线。',
 squeeze:'10 日下行风险超过 126 日的 1.4 倍，NDX 低于 126 日线，且 3 日线低于 20 日线。',
 distribution:'10 日内有至少 3 天 NDX 下跌且 QQQ 成交量高于 20 日均量，同时 NDX 低于 168 日线。',
 path:'近 10 日 NDX 下跌幅度占涨跌绝对值之和超过 55%，且低于 168 日线。',
 negative:'NDX 距 84 日高点回落超过 6%，且低于 3 日线。',
 channel:'NDX 距 168 日高点回落超过 4% 且触及 10 日低点，直到触及 3 日高点或回到 168 日线。',
 tail:'3 日下行风险指标超过 35%，NDX 同时低于 168 日线与 10 日线。',
 variance:'NDX 的 3 日年化波动超过 16%，同时低于 84 日线与 3 日线。',
 momentum:'NDX 低于 126 日前收盘价，同时低于 3 日线。',
 basket10:'70% 仓位由隔夜跳空、波动加速、下行风险三个信号等权管理，其余 30% 仅受大幅下跌规则和账户风控约束。'
};
const controls={3:'按净值高于保护线的金额乘 10 限仓。信号偏强时可放宽上限，离保护线不足峰值的 3.5% 时逐步降仓。',0:'用高于保护线的金额乘 12 限制持股市值，最多满仓。',5:'根据前一收盘信息设置盘中卖出触发价。接近风险线时收紧仓位。',6:'设置盘中卖出触发价，并在保护后按预设恢复条件回补。'};
function rule(){
 const c=current(),m=c.params.method;
 const slow=c.family==='tail'?'40 日线低于 200 日线的 97% 时也退出。':'NDX 较 252 日高点回落超过 24% 时，基础仓位归零。';
 $('#rule').innerHTML='<div class="block-title"><h2>'+c.id+'　'+c.title+'</h2><span class="badge">'+c.profile+'</span></div><p>'+(c.family==='basket10'?'':'基础退出条件为 ')+baseText[c.family]+slow+'</p><h3>保护线为净值峰值的 77%</h3><p>'+controls[m]+'<button id="details">查看机制 ↗</button></p><dl class="rule-data">'+kv('起始资金','$100,000')+kv('期末资产','$'+money((1+c.total)*1e5))+kv('同期持有','$'+money((1+B.total)*1e5))+kv('累计交易成本','$'+money(c.fees))+'</dl><div class="note">按上日收盘信息确定次日订单。每日最多成交一笔，现金零息，无杠杆。</div>';
 $('#details').onclick=()=>$('#guide').showModal();
 $('#cashStats').innerHTML=metric('平均仓位',per(c.exposure))+metric('空仓总天数',num(c.idle)+' 日')+metric('期末连续空仓',num(c.flat)+' 日')+metric('该段持有收益',signed(c.lostHold));
 $('#diagnosis').textContent=chosen+' 从 '+c.since+' 至 2026-11-30 连续空仓。同期持有收益从最后一次持仓日收盘起算。股票仓位归零后，若账户净值不足以恢复风险预算，零息现金会让策略长期无法重新入场。';
 const a=c.stress.raw;
 $('#rawcase').textContent='预先登记的对照 · 仅执行基础仓位时，累计收益 '+signed(a.total)+'，超额 '+ex(a.extra)+' 个百分点，年化 '+per(a.cagr)+'，最大回撤 '+per(-a.mdd)+'，波动 '+per(a.vol)+'。该对照同时移除多条保护规则，仅用于解释差异。';
}
function review(){
 const c=current(),d=c.diag;
 $('#verdict').textContent=chosen+'　'+c.tests.filter(Boolean).length+' / 4 项通过';
 $('#criteria').innerHTML=[['累计超额',ex(c.extra),'10 至 20 个百分点'],['复合年化',per(c.cagr),'18% 至 25%'],['最大回撤',per(-c.mdd),'幅度不超过 25%'],['年化波动',per(c.vol),'低于持有 '+per(B.vol)]].map(([a,v,t],i)=>'<div class="'+(c.tests[i]?'pass':'fail')+'"><span>'+a+'<i>'+(c.tests[i]?'通过':'未过')+'</i></span><b>'+v+'</b><small>'+t+'</small></div>').join('');
 const pair=(a,x,y)=>'<div class="pair"><span>'+a+'</span><b>'+x+'</b><span>'+y+'</span></div>';
 $('#experience').innerHTML=pair('指标',chosen,'持有 QQQ')+pair('滚动一年亏损比例',per(c.neg),per(B.neg))+pair('最差滚动一年',per(c.worst),per(B.worst))+pair('下行波动',per(c.down),per(B.down))+pair('最长水下期',d.longest+' 日',STUDY.holdDiag.longest+' 日')+pair('夏普比率 · 零息',fmt(c.sharpe),fmt(B.sharpe));
 $('#contribution').innerHTML='<dl class="rule-data">'+kv('年度跑赢持有',d.wins+' / '+d.years.length+' 年')+kv('滚动一年跑赢比例',per(d.rollingWin))+kv('相对贡献最大',d.best+' 年')+kv('剔除该年后累计超额',ex(d.excluding)+' 个百分点')+kv('最大回撤谷底',d.trough)+kv('收复前高',d.recovered||'测试结束仍未收复')+'</dl>';
 $('#confidence').textContent='按 20 个交易日配对分块重采样，年化对数收益差的 95% 区间为 '+per(d.boot[0])+' 至 '+per(d.boot[1])+'。'+(d.boot[0]<=0&&d.boot[1]>=0?'区间跨过零，现有样本无法确认持续超额。':'该区间仅描述样本内的不确定性。')+'滚动一年共 '+num(d.rollingN)+' 个重叠窗口，2026 年只计至 11 月。'
}
function stress(){
 const c=current();$('#stressWindow').textContent=chosen;
 $('#scenarios').innerHTML='<table><thead><tr>'+['成交情景','累计收益','超额 / 百分点','复合年化','最大回撤','年化波动','通过项'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+[['基准设置',c],['成本翻倍',c.stress.double],['信号晚一天',c.stress.late],['两者叠加',c.stress.both],['关闭条件单',c.stress.noOrders],['仅基础仓位',c.stress.raw]].map(([v,s])=>'<tr>'+[v,signed(s.total),ex(s.extra),per(s.cagr),per(-s.mdd),per(s.vol),s.tests.filter(Boolean).length+' / 4'].map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
let spanDays=252;
function showHorizon(){
 if(typeof HORIZONS==='undefined'||HORIZONS.parent!=='49115a07482ef34f2d5e31bb1cef55f00ad010c9bf68d5e9e69410f735d215df'){
  $('#horizon').hidden=true;return
 }
 const h=HORIZONS.rules[chosen][spanDays];
 on('span',String(spanDays));
 $('#rangeNote').textContent=chosen+' · 每个窗口 '+num(spanDays)+' 个交易日。持有 QQQ 的累计收益需在 '+signed(h.low)+' 至 '+signed(h.high)+' 之间，两个收益目标才可能同时达到。';
 const bars=[['两项收益目标有交集',h.eligible],['波动低于持有',h.lowerRisk],['跑赢持有且波动更低',h.winAndLower],['再满足回撤上限',h.protected],['四项目标全部达到',h.passed]];
 $('#horizonStats').innerHTML=bars.map(([label,v],i)=>'<div class="stabilityRow"><span>'+label+'</span><div class="stabilityTrack"><i style="width:'+(100*v/h.n)+'%"></i></div><small>'+num(v)+' / '+num(h.n)+'</small><b>'+per(v/h.n)+'</b></div>').join('');
 $('#spread').textContent='累计超额中位数 '+ex(h.median)+' 个百分点。中间 80% 的窗口落在 '+ex(h.p10)+' 至 '+ex(h.p90)+' 个百分点之间。'
}
$$('[data-span]').forEach(b=>b.onclick=()=>{spanDays=Number(b.dataset.span);showHorizon()});
function refresh(){
 cards();document.documentElement.style.setProperty('--accent',meta[chosen].color);
 chartHead();rule();review();showHorizon();stress();heatmap();trades(true)
}
$('#browse').onclick=()=>{
 $('#choices').innerHTML='<div class="optionRow"><span>编号与规则</span><span>超额</span><span>年化</span><span>回撤</span><span>波动</span></div>'+STUDY.cases.map(c=>'<button class="optionRow" data-id="'+c.id+'" aria-pressed="'+(chosen===c.id)+'"><span>'+c.id+' '+c.title+'<small>'+c.profile+'</small></span><b>'+ex(c.extra)+'</b><span>'+per(c.cagr)+'</span><span>'+per(-c.mdd)+'</span><span>'+per(c.vol)+'</span></button>').join('');
 $$('#choices button').forEach(b=>b.onclick=()=>{$('#candidates').close();choose(b.dataset.id)});
 $('#candidates').showModal()
};
$('#context').textContent='正式基准为含分红、已扣成本的 QQQ 买入持有，累计收益 '+signed(B.total)+'，复合年化 '+per(B.cagr)+'，最大回撤 '+per(-B.mdd)+'，年化波动 '+per(B.vol)+'。下载包包含派生账本与核心代码，重跑需本地行情和开发快照。';
$('#inspectCash').onclick=()=>{mode='position';overlay=false;marks=false;chartHead();$('.layout').scrollIntoView({block:'start'})};

function reportP02(z){
 if(z.id!=='P02'||z.registration!=='c5fe8bf98fb3bafa008ac739863a1bc5a18cef814633d4f13ac049033d0dd361'||z.n!==252||z.start!=='2026-12-23'||z.end!=='2027-12-23')throw Error('登记不匹配');
 const s=z.strategy,h=z.hold;
 const tests=[s.extra>=.10&&s.extra<=.20,s.cagr>=.18&&s.cagr<=.25,s.mdd<=.25,s.vol<h.vol];
 if(![s.total,s.extra,s.cagr,s.mdd,s.vol,h.total,h.vol].every(Number.isFinite)||Math.abs(s.extra-(s.total-h.total))>1e-9||Math.abs(s.cagr-s.total)>1e-9||s.passed!==tests.every(Boolean)||tests.some((v,i)=>v!==s.tests[i]))throw Error('结果核对失败');
 $('#phase').textContent=s.passed?'P02 四项通过':'P02 未达标';
 $('#forwardResult').textContent='P02 全期收益 '+signed(s.total)+'，同期持有 '+signed(h.total)+'，超额 '+ex(s.extra)+' 个百分点。年化 '+per(s.cagr)+'，最大回撤 '+per(-s.mdd)+'，波动 '+per(s.vol)+'，持有波动 '+per(h.vol)+'。';
 const a=document.createElement('a');a.href='p02-result.json';a.textContent=' 下载 P02 完整结果 ↓';$('#forwardResult').append(a)
}
if(Date.now()>=Date.parse('2027-12-24T01:00:00Z')){
 $('#phase').textContent='等待核验结果';
 fetch('p02-result.json',{cache:'no-cache'}).then(r=>r.json()).then(reportP02).catch(()=>{$('#phase').textContent='等待核验结果'})
}
function draw(){
 const root=$('#plot'),svg=$('#curve'),w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;
 const src=path(chosen),off=mode==='volatility'?62:0,p={dates:src.dates.slice(off)},n=p.dates.length;
 const sliced=(k,i)=>path(k)[mode][i].slice(off);
 const series=overlay?rank.map(id=>({name:meta[id].short,color:meta[id].color,arr:sliced(id,0)})):
 [{name:'策略',color:meta[chosen].color,arr:sliced(chosen,0)},{name:'买入持有',color:refColor,arr:sliced(chosen,1),dashed:true}];
 if(overlay)series.push({name:'买入持有',color:refColor,arr:sliced(chosen,1),dashed:true});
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
   const j=o[0]-off,buy=o[1]>0;if(j<0)continue;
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
const tHeads=['成交日期','方向','成交价（美元）','份额','成交额（美元）','成本（美元）','收盘仓位'];
const side=o=>o[1]>0?'买入':'卖出';
function orderVals(o){return [date(current().series[o[0]][0],'-'),side(o),(o[2]/1000).toFixed(2),Math.abs(o[1]),(Math.abs(o[1])*o[2]/1000).toFixed(2),(o[3]/100).toFixed(2),pc(current().series[o[0]][3]/100)]}
function entries(){
 const sideValue=$('#sideFilter').value,year=$('#yearFilter').value;
 return current().orders.filter(o=>(sideValue==='all'||(o[1]>0)===(sideValue==='buy'))&&(year==='all'||String(current().series[o[0]][0]).startsWith(year))).reverse()
}
function showOrder(o){
 const vals=orderVals(o),r=current().series[o[0]];
 $('#orderBody').innerHTML='<h3>'+vals[0]+'　'+vals[1]+' '+num(vals[3])+' 份</h3><p>'+label(chosen)+'</p><dl class="rule-data">'+kv('成交原因',reasons[o[8]])+kv('信号日期',date(o[6],'-'))+kv('NDX 信号日收盘',money(o[9]))+describeOrder(o)+kv('执行方式',o[5]?(o[8]===6?'买入限价':o[8]===9?'卖出触发或越价开盘':'买入触发或越价开盘'):'开盘成交')+(o[5]?kv('条件价','$'+(o[5]/1000).toFixed(2)):'')+kv('模拟成交价','$'+vals[2])+kv('成交金额','$'+money(+vals[4]))+kv('佣金与滑点','$'+vals[5])+kv('目标仓位',o[4]+'%')+kv('收盘实际仓位',vals[6])+kv('收盘持有份额',num(o[7]))+kv('收盘净资产','$'+money(r[1]/100))+'</dl><p>实际仓位会因价格波动、整股取整与分批成交偏离目标。</p>';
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
 const rows=[['策略编号','ETF代码','信号日',...tHeads,'目标仓位','收盘份额','成交原因','NDX 信号收盘'],...entries().map(o=>[chosen,'QQQ',date(o[6],'-'),...orderVals(o),o[4]+'%',o[7],reasons[o[8]],o[9]])];
 const text=rows.map(arr=>arr.join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'})),link=document.createElement('a');
 link.download='QQQ'+'-'+chosen+'-'+win+'-'+$('#yearFilter').value+'-'+$('#sideFilter').value+'.csv';
 link.href=url;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;chartHead()});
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
addIcons();refresh();updateNav();
new ResizeObserver(()=>draw()).observe($('#plot'));
if(nav.some(a=>a.hash===location.hash))requestAnimationFrame(()=>{const dest=$(location.hash);dest.scrollIntoView({behavior:'instant'});updateNav()});

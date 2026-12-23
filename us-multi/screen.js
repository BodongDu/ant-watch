'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const B=STUDY.hold,fmt=(v,d=2)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),sig=(v,d=2)=>(v>0?'+':'')+fmt(v,d),pct=v=>fmt(v*100)+'%',gain=v=>sig(v*100)+'%',edge=v=>sig(v*100),num=v=>fmt(v,0),usd=v=>'$'+num(v);
const maps={stock:STOCKS.cases,etf:STUDY.order.map(k=>STUDY.cases.find(z=>z.id===k))},byId=Object.fromEntries(Object.values(maps).flat().map(c=>[c.id,c]));
const topics={growth:'成长池',all:'全市场池',sectors:'行业池',barbell:'黄金和长债',real:'黄金和抗通胀债',adaptive:'黄金与中期国债择强'};
const name=c=>topics[c.name]||c.name, method=c=>STUDY.names[c.method],freq=c=>({m:'每月',w:'每周',q:'每季度'})[c.freq];
const color=['#047c71','#426abb','#d49640','#845db7','#b46675','#7499a8','#8b9167'];
const params=new URL(location.href).searchParams;
let group=params.get('set')==='etf'?'etf':'stock',current=byId[params.get('id')]||maps[group][0],mode='nav',page=0,view=[],info=null,focusIndex=null;
group=current.id[0]==='M'?'etf':'stock';
const setText=(s,v)=>$(s).textContent=v;
const statsBox=(a,b)=>'<div class="num"><small>'+a+'</small><b>'+b+'</b></div>';
const pair=(a,b)=>'<div class="pair"><span>'+a+'</span><b>'+b+'</b></div>';
const key=(label,col)=>'<span><i style="--tone:'+col+'"></i>'+label+'</span>';
const toggle=(t,v)=>$$('[data-'+t+']').forEach(b=>{b.classList.toggle('active',b.dataset[t]===v);b.setAttribute('aria-pressed',String(b.dataset[t]===v))});
const table=(h,r)=>'<table><thead><tr>'+h.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+r.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const ink=v=>'<span class="'+(v>0?'pos':v<0?'neg':'')+'">'+gain(v)+'</span>';
const allocation=w=>Object.entries(w).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+Number(v.toFixed(2))+'%').join('　');
function renderTop(){
 const items=maps[group],stock=group==='stock',cnt=stock?STOCKS.joint:items.filter(c=>c.passed).length,total=stock?STOCKS.total:items.length;
 toggle('set',group);setText('#tally',num(cnt)+' / '+num(total));
 setText('#conclusion',stock?(cnt?'达标组合涉及 '+STOCKS.symbols+' 只股票，需留意单股风险':'个股组合未同时达到七项门槛'):'ETF 组最高通过 5 项，滚动三年胜率仍不足');
 setText('#qualification',stock?'从 2015 年末的标普 500 成分中，'+STOCKS.eligible+' 个代码符合数据要求。剔除 2022 年后，五项累计收益均低于 QQQ。':'21 只股票 ETF 分别搭配防御资产，另检验 9 组轮动规则。主基准始终为持有 QQQ。');
 view=items.slice(0,3);if(!view.includes(current))view[2]=current;
 $('#cards').innerHTML=view.map(c=>'<button class="card '+(c===current?'active':'')+'" data-pick="'+c.id+'" aria-pressed="'+(c===current)+'"><div class="cardHead"><b>'+name(c)+'<span class="cid"> · '+c.id+'</span></b><small>'+method(c)+'　'+c.passedCount+'/7</small></div><div class="cardNums">'+statsBox('复合年化',pct(c.cagr))+statsBox('最大回撤',pct(-c.mdd))+statsBox('夏普比率',fmt(c.sharpe))+'</div></button>').join('');
 $$('[data-pick]').forEach(b=>b.onclick=()=>choose(byId[b.dataset.pick]));
}
function describe(c){
 const k=name(c),s=pct(c.w).replace('.00',''),alt=pct(1-c.w).replace('.00',''),base=k+' '+s+'、GLD '+alt+'。';
 switch(c.method){
  case 'balance':return '每月将 '+k+' 和黄金 GLD 调整至各 50%，两次调仓间随市值涨跌。';
  case 'guard':return '正常配置为 '+base+'分别检查各自的 200 日均线，跌破均线的资产降至 20%，余下转入短期美债 SHY。';
  case 'ladder':return '正常配置为 '+base+'当 '+k+' 同时低于 126 日均线且近 63 日收益为负时，降至 24.75%，余下转入 SHY。';
  case 'budget':return '以 '+base+'按过去 63 个交易日的组合波动估计风险。若高于 18%，两种资产同比例缩减，余额转入 SHY。实际波动仍可能超过 18%。';
  case 'defensive':return k+' 占 60%，黄金 GLD 占 28%，长债 TLT 占 12%。分别观察自身 150 日均线，跌破时股票减半，黄金或长债退出相应仓位，余额转入 SHY。';
  case 'fit':return k+' 目标 '+s+'，其余 '+alt+' 配置'+(topics[c.safe]||c.safe)+'。'+(c.keep===1?'保持固定权重。':'若股票低于 '+c.n+' 日均线，股票仓位下调为原来的 '+pct(c.keep)+'，释放的资金转入 SHY。');
  default:return k+'按'+method(c)+'选择前 '+c.count+' 只，等分 '+s+' 仓位，主要回看 '+c.look+' 个交易日。低于 150 日线的入选资产保留原目标的 40%，其余转 SHY。防御部分为'+(topics[c.safe]||c.safe)+'。'
 }
}
function render(){
 const c=current;renderTop();setText('#selection',name(c)+' · '+method(c));setText('#score',c.passedCount+' / 7 通过');
 const rows=[['累计超额','至少 10 个百分点',edge(c.edge)+' 点'],['复合年化','至少 18%',pct(c.cagr)],['最大回撤','幅度不超过 25%',pct(-c.mdd)],['年化波动','不超过 QQQ 的 90% · '+pct(.90*B.vol),pct(c.vol)],['夏普比率','扣短债利率后至少 1',fmt(c.sharpe)],['滚动三年跑赢','至少 60% · '+num(c.hits)+' / '+num(c.windows),pct(c.rw)],['成本翻倍后超额','大于 0 个百分点',edge(c.double.edge)+' 点']];
 $('#rules').innerHTML=rows.map(([k,t,v],i)=>'<div class="test '+(c.tests[i]?'pass':'miss')+'"><i>'+(c.tests[i]?'✓':'×')+'</i><span>'+k+'<small>'+t+'</small></span><b>'+v+'</b></div>').join('');
 setText('#freq',freq(c)+'调仓');setText('#logic',(c.issuer?c.issuer+'（'+c.name+'）。':'')+describe(c));
 const weights=Object.entries(c.avg).sort((a,b)=>b[1]-a[1]);
 $('#bar').innerHTML=weights.map(([k,w],i)=>'<div title="'+k+' '+pct(w)+'" style="width:'+(100*w)+'%;--tone:'+color[i%color.length]+'"></div>').join('');
 $('#weights').innerHTML=weights.map(([k,w],i)=>key(k+' '+pct(w),color[i%color.length])).join('');
 setText('#exposure','以上为每日收盘仓位的平均值。最后一次计划调仓为 '+c.lastDate+'。未用现金零息。');
 $('#experience').innerHTML=pair('首次投入 → 期末', '$100,000 → '+usd(c.end))+pair('最差滚动一年',pct(c.worst1))+pair('最大回撤谷底',c.diag.trough)+pair('收复前高',c.diag.recovered||'期末尚未收复')+pair('滚动三年超额中位数',edge(c.median3)+' 个百分点')+pair('累计模拟成本',usd(c.fee));
 const options=[['按规则调仓',c],['持有 QQQ',B],['持有 SPY',STUDY.funds.SPY],['初始配比不再调仓',c.static]];
 if(c.single||STUDY.funds[c.name])options.push(['只持有 '+name(c),c.single||STUDY.funds[c.name]]);
 options.push(['成本翻倍',c.double],['延后一个交易日',c.late],['延后且成本翻倍',c.both]);
 $('#scenarios').innerHTML=table(['账户或情景','累计收益','超额 / 百分点','复合年化','最大回撤','年化波动','夏普','三年胜率'],options.map(([t,u])=>[t,gain(u.total),u===B?'—':edge(u.edge),pct(u.cagr),pct(-u.mdd),pct(u.vol),fmt(u.sharpe),u===B?'—':pct(u.rw)]));
 setText('#costnote','超额均与同成本的 QQQ 比较。相对于买入初始组合后保持不动，按规则调仓的累计收益差为 '+edge(c.total-c.static.total)+' 个百分点，最大回撤幅度'+(c.static.mdd>c.mdd?'减小 ':'增加 ')+fmt(Math.abs(c.static.mdd-c.mdd)*100)+' 个百分点。');
 const u=WHOLE[c.id];$('#whole').hidden=!u;
 if(u)setText('#whole','整股复核 · '+u.count+' / 7 项通过。按整股成交，除息 30 天后才动用股息，累计收益 '+gain(u.total)+'，同期整股 QQQ '+gain(WHOLE.QQQ.total)+'，年化 '+pct(u.cagr)+'，最大回撤 '+pct(-u.mdd)+'，波动 '+pct(u.vol)+'，夏普 '+fmt(u.sharpe)+'，三年胜率 '+pct(u.rw)+'。');
 const ys=c.diag.years;
 $('#years').innerHTML='<table><thead><tr><th>年份</th>'+ys.map(y=>'<th>'+y.year+(y.year===2026?'*':'')+'</th>').join('')+'</tr></thead><tbody>'+['策略','QQQ','收益差'].map((n,i)=>'<tr><td>'+n+'</td>'+ys.map(y=>{const v=[y.s,y.b,y.s-y.b][i];return '<td class="'+(v>=0?'pos':'neg')+'">'+sig(v*100,1)+(i===2?' 点':'%')+'</td>'}).join('')+'</tr>').join('')+'</tbody></table>';
 setText('#yearwins','跑赢 '+c.diag.annualWins+' / '+ys.length+' 年');
 const conf=c.diag.confidence;const by=ys.find(y=>y.year===c.diag.best);
 setText('#stability','* 2026 年截至 11 月底。'+c.diag.best+' 年组合收益 '+gain(by.s)+'，QQQ 为 '+gain(by.b)+'。剔除这一相对贡献最大的年份，其余年度复合超额为 '+edge(c.diag.exclude)+' 个百分点。按 21 日配对分块重采样 2,000 次，年化对数收益差的 95% 区间为 '+pct(conf[0])+' 至 '+pct(conf[1])+'。该区间未修正多重筛选偏差。');
 draw();orders()
}
function historyPath(v){
 if(mode==='nav')return v.map(a=>(a/1e7-1)*100);
 if(mode==='dd'){let pk=1e7;return v.map(a=>(a/(pk=Math.max(pk,a))-1)*100)}
 return v.slice(755).map((x,j)=>(x/(j?v[j-1]:1e7)-1)*100)
}
function draw(){
 const c=current,q=SERIES[c.id];if(!q)return;
 toggle('chart',mode);
 const fields=mode==='nav'?[['累计收益',gain(c.total)],['持有 QQQ',gain(B.total)],['超额 / 百分点',edge(c.edge)],['年化波动',pct(c.vol)]]:mode==='dd'?[['最大回撤',pct(-c.mdd)],['持有 QQQ',pct(-B.mdd)],['改善 / 百分点',edge(B.mdd-c.mdd)],['谷底年份',c.diag.trough.slice(0,4)]]:[['跑赢三年窗口',pct(c.rw)],['跑赢次数',num(c.hits)],['完整窗口',num(c.windows)],['最差差值 / 点',edge(c.worst3)]];
 $('#metrics').innerHTML=fields.map(a=>statsBox(...a)).join('');
 const names=[name(c)+' 组合','QQQ','SPY'];
 $('#legend').innerHTML=names.map((k,i)=>key(k,color[i])).join('');
 const svg=$('#curve'),w=svg.clientWidth,h=svg.clientHeight,p=[q.nav,STUDY.QQQ,STUDY.SPY].map(historyPath),n=p[0].length;
 const dates=STUDY.dates.slice(-n);let lo=Math.min(0,...p.flat()),hi=Math.max(0,...p.flat());
 const step=[1,2,4,5,10,15,20,25,30,40,50,75,100,150,200,250,300,400,500,750,1000,1500,2000,3000,5000,10000,20000].find(x=>x>=(hi-lo)/5)||Math.ceil((hi-lo)/5);
 lo=Math.floor(lo/step)*step;hi=Math.ceil(hi/step)*step;
 const left=hi>=1000?55:44,right=w-9,bt=h-28,top=18,X=i=>left+i/(n-1)*(right-left),Y=y=>bt-(y-lo)/(hi-lo)*(bt-top);
 let out='';
 const label=(x,y,t,align='end')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+align+'" fill="#708396" font-size="11">'+t+'</text>';
 for(let y=lo;y<=hi;y+=step){
  out+='<path d="M'+left+' '+Y(y)+'H'+right+'" stroke="'+(y===0?'#bac9d4':'#dce6ec')+'" stroke-dasharray="'+(y===0?'0':'3 4')+'"/>'+label(left-6,Y(y)+4,fmt(y,0)+'%')
 }
 const pips=w<480?4:6;for(let i=0;i<pips;i++){
  const j=Math.round((n-1)*i/(pips-1));out+=label(X(j),h-7,dates[j].slice(0,4),i===0?'start':i===pips-1?'end':'middle')
 }
 for(let k=2;k>=0;k--){
  const d=p[k].map((v,j)=>(j?'L':'M')+X(j).toFixed(2)+' '+Y(v).toFixed(2)).join('');
  if(!k)out+='<defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0d9079" stop-opacity=".12"/><stop offset="100%" stop-color="#0d9079" stop-opacity=".005"/></linearGradient></defs><path d="'+d+'L'+right+' '+Y(0)+' L'+left+' '+Y(0)+'Z" fill="url(#wash)"/>';
  out+='<path d="'+d+'" fill="none" stroke="'+color[k]+'" stroke-width="'+(k?1.35:1.9)+'" opacity="'+(k?.85:1)+'" stroke-linejoin="round"/><circle cx="'+right+'" cy="'+Y(p[k].at(-1))+'" r="3" fill="'+color[k]+'"/>'
 }
 svg.innerHTML=out+'<g id="cursor"></g>';info={X,Y,n,left,right,bt,p,names,dates};hide();
 setText('#chartTip',mode==='roll'?'连续 756 个交易日累计收益':'触摸或移动光标查看每日数值')
}
function hide(){focusIndex=null;$('#tooltip').hidden=true;if($('#cursor'))$('#cursor').innerHTML=''}
function show(j){
 if(!info)return;const {n,X,Y,p,bt,names,dates}=info;
 j=Math.max(0,Math.min(n-1,j));focusIndex=j;const x=X(j),tip=$('#tooltip');
 $('#cursor').innerHTML='<path stroke="#829aac" stroke-dasharray="3 3" d="M'+x+' 15V'+bt+'"/>'+p.map((v,i)=>'<circle fill="'+color[i]+'" stroke="white" r="4" cx="'+x+'" cy="'+Y(v[j])+'"/>').join('');
 tip.hidden=false;tip.style.left=Math.max(0,Math.min($('#plot').clientWidth-154,x+165>$('#plot').clientWidth?x-163:x+10))+'px';
 tip.innerHTML='<b>'+dates[j]+'</b>'+p.map((v,i)=>'<div><span>'+names[i]+'</span><b>'+sig(v[j])+'%</b></div>').join('')
}
function move(e){if(!info)return;const x=e.clientX-$('#curve').getBoundingClientRect().left;show(Math.round((x-info.left)*(info.n-1)/(info.right-info.left)))}
$('#plot').onpointermove=move;$('#plot').onpointerdown=move;$('#plot').onpointerleave=hide;
$('#plot').onkeydown=e=>{if(!info)return;const i=focusIndex??info.n-1;const j={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:info.n-1}[e.key];if(j!==undefined){e.preventDefault();show(j)}else if(e.key==='Escape')hide()};
const settle=orders=>Object.entries(orders).map(([k,v])=>k+' '+sig(v)).join('　')||'无成交';
function orders(){
 const list=SERIES[current.id].orders.slice().reverse(),np=Math.ceil(list.length/6);
 $('#trades').innerHTML=table(['执行日','信号日','目标仓位','模拟成交金额','费用'],list.slice(page*6,page*6+6).map(([i,d,f,t,w,o])=>[STUDY.dates[i],d,allocation(w),settle(o),fmt(f)]));
 $('#pages').innerHTML='<span>共 '+list.length+' 次计划</span><button id="prev">上一页</button><span>'+(page+1)+' / '+np+'</span><button id="next">下一页</button>';
 $('#prev').disabled=!page;$('#next').disabled=page===np-1;$('#prev').onclick=()=>{page--;orders()};$('#next').onclick=()=>{page++;orders()}
}
function csv(title,rows){
 const f=new Blob(['\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.download=current.id+'-'+title+'.csv';a.href=URL.createObjectURL(f);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
$('#save').onclick=()=>csv('orders',[['执行日','信号日','费用','总成交美元','目标仓位','成交美元'],...SERIES[current.id].orders.map(([t,d,f,sum,w,o])=>[STUDY.dates[t],d,f,sum,allocation(w),settle(o)])]);
$('#download').onclick=()=>csv('nav',[['日期','策略净值美元','QQQ净值美元','SPY净值美元'],...STUDY.dates.map((d,i)=>[d,SERIES[current.id].nav[i]/100,STUDY.QQQ[i]/100,STUDY.SPY[i]/100])]);
function fillRows(){
 const s=$('#search').value.trim().toLowerCase();
 const a=maps[group].filter(c=>(!$('#only').checked||c.passed)&&[c.id,c.name,name(c),method(c),c.issuer,c.company].join(' ').toLowerCase().includes(s));
 $('#rows').innerHTML='<div class="pick label"><span>编号与方案</span><span>年化</span><span>回撤</span><span>波动</span><span>通过</span></div>'+a.map(c=>'<button class="pick" data-rule="'+c.id+'"><span><b>'+name(c)+' '+c.id+'</b><small>'+method(c)+'</small></span><span>'+pct(c.cagr)+'</span><span>'+pct(-c.mdd)+'</span><span>'+pct(c.vol)+'</span><b class="'+(c.passed?'pass':'')+'">'+c.passedCount+'/7</b></button>').join('')+(a.length?'':'<p class="fine">没有符合条件的方案。</p>');
 $('#rows').scrollTop=0;
 $$('[data-rule]').forEach(b=>b.onclick=()=>{$('#drawer').close();choose(byId[b.dataset.rule])})
}
$('#search').oninput=fillRows;$('#only').onchange=fillRows;
$('#more').onclick=()=>{
 setText('#drawerNote',group==='stock'?'这里列出所有达标方案和排名靠前的对照，共 '+maps.stock.length+' 项。全部 '+num(STOCKS.total)+' 项请下载查看。':'以下为 135 项 ETF 组合的测试结果，点击任意一行查看净值与调仓。');
 $('#full').href=group==='stock'?'stocks.csv':'summary.csv';$('#only').checked=false;$('#search').value='';fillRows();$('#drawer').showModal()
};
$('#close').onclick=()=>$('#drawer').close();
let request=0;
async function choose(c){
 const token=++request;$('#fail').hidden=true;
 if(!SERIES[c.id]){
  try{
   await new Promise((res,rej)=>{const tag=document.createElement('script');tag.src='series/'+c.id+'.js';tag.onload=res;tag.onerror=rej;document.head.append(tag)});
   if(!SERIES[c.id])throw Error('missing')
  }catch(e){if(token===request){$('#fail').hidden=false;setText('#fail','该方案的每日数据暂时无法载入，请重试。')}return}
 }
 if(token!==request)return;
 current=c;group=c.id[0]==='M'?'etf':'stock';page=0;
 const url=new URL(location.href);url.searchParams.set('id',c.id);url.searchParams.delete('set');history.replaceState(null,'',url);render()
}
$$('[data-set]').forEach(el=>el.onclick=()=>choose(maps[el.dataset.set][0]));
$$('[data-chart]').forEach(el=>el.onclick=()=>{mode=el.dataset.chart;draw()});
let rt;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(draw,85)});
$('#stockCommit').href='https://github.com/BodongDu/ant-watch/commit/'+STOCKS.commit;$('#etfCommit').href='https://github.com/BodongDu/ant-watch/commit/'+STUDY.registration;
setText('#coverage','个股组从 504 个历史成分代码开始，'+STOCKS.eligible+' 个符合条件，'+(504-STOCKS.eligible)+' 个未纳入。其中 25 个代码存在主体歧义，91 个没有可用历史，6 个交易日历不完整，6 个存在无效数值，7 个因极端价格变动需另核公司行动。未入选代码没有按零收益填补。完整名单、排除原因与每项测试结果均可下载。');
choose(current);

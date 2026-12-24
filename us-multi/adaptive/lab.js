'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const byId=new Map(DATA.index.map(x=>[x[0],x])),cache=DATA.featured,ref=DATA.benchmark,dates=DATA.days;
const pct=n=>(100*n).toFixed(2)+'%',point=n=>(n>0?'+':'')+(n*100).toFixed(2)+' 个百分点',num=n=>n.toFixed(2);
const nm={four:'四类等额主组合',stocks:'全股票池',growth:'成长 ETF',sector:'行业 ETF',all:'全部权益 ETF'};
const group={main:'自适应主方案',stock:'固定个股',etf:'固定 ETF',pool:'全池轮动',theme:'相关股票轮动',selected:'训练选搭档',matched:'一一匹配',control:'固定 QQQ 对照'};
const gaps=s=>s.split('+').join(' · '),name=t=>t.family==='pair'?gaps(t.asset)+' · GLD':nm[t.asset]||t.asset+(t.family==='theme'?' 相关股':'');
const label=r=>r[2]==='pair'?Object.keys(r[3]).map(k=>group[k]).join(' / '):group[r[2]];
const table=(head,rows)=>'<table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const badge=(n,v)=>'<div class="num"><small>'+n+'</small><b>'+v+'</b></div>';
const link=(k,t)=>'<button data-link="'+k+'">'+t+'</button>';
let current=null,pending=0,mode='gain',hover=null,cur=null,page=0,filtered=[],timer;
function drawSummary(){
 const rows=['P000','B001'].map(k=>{const t=cache[k],s=t.metrics;return [link(k,k==='P000'?'自适应 · 四类等额':'GILD + MNST + GLD'),pct(s.cagr),pct(-s.mdd),pct(s.vol),pct(s.total),pct(s.rw),t.count+' / 7']});
 const s=ref.metrics;rows.push(['买入持有 QQQ',pct(s.cagr),pct(-s.mdd),pct(s.vol),pct(s.total),'—','—']);
 $('#chosen').innerHTML=table(['方案','年化','最大回撤','波动率','累计收益','三年胜率','通过项'],rows);
 $('#chosen tbody tr:last-child').classList.add('ref');tagRows('#chosen');
 $('#cards').innerHTML=['B531','B572'].map(k=>{const t=cache[k],s=t.metrics;return '<button class="card" data-link="'+k+'"><div class="cardHead"><b>'+name(t)+'</b><small>固定对照第 '+t.groups.control+' 名 · 7 / 7</small></div><div class="cardNums">'+badge('年化收益',pct(s.cagr))+badge('最大回撤',pct(-s.mdd))+badge('三年胜率',pct(s.rw))+'</div></button>'}).join('');
}
function tagRows(key){$$(key+' tr').forEach(r=>{const b=r.querySelector('[data-link]');if(b)r.dataset.id=b.dataset.link})}
function logic(t){
 if(t.family==='main')return '起始资金分为四份，分别投入全股票池轮动、以 IBB 为参照选股、IBB 配防御资产和 GILD 配防御资产。四个子账户独立复利，后三项均涉及生物科技或医药，行业风险集中。';
 if(t.family==='pair')return '每个季度首个交易日，将 '+t.pair.join('、')+' 和 GLD 分别调至约三分之一。两次调仓之间持仓随价格变化。'+(t.groups.selected?'训练与验证选定的搭档组合，组内排序第 '+t.groups.selected+'。':'')+(t.groups.control?'固定对照名单内排序第 '+t.groups.control+'，没有通过训练选股。':'')+(t.groups.matched?'跨高低贝塔组一一配对，组内第 '+t.groups.matched+'。':'');
 const p=t.config,method={fast:'63、126、250 日收益加权',smooth:'中长期收益除以年化波动',skip:'跳过最近 21 日的 250 日动量',durable:'长周期及跳月动量除以波动率平方根'};
 let a='持有 '+t.asset+'。';
 if(t.family==='theme'||t.family==='pool')a=(p.reb==='M'?'每月':'每季度')+(t.family==='theme'?'从与 '+t.asset+' 近 250 日收益相关性最高的 12 只股票中':'从'+name(t)+'中')+'按'+method[p.signal]+'排名，等权持有前 '+p.picks+' 只。';
 const b={fixed:'起始权益占比 '+Math.round(100*p.cap)+'%，其余为黄金。',budget:'股票占比按目标波动除以股票波动计算，最高 95%，黄金最高 60%。',guard:'过去 126 日平均对数收益非负时，权益占 90%，否则降至 50%，其余为黄金。'};
 return a+b[p.style]+'每周及换篮时用近 '+p.days+' 日数据估计组合波动，超过 '+Math.round(100*p.risk)+'% 时同比例缩减，余下配置 SHY。';
}
function render(t){
 current=t;const s=t.metrics,b=ref.metrics;
 $$('.card').forEach(x=>x.classList.toggle('active',x.dataset.link===t.uid));
 $('#activeName').textContent=t.uid+' · '+name(t);$('#category').textContent=label(byId.get(t.uid));
 $('#metrics').innerHTML=badge('累计净收益',pct(s.total))+badge('复合年化',pct(s.cagr))+badge('最大回撤',pct(-s.mdd))+badge('年化波动',pct(s.vol));
 $('#chartCaveat').textContent='同期 QQQ 累计 '+pct(b.total)+'，年化 '+pct(b.cagr)+'，最大回撤 '+pct(-b.mdd)+'，年化波动 '+pct(b.vol)+'。';
 $('#score').textContent=t.count+' / 7'+(t.flags.length?' · 待核':'');
 const tests=[['累计超额','≥ 10 个百分点',point(s.edge)],['复合年化收益','≥ 18%',pct(s.cagr)],['最大回撤幅度','≤ 25%',pct(s.mdd)],['年化波动率','≤ QQQ 的 90%（'+pct(.9*b.vol)+'）',pct(s.vol)],['年化夏普','扣除短债利率后 ≥ 1',num(s.sharpe)],['三年胜率','≥ 60% · '+s.hits+' / '+s.windows,pct(s.rw)],['双倍成本超额','双方单边各 0.20%，超额 > 0',point(t.stress.edge)]];
 $('#tests').innerHTML=tests.map(([k,d,v],i)=>'<div class="test '+(t.tests[i]?'pass':'miss')+'"><i>'+(t.tests[i]?'✓':'×')+'</i><span>'+k+'<small>'+d+'</small></span><b>'+v+'</b></div>').join('');
 $('#logic').textContent=logic(t);
 $('#hold').textContent=t.holdings.length?'日终平均配置（最多列六项）　'+t.holdings.map(([k,w])=>k+' '+pct(w)).join('　'):'初始各 25%　'+t.parts.join(' / ');
 $('#diagnostics').innerHTML=[['最大回撤低点',t.bottom],['重回前高',t.recovery||'期末未恢复'],['最差连续 252 日',pct(s.worst1)],['累计交易成本','$'+s.fee.toFixed(0)],['年均双向换手',pct(s.turn)],['调仓天数',s.days+' 天']].map(([k,x])=>'<div>'+k+'<b>'+x+'</b></div>').join('');
 $('#note').textContent='分别剔除 11 个日历年份中的任意一年，仍跑赢 '+t.omit.positive+' 次。剔除相对表现最好的 '+t.topYear+' 年，累计超额为 '+point(t.edgeExBest)+'。'+(t.flags.length?' 含待核标的 '+t.flags.join('、')+'。'+(t.withoutFlags!==null?'剔除这些股票后的诊断年化为 '+pct(t.withoutFlags)+'。':''):'')+(t.clear?' 该结果来自测试后筛选，仍需未来数据验证。':'');
 $('#scenarios').innerHTML=table(['成交假设','累计收益','累计超额','年化收益','最大回撤','三年胜率'],[['原规则',s],['成本翻倍',t.stress],['延迟一日',t.lag],['延迟且成本翻倍',t.combined]].map(([x,v])=>[x,pct(v.total),point(v.edge),pct(v.cagr),pct(-v.mdd),pct(v.rw)]));
 const years=Object.keys(t.years);
 $('#years').innerHTML=table(['年份',...years],[['组合',...years.map(y=>pct(t.years[y]))],['QQQ',...years.map(y=>pct(ref.years[y]))],['差值（百分点）',...years.map(y=>num((t.years[y]-ref.years[y])*100))]]);
 $$('#years tbody tr').forEach(tr=>Array.from(tr.cells).slice(1).forEach(td=>td.classList.add(td.innerText.startsWith('-')?'neg':'pos')));
 const url=new URL(location.href);url.searchParams.set('id',t.uid);url.hash='';history.replaceState(null,'',url);draw();
}
async function showCase(id,focus=true){
 const row=byId.get(id);if(!row)return;
 const serial=++pending;const status=$('#notice');status.hidden=true;
 try{
  if(!cache[id]){
   status.textContent='正在加载每日净值…';status.hidden=false;
   const resp=await fetch('curves/'+row[10]+'.json');if(!resp.ok)throw Error();
   Object.assign(cache,await resp.json());
  }
  if(serial!==pending)return;status.hidden=true;render(cache[id]);
  if(focus)$('#desk').scrollIntoView();
 }catch(e){if(serial===pending){status.hidden=false;status.textContent='曲线加载失败，请重新选择。';console.error(e)}}
}
const colors=['#007568','#b4751c'];
function draw(){
 if(!current)return;hide();
 const svg=$('#curve'),w=svg.clientWidth,h=svg.clientHeight,roll=mode==='rolling',first=roll?755:0;
 const lines=[current,ref].map(t=>{let peak=1e7;return t.nav.map(v=>{peak=Math.max(peak,v);return 100*(v/(mode==='fall'?peak:1e7)-1)})});
 if(roll){
  const rolling=(v,i)=>v[i]/(i<756?1e7:v[i-756]);
  lines[0]=current.nav.slice(first).map((_,j)=>100*(rolling(current.nav,j+first)-rolling(ref.nav,j+first)));
  lines.pop();
 }
 const n=lines[0].length,ds=dates.slice(first),names=roll?['三年超额（百分点）']:[current.uid,'持有 QQQ'];
 $('#legend').innerHTML=names.map((x,j)=>'<span><i style="--tone:'+colors[j]+'"></i>'+x+'</span>').join('');
 $('#range').textContent=ds[0]+' – '+ds[n-1]+' · '+n+(roll?' 个窗口':' 个交易日');
 const low=Math.min(0,...lines.flat()),high=Math.max(0,...lines.flat());
 const step=[2,5,10,15,20,25,50,75,100,150,200,250,400,500,1000,2000,4000].find(t=>t>=(high-low)/6)||5000;
 const floor=Math.floor(low/step)*step,ceil=Math.max(floor+step,Math.ceil(high/step)*step),left=48,right=w-8,bt=h-26;
 const x=i=>left+i*(right-left)/(n-1),y=v=>bt-(bt-14)*(v-floor)/(ceil-floor);
 let out='';const label=(xx,yy,t,an='end')=>'<text fill="#748699" font-size="11" x="'+xx+'" y="'+yy+'" text-anchor="'+an+'">'+t+'</text>';
 for(let v=floor;v<=ceil;v+=step)out+=label(left-6,y(v)+4,v+(roll?'':'%'))+'<path d="M'+left+' '+y(v)+' H'+right+'" stroke="'+(v?'#dae4ec':'#9aafc0')+'" stroke-dasharray="'+(v?'3 4':'0')+'"/>';
 const ticks=w<500?4:7;for(let i=0;i<ticks;i++){let j=Math.round(i*(n-1)/(ticks-1));out+=label(x(j),h-6,ds[j].slice(0,4),i===0?'start':i===ticks-1?'end':'middle')}
 for(let k=lines.length-1;k>=0;k--){const d=lines[k].map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(2)).join('');out+='<path fill="none" d="'+d+'" stroke="'+colors[k]+'" stroke-width="'+(k?1.5:1.9)+'" stroke-linejoin="round" '+(k?'stroke-dasharray="4 3"':'')+'/>'}
 svg.innerHTML=out+'<g id="cursor"></g>';cur={lines,n,x,y,left,right,bt,names,ds,roll};
}
function hide(){hover=null;$('#tooltip').hidden=true;if($('#cursor'))$('#cursor').innerHTML=''}
function show(i){
 if(!cur)return;
 const {lines,n,x,y,left,right,bt,names,ds,roll}=cur;hover=Math.min(n-1,Math.max(0,i));const xx=x(hover),tip=$('#tooltip');tip.hidden=false;
 tip.style.left=Math.max(0,Math.min(right-172,xx+190>right?xx-182:xx+10))+'px';
 $('#cursor').innerHTML='<path stroke="#7398ae" stroke-dasharray="3 3" d="M'+xx+' 12V'+bt+'"/>'+lines.map((a,j)=>'<circle cx="'+xx+'" cy="'+y(a[hover])+'" r="4" stroke="white" fill="'+colors[j]+'"/>').join('');
 tip.innerHTML='<b>'+ds[hover]+'</b>'+names.map((t,j)=>'<div><span>'+(roll?'三年差值':t)+'</span><b>'+num(lines[j][hover])+(roll?' 点':'%')+'</b></div>').join('');
}
const m=e=>{if(!cur)return;const xx=e.clientX-$('#curve').getBoundingClientRect().left;show(Math.round((xx-cur.left)/(cur.right-cur.left)*(cur.n-1)))};
$('#plot').onpointermove=m;$('#plot').onpointerdown=m;$('#plot').onpointerleave=hide;
$('#plot').onkeydown=e=>{if(!cur)return;const i=hover??cur.n-1;const v={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:cur.n-1}[e.key];if(v!==undefined){e.preventDefault();show(v)}if(e.key==='Escape')hide()};
function filter(){
 page=0;const q=$('#search').value.trim().toUpperCase(),k=$('#kind').value,sort=$('#sort').value;
 filtered=DATA.index.filter(r=>(!$('#only').checked||r[12])&&(!q||(r[0]+' '+r[1]+' '+(nm[r[1]]||'')+' '+(r[2]==='pair'?'GLD':'')).toUpperCase().includes(q))&&(!k||r[2]===k||k in r[3]||k==='primary'&&['P000','B001'].includes(r[0])));
 filtered.sort((a,b)=>sort==='screen'?a[11]-b[11]:sort==='pre'?(a[3][k]??a[4])-(b[3][k]??b[4]):sort==='return'?b[6]-a[6]:a[7]-b[7]);listing()
}
function listing(){
 const n=12,list=filtered.slice(page*n,page*n+n);
 $('#results').innerHTML=list.length?table(['编号与标的','通过项','年化','最大回撤','夏普','类型','数据'],list.map(r=>[link(r[0],nm[r[1]]||gaps(r[1])+(r[2]==='pair'?' · GLD':''))+'<small>'+r[0]+'</small>',r[5]+' / 7',pct(r[6]),pct(-r[7]),num(r[8]),label(r),r[9]?'待核':'—'])):'<p class="fine">无匹配结果，请更改代码或类别。</p>';
 tagRows('#results');$('#prev').disabled=!page;$('#next').disabled=(page+1)*n>=filtered.length;
 $('#count').textContent=filtered.length+' 组 · '+(filtered.length?page+1:0)+' / '+Math.ceil(filtered.length/n)+' 页'
}
for(const k of ['kind','sort','only'])$('#'+k).onchange=filter;
$('#search').oninput=filter;
$('#prev').onclick=()=>{page--;listing()};$('#next').onclick=()=>{page++;listing()};
$('#jump').onclick=()=>$('#findings').scrollIntoView();
document.addEventListener('click',e=>{const x=e.target.closest('[data-link],[data-id]');if(x)showCase(x.dataset.link||x.dataset.id)});
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;$$('[data-mode]').forEach(v=>v.classList.toggle('active',v===b));draw()});
$('#save').onclick=()=>{
 if(!current)return;
 const rows=dates.map((d,i)=>d+','+(current.nav[i]/100).toFixed(2)+','+(ref.nav[i]/100).toFixed(2));
 const file=new Blob([['Date,'+current.uid+',QQQ',...rows].join('\n')+'\n'],{type:'text/csv'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=current.uid+'-QQQ.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
drawSummary();filter();const init=new URL(location.href).searchParams.get('id');
showCase(byId.has(init)?init:'B531',false);
window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(draw,80)});

'use strict';
const $=q=>document.querySelector(q),$$=q=>Array.from(document.querySelectorAll(q)),ref=DATA.benchmark,dates=DATA.days,book=DATA.plans;
const pct=v=>(100*v).toFixed(2)+'%',num=v=>v.toFixed(2),pts=v=>(v>0?'+':'')+num(100*v),point=v=>pts(v)+' 个百分点';
const table=(head,rows)=>'<table><thead><tr>'+head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const badge=(n,v)=>'<div class="num"><small>'+n+'</small><b>'+v+'</b></div>';
let current=null,cur=null,hover=null,mode='gain',timer,group='G';
const kinds={exit:'股票退出',half:'股票减半',flat:'转入短债',fixed:'固定比例',scale:'整体降仓',budget:'股票预算',trend:'趋势控仓'};
const styles={equal:'三只等权',tilt:'分级持股',lead:'只持榜首'};
const freq={'W-FRI':'每周',M:'每月',Q:'每季'};
const candidates=Object.keys(book).filter(k=>k[0]==='G'),controls=Object.keys(DATA.controls);
const broad=Object.keys(book).filter(k=>k[0]==='B'),benchmarks=Object.keys(DATA.broadControls);
const lists={G:candidates,C:controls,B:broad,R:benchmarks};
const idx=k=>DATA.controls[k]||k;
const all=[...candidates,...broad],best=all.filter(k=>book[k].stats.cagr>=.30&&book[k].relative.every(Boolean)).sort((a,b)=>book[b].stats.cagr-book[a].stats.cagr);
const nameOf=p=>({vote:'双指数',QQQ:'QQQ',SPY:'SPY'}[p.signal]||'');
const title=t=>styles[t.spec.stock]+' · '+(t.spec.signal?nameOf(t.spec)+' ':'')+kinds[t.spec.kind];
function headlines(){
 $('#ratio').textContent=all.filter(k=>book[k].strict).length+' / '+all.length;
 $('#conclusion').textContent=best.length+' 组年化达到 30% 且五项胜过 QQQ';
 $('#takeaway').textContent='均未同时满足回撤 ≤25% 和波动 ≤'+pct(.9*ref.stats.vol)+'。首轮主方案 G01 年化 '+pct(book.G01.stats.cagr)+'，补充主方案 B01 年化 '+pct(book.B01.stats.cagr)+'。';
 $('#cards').innerHTML=best.map(k=>{const t=book[k],s=t.stats;return '<button class="card" data-id="'+k+'"><div class="cardHead"><b>'+k+'</b><small>'+t.count+'/7 通过</small></div><div class="cardNums">'+badge('年化收益',pct(s.cagr))+badge('最大回撤',pct(-s.mdd))+badge('年化波动',pct(s.vol))+'</div><div class="helper">'+(k==='G08'?'三股与黄金 · 季度':nameOf(t.spec)+' · 每周减仓判断')+'</div></button>'}).join('');
 $('#bDesign').href='https://github.com/BodongDu/ant-watch/commit/'+DATA.broadDesign;
 $('#bSeal').href='https://github.com/BodongDu/ant-watch/commit/'+DATA.broadRegister;
 $('#registration').href='https://github.com/BodongDu/ant-watch/commit/'+DATA.sealCommit;
 $('#design').href='https://github.com/BodongDu/ant-watch/commit/'+DATA.designCommit;
}
function compare(){
 $$('[data-group]').forEach(b=>b.classList.toggle('active',group===b.dataset.group));
 const isG=group==='G',visible=lists[group];
 $('#sortInfo').textContent={G:'按训练与验证的排名展示。G01 是事先选定的主方案。点选任意一行查看净值、回撤和规则。',C:'季度恢复固定比例，剩余部分持有黄金。C02、C06 和 C10 分别与 G12、G08 和 G06 相同。对照单独统计。',B:'看到首轮回撤后提出的补充实验。B01 是事先选定的补充主方案。按训练与验证顺序展示。',R:'每月检查 200 日均线。股票上限为 40% 或 50%，分组比较 QQQ、SPY 以及两者投票。对照不参与达标计数。'}[group];
 function row(name,s,check){return [name,pct(s.cagr),pct(-s.mdd),pct(s.vol),s.sharpe.toFixed(3),pct(s.total),check?pct(s.rw):'—',check?check.count+'/7':'—',check?check.relative.filter(Boolean).length+'/5':'—']}
 const rows=visible.map(k=>{const t=book[idx(k)],p=t.spec;return row('<button>'+k+' · '+styles[p.stock]+'</button><small>'+(p.signal?nameOf(p)+' · '+kinds[p.kind]:isG?kinds[p.kind]+' · '+freq[p.period]:'股票 '+pct(p.limit))+'</small>',t.stats,t)});
 rows.push(row('上轮季度 LQ',DATA.previous.stats,null),row('持有 QQQ',ref.stats,null));
 $('#summary').innerHTML=table(['方案','年化收益','最大回撤','年化波动','夏普','累计净收益','三年胜率','已过门槛','优于 QQQ'],rows);
 $$('#summary tbody tr').forEach((r,i)=>{if(i>=visible.length){r.classList.add('ref');return}const k=visible[i];r.dataset.id=k;r.classList.toggle('selected',current.uid===k);for(const [a,j] of [[1,1],[2,2],[3,3]])r.cells[a].classList.add(book[idx(k)].tests[j]?'pos':'neg')});
 $('#tableNote').textContent='本组 '+visible.filter(k=>book[idx(k)].stats.cagr>=.30).length+' 个达到 30% 年化，'+visible.filter(k=>book[idx(k)].strict).length+' 个通过联合验收。绿色数字达到对应门槛，橙色数字未达到。LQ 沿用上一轮结果，未重新拟合。'
}
function choose(k,move=false){
 const t=book[idx(k)],p=t.spec,s=t.stats,b=ref.stats;
 group=k[0];current={...t,uid:k};compare();$$('.card').forEach(x=>x.classList.toggle('active',x.dataset.id===k));
 $('#title').textContent=k+' · '+title(t);
 $('#metrics').innerHTML=badge('年化收益',pct(s.cagr))+badge('最大回撤',pct(-s.mdd))+badge('年化波动',pct(s.vol))+badge('夏普比率',s.sharpe.toFixed(3));
 $('#hint').textContent=(k==='G01'||k==='B01'?'本轮事先选定的主方案。':best.includes(k)?'按历史成绩筛选的观察对象。':'')+'初始 10 万美元，期末为 '+num(s.end/1e4)+' 万美元。同期持有 QQQ 为 '+num(b.end/1e4)+' 万美元。回撤从 '+t.peak+' 到 '+t.trough+'，'+(t.recovery?t.recovery+' 收复前高。':'截至期末尚未恢复。');
 $('#score').textContent=t.count+' / 7'+(t.strict?' · 全过':'');
 const tests=[['累计超额','至少 10 个百分点',point(s.edge)],['年化净收益','至少 30%，进取目标 40%',pct(s.cagr)],['最大回撤幅度','不超过 25%',pct(s.mdd)],['年化波动率','不超过 QQQ 的 90%（'+pct(.9*b.vol)+'）',pct(s.vol)],['年化夏普','扣短债利率后至少 1',s.sharpe.toFixed(3)],['滚动三年胜率','至少 60% · '+s.hits+' / '+s.windows,pct(s.rw)],['双倍成本超额','同成本时须为正',point(t.scenarios.stress.edge)]];
 $('#tests').innerHTML=tests.map(([x,y,z],i)=>'<div class="test '+(t.tests[i]?'pass':'miss')+'"><i>'+(t.tests[i]?'✓':'×')+'</i><span>'+x+'<small>'+y+'</small></span><b>'+z+'</b></div>').join('');
 $('#scoreline').textContent='相对 QQQ 有 '+t.relative.filter(Boolean).length+' 项更好，延迟一天后累计超额 '+point(t.scenarios.lag.edge)+'，叠加双倍成本后为 '+point(t.scenarios.both.edge)+'。';
 $('#planLabel').textContent=k+' · '+freq[p.period]+'检查';
 const forms={lead:'股票部分只持有 NVDA。',tilt:'NVDA、AVGO、MCHP 按 3∶2∶1 分配股票部分。',equal:'NVDA、AVGO、MCHP 等额组成股票部分。'};
 const policy={fixed:'每次恢复原比例，剩余持有 GLD。',scale:'预估波动超标时同比缩减股票与黄金，余额配置 SHY。',budget:'在估计波动约束内尽量提高股票比例。黄金本身超预算时保留部分 SHY。',trend:'回看期内股票篮子的平均对数收益为负时将股票目标减半，预估波动超标时再降低股票与黄金比例，余额转入 SHY。'};
 $('#logic').textContent=forms[p.stock]+(p.kind==='fixed'?'股票目标为 ':'股票基础比例或上限为 ')+pct(p.limit)+'。'+(p.vol?'用过去 '+p.look+' 日估计波动，预算 '+p.vol+'%。':'')+policy[p.kind]+'全期发生交易 '+s.days+' 天。';
 if(p.signal){
 const indic=p.signal==='vote'?'分别将 QQQ 和 SPY':'将 '+p.signal;
 const rule={half:'将股票仓位减半，黄金维持原比例',exit:'清空股票，黄金维持原比例',flat:'将股票与黄金全部转入短债'}[p.kind];
 $('#logic').textContent=forms[p.stock]+'强势时配置股票 '+pct(p.limit)+'、GLD '+pct(1-p.limit)+'。'+indic+'的前收盘与 '+p.look+' 日均线比较。低于或等于均线时'+rule+'，余款配置 SHY。'+(p.signal==='vote'?'两者信号不同时取强弱两种配置的均值。':'')+'全期发生交易 '+s.days+' 天。';
 }
 const alloc=Object.entries(t.mean).filter(([k,x])=>x>1e-7).sort((a,b)=>b[1]-a[1]),col=['#057768','#386da7','#cc8832','#8263a6','#5894a0'];
 $('#bar').innerHTML=alloc.map(([a,w],i)=>'<div style="--tone:'+col[i]+';width:'+w*100+'%"></div>').join('');
 $('#weights').innerHTML=alloc.map(([a,w],i)=>'<span><i style="--tone:'+col[i]+'"></i>'+a+' '+pct(w)+'</span>').join('');
 $('#stressCards').innerHTML=[['NVDA 最高权重',pct(t.peakWeight.NVDA),'按日终净值计算'],['去掉 NVDA 的年化',pct(t.withoutFirst.cagr),'将其份额递补给 AVGO'],['最差三年超额',pts(t.worstWindow)+' 点','单位为百分点']].map(([x,y,z])=>'<div><small>'+x+'</small><b>'+y+'</b><small>'+z+'</small></div>').join('');
 const u=['B','G'].includes(k[0])?t.timing:null;
 $('#sensitivity').textContent=(u?'保持股票名单不变，按月改变起点并持有到同一终点。各窗口重叠，不能当作独立样本。'+u.total+' 个起点中有 '+u.wins+' 个跑赢 QQQ，'+u.met+' 个年化达到 30%，其中 '+u.safe+' 个同时满足回撤及波动上限。起点不同的年化中位数为 '+pct(u.median)+'。':'这组属于固定对照，未按测试业绩选入模型。')+'更换第一名和推迟建仓只用于检查结果是否稳健。';
 const ys=Object.keys(t.years);$('#years').innerHTML=table(['年份',...ys],[['组合',...ys.map(y=>pct(t.years[y]))],['QQQ',...ys.map(y=>pct(ref.years[y]))],['差值（百分点）',...ys.map(y=>pts(t.years[y]-ref.years[y]))]]);
 $$('#years tbody tr').forEach(tr=>Array.from(tr.cells).slice(1).forEach(td=>td.classList.add(td.innerText.startsWith('-')?'neg':'pos')));
 $('#yearsHelp').textContent='11 段日历年中有 '+t.yearWins+' 段跑赢。剔除相对贡献最大的 '+t.worstYear+' 年后，其他年份连乘的累计超额为 '+point(t.worstEx)+'。滚动三年最差区间为 '+t.weakest.join(' 至 ')+'。';
 $('#scenarios').innerHTML=table(['情景','年化收益','最大回撤','年化波动','三年胜率','累计超额（百分点）'],[['base','常规'],['stress','双倍成本'],['lag','延迟一天'],['both','延迟且双倍成本']].map(([x,y])=>{let z=t.scenarios[x];return [y,pct(z.cagr),pct(-z.mdd),pct(z.vol),pct(z.rw),pts(z.edge)]}));
 const url=new URL(location.href);url.searchParams.set('id',k);url.hash='';history.replaceState(null,'',url);draw();if(move)$('#desk').scrollIntoView()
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
 const step=[2,5,10,15,20,25,50,75,100,150,200,250,400,500,1000,2000,4000,8000,15000,30000,60000].find(t=>t>=(high-low)/6)||5000;
 const floor=Math.floor(low/step)*step,ceil=Math.max(floor+step,Math.ceil(high/step)*step),left=high>=10000?60:48,right=w-8,bt=h-26;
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
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;$$('[data-mode]').forEach(v=>v.classList.toggle('active',v===b));draw()});
$('#save').onclick=()=>{
 if(!current)return;
 const rows=dates.map((d,i)=>d+','+(current.nav[i]/100).toFixed(2)+','+(ref.nav[i]/100).toFixed(2));
 const file=new Blob([['Date,'+current.uid+',QQQ',...rows].join('\n')+'\n'],{type:'text/csv'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=current.uid+'-QQQ.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
};
document.addEventListener('click',e=>{const a=e.target.closest('[data-id]');if(a)choose(a.dataset.id,true)});
$$('[data-group]').forEach(b=>b.onclick=()=>choose(lists[b.dataset.group][0]));
$('#go').onclick=()=>$('#risk').scrollIntoView();
headlines();const init=new URL(location.href).searchParams.get('id');
choose(Object.values(lists).flat().includes(init)?init:'G01');window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(draw,80)});

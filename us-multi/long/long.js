'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const data=REPORT,byId=Object.fromEntries(data.cases.map(c=>[c.uid,c]));
const match=data.pairs.map(p=>p.map(k=>byId[k])),singles=[1,2,3].map(i=>[byId['LE0'+i],byId['SE0'+i]]);
const short={sectors:'行业轮动',growth:'成长轮动',all:'全市场轮动'},defense={barbell:'GLD 和 TLT 等分',real:'GLD 和 TIP 等分',adaptive:'GLD 与 IEF 按 126 日收益择强，均为负时持有 SHY'};
const name=c=>short[c.asset]||c.asset,title=c=>name(c)+(c.params.method==='fit'?'':' · '+c.label);
const fmt=v=>v.toFixed(2),pct=v=>fmt(v*100)+'%',diff=v=>(v>0?'+':'')+fmt(v*100),weight=v=>Number((100*v).toFixed(2))+'%';
const table=(header,rows)=>'<table><thead><tr>'+header.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
let tab='etf',pos=0,mode='gain',expanded=false,cur=null,hover=null;
const pick=()=> (tab==='etf'?match:singles)[pos];
function rule(c){
 const p=c.params,base=name(c),w=weight(p.w),d=defense[p.safe]||p.safe;
 const freq=({w:'每周',m:'每月',q:'每季度'})[p.freq];
 if(p.method==='fit')return freq+'以 '+base+' '+w+'、'+d+' '+weight(1-p.w)+' 为目标。'+(p.keep===1?'股票目标比例固定。':'跌破 '+p.n+' 日线时，股票目标降至 '+weight(p.keep*p.w)+'，余下转入 SHY。');
 if(p.method==='budget')return freq+'检查 '+base+' 65% 和 GLD 35% 的 63 日波动估计。超过 18% 时等比例减仓，余下转入 SHY。';
 if(p.method==='defensive')return freq+'以 '+base+' 60%、GLD 28%、TLT 12% 为起点，跌破各自 150 日线时股票减半、黄金和长债各自退出，余额转 SHY。';
 if(p.method==='balance')return '每月将 '+base+' 和 GLD 调整为各 50%。';
 if(p.method==='ladder')return '每月目标 '+base+' 55%、GLD 45%。个股低于 126 日线且 63 日收益为负时降至 24.75%，剩余转 SHY。';
 if(p.method==='guard')return '每月检查 '+base+' 60% 和 GLD 40%，低于各自 200 日线的资产降至 20%，余额转 SHY。';
 const by={rotation:p.look+' 日收益',risk:p.look+' 日收益除以同期年化波动率',mix:p.look+' 日与 63 日收益的均值'}[p.method];
 return freq+'在'+base+'池内按 '+by+' 选前 '+p.count+' 只，等分 '+w+'。低于 150 日线的成分保留原仓位的 40%，空出的部分转入 SHY。防御端为 '+d+'。'
}
function paint(){
 const p=pick(),r=data.reference;
 $('#duo').innerHTML=p.map((c,i)=>'<div><b>'+(i?'6':'16')+' 年训练 · '+title(c)+'　#'+c.rank+'</b><p>'+rule(c)+'</p></div>').join('');
 const labs=[['累计超额','≥10 个百分点',s=>diff(s.edge)+' 点'],['复合年化','≥18%',s=>pct(s.cagr)],['最大回撤','幅度 ≤25%',s=>pct(-s.mdd)],['年化波动','≤'+pct(.9*r.vol),s=>pct(s.vol)],['夏普比率','≥1',s=>fmt(s.sharpe)],['三年胜率','≥60%',s=>pct(s.rw)],['双倍成本超额','>0 个百分点',(_,c)=>diff(c.stress.edge)+' 点']];
 const h=['指标','门槛','16 年训练','6 年训练','持有 QQQ'];
 const rows=[['累计净收益','—',...p.map(c=>pct(c.metrics.total)),pct(r.total)],...labs.map(([label,t,render],i)=>[label,t,...p.map(c=>render(c.metrics,c)),[0,5,6].includes(i)?'—':render(r)]),['联合验收','7 项',...p.map(c=>c.count+' / 7'),'—']];
 $('#scores').innerHTML=table(h,rows);
 p.forEach((c,i)=>c.tests.forEach((ok,j)=>{$('#scores tbody').rows[j+1].cells[2+i].className=ok?'ok':'fail'}));
 $('#legend').innerHTML=[name(p[0])+' · 16 年',name(p[1])+' · 6 年','QQQ'].map((t,i)=>'<span><i style="--tone:'+colors[i]+'"></i>'+t+'</span>').join('');
 draw();
}
function select(which,index){
 tab=which;pos=index;const isETF=tab==='etf';
 $$('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',String(b.dataset.tab===tab))});
 $('#chooseCaption').textContent=isETF?'同一资产与规则类别':'按入选名次对照，各自持股可能不同';
 $('#plan').innerHTML=(isETF?match:singles).map(([l,s],i)=>'<option value="'+i+'">'+(isETF?title(l):'第 '+(i+1)+' 名 · '+l.asset+' 与 '+s.asset)+'</option>').join('');
 $('#plan').value=pos;
 const url=new URL(location.href);url.searchParams.set('id',pick()[0].uid);history.replaceState(null,'',url);paint();
}
function rows(){
 const diffs=match.map(([l,s])=>l.metrics.cagr-s.metrics.cagr);
 $('#summary').innerHTML=[['年化提高',diffs.filter(v=>v>1e-10).length,'better'],['年化下降',diffs.filter(v=>v< -1e-10).length,'worse'],['年化不变',diffs.filter(v=>Math.abs(v)<=1e-10).length,'']].map(([t,n,k])=>'<div class="'+k+'"><b>'+n+' 组</b>'+t+'</div>').join('');
 $('#matched').innerHTML=table(['同标的配对','16 年年化','6 年年化','年化差 / 百分点','16 年回撤','6 年回撤','16 年波动','6 年波动'],match.slice(0,expanded?30:6).map(([l,s],i)=>['<button>'+title(l)+' ↗</button>',pct(l.metrics.cagr),pct(s.metrics.cagr),'<span class="'+(diffs[i]>0?'pos':diffs[i]<0?'neg':'')+'">'+diff(diffs[i])+'</span>',pct(-l.metrics.mdd),pct(-s.metrics.mdd),pct(l.metrics.vol),pct(s.metrics.vol)]));
 $('#stocks').innerHTML=table(['窗口与排名','股票及规则','累计收益','复合年化','最大回撤','波动','三年胜率','通过项'],singles.flatMap(p=>p.map((c,i)=>['<button>'+(i?6:16)+' 年 · #'+c.rank+' ↗</button>',title(c),pct(c.metrics.total),pct(c.metrics.cagr),pct(-c.metrics.mdd),pct(c.metrics.vol),pct(c.metrics.rw),c.count+' / 7'])));
 for(const key of ['matched','stocks'])$$('#'+key+' tbody tr').forEach((r,i)=>r.onclick=()=>{select(key==='matched'?'etf':'stock',key==='matched'?i:Math.floor(i/2));$('#detail').scrollIntoView()});
 $('#expand').textContent=expanded?'收起 ↑':'展开全部 30 组 ↓'
}
const colors=['#007568','#3768b1','#b4751c'];
function draw(){
 const svg=$('#curve'),w=svg.clientWidth,h=svg.clientHeight,ds=data.dates,n=ds.length;
 const lines=[...pick().map(c=>c.uid),'QQQ'].map(k=>{let peak=1e7;return data.nav[k].map(t=>{peak=Math.max(peak,t);return 100*(t/(mode==='gain'?1e7:peak)-1)})});
 const low=Math.min(0,...lines.flat()),high=Math.max(0,...lines.flat());
 const step=[5,10,15,20,25,50,75,100,150,200,250,400,500,1000].find(t=>t>=(high-low)/6)||2000;
 const floor=Math.floor(low/step)*step,ceil=Math.ceil(high/step)*step,left=45,right=w-8,bt=h-26;
 const x=i=>left+i*(right-left)/(n-1),y=v=>bt-(bt-14)*(v-floor)/(ceil-floor);
 let out='';const label=(xx,yy,t,an='end')=>'<text fill="#748699" font-size="11" x="'+xx+'" y="'+yy+'" text-anchor="'+an+'">'+t+'</text>';
 for(let v=floor;v<=ceil;v+=step)out+=label(left-6,y(v)+4,v+'%')+'<path d="M'+left+' '+y(v)+' H'+right+'" stroke="'+(v?'#dae4ec':'#9aafc0')+'" stroke-dasharray="'+(v?'3 4':'0')+'"/>';
 const ticks=w<500?4:7;for(let i=0;i<ticks;i++){let j=Math.round(i*(n-1)/(ticks-1));out+=label(x(j),h-6,ds[j].slice(0,4),i===0?'start':i===ticks-1?'end':'middle')}
 for(let k=2;k>=0;k--){const d=lines[k].map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(2)).join('');out+='<path fill="none" d="'+d+'" stroke="'+colors[k]+'" stroke-width="'+(k?1.4:1.9)+'" stroke-linejoin="round" '+(k===2?'stroke-dasharray="4 3"':'')+'/>'}
 svg.innerHTML=out+'<g id="cursor"></g>';cur={lines,n,x,y,left,right,bt};hide()
}
function hide(){hover=null;$('#tooltip').hidden=true;if($('#cursor'))$('#cursor').innerHTML=''}
function show(i){
 const {lines,n,x,y,left,right,bt}=cur;hover=Math.min(n-1,Math.max(0,i));const xx=x(hover),tip=$('#tooltip');tip.hidden=false;
 tip.style.left=Math.max(0,Math.min(right-172,xx+190>right?xx-182:xx+10))+'px';
 $('#cursor').innerHTML='<path stroke="#7398ae" stroke-dasharray="3 3" d="M'+xx+' 12V'+bt+'"/>'+lines.map((a,j)=>'<circle cx="'+xx+'" cy="'+y(a[hover])+'" r="4" stroke="white" fill="'+colors[j]+'"/>').join('');
 tip.innerHTML='<b>'+data.dates[hover]+'</b>'+['16 年训练','6 年训练','持有 QQQ'].map((t,j)=>'<div><span>'+t+'</span><b>'+fmt(lines[j][hover])+'%</b></div>').join('');
}
const m=e=>{const xx=e.clientX-$('#curve').getBoundingClientRect().left;show(Math.round((xx-cur.left)/(cur.right-cur.left)*(cur.n-1)))};
$('#plot').onpointermove=m;$('#plot').onpointerdown=m;$('#plot').onpointerleave=hide;
$('#plot').onkeydown=e=>{const i=hover??cur.n-1;const v={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:cur.n-1}[e.key];if(v!==undefined){e.preventDefault();show(v)}if(e.key==='Escape')hide()};
$('#expand').onclick=()=>{expanded=!expanded;rows()};$('#jump').onclick=()=>$('#pairs').scrollIntoView();
$('#plan').onchange=e=>select(tab,+e.target.value);$$('[data-tab]').forEach(b=>b.onclick=()=>select(b.dataset.tab,0));
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;$$('[data-mode]').forEach(v=>v.classList.toggle('active',v===b));draw()});
$('#reg').href='https://github.com/BodongDu/ant-watch/commit/'+data.commit;
$('#proxy').innerHTML=table(['标的','代理','首个真实收盘或样本起点','使用代理天数'],data.proxies.map(d=>[d.code,d.proxy||'无',d.actualFrom,d.proxyBars]));
const c=byId[new URL(location.href).searchParams.get('id')],which=c?.group||'etf',options=which==='stock'?singles:match;
rows();select(which,Math.max(0,options.findIndex(x=>x.includes(c))));
let timer;window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(draw,80)});

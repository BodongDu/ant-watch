'use strict';
const $=id=>document.getElementById(id), F=['ma','hist','period','mult','amount','sort'], groups=['三项全中','两项观察','转弱观察','全部 ETF'];
const fmt=(n,d=2)=>n.toFixed(d), pct=n=>(n>0?'+':'')+fmt(n)+'%',money=n=>n>=1e8?fmt(n/1e8)+'亿':fmt(n/1e4,n>=1e6?0:1)+'万',vol=n=>n>=1e8?fmt(n/1e8)+'亿份':fmt(n/1e4,1)+'万份';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>',cl=n=>n>0?'red':n<0?'green':'';
const tiny=matchMedia('(max-width: 940px)'),size=11;
let data,sessions=[],index=0,tab=0,page=0,active='',ens=[],shown=[],busy=false,watch=false,preview=null,stars=new Set(),requested='',lastCheck=0;
try{stars=new Set(JSON.parse(localStorage.getItem('etf-favs-v1')||'[]'))}catch{}
const args=new URL(location.href).searchParams;
function calculate(i,opts) {
 const {ma,hist,period,mult}=opts,day=sessions[i][1],prev=sessions[i-1][1],list=[];
 for(const [code,t] of Object.entries(day)){
  const p=prev[code];
  if(!data.names[code]||!p||p[7]==null||t[7]==null||p[6]==null||t[6]==null||!t[4]||t[5]<opts.amount*1e4)continue;
  let v=0;for(let j=1;j<=period;j++){let b=sessions[i-j][1][code];if(!b){v=0;break}v+=b[4]}
  if(!(v>0))continue;
  const ratio=t[4]*period/v,pass=[t[3]>t[6]&&(ma==='above'||p[3]<=p[6]),mult===1?ratio>1:ratio>=mult,t[7]>0&&(hist==='red'||p[7]<=0)];
  let resist=0,hits=0;
  for(let j=i-24;j<=i-5;j++){const b=sessions[j][1][code];if(!b){resist=0;break}resist=Math.max(resist,b[1])}
  if(resist)for(let j=i-4;j<=i;j++){
    const b=sessions[j][1][code];if(!b||b[3]>resist){hits=0;break}
    if(b[1]>=resist*.99)hits++;
  }
  const weak=hits>=2&&t[3]<resist,shrink=!!(weak&&t[4]<p[4]&&p[4]<sessions[i-2][1][code]?.[4]&&t[3]<p[3]);
  list.push({code,name:data.names[code],t,p,pass,score:pass.filter(Boolean).length,weak,shrink,resist,hits,ratio,base:v/period,money:t[5],up:100*(t[3]/p[3]-1)})
 }
 return list;
}
const opts=()=>({ma:$('ma').value,hist:$('hist').value,period:+$('period').value,mult:+$('mult').value,amount:+$('amount').value});
const inGroup=(x,i)=>[x.score===3,x.score===2,x.weak,true][i];
const reason=x=>x.shrink?'冲高未破 · 连续缩量':x.weak?'多次冲高未破':'';
function names(){return [$('ma').value==='cross'?'上穿均线':'站上均线','成交放量',$('hist').value==='flip'?'MACD 翻红':'MACD 红柱']}
function missed(x){return names().filter((_,j)=>!x.pass[j]).join('、')}
function tick(ok){return ok?'<span class="tick">'+svg('check')+'</span>':'<span class="none">–</span>'}
function star(c){return '<button class="fav '+(stars.has(c)?'on':'')+'" data-star="'+c+'" aria-label="'+(stars.has(c)?'移除':'加入')+'自选 '+c+'" aria-pressed="'+stars.has(c)+'">'+svg('star')+'</button>'}
function addWatch(code){
 if(stars.has(code))stars.delete(code);else stars.add(code);
 try{localStorage.setItem('etf-favs-v1',JSON.stringify([...stars]))}catch{}
 renderList();if($('sheet').open&&active===code){const button=$('sheet').querySelector('.fav');if(button)button.outerHTML=star(code)}
}
function dates(){
 $('dates').innerHTML=sessions.slice(-20).map(([d],j)=>'<option value="'+(sessions.length-20+j)+'">'+d+'</option>').reverse().join('');
 $('dates').value=index;$('prev').disabled=index===sessions.length-20;$('next').disabled=index===sessions.length-1;$('latest').disabled=index===sessions.length-1;
}
function update(){
 if(!data)return;
 dates();ens=calculate(index,opts());page=0;
 const current=index===sessions.length-1, intraday=current&&preview;
 $('tag').textContent=intraday?'盘中预览':current?'收盘日线':'历史回看';
 $('tag').className=intraday?'preview':'';
 $('status').textContent=sessions[index][0]+(intraday?' '+preview.first.slice(11,16)+'–'+preview.last.slice(11,16)+' 批次':'')+' · '+ens.length.toLocaleString('en-US')+' 只参与筛选'+(intraday?' · 累计量未收盘':'');
 $('source').textContent='行情来自同花顺金融数据 API · 天天基金分类 · 最新收盘 '+data.asof+'。目录 '+data.universe+' 只，A 股股票 ETF 池 '+data.pool+' 只。缺报或数据过期 '+(data.missing.stale||0)+' 只，历史不足或不连续 '+(data.missing.short||0)+' 只。筛选另需完整的放量基准。';
 const desc=['同日满足全部条件','还差一项','多次冲高未破','当前过滤范围'];
 $('cards').innerHTML=groups.map((title,j)=>'<button data-tab="'+j+'" aria-pressed="'+(j===tab)+'"><span class="label"><i></i>'+title+'</span><strong>'+ens.filter(x=>inGroup(x,j)).length.toLocaleString('en-US')+'</strong><span class="desc">'+desc[j]+'</span></button>').join('');
 renderList()
}
function renderList(){
 const q=$('search').value.trim().toUpperCase(),sort=$('sort').value;
 shown=ens.filter(x=>inGroup(x,tab)&&(!watch||stars.has(x.code))&&(!q||x.code.includes(q)||x.name.toUpperCase().includes(q)));
 shown.sort((a,b)=>(sort==='dn'?a.up-b.up:b[sort]-a[sort])||b.money-a.money||a.code.localeCompare(b.code));
 const total=shown.length,pages=Math.max(1,Math.ceil(total/size));
 if(requested){const j=shown.findIndex(x=>x.code===requested);if(j>=0){page=Math.floor(j/size);active=requested}requested=''}
 page=Math.min(page,pages-1);
 const rows=shown.slice(page*size,(page+1)*size);
 if(!rows.some(x=>x.code===active))active=rows[0]?.code||'';
 $('favorites').setAttribute('aria-pressed',watch);$('favorites').querySelector('span').textContent='自选'+(stars.size?' '+stars.size:'');
 $('count').textContent=total+' 只';$('title').textContent=groups[tab]+(watch?' · 我的自选':'');
 $('save').disabled=!total;
 const cols=['ETF / 代码','价 / 幅','MA20','放量','MACD','成交额'];
 const head='<div class="tr th">'+cols.map(x=>'<span>'+x+'</span>').join('')+'</div>';
 $('list').innerHTML=!total?'<div class="empty"><b>'+(!ens.some(x=>inGroup(x,tab))?'这一天没有符合条件的 ETF':watch?'当前分组没有匹配的自选':'当前分组没有匹配结果')+'</b><p>'+(tab===0?'三项条件独立判断，没有自动放宽。':'可更换交易日、分组或调整筛选条件。')+'</p><button data-tab="'+(q||watch||tab!==0?3:1)+'" class="outline">'+(q||watch||tab!==0?'查看全部 ETF':'查看两项观察')+'</button></div>':head+rows.map(x=>{
 const txt=tab===2?reason(x):x.score===2?'缺 '+missed(x):'';
 return '<div class="tr item '+(active===x.code?'selected':'')+'" data-code="'+x.code+'"><div class="identity">'+star(x.code)+'<button class="select" title="'+esc(x.name)+'"><b>'+esc(x.name)+'</b><small>'+x.code+(txt?' <em>'+esc(txt)+'</em>':'')+'</small></button></div><span class="price">'+fmt(x.t[3],3)+'<small class="'+cl(x.up)+'">'+pct(x.up)+'</small></span><span>'+tick(x.pass[0])+'</span><span class="vr '+(x.pass[1]?'positive':'')+'">'+fmt(x.ratio,2)+'×'+(x.pass[1]?svg('check'):'')+'</span><span>'+tick(x.pass[2])+'</span><span class="amt">'+money(x.money)+'</span></div>'
 }).join('');
 $('pager').innerHTML=!total?'':'<span>'+(page*size+1)+' – '+Math.min(total,(page+1)*size)+' / '+total+'</span><div><button class="outline" data-page="-1" '+(page===0?'disabled':'')+'>上一页</button><button class="outline" data-page="1" '+(page===pages-1?'disabled':'')+'>下一页</button></div>';
 detail(false)
}
function chart(x){
 const bars=sessions.slice(index-39,index+1).map(([date,d])=>({date,b:d[x.code]})).filter(k=>k.b);
 const dataPoints=bars.map(k=>k.b),n=bars.length;
 const X=j=>9+(j+.5)*334/n,W=Math.min(6,240/n);
 const lo=Math.min(...dataPoints.map(b=>Math.min(b[2],b[6]??b[2]))),hi=Math.max(...dataPoints.map(b=>Math.max(b[1],b[6]??b[1])));
 const Y=v=>13+121*(hi-v)/Math.max(.0000001,hi-lo);
 const maxV=Math.max(...dataPoints.map(b=>b[4])),maxH=Math.max(.00000001,...dataPoints.map(b=>Math.abs(b[7]||0)));
 const line=(x1,y1,x2,y2,color,width=1)=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-width="'+width+'"/>';
 const label=(x,y,t,a='start')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" fill="#77868a" font-size="11">'+t+'</text>';
 let s='';
 for(let i=0;i<3;i++){const p=lo+(hi-lo)*i/2;s+=line(8,Y(p),347,Y(p),'#e8eeec')+label(395,Y(p)+4,fmt(p,3),'end')}
 s+=line(8,198,347,198,'#e3e8e6')+line(8,236,347,236,'#d9e1df')+label(395,178,'成交量','end')+label(395,240,'MACD','end');
 let curve='';
 dataPoints.forEach((b,j)=>{
  const [o,h,l,c,v,,a,z]=b,xx=X(j),col=c>=o?'#d5554d':'#13866f';
  s+=line(xx,Y(h),xx,Y(l),col)+line(xx,Y(o),xx,Y(c)+(o===c?1:0),col,W)+line(xx,198,xx,198-41*v/maxV,col,W);
  if(z!=null)s+=line(xx,236,xx,236-25*z/maxH,z>0?'#d5554d':'#13866f',W*.78);
  if(a!=null)curve+=(curve?'L':'M')+xx+' '+Y(a)
 });
 const ticks=[0,Math.floor(n/2),n-1];ticks.forEach((j,k)=>s+=label(X(j),281,bars[j].date.slice(5),['start','middle','end'][k]));
 s+='<path d="'+curve+'" stroke="#be8a2c" stroke-width="1.8" fill="none"/>';
 return '<div class="chart"><svg role="img" aria-label="近 '+n+' 个有效交易日的日 K、20 日均线、成交量与 MACD" viewBox="0 0 402 286">'+s+'<g class="cursor"></g></svg><div class="charttip" hidden></div></div>'
}
function hover(box,x){
 const bars=sessions.slice(index-39,index+1).filter(k=>k[1][x.code]);
 const g=box.querySelector('.cursor'),tip=box.querySelector('.charttip');
 function move(e){
  const r=box.getBoundingClientRect(),u=(e.clientX-r.left)/r.width*402,k=Math.max(0,Math.min(bars.length-1,Math.floor((u-9)*bars.length/334)));
  const [d,item]=bars[k],b=item[x.code],pos=9+(k+.5)*334/bars.length;
  g.innerHTML='<path stroke="#829795" stroke-dasharray="3,2" d="M'+pos+' 8V265"/>';
  tip.hidden=false;tip.style.left=pos>175?'3%':'auto';tip.style.right=pos>175?'auto':'3%';
  tip.innerHTML='<b>'+d+'</b><br>开 '+fmt(b[0],3)+'　收 '+fmt(b[3],3)+'<br>高 '+fmt(b[1],3)+'　低 '+fmt(b[2],3)+'<br>均线 '+(b[6]==null?'—':fmt(b[6],4))+'<br>成交量 '+vol(b[4])+'<br>柱值 '+(b[7]==null?'—':fmt(b[7],6));
 }
 box.onpointerdown=box.onpointermove=move;
 box.onpointerleave=()=>{tip.hidden=true;g.innerHTML=''}
}
function detail(open){
 const x=shown.find(row=>row.code===active),panel=tiny.matches?$('sheetBody'):$('detail');
 if(!x){if($('sheet').open)$('sheet').close();panel.innerHTML='<div class="empty">选择一只 ETF 查看逐项判断</div>';return}
 if(tiny.matches&&!open&&!$('sheet').open)return;
 const f=opts(),t=x.t,p=x.p,labels=names(),sym=x.code.startsWith('1')?'深':'沪',v=i=>i!==0&&Math.abs(i)<.000005?i.toExponential(2):fmt(i,6);
 const msg=['前收 '+fmt(p[3],3)+(p[3]>p[6]?' ＞ ':' ≤ ')+fmt(p[6],5)+' · 当前 '+fmt(t[3],3)+(t[3]>t[6]?' ＞ ':' ≤ ')+fmt(t[6],5),vol(t[4])+' ÷ '+vol(x.base)+' = '+fmt(x.ratio,3)+' 倍','前柱 '+v(p[7])+' → 当前 '+v(t[7])];
 const bullets=labels.map((n,j)=>'<div class="rule">'+tick(x.pass[j])+'<div><b>'+esc(n)+'</b><small>'+msg[j]+'</small></div><em>'+(x.pass[j]?'符合':'未满足')+'</em></div>').join('');
 panel.innerHTML='<div class="dtop"><div><h2>'+esc(x.name)+'</h2><small>'+sym+' · '+x.code+'　'+sessions[index][0]+' '+(preview&&index===sessions.length-1?'盘中':'收盘')+'</small></div>'+star(x.code)+(tiny.matches?'<button class="close" data-close aria-label="关闭详情">×</button>':'')+'</div><div class="quote"><b>'+fmt(t[3],3)+'</b><strong class="'+cl(x.up)+'">'+pct(x.up)+'</strong><span>成交额 '+money(x.money)+'</span></div><div class="legend"><i></i>日 K <span>— MA20　'+fmt(t[6],5)+'</span><small>近 40 交易日</small></div>'+chart(x)+'<div class="row dsub"><b>信号核对</b><span>'+x.score+' / 3 符合</span></div>'+bullets+'<div class="warning '+(x.weak?'on':'')+'"><b>'+(x.weak?reason(x):'未见多次冲高未破')+'</b><p>'+(x.resist?'前期高点 '+fmt(x.resist,3)+'，近 5 日有 '+x.hits+' 次接近且收盘未突破。':'当前缺少完整的前高窗口。')+(x.shrink?' 最近两天连续缩量，当前价格低于前收。':'')+'</p></div>';
 hover(panel.querySelector('.chart'),x);
 if(tiny.matches&&open&&!$('sheet').open){$('sheet').showModal();$('sheet').scrollTop=0}
}
function moveDate(to){index=Math.min(sessions.length-1,Math.max(sessions.length-20,to));active='';update()}
function setTab(t){tab=t;page=0;active='';update()}
function selectCode(c){
 active=c;document.querySelectorAll('.item').forEach(n=>n.classList.toggle('selected',n.dataset.code===c));detail(true)
}
function save(){
 const top=['日期','行情','基金代码','名称','最新价','涨跌幅(%)','成交额(元)','成交量(份)','MA20','MACD柱','成交量倍数','前N日','门槛倍数',...names(),'合计','转弱提示'];
 const f=opts(),d=sessions[index][0],partial=preview&&index===sessions.length-1;
 const rows=shown.map(x=>[d,partial?'盘中 '+preview.last.slice(11,16):'收盘',x.code,x.name,x.t[3],fmt(x.up,4),x.money,x.t[4],x.t[6],x.t[7],fmt(x.ratio,5),f.period,f.mult,...x.pass.map(z=>z?'是':'否'),x.score,reason(x)]);
 const csv=[top,...rows].map(a=>a.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8;'}));link.download='ETF-'+d+'-'+groups[tab]+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function china(){
 const now=new Date(Date.now()+28800000),min=now.getUTCHours()*60+now.getUTCMinutes(),work=now.getUTCDay()%6!==0;
 return {day:now.toISOString().slice(0,10),min,work,market:work&&min>=570&&min<925}
}
async function get(url,ttl){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),ttl);
 try{const r=await fetch(url,{cache:'no-cache',signal:ctrl.signal,credentials:'omit'});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(timer)}
}
function message(m){$('notice').hidden=!m;$('notice').textContent=m}
async function refresh(force=false){
 if(busy)return;busy=true;$('reload').disabled=true;$('reload').classList.add('spin');
 let info='',changed=false;const time=china(),wasLatest=!data||index===sessions.length-1,oldDate=sessions[index]?.[0];
 try{
  if(force||!data||Date.now()-lastCheck>600000){
   const v=await get('market.json?d='+time.day+(force?'&r='+Date.now():''),36000);
   if(v.version!==1||v.days?.length!==65||v.days.at(-1)[0]!==v.asof||Object.keys(v.names).length<800||v.asof<(data?.asof||''))throw Error('data');
   changed=!data||v.asof!==data.asof||force;data=v;lastCheck=Date.now();
  }
  let next=null;
  if(time.market&&time.day>data.asof&&window.MARKET_API){
   try{
    const v=await get(window.MARKET_API+'/api/etf-preview',9000);
    const age=Date.now()-Date.parse(v.first);
    if(v.version===1&&v.date===time.day&&v.base===data.asof&&age>=-90000&&age<=(time.min>=690&&time.min<793?6300:1200)*1000&&Object.keys(v.data).length>800)next=v;
   }catch{}
   if(!next)info='暂无有效的今日快照，当前显示最近收盘。开盘前、休市或更新延迟时请核对日期。';
   else info='盘中预览使用当日累计量对比完整日均量，收盘前信号可能变化。';
  }else if(time.work&&time.day>data.asof&&time.min>=925)info='当前可用收盘日为 '+data.asof+'。当日休市或日线尚未更新时，保留最近有效数据。';
  if(next?.last!==preview?.last)changed=true;
  preview=next;sessions=data.days.slice();if(preview)sessions.push([preview.date,preview.data]);
  if(changed){
   if($('sheet').open)$('sheet').close();
   let desired=oldDate||args.get('date');
   let pick=sessions.findIndex(([d])=>d===desired);
   index=(oldDate&&wasLatest)||pick<sessions.length-20?sessions.length-1:pick;
   if(!oldDate&&args.has('code')){requested=args.get('code');tab=3;$('search').value=requested}
   if(!oldDate&&args.get('group')==='watch')tab=1;
   update();$('content').hidden=false;$('loading').hidden=true
  }
  message(info)
 }catch(e){
  console.error(e.name);message(data?'更新失败，保留上次结果，请核对行情日期。':'数据读取失败，请点击右上方的刷新按钮重试。');$('loading').hidden=true;
 }finally{busy=false;$('reload').disabled=false;$('reload').classList.remove('spin')}
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-star],[data-tab],[data-code],[data-page],[data-close]');if(!target)return;
 const a=target.dataset;
 if(a.star)addWatch(a.star);
 else if(a.tab!==undefined){if(target.closest('.empty')&&a.tab==='3'){watch=false;$('search').value=''}setTab(+a.tab)}
 else if(a.code)selectCode(a.code);
 else if(a.page){page+=+a.page;renderList();if(tiny.matches)$('list').scrollIntoView({block:'start'})}
 else if(a.close!==undefined)target.closest('dialog').close()
});
$('reset').onclick=()=>{F.forEach(id=>$(id).value=$(id).querySelector('[selected]')?.value||$(id).options[0].value);watch=false;$('search').value='';setTab(0)};
F.forEach(k=>$(k).onchange=()=>{active='';update()});
$('search').oninput=()=>{page=0;active='';if($('search').value.trim()&&tab!==3){tab=3;update()}else renderList()};
$('favorites').onclick=()=>{watch=!watch;if(watch){$('search').value='';setTab(3)}else renderList()};
$('save').onclick=save;$('reload').onclick=()=>refresh(true);
$('next').onclick=()=>moveDate(index+1);$('prev').onclick=()=>moveDate(index-1);$('latest').onclick=()=>moveDate(sessions.length-1);$('dates').onchange=e=>moveDate(+e.target.value);
$('explain').onclick=$('more').onclick=()=>$('rules').showModal();
tiny.addEventListener('change',()=>{if(!tiny.matches)$('sheet').close();if(data)detail(false)});
for(const id of ['sheet','rules'])$(id).addEventListener('click',e=>{if(e.target===e.currentTarget){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}});
$('save').disabled=true;for(const id of ['prev','next','latest'])$(id).disabled=true;
refresh();setInterval(()=>{if(!document.hidden)refresh()},120000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});

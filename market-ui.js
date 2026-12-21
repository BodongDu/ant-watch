'use strict';
(()=>{
const labels={green:'绿灯',red:'红灯',yellow:'黄灯'};
const names={NVDA:'英伟达',SOXX:'半导体 ETF',MU:'美光',VIX:'波动率',US10Y:'十年期美债'};
const quoteFmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:2,minimumFractionDigits:2});
let lastChange,chatBusy=false,readBusy=false,renderedFor='',token='',serial=0;
try{token=sessionStorage.getItem('watchChatToken')||''}catch{}
function rowNode(tag,value,style=''){
 const el=document.createElement(tag);el.textContent=value;el.className=style;return el
}
function updateLamp(){
 const r=state?.ndx;if(!r)return;
 const q=r.quotes.NDX,regular=r.stage==='regular',paused=regular&&!r.valid,pre=r.stage==='pre',closed=r.stage==='closed';
 const name=paused?'暂缓判断':pre?'盘前黄灯':closed?'已收盘':labels[r.light];
 $('light').dataset.tone=paused||closed?'off':r.light;
 set('light',name);
 set('indexValue',q?quoteFmt.format(q.p):'—');
 const move=q?.kind==='close'?'前收':paused?'待同步':q?pct(q.pct):'—';
 set('indexMove',move,regular&&!paused&&q?direction(q.pct):'');
 set('indexClock',q?.kind==='close'?'前次收盘 · 香港时间':q?'指数 '+local(q.t)+' 港时':'等待指数报价');
 set('lightReason',r.reason);
 const pending=r.valid&&r.target;
 set('lightProgress',pending?'候选'+labels[r.target]+' · '+r.elapsed+' / '+r.confirm+' 秒':paused||closed?'上次确认 · '+labels[r.light]:r.changed?'最近转灯 '+local(r.changed):pre?'暂不推送':'监测中');
 $('confirmBar').hidden=!pending;
 $('confirmBar').firstChild.style.width=Math.min(100,100*r.elapsed/r.confirm)+'%';
 const list=$('leaders');list.replaceChildren();
 for(const [s,label] of Object.entries(names)){
  const item=r.quotes[s],delay=!item||state.server-item.t>115||!item.real;
  const row=rowNode('div','','leaderRow');
  const risk=item&&!delay&&((s==='US10Y'&&item.p>=5)||(s==='VIX'&&item.p>=20));
  row.append(rowNode('span',label),rowNode('small',s),rowNode('b',item?s==='US10Y'?item.p.toFixed(3)+'%':num(item.p):'—'),
   rowNode('span',!item?'待更新':delay?item.kind==='close'?'收盘':'延迟':risk?'风险提示':pct(item.pct),risk?'riskText':delay?'':direction(item.pct)),
   rowNode('small',item&&item.kind!=='close'?local(item.t):'—'));
  list.append(row)
 }
 const log=$('ndxLog');log.replaceChildren();
 for(const item of r.changes){
  const el=rowNode('div','','changeRow');
  el.append(rowNode('small',local(item.t)),rowNode('b',item.title.split(' · ').at(-1)),rowNode('span',item.body));log.append(el)
 }
 if(!r.changes.length)log.append(rowNode('small','今天还没有确认转灯。'));
 const change=r.changes[0];
 if(change&&lastChange!==undefined&&lastChange!==change.id&&state.server-change.t<150&&r.valid){toast(change.title+' · '+change.body);beep()}
 lastChange=change?.id||'';
 set('chatStamp','快照 '+local(state.server)+' 港时');
 set('askFocus',selected+' 目前强弱如何？');
}
function jump(){
 if(location.hash==='#NDX'){
  $('ndxPanel').open=true;
  $('ndxPanel').scrollIntoView({block:'start'})
 }
}
window.addEventListener('market-data',updateLamp);
window.addEventListener('market-offline',()=>{
 set('light','连接中断');$('light').dataset.tone='off';set('lightProgress','等待重新连接');set('indexMove','旧报价','');set('lightReason','暂时无法核实最新灯色。');set('chatStamp','连接中断')
});
window.addEventListener('hashchange',jump);jump();if(state)updateLamp();
const identity=()=>active&&sub?'paired':token?'chat':'';
const say=(message,error=false)=>set('chatState',message,error?'error':'');
function drawTurn(role,text){
 const log=$('chatLog');log.append(rowNode('div',text,'bubble '+role));
 while(log.childElementCount>16)log.firstElementChild.remove();
 log.scrollTop=log.scrollHeight
}
function authUI(){
 $('chatUnlock').hidden=!!identity();
 $('suggestions').hidden=!identity()||!!$('chatLog').childElementCount;
 $('resetChat').hidden=!identity()||!$('chatLog').childElementCount;
 $('resetChat').disabled=chatBusy||readBusy;
 $('sendChat').disabled=chatBusy||readBusy;
 set('askFocus',selected+' 目前强弱如何？')
}
async function call(action,extra={}){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),action==='ask'?55000:11000);
 try{
  const auth=active&&sub?{sub}:{token};
  const resp=await fetch(api+'/api/chat',{method:'POST',cache:'no-store',credentials:'omit',
   headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...auth,...extra}),signal:ctrl.signal});
  const v=await resp.json();
  if(!resp.ok){
   if(resp.status===403&&action!=='login'){
    token='';try{sessionStorage.removeItem('watchChatToken')}catch{}
    if(active){active=false;settings()}
    renderedFor='';$('chatLog').replaceChildren();authUI()
   }
   throw Error(v.message||'未能连接行情助手。')
  }
  return v
 }finally{clearTimeout(timer)}
}
function handleErr(e){say(e.name==='Error'?e.message:'网络暂时不可用，问题已保留，请稍后重试。',true)}
async function loadChat(){
 authUI();const id=identity();
 if(!id||renderedFor===id||readBusy||chatBusy)return;
 const version=serial;readBusy=true;authUI();say('加载对话…');
 try{
  const v=await call('recent');
  if(version!==serial||id!==identity())return;
  $('chatLog').replaceChildren();
  for(const [q,a] of v.turns){drawTurn('user',q);drawTurn('assistant',a)}
  renderedFor=id;say('')
 }catch(e){handleErr(e)}
 finally{readBusy=false;authUI();if(version!==serial&&!$('chatBody').hidden)loadChat()}
}
window.addEventListener('pair-change',()=>{
 serial++;renderedFor='';$('chatLog').replaceChildren();say('');
 if(!$('chatBody').hidden)loadChat()
});
function openChat(){
 $('chatBody').hidden=false;
 $('chatLog').scrollTop=$('chatLog').scrollHeight;
 loadChat()
}
function closeChat(){
 $('chatBody').hidden=true;document.activeElement?.blur()
}
$('foldChat').onclick=closeChat;
$('question').onfocus=openChat;
$('chatUnlock').onsubmit=async e=>{
 e.preventDefault();
 const btn=$('chatUnlock').querySelector('button');btn.disabled=true;
 try{
  const v=await call('login',{pin:$('chatPin').value});
  token=v.token;try{sessionStorage.setItem('watchChatToken',token)}catch{}
  $('chatPin').value='';say('');authUI();await loadChat();$('question').focus()
 }catch(err){handleErr(err)}
 finally{btn.disabled=false}
};
$('resetChat').onclick=async()=>{
 if(!confirm('清空本次设备的行情对话？'))return;
 try{await call('clear');$('chatLog').replaceChildren();say('');authUI()}catch(e){handleErr(e)}
};
$('chatForm').onsubmit=async e=>{
 e.preventDefault();openChat();
 const field=$('question'),q=field.value.trim();
 if(!q||chatBusy||readBusy)return;
 if(!identity()){$('chatPin').focus();return}
 const version=serial;chatBusy=true;field.value='';field.blur();drawTurn('user',q);authUI();say('正在结合最新行情回答…');
 try{
  const v=await call('ask',{question:q,focus:location.hash==='#NDX'?'NDX':selected});
  if(version!==serial)return;
  drawTurn('assistant',v.reply);say('基于 '+local(v.at)+' 港时的快照');
 }catch(err){
  if(version!==serial)return;
  if($('chatLog').lastElementChild?.classList.contains('user'))$('chatLog').lastElementChild.remove();
  if(!field.value)field.value=q;handleErr(err)
 }finally{chatBusy=false;authUI();if(version!==serial)loadChat()}
};
function suggest(s){openChat();$('question').value=s;$(identity()?'question':'chatPin').focus()}
$('askLight').onclick=()=>suggest('纳指现在是什么灯？离下一次转灯还差什么？');
for(const item of $('suggestions').children)item.onclick=()=>suggest(item.textContent);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('chatBody').hidden)closeChat()});
function lift(){
 const viewport=window.visualViewport;
 if(viewport)$('marketChat').style.bottom=(!$('chatBody').hidden?Math.max(0,innerHeight-viewport.height-viewport.offsetTop):0)+'px'
}
window.visualViewport?.addEventListener('resize',lift);window.visualViewport?.addEventListener('scroll',lift);
document.addEventListener('focusin',lift);$('foldChat').addEventListener('click',lift);
})();

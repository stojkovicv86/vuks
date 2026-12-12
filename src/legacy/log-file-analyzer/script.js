(function(){
'use strict';
var $=function(id){return document.getElementById(id)};

/* ---------- Crawler catalogue ---------- */
var GROUPS={google:'Google',bing:'Microsoft',ai:'AI crawlers',search:'Other search engines',seo:'SEO tools',other:'Other bots'};
var GORDER=['google','bing','ai','search','seo','other'];
var SUB={search:'AI search',user:'User-triggered',train:'Training'};
var BOTS=[
  ['gb-img',/Googlebot-Image/i,'Googlebot-Image','google'],
  ['gb-vid',/Googlebot-Video/i,'Googlebot-Video','google'],
  ['gb-news',/Googlebot-News/i,'Googlebot-News','google'],
  ['g-insp',/Google-InspectionTool/i,'Google-InspectionTool','google'],
  ['g-other',/GoogleOther/i,'GoogleOther','google'],
  ['g-store',/Storebot-Google/i,'Storebot-Google','google'],
  ['g-ads',/AdsBot-Google/i,'AdsBot-Google','google'],
  ['g-misc',/FeedFetcher-Google|Google-Read-Aloud|APIs-Google|Google-Site-Verification|Google-Safety|GoogleProducer/i,'Other Google fetchers','google'],
  ['gb-mob',null,'Googlebot Smartphone','google'],
  ['gb-desk',null,'Googlebot Desktop','google'],
  ['bing',/bingbot|msnbot|BingPreview/i,'Bingbot','bing'],
  ['bing-x',/adidxbot|MicrosoftPreview/i,'Microsoft (other)','bing'],
  ['oai-search',/OAI-SearchBot/i,'OAI-SearchBot','ai','search'],
  ['chatgpt-user',/ChatGPT-User/i,'ChatGPT-User','ai','user'],
  ['gptbot',/GPTBot/i,'GPTBot','ai','train'],
  ['claude-search',/Claude-SearchBot/i,'Claude-SearchBot','ai','search'],
  ['claude-user',/Claude-User/i,'Claude-User','ai','user'],
  ['claudebot',/ClaudeBot|anthropic-ai|Claude-Web/i,'ClaudeBot','ai','train'],
  ['pplx-user',/Perplexity-User/i,'Perplexity-User','ai','user'],
  ['pplx',/PerplexityBot/i,'PerplexityBot','ai','search'],
  ['mistral',/MistralAI-User/i,'MistralAI-User','ai','user'],
  ['duckassist',/DuckAssistBot/i,'DuckAssistBot','ai','search'],
  ['meta-fetch',/meta-externalfetcher/i,'Meta-ExternalFetcher','ai','user'],
  ['meta',/meta-externalagent|FacebookBot/i,'Meta-ExternalAgent','ai','train'],
  ['bytespider',/Bytespider/i,'Bytespider','ai','train'],
  ['ccbot',/CCBot/i,'CCBot','ai','train'],
  ['amazonbot',/Amazonbot/i,'Amazonbot','ai','train'],
  ['cohere',/cohere-ai|cohere-training/i,'Cohere','ai','train'],
  ['diffbot',/Diffbot/i,'Diffbot','ai','train'],
  ['applebot',/Applebot/i,'Applebot','search'],
  ['yandex',/YandexBot|YandexImages|YandexMobileBot|YandexRenderResourcesBot/i,'YandexBot','search'],
  ['baidu',/Baiduspider/i,'Baiduspider','search'],
  ['ddg',/DuckDuckBot/i,'DuckDuckBot','search'],
  ['petal',/PetalBot/i,'PetalBot','search'],
  ['seznam',/SeznamBot/i,'SeznamBot','search'],
  ['ahrefs',/AhrefsBot|AhrefsSiteAudit/i,'AhrefsBot','seo'],
  ['semrush',/SemrushBot|SiteAuditBot/i,'SemrushBot','seo'],
  ['majestic',/MJ12bot/i,'MJ12bot (Majestic)','seo'],
  ['moz',/DotBot|rogerbot/i,'Moz','seo'],
  ['sf',/Screaming Frog/i,'Screaming Frog','seo'],
  ['sitebulb',/Sitebulb/i,'Sitebulb','seo'],
  ['dataforseo',/DataForSeoBot/i,'DataForSeoBot','seo'],
  ['other-bot',/bot\b|bot\/|crawler|spider|crawl|slurp|python-requests|python-urllib|curl\/|wget|Go-http-client|HeadlessChrome|okhttp|axios|node-fetch|scrapy|httpclient/i,'Other bots','other']
];
var BMAP={};BOTS.forEach(function(b){BMAP[b[0]]={id:b[0],re:b[1],name:b[2],g:b[3],sub:b[4]||''}});
var VERIFY={google:['googlebot.com','google.com','googleusercontent.com'],bing:['search.msn.com'],applebot:['applebot.apple.com'],yandex:['yandex.ru','yandex.net','yandex.com'],baidu:['baidu.com','baidu.jp']};
function verifyDomains(id){var b=BMAP[id];if(b.g==='google')return VERIFY.google;if(b.g==='bing')return VERIFY.bing;return VERIFY[id]||null}
var uaCache=new Map();
function classify(ua){
  if(!ua||ua==='-')return null;
  var c=uaCache.get(ua);if(c!==undefined)return c;
  var r=null;
  for(var i=0;i<BOTS.length;i++){
    var b=BOTS[i];
    if(b[0]==='gb-mob'){if(/Googlebot/i.test(ua)){r=/Android|Mobile|iPhone/i.test(ua)?'gb-mob':'gb-desk';break}continue}
    if(b[0]==='gb-desk')continue;
    if(b[1].test(ua)){r=b[0];break}
  }
  if(uaCache.size<50000)uaCache.set(ua,r);
  return r;
}
var VIRTUAL={
  'v-googlebot':{name:'Googlebot (smartphone + desktop)',ids:['gb-mob','gb-desk']},
  'v-google':{name:'All Google crawlers',g:'google'},
  'v-ai':{name:'All AI crawlers',g:'ai'},
  'v-bing':{name:'All Microsoft crawlers',g:'bing'}
};

/* ---------- Helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return Number(n).toLocaleString('en-US')}
function fmtB(b){return b>=1073741824?(b/1073741824).toFixed(2)+' GB':b>=1048576?(b/1048576).toFixed(1)+' MB':b>=1024?Math.round(b/1024)+' KB':b+' B'}
function pct(a,b){return b?Math.round(a/b*1000)/10+'%':'–'}
function plural(n,w,p){return fmtN(n)+' '+(n===1?w:(p||w+'s'))}
function msg(t){var m=$('lg-msg');if(!t){m.hidden=true;return}m.textContent=t;m.hidden=false}
var toastT;
function toast(t){var el=$('lg-toast');el.lastElementChild.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on')},2200)}
function download(name,text,type){var a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:(type||'text/plain')+';charset=utf-8'}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1500);toast(name+' downloaded')}
function csvCell(v){v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csv(rows){return '﻿'+rows.map(function(r){return r.map(csvCell).join(',')}).join('\r\n')+'\r\n'}
function nDays(){if(!A.minT)return 1;return Math.round((Date.parse(dayKey(A.maxT))-Date.parse(dayKey(A.minT)))/86400000)+1}
function dayKey(t){return new Date(t).toISOString().slice(0,10)}
function dt(t){return t?new Date(t).toISOString().slice(0,16).replace('T',' '):'–'}
var MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};

/* ---------- Parsing ---------- */
var CLF=/\[(\d{1,2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})\s*([+-]\d{4})?\]\s+"([A-Z]+)\s+(\S+)[^"]*"\s+(\d{3})\s+(\S+)(.*)$/;
var IPRE=/^(?:\d{1,3}\.){3}\d{1,3}$|^[0-9a-f:]+:[0-9a-f:.]*$/i;
function parseCLF(line){
  var m=CLF.exec(line);if(!m)return null;
  var head=line.slice(0,m.index).trim().split(/\s+/),ip='';
  for(var i=0;i<head.length;i++){var tk=head[i].replace(/^.*?,/,'');if(IPRE.test(tk)){ip=tk;break}}
  var tz=m[7]||'+0000',off=(tz.charAt(0)==='-'?-1:1)*(parseInt(tz.slice(1,3),10)*60+parseInt(tz.slice(3,5),10));
  var t=Date.UTC(+m[3],MON[m[2].toLowerCase()],+m[1],+m[4],+m[5],+m[6])-off*60000;
  var rest=m[12],q=[],re=/"((?:[^"\\]|\\.)*)"/g,x;while((x=re.exec(rest))&&q.length<6)q.push(x[1]);
  var ua='';for(var k=0;k<q.length;k++){var v=q[k];if(!v||v==='-'||/^https?:\/\//i.test(v)&&!/\s/.test(v))continue;ua=v;break}
  if(!ua&&q.length>1)ua=q[1];
  return {ip:ip,t:t,m:m[8],p:m[9],s:+m[10],b:m[11]==='-'?0:+m[11]||0,ua:ua};
}
function parseW3C(line,F){
  var v=line.split(' '),g=function(k){var i=F[k];return i==null?'':v[i]||''};
  var date=g('date'),time=g('time');if(!date)return null;
  var t=Date.parse(date+'T'+(time||'00:00:00')+'Z');if(isNaN(t))return null;
  var p=g('cs-uri-stem')||g('cs-uri'),qs=g('cs-uri-query');if(qs&&qs!=='-')p+='?'+qs;
  var ua=g('cs(user-agent)').replace(/\+/g,' ');
  return {ip:g('c-ip'),t:t,m:g('cs-method')||'GET',p:p,s:+g('sc-status')||0,b:+g('sc-bytes')||0,ua:ua==='-'?'':ua};
}
var JK={ip:['ClientIP','client_ip','clientIp','remote_addr','remoteAddr','ip','c-ip','client'],
  p:['ClientRequestURI','ClientRequestPath','request_uri','requestUri','uri','path','url','request_url','requestUrl'],
  s:['EdgeResponseStatus','OriginResponseStatus','status','status_code','statusCode','response_status','sc-status'],
  ua:['ClientRequestUserAgent','user_agent','userAgent','http_user_agent','ua','useragent','agent'],
  t:['EdgeStartTimestamp','timestamp','@timestamp','time','time_iso8601','time_local','date','datetime'],
  b:['EdgeResponseBytes','bytes','body_bytes_sent','bytes_sent','size'],
  m:['ClientRequestMethod','method','request_method'],
  host:['ClientRequestHost','host','http_host']};
function pick(o,ks){for(var i=0;i<ks.length;i++){var v=o[ks[i]];if(v!=null&&v!=='')return v}return null}
function parseJSON(line){
  var o;try{o=JSON.parse(line)}catch(e){return null}
  if(o&&o.httpRequest)o=Object.assign({},o,o.httpRequest,{ip:o.httpRequest.remoteIp,url:o.httpRequest.requestUrl,status:o.httpRequest.status,ua:o.httpRequest.userAgent});
  var p=pick(o,JK.p),s=pick(o,JK.s);if(p==null||s==null)return null;
  var tv=pick(o,JK.t),t;
  if(typeof tv==='number'){t=tv>1e17?tv/1e6:tv>1e14?tv/1e3:tv>1e11?tv:tv*1000}
  else if(typeof tv==='string'){t=Date.parse(tv);if(isNaN(t)){var m=/^(\d{1,2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})/.exec(tv);t=m?Date.UTC(+m[3],MON[m[2].toLowerCase()],+m[1],+m[4],+m[5],+m[6]):NaN}}
  if(!t||isNaN(t))return null;
  return {ip:String(pick(o,JK.ip)||''),t:t,m:String(pick(o,JK.m)||'GET'),p:String(p),s:+s||0,b:+pick(o,JK.b)||0,ua:String(pick(o,JK.ua)||'')};
}

/* ---------- Aggregation ---------- */
var A;
function reset(){A={files:[],lines:0,bad:0,ok:0,minT:0,maxT:0,human:{h:0,st:{}},bots:{},days:{},badEx:[]}}
reset();
function normPath(p){
  if(/^https?:\/\//i.test(p)){var i=p.indexOf('/',p.indexOf('//')+2);p=i<0?'/':p.slice(i)}
  if(p.charAt(0)!=='/')p='/'+p;
  if(p.length>2000)p=p.slice(0,2000);
  return p;
}
function ingest(r){
  if(!r){A.bad++;return}
  A.ok++;
  if(!A.minT||r.t<A.minT)A.minT=r.t;if(r.t>A.maxT)A.maxT=r.t;
  var id=classify(r.ua),day=dayKey(r.t),cls=String(r.s).charAt(0);
  var D=A.days[day]||(A.days[day]={_h:0});
  if(!id){A.human.h++;A.human.st[cls]=(A.human.st[cls]||0)+1;D._h++;return}
  D[id]=(D[id]||0)+1;
  var B=A.bots[id]||(A.bots[id]={id:id,h:0,b:0,st:{},first:r.t,last:r.t,ips:new Map(),urls:new Map(),uas:new Map()});
  B.h++;B.b+=r.b;B.st[cls]=(B.st[cls]||0)+1;
  if(r.t<B.first)B.first=r.t;if(r.t>B.last)B.last=r.t;
  if(r.ip){var ic=B.ips.get(r.ip);if(ic!==undefined)B.ips.set(r.ip,ic+1);else if(B.ips.size<20000)B.ips.set(r.ip,1)}
  if(B.uas.size<20)B.uas.set(r.ua,(B.uas.get(r.ua)||0)+1);
  var p=normPath(r.p),u=B.urls.get(p);
  if(!u){u={h:0,last:0,first:r.t,st:{}};B.urls.set(p,u)}
  u.h++;if(r.t>u.last)u.last=r.t;if(r.t<u.first)u.first=r.t;u.st[r.s]=(u.st[r.s]||0)+1;
}
function detectFormat(sample){
  var ls=sample.split(/\r?\n/).filter(function(l){return l.trim()}).slice(0,30);
  if(ls.some(function(l){return /^#Fields:/i.test(l)}))return 'w3c';
  if(ls.length&&ls.filter(function(l){return l.trim().charAt(0)==='{'}).length>=ls.length*0.6)return 'json';
  return 'clf';
}
function makeLineHandler(){
  var fmt=null,F=null,pending=[];
  function handle(line){
    if(!line||!line.trim())return;
    if(line.charCodeAt(line.length-1)===13)line=line.slice(0,-1);
    if(fmt==='w3c'){
      if(line.charAt(0)==='#'){if(/^#Fields:/i.test(line)){F={};line.replace(/^#Fields:\s*/i,'').trim().split(/\s+/).forEach(function(k,i){F[k.toLowerCase()]=i})}return}
      A.lines++;var r=F?parseW3C(line,F):null;if(!r&&A.badEx.length<3)A.badEx.push(line.slice(0,160));ingest(r);return;
    }
    A.lines++;
    var r2=fmt==='json'?parseJSON(line):parseCLF(line);
    if(!r2&&A.badEx.length<3)A.badEx.push(line.slice(0,160));
    ingest(r2);
  }
  return {
    push:function(line){if(fmt){handle(line);return}pending.push(line);if(pending.length>=30)this.flush()},
    flush:function(){if(!fmt){fmt=detectFormat(pending.join('\n'));}var p=pending;pending=[];p.forEach(handle)},
    fmt:function(){return fmt}
  };
}
var busy=false;
async function readFile(file){
  var head=new Uint8Array(await file.slice(0,2).arrayBuffer()),gz=head[0]===0x1f&&head[1]===0x8b;
  var stream=file.stream(),counted=null;
  if(gz){
    if(!('DecompressionStream' in window))throw new Error('This browser cannot unzip '+file.name+'. Unzip it first.');
    var cnt=0,tick=new TransformStream({transform:function(ch,c){cnt+=ch.byteLength;c.enqueue(ch)}});
    stream=stream.pipeThrough(tick).pipeThrough(new DecompressionStream('gzip'));counted=function(){return cnt};
  }
  var reader=stream.pipeThrough(new TextDecoderStream()).getReader(),buf='',read=0,h=makeLineHandler(),n=0,before=A.lines;
  for(;;){
    var r=await reader.read();if(r.done)break;
    read+=r.value.length;buf+=r.value;
    var parts=buf.split('\n');buf=parts.pop();
    for(var i=0;i<parts.length;i++)h.push(parts[i]);
    if(++n%8===0){progress(file.name,counted?counted()/file.size:read/file.size);await new Promise(function(res){setTimeout(res,0)})}
  }
  if(buf)h.push(buf);h.flush();
  return {name:file.name,size:file.size,gz:gz,fmt:h.fmt(),lines:A.lines-before};
}
function progress(name,f){$('lg-prog').hidden=false;$('lg-prog-i').style.width=Math.min(100,Math.round(f*100))+'%';$('lg-prog-t').textContent='Reading '+name+' · '+fmtN(A.lines)+' lines · '+fmtN(A.ok-A.human.h)+' crawler requests'}
async function readFiles(list){
  if(busy){msg('Still reading the previous files. Wait a moment.');return}
  busy=true;msg('');
  var files=Array.prototype.slice.call(list);
  for(var i=0;i<files.length;i++){
    try{var info=await readFile(files[i]);A.files.push(info)}catch(e){msg('Could not read '+files[i].name+': '+(e.message||'unknown error'))}
  }
  busy=false;$('lg-prog').hidden=true;
  afterLoad();
}
function addText(text,name){
  var h=makeLineHandler(),before=A.lines;
  text.split('\n').forEach(function(l){h.push(l)});h.flush();
  A.files.push({name:name,size:new Blob([text]).size,gz:false,fmt:h.fmt(),lines:A.lines-before});
  afterLoad();
}
function afterLoad(){
  renderFiles();
  if(!A.ok){$('lg-rep').hidden=true;if(A.lines)msg('None of the '+fmtN(A.lines)+' lines could be read as a log entry. First line: '+(A.badEx[0]||''));return}
  if(A.bad&&A.bad/A.lines>0.2)msg(pct(A.bad,A.lines)+' of lines could not be parsed and were skipped. Example: '+A.badEx[0]);
  if(!S.focus||!focusIds(S.focus).some(function(id){return A.bots[id]}))S.focus=defaultFocus();
  S.ver=null;
  $('lg-rep').hidden=false;
  renderAll();
}

/* ---------- Focus ---------- */
var S={focus:'',scls:'3',cview:'never',url:{q:'',st:'',fo:'',sort:'h',shown:50},ver:null,cmpText:'',cmpSlash:false,findings:[]};
function focusIds(f){
  if(!f)return [];
  if(VIRTUAL[f]){var v=VIRTUAL[f];if(v.ids)return v.ids;return Object.keys(A.bots).filter(function(id){return BMAP[id].g===v.g})}
  return [f];
}
function defaultFocus(){
  if(A.bots['gb-mob']||A.bots['gb-desk'])return 'v-googlebot';
  var ids=Object.keys(A.bots).sort(function(a,b){return A.bots[b].h-A.bots[a].h});
  return ids[0]||'';
}
var mergeCache={};
function focusData(){
  var key=S.focus;if(mergeCache[key])return mergeCache[key];
  var ids=focusIds(key).filter(function(id){return A.bots[id]}),urls,h=0,st={};
  if(ids.length===1)urls=A.bots[ids[0]].urls;
  else{urls=new Map();ids.forEach(function(id){A.bots[id].urls.forEach(function(u,p){var m=urls.get(p);if(!m){m={h:0,last:0,first:u.first,st:{}};urls.set(p,m)}m.h+=u.h;if(u.last>m.last)m.last=u.last;if(u.first<m.first)m.first=u.first;for(var c in u.st)m.st[c]=(m.st[c]||0)+u.st[c]})})}
  ids.forEach(function(id){var B=A.bots[id];h+=B.h;for(var c in B.st)st[c]=(st[c]||0)+B.st[c]});
  return (mergeCache[key]={ids:ids,urls:urls,h:h,st:st});
}
function focusName(f){return VIRTUAL[f]?VIRTUAL[f].name:BMAP[f]?BMAP[f].name:''}

/* ---------- Rendering ---------- */
function renderAll(){mergeCache={};renderOverview();renderCrawlers();renderFocusSelect();renderFocus();renderVerifyNote()}
function renderFocus(){renderStatus();renderSections();buildUrlFilters();renderUrls();renderCompare()}
function renderFiles(){
  var F={clf:'Apache / Nginx',w3c:'W3C / IIS',json:'JSON lines'};
  $('lg-files').innerHTML=A.files.map(function(f){return '<div class="lg-file"><span class="ms" aria-hidden="true">description</span><div style="min-width:0"><b title="'+esc(f.name)+'">'+esc(f.name)+'</b><small>'+plural(f.lines,'line')+' · '+fmtB(f.size)+(f.gz?' gzipped':'')+'</small></div><span class="lg-pill lg-pill--dim">'+(F[f.fmt]||'Unknown')+'</span><span></span></div>'}).join('');
}
function tile(v,l,c){return '<div class="lg-tile'+(c?' lg-tile--'+c:'')+'"><b>'+v+'</b><span>'+l+'</span></div>'}
function sumG(g){return Object.keys(A.bots).filter(function(id){return BMAP[id].g===g}).reduce(function(s,id){return s+A.bots[id].h},0)}
function renderOverview(){
  var botH=A.ok-A.human.h,days=nDays();
  $('lg-meta').textContent=plural(A.files.length,'file')+' · '+fmtN(A.lines)+' lines'+(A.bad?' ('+fmtN(A.bad)+' skipped)':'')+' · '+dayKey(A.minT)+' to '+dayKey(A.maxT)+' · '+plural(days,'day');
  var gb=(A.bots['gb-mob']?A.bots['gb-mob'].h:0)+(A.bots['gb-desk']?A.bots['gb-desk'].h:0);
  var gbU=0,gbBad=0;
  if(gb){var fd=focusDataFor('v-googlebot');gbU=fd.urls.size;gbBad=fd.h-(fd.st['2']||0)}
  $('lg-stats').innerHTML=tile(fmtN(A.ok),'Requests in the log')+tile(pct(botH,A.ok),'Made by crawlers')+tile(fmtN(gb),'Googlebot requests',gb?'':'warn')+tile(fmtN(gbU),'URLs Googlebot requested')+tile(gb?pct(gbBad,gb):'–','Googlebot non-200',gb&&gbBad/gb>0.15?'warn':gb?'ok':'')+tile(fmtN(sumG('ai')),'AI crawler requests');
  renderDaily();
  S.findings=findings();
  var ic={error:'error',warn:'warning',info:'info',ok:'check_circle'};
  $('lg-findings').innerHTML=S.findings.map(function(f){return '<div class="lg-fd lg-fd--'+f[0]+'"><span class="ms" aria-hidden="true">'+ic[f[0]]+'</span><div>'+f[1]+'</div></div>'}).join('');
  $('lg-nav-bots').textContent=Object.keys(A.bots).length||'';
}
function focusDataFor(f){var s=S.focus;S.focus=f;var d=focusData();S.focus=s;return d}
function renderDaily(){
  var keys=[],t=Date.UTC(new Date(A.minT).getUTCFullYear(),new Date(A.minT).getUTCMonth(),new Date(A.minT).getUTCDate());
  for(;t<=A.maxT;t+=86400000)keys.push(dayKey(t));
  var weekly=keys.length>92,buckets=[];
  if(weekly){for(var i=0;i<keys.length;i+=7)buckets.push(keys.slice(i,i+7))}else buckets=keys.map(function(k){return [k]});
  var data=buckets.map(function(b){var o={};GORDER.forEach(function(g){o[g]=0});b.forEach(function(k){var D=A.days[k];if(!D)return;for(var id in D){if(id==='_h')continue;o[BMAP[id].g]+=D[id]}});o.tot=GORDER.reduce(function(s,g){return s+o[g]},0);o.k=b[0];return o});
  var max=Math.max.apply(null,data.map(function(d){return d.tot}).concat([1]));
  $('lg-daily-h').textContent='Crawler requests per '+(weekly?'week':'day');
  $('lg-daily').innerHTML=data.map(function(d){
    var tip=d.k+(weekly?' (week)':'')+': '+fmtN(d.tot)+' crawler requests'+GORDER.filter(function(g){return d[g]}).map(function(g){return '\n'+GROUPS[g]+': '+fmtN(d[g])}).join('');
    return '<div class="lg-stack" title="'+esc(tip)+'" style="height:'+Math.round(d.tot/max*100)+'%">'+GORDER.map(function(g){return d[g]?'<i class="c-'+g+'" style="height:'+(d[g]/d.tot*100)+'%"></i>':''}).join('')+'</div>';
  }).join('');
  var step=Math.max(1,Math.ceil(data.length/8));
  $('lg-daily-lab').innerHTML=data.map(function(d,i){return '<span>'+(i%step===0?d.k.slice(5):'')+'</span>'}).join('');
  $('lg-daily-leg').innerHTML=GORDER.filter(function(g){return sumG(g)}).map(function(g){return '<span><i class="c-'+g+'"></i>'+GROUPS[g]+' '+fmtN(sumG(g))+'</span>'}).join('');
}
function topParams(urls){var c={};urls.forEach(function(u,p){var q=p.indexOf('?');if(q<0)return;p.slice(q+1).split('&').forEach(function(kv){var k=decodeSafe(kv.split('=')[0]).toLowerCase();if(k)c[k]=(c[k]||0)+u.h})});return Object.keys(c).map(function(k){return [k,c[k]]}).sort(function(a,b){return b[1]-a[1]})}
function decodeSafe(s){try{return decodeURIComponent(s)}catch(_){return s}}
function codeList(st,limit){return Object.keys(st).sort(function(a,b){return st[b]-st[a]}).slice(0,limit||4).map(function(c){return '<span class="lg-code k'+c.charAt(0)+'">'+c+(st[c]>1?' ×'+fmtN(st[c]):'')+'</span>'}).join('')}
function findings(){
  var out=[],days=nDays();
  var gm=A.bots['gb-mob'],gd=A.bots['gb-desk'],gb=(gm?gm.h:0)+(gd?gd.h:0);
  if(days<7)out.push(['info','The log covers only '+plural(days,'day')+'. Crawl patterns need at least two weeks, ideally 30 days, before you judge which pages Googlebot ignores.']);
  if(!gb){out.push(['warn','<b>No Googlebot requests in this log.</b> Check that the log covers the main host, is not filtered by your host, and that a firewall is not blocking Googlebot.'])}
  else{
    var G=focusDataFor('v-googlebot'),st=G.st,r3=st['3']||0,r4=st['4']||0,r5=st['5']||0;
    if(r5){var urls5=[];G.urls.forEach(function(u,p){if(Object.keys(u.st).some(function(c){return c.charAt(0)==='5'}))urls5.push([p,u])});
      out.push(['error','<b>Googlebot got '+plural(r5,'server error')+' (5xx)</b> on '+plural(urls5.length,'URL')+'. Repeated 5xx responses make Google slow down crawling. Example: <code>'+esc(urls5.sort(function(a,b){return b[1].h-a[1].h})[0][0])+'</code>.'])}
    if(r3/gb>0.1)out.push(['warn','<b>'+pct(r3,gb)+' of Googlebot requests hit redirects.</b> Point internal links, canonicals and sitemaps straight at the final URLs so crawl goes to pages, not hops.']);
    else if(r3)out.push(['info',pct(r3,gb)+' of Googlebot requests hit redirects. That is a normal level.']);
    if(r4){var u4=[];G.urls.forEach(function(u,p){var n=0;for(var c in u.st)if(c.charAt(0)==='4')n+=u.st[c];if(n)u4.push([p,n])});u4.sort(function(a,b){return b[1]-a[1]});
      out.push([r4/gb>0.05?'warn':'info','<b>'+plural(u4.length,'URL')+' returned 4xx to Googlebot</b> ('+pct(r4,gb)+' of its requests). Most requested: <code>'+esc(u4[0][0])+'</code>. Redirect the ones that have links or traffic, and remove internal links to the rest.'])}
    var pq=0;G.urls.forEach(function(u,p){if(p.indexOf('?')>-1)pq+=u.h});
    if(pq/gb>0.15){var tp=topParams(G.urls).slice(0,4);out.push(['warn','<b>'+pct(pq,gb)+' of Googlebot crawl goes to URLs with parameters.</b> Most common: '+tp.map(function(x){return '<code>'+esc(x[0])+'</code>'}).join(', ')+'. Filters, sorting and tracking parameters are classic crawl waste.'])}
    var mob=gm?gm.h:0;
    out.push([mob/gb<0.6?'warn':'ok','<b>'+pct(mob,gb)+' smartphone, '+pct(gb-mob,gb)+' desktop Googlebot.</b> '+(mob/gb<0.6?'With mobile-first indexing most crawl should be smartphone. Check the indexing crawler in Search Console settings.':'As expected with mobile-first indexing.')]);
    var robots=0;['gb-mob','gb-desk','g-other','g-insp','gb-img'].forEach(function(id){var B=A.bots[id];if(B){var u=B.urls.get('/robots.txt');if(u)robots+=u.h}});
    if(!robots)out.push(['info','No Google crawler requested <code>/robots.txt</code> in this log. Google normally fetches it about once a day, so the log may be filtered or cover another host.']);
    var fo={};G.urls.forEach(function(u,p){var f=folderOf(p);fo[f]=(fo[f]||0)+u.h});var top=Object.keys(fo).sort(function(a,b){return fo[b]-fo[a]})[0];
    if(top&&fo[top]/gb>0.4)out.push(['info','<b>'+pct(fo[top],gb)+' of Googlebot requests go to <code>'+esc(top)+'</code>.</b> Check that this is where your most important pages are.']);
  }
  var ai=Object.keys(A.bots).filter(function(id){return BMAP[id].g==='ai'});
  if(ai.length){
    var aiH=ai.reduce(function(s,id){return s+A.bots[id].h},0),a403=ai.reduce(function(s,id){var u=0;A.bots[id].urls.forEach(function(x){u+=(x.st[403]||0)});return s+u},0);
    var top3=ai.sort(function(a,b){return A.bots[b].h-A.bots[a].h}).slice(0,4).map(function(id){return BMAP[id].name+' '+fmtN(A.bots[id].h)});
    out.push(['info','<b>AI crawlers made '+plural(aiH,'request')+'</b>: '+top3.join(', ')+'.']);
    if(a403/aiH>0.5)out.push(['warn','<b>'+pct(a403,aiH)+' of AI crawler requests got 403 Forbidden.</b> That is a firewall or CDN block, not robots.txt. If you want to appear in ChatGPT, Claude or Perplexity answers, allow their search crawlers. The <a href="../robots-txt-generator/">robots.txt generator</a> explains which is which.']);
  }else out.push(['info','No AI crawler requests found. Either they have not visited in this period, or a firewall or CDN blocks them before they reach the server.']);
  var seo=sumG('seo'),bt=A.ok-A.human.h;
  if(seo&&seo/bt>0.25)out.push(['info','SEO tool crawlers (Ahrefs, Semrush and others) make '+pct(seo,bt)+' of all crawler requests. They do not help rankings. Rate-limit or block them if they load the server.']);
  if(S.ver){
    var fake=S.ver.filter(function(v){return v.res==='fake'}),fh=fake.reduce(function(s,v){return s+v.h},0);
    if(fake.length)out.unshift(['error','<b>'+plural(fake.length,'IP')+' pretend to be a search engine crawler</b> ('+plural(fh,'request')+'). Their reverse DNS does not belong to the search engine. Block them at the firewall, and leave them out when you judge crawl volume.']);
    else out.unshift(['ok','<b>All checked crawler IPs verified.</b> Every request claiming to be Google, Bing or another verifiable search engine came from its real network.']);
  }
  var C=compare();
  if(C&&C.list)out.push([C.never.length/C.list>0.2?'warn':'info','<b>'+focusName(S.focus)+' did not request '+plural(C.never.length,'URL')+' of '+fmtN(C.list)+' in your list</b> ('+pct(C.never.length,C.list)+'). Check internal links and depth for those pages.']);
  return out;
}
function renderCrawlers(){
  var tot=A.ok-A.human.h,html='<thead><tr><th>Crawler</th><th class="n">Requests</th><th class="n">Share</th><th class="n">URLs</th><th>Status mix</th><th class="n">IPs</th><th>Last seen</th></tr></thead><tbody>';
  GORDER.forEach(function(g){
    var ids=Object.keys(A.bots).filter(function(id){return BMAP[id].g===g}).sort(function(a,b){return A.bots[b].h-A.bots[a].h});
    if(!ids.length)return;
    html+='<tr class="grp"><td colspan="7">'+GROUPS[g]+' · '+fmtN(sumG(g))+'</td></tr>';
    ids.forEach(function(id){
      var B=A.bots[id],b=BMAP[id];
      html+='<tr data-bot="'+id+'"'+(S.focus===id?' class="on"':'')+'><td><b>'+esc(b.name)+'</b>'+(b.sub?' <span class="lg-pill lg-pill--dim">'+SUB[b.sub]+'</span>':'')+'</td><td class="n">'+fmtN(B.h)+'</td><td class="n">'+pct(B.h,tot)+'</td><td class="n">'+fmtN(B.urls.size)+'</td><td><div class="lg-sbar lg-mini" title="'+esc(stTitle(B.st,B.h))+'">'+sbar(B.st,B.h)+'</div></td><td class="n">'+fmtN(B.ips.size)+'</td><td class="lg-fn">'+dt(B.last)+'</td></tr>';
    });
  });
  html+='<tr class="grp"><td colspan="7">Visitors and unidentified · '+fmtN(A.human.h)+'</td></tr></tbody>';
  $('lg-ctable').innerHTML=html;
}
function sbar(st,h){return ['2','3','4','5'].map(function(c){return st[c]?'<i class="s'+c+'" style="width:'+(st[c]/h*100)+'%"></i>':''}).join('')+(h-(st['2']||0)-(st['3']||0)-(st['4']||0)-(st['5']||0)>0?'<i class="sx" style="flex:1"></i>':'')}
function stTitle(st,h){return ['2','3','4','5'].filter(function(c){return st[c]}).map(function(c){return c+'xx '+pct(st[c],h)}).join(' · ')}
function renderFocusSelect(){
  var opts=[];
  Object.keys(VIRTUAL).forEach(function(k){if(focusIds(k).some(function(id){return A.bots[id]})&&!(VIRTUAL[k].g&&focusIds(k).length<2))opts.push([k,VIRTUAL[k].name])});
  Object.keys(A.bots).sort(function(a,b){return A.bots[b].h-A.bots[a].h}).forEach(function(id){opts.push([id,BMAP[id].name+' ('+fmtN(A.bots[id].h)+')'])});
  $('lg-focus').innerHTML=opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===S.focus?' selected':'')+'>'+esc(o[1])+'</option>'}).join('');
  var d=focusData();$('lg-focus-n').textContent=fmtN(d.h)+' requests · '+fmtN(d.urls.size)+' URLs';
  document.querySelectorAll('#lg-ctable tr[data-bot]').forEach(function(tr){tr.classList.toggle('on',tr.dataset.bot===S.focus)});
}
function renderStatus(){
  var d=focusData(),h=d.h,st=d.st;
  $('lg-sbar').innerHTML=sbar(st,h);
  var L={'2':'2xx success','3':'3xx redirect','4':'4xx client error','5':'5xx server error'};
  $('lg-sleg').innerHTML=['2','3','4','5'].map(function(c){return '<span><i class="s'+c+'"></i>'+L[c]+' '+fmtN(st[c]||0)+' ('+pct(st[c]||0,h)+')</span>'}).join('');
  $('lg-scls').innerHTML=['3','4','5'].map(function(c){return '<button type="button" data-c="'+c+'" aria-pressed="'+(S.scls===c)+'">'+c+'xx <span>'+fmtN(st[c]||0)+'</span></button>'}).join('');
  var rows=[];d.urls.forEach(function(u,p){var n=0;for(var k in u.st)if(k.charAt(0)===S.scls)n+=u.st[k];if(n)rows.push([p,n,u])});
  rows.sort(function(a,b){return b[1]-a[1]});
  $('lg-stbody').innerHTML=rows.length?rows.slice(0,100).map(function(r){return '<tr><td><div class="lg-url">'+esc(r[0])+'</div></td><td class="lg-fn" style="text-align:right">'+fmtN(r[1])+'</td><td><div class="lg-codes">'+codeList(r[2].st)+'</div></td><td class="lg-fn">'+dt(r[2].last)+'</td></tr>'}).join(''):'<tr><td colspan="4" class="lg-empty-row">No '+S.scls+'xx responses for this crawler.</td></tr>';
  $('lg-scount').textContent=rows.length>100?'Top 100 of '+fmtN(rows.length)+' URLs. The URL export has all of them.':rows.length?plural(rows.length,'URL'):'';
}
function folderOf(p){var q=p.split('?')[0],s=q.split('/').filter(Boolean);if(!s.length)return '/ (home)';if(s.length===1&&/\.[a-z0-9]{2,5}$/i.test(s[0]))return '/'+decodeSafe(s[0]);return '/'+decodeSafe(s[0])+'/'}
var TYPES=[['HTML pages',/^$/],['Images',/\.(jpe?g|png|gif|webp|avif|svg|ico|bmp)$/i],['JavaScript',/\.(m?js)$/i],['CSS',/\.css$/i],['Fonts',/\.(woff2?|ttf|otf|eot)$/i],['PDF and documents',/\.(pdf|docx?|xlsx?|pptx?)$/i],['XML, sitemaps and feeds',/\.(xml|rss|atom)$|\/feed\/?$/i],['JSON and APIs',/\.json$|\/wp-json\/|\/api\//i],['robots.txt',/^\/robots\.txt$/i],['Other files',/\.[a-z0-9]{2,5}$/i]];
function typeOf(p){var q=p.split('?')[0];for(var i=1;i<TYPES.length;i++)if(TYPES[i][1].test(q))return TYPES[i][0];return 'HTML pages'}
function hbars(el,rows,attr){
  var max=rows.length?Math.max.apply(null,rows.map(function(r){return r[1]})):1;
  el.innerHTML=rows.length?rows.map(function(r){return '<div class="lg-hb">'+(attr?'<button type="button" data-'+attr+'="'+esc(r[0])+'" title="'+esc(r[0])+'">'+esc(r[0])+'</button>':'<span class="lg-mono" style="font-size:12.5px;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc(r[0])+'">'+esc(r[0])+'</span>')+'<i style="width:'+Math.max(1,Math.round(r[1]/max*100))+'%"></i><em>'+fmtN(r[1])+'</em></div>'}).join(''):'<p class="lg-hint">No requests.</p>';
}
function renderSections(){
  var d=focusData(),fo={},ty={},pq=0,pu=0;
  d.urls.forEach(function(u,p){var f=folderOf(p);fo[f]=(fo[f]||0)+u.h;var t=typeOf(p);ty[t]=(ty[t]||0)+u.h;if(p.indexOf('?')>-1){pq+=u.h;pu++}});
  var fr=Object.keys(fo).map(function(k){return [k,fo[k]]}).sort(function(a,b){return b[1]-a[1]});
  hbars($('lg-folders'),fr.slice(0,14),'folder');
  if(fr.length>14)$('lg-folders').insertAdjacentHTML('beforeend','<p class="lg-hint" style="margin:4px 0 0">'+fmtN(fr.slice(14).reduce(function(s,r){return s+r[1]},0))+' more requests in '+(fr.length-14)+' smaller sections.</p>');
  hbars($('lg-types'),Object.keys(ty).map(function(k){return [k,ty[k]]}).sort(function(a,b){return b[1]-a[1]}));
  hbars($('lg-params'),topParams(d.urls).slice(0,8).map(function(x){return ['?'+x[0]+'=',x[1]]}));
  var rob=d.urls.get('/robots.txt'),once=0;d.urls.forEach(function(u){if(u.h===1)once++});
  var days=nDays();
  $('lg-skv').innerHTML=[[pct(pq,d.h),'of requests to URLs with parameters'],[fmtN(pu),'parameter URLs requested'],[pct(once,d.urls.size),'of URLs requested only once'],[rob?fmtN(rob.h):'0','robots.txt requests'],[(d.h/days).toFixed(d.h/days<10?1:0),'requests per day']].map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>'}).join('');
}
function buildUrlFilters(){
  var d=focusData(),fo={};d.urls.forEach(function(u,p){var f=folderOf(p);fo[f]=(fo[f]||0)+1});
  if(S.url.fo&&!fo[S.url.fo])S.url.fo='';
  $('lg-ufo').innerHTML='<option value="">All sections</option>'+Object.keys(fo).sort(function(a,b){return fo[b]-fo[a]}).slice(0,200).map(function(f){return '<option value="'+esc(f)+'">'+esc(f)+' ('+fmtN(fo[f])+')</option>'}).join('');
  $('lg-ufo').value=S.url.fo;$('lg-ust').value=S.url.st;$('lg-usort').value=S.url.sort;
}
function urlRows(){
  var d=focusData(),U=S.url,q=U.q.toLowerCase(),rows=[];
  d.urls.forEach(function(u,p){
    if(q&&p.toLowerCase().indexOf(q)<0)return;
    if(U.fo&&folderOf(p)!==U.fo)return;
    if(U.st==='q'){if(p.indexOf('?')<0)return}
    else if(U.st==='2'){if(Object.keys(u.st).some(function(c){return c.charAt(0)!=='2'}))return}
    else if(U.st&&!Object.keys(u.st).some(function(c){return c.charAt(0)===U.st}))return;
    rows.push([p,u]);
  });
  var s=U.sort;rows.sort(s==='h'?function(a,b){return b[1].h-a[1].h}:s==='l'?function(a,b){return a[1].h-b[1].h}:s==='r'?function(a,b){return b[1].last-a[1].last}:function(a,b){return a[1].last-b[1].last});
  return rows;
}
function renderUrls(){
  var rows=urlRows(),U=S.url;
  $('lg-utbody').innerHTML=rows.length?rows.slice(0,U.shown).map(function(r){return '<tr><td><div class="lg-url">'+esc(r[0])+'</div></td><td class="lg-fn" style="text-align:right">'+fmtN(r[1].h)+'</td><td><div class="lg-codes">'+codeList(r[1].st)+'</div></td><td class="lg-fn">'+dt(r[1].last)+'</td></tr>'}).join(''):'<tr><td colspan="4" class="lg-empty-row">No URLs match these filters.</td></tr>';
  $('lg-ucount').textContent=rows.length?'Showing '+fmtN(Math.min(U.shown,rows.length))+' of '+fmtN(rows.length):'';
  $('lg-umore').hidden=rows.length<=U.shown;
  $('lg-nav-urls').textContent=fmtN(focusData().urls.size);
}

/* ---------- Compare ---------- */
function cmpList(){
  var t=S.cmpText;if(!t.trim())return [];
  var locs=t.match(/<loc>\s*([^<]+?)\s*<\/loc>/gi),urls;
  if(locs)urls=locs.map(function(x){return x.replace(/<\/?loc>/gi,'').trim().replace(/&amp;/g,'&')});
  else urls=(t.match(/https?:\/\/[^\s,;"'<>|]+|^\/[^\s,;"'<>|]*/gim)||[]);
  var seen={},out=[];urls.forEach(function(u){u=u.replace(/[).\]]+$/,'');var p=normPath(u);if(!seen[p]){seen[p]=1;out.push(p)}});
  return out;
}
function ck(p){return S.cmpSlash?p.replace(/\/+(?=$|\?)/,''):p}
function compare(){
  var list=cmpList();if(!list.length||!A.ok)return null;
  var d=focusData(),crawled={},inList={};
  d.urls.forEach(function(u,p){crawled[ck(p)]=p});
  var never=[];list.forEach(function(p){inList[ck(p)]=1;if(!crawled[ck(p)])never.push(p)});
  var extra=[];d.urls.forEach(function(u,p){var t=typeOf(p);if(t!=='HTML pages')return;if(!inList[ck(p)])extra.push([p,u.h])});
  extra.sort(function(a,b){return b[1]-a[1]});
  var extraH=extra.reduce(function(s,x){return s+x[1]},0);
  return {list:list.length,never:never,extra:extra,extraH:extraH,h:d.h};
}
function renderCompare(){
  var n=cmpList().length;$('lg-cmp-n').textContent=n?plural(n,'unique URL')+' in the list.':'';
  var C=compare();
  $('lg-cbox').hidden=!C;
  $('lg-csub').innerHTML=C?'Your list has '+plural(C.list,'URL')+'. Compared with what <b>'+esc(focusName(S.focus))+'</b> requested in this log.':'Paste your sitemap or a list of indexable URLs in the <b>Compare with URLs</b> tab above to see which pages the focused crawler never requested.';
  if(!C)return;
  $('lg-cstats').innerHTML=tile(fmtN(C.list-C.never.length),'Requested at least once','ok')+tile(fmtN(C.never.length),'Never requested',C.never.length?'warn':'ok')+tile(pct(C.list-C.never.length,C.list),'Coverage of your list')+tile(fmtN(C.extra.length),'Crawled pages not in your list')+tile(pct(C.extraH,C.h),'Of requests went to those');
  document.querySelectorAll('#lg-cview button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.c===S.cview))});
  var never=S.cview==='never',L=never?C.never:C.extra;
  var note=never?'URLs from your list with no request from this crawler in the log period. Strengthen internal links to them, bring them closer to the home page, and check they are in the sitemap.':'HTML URLs the crawler requested that are not in your list, most requested first. Old URLs, parameters, redirects and pages missing from the sitemap show up here.';
  $('lg-ctbody').innerHTML='<tr><td class="lg-hint" colspan="2" style="background:var(--bg2)">'+note+'</td></tr>'+(L.length?L.slice(0,100).map(function(x){return never?'<tr><td colspan="2"><div class="lg-url">'+esc(x)+'</div></td></tr>':'<tr><td><div class="lg-url">'+esc(x[0])+'</div></td><td class="lg-fn" style="text-align:right">'+fmtN(x[1])+'</td></tr>'}).join(''):'<tr><td colspan="2" class="lg-empty-row">Nothing here.</td></tr>');
  $('lg-ccount').textContent=L.length>100?'Showing 100 of '+fmtN(L.length)+'. Download for the full list.':L.length?plural(L.length,'URL'):'';
  $('lg-cx').hidden=!L.length;
}

/* ---------- Verification ---------- */
function candidates(){
  var out=[];
  Object.keys(A.bots).forEach(function(id){var dm=verifyDomains(id);if(!dm)return;A.bots[id].ips.forEach(function(h,ip){out.push({ip:ip,id:id,h:h,dm:dm})})});
  var by={};out.forEach(function(c){var k=c.ip;if(!by[k])by[k]={ip:k,ids:[],h:0,dm:c.dm};by[k].ids.push(c.id);by[k].h+=c.h});
  return Object.keys(by).map(function(k){return by[k]}).sort(function(a,b){return b.h-a.h});
}
function renderVerifyNote(){
  var c=candidates();
  $('lg-vnote').textContent=c.length?plural(c.length,'unique IP')+' claim to be Google, Bing, Apple, Yandex or Baidu crawlers.'+(c.length>300?' The 300 with the most requests will be checked.':''):'No requests from crawlers that can be verified by DNS.';
  $('lg-vgo').disabled=!c.length;
  if(!S.ver){$('lg-vwrap').hidden=true;$('lg-vstat').textContent=''}
}
function expand6(ip){
  if(ip.indexOf('.')>-1){var v4=ip.slice(ip.lastIndexOf(':')+1).split('.').map(Number);ip=ip.slice(0,ip.lastIndexOf(':')+1)+((v4[0]<<8)|v4[1]).toString(16)+':'+((v4[2]<<8)|v4[3]).toString(16)}
  var parts=ip.split('::'),a=parts[0]?parts[0].split(':'):[],b=parts.length>1&&parts[1]?parts[1].split(':'):[];
  var fill=new Array(8-a.length-b.length).fill('0');
  return a.concat(parts.length>1?fill:[],b).map(function(x){return ('0000'+x).slice(-4).toLowerCase()}).join(':');
}
function revName(ip){
  if(ip.indexOf(':')<0)return ip.split('.').reverse().join('.')+'.in-addr.arpa';
  return expand6(ip).replace(/:/g,'').split('').reverse().join('.')+'.ip6.arpa';
}
async function doh(name,type){
  var r=await fetch('https://dns.google/resolve?name='+encodeURIComponent(name)+'&type='+type,{headers:{accept:'application/dns-json'}});
  if(!r.ok)throw new Error('DNS '+r.status);
  var j=await r.json(),want={PTR:12,A:1,AAAA:28}[type];
  return (j.Answer||[]).filter(function(a){return a.type===want}).map(function(a){return a.data.replace(/\.$/,'').toLowerCase()});
}
async function verifyOne(c){
  try{
    var ptr=await doh(revName(c.ip),'PTR');
    if(!ptr.length){c.res='fake';c.host='(no reverse DNS)';return}
    var host=ptr.filter(function(h){return c.dm.some(function(d){return h===d||h.slice(-d.length-1)==='.'+d})})[0];
    if(!host){c.res='fake';c.host=ptr[0];return}
    c.host=host;
    var v6=c.ip.indexOf(':')>-1,fwd=await doh(host,v6?'AAAA':'A');
    var me=v6?expand6(c.ip):c.ip;
    c.res=fwd.some(function(x){return (v6?expand6(x):x)===me})?'ok':'fake';
    if(c.res==='fake')c.host+=' (forward lookup does not match)';
  }catch(e){c.res='error';c.host='Lookup failed'}
}
async function runVerify(){
  var list=candidates().slice(0,300),done=0,btn=$('lg-vgo');
  if(!list.length)return;
  btn.disabled=true;S.ver=list;
  var q=list.slice(),workers=[];
  function step(){$('lg-vstat').textContent='Checked '+done+' of '+list.length;}
  for(var w=0;w<6;w++)workers.push((async function(){while(q.length){var c=q.shift();await verifyOne(c);done++;step()}})());
  step();
  await Promise.all(workers);
  btn.disabled=false;
  var fails=list.filter(function(c){return c.res==='error'}).length;
  $('lg-vstat').textContent='Done. '+list.filter(function(c){return c.res==='ok'}).length+' verified, '+list.filter(function(c){return c.res==='fake'}).length+' fake'+(fails?', '+fails+' failed (network or DNS blocked)':'')+'.';
  if(fails===list.length){S.ver=null;msg('DNS lookups failed. A network filter or extension may be blocking dns.google.')}
  renderVerifyTable();renderOverview();
}
function renderVerifyTable(){
  if(!S.ver){$('lg-vwrap').hidden=true;return}
  $('lg-vwrap').hidden=false;
  var order={fake:0,error:1,ok:2},L={ok:['ok','Verified'],fake:['error','Not genuine'],error:['dim','Lookup failed']};
  $('lg-vtbody').innerHTML=S.ver.slice().sort(function(a,b){return order[a.res]-order[b.res]||b.h-a.h}).map(function(c){return '<tr'+(c.res==='fake'?' class="s-error"':'')+'><td class="lg-url">'+esc(c.ip)+'</td><td>'+c.ids.map(function(id){return esc(BMAP[id].name)}).join(', ')+'</td><td class="lg-fn" style="text-align:right">'+fmtN(c.h)+'</td><td class="lg-url" style="color:var(--ink3)">'+esc(c.host||'')+'</td><td><span class="lg-pill lg-pill--'+L[c.res][0]+'">'+L[c.res][1]+'</span></td></tr>'}).join('');
}

/* ---------- Exports ---------- */
function exportUrls(){
  var rows=[['url','requests','status_codes','section','file_type','first_request','last_request']];
  urlRows().forEach(function(r){rows.push([r[0],r[1].h,Object.keys(r[1].st).map(function(c){return c+':'+r[1].st[c]}).join(' '),folderOf(r[0]),typeOf(r[0]),dt(r[1].first),dt(r[1].last)])});
  download('log-urls-'+S.focus+'.csv',csv(rows),'text/csv');
}
function exportBots(){
  var rows=[['crawler','group','type','requests','unique_urls','2xx','3xx','4xx','5xx','ips','bytes','first_seen','last_seen']];
  Object.keys(A.bots).sort(function(a,b){return A.bots[b].h-A.bots[a].h}).forEach(function(id){var B=A.bots[id],b=BMAP[id];rows.push([b.name,GROUPS[b.g],b.sub?SUB[b.sub]:'',B.h,B.urls.size,B.st['2']||0,B.st['3']||0,B.st['4']||0,B.st['5']||0,B.ips.size,B.b,dt(B.first),dt(B.last)])});
  rows.push(['Visitors and unidentified','','',A.human.h,'',A.human.st['2']||0,A.human.st['3']||0,A.human.st['4']||0,A.human.st['5']||0,'','','','']);
  download('log-crawlers.csv',csv(rows),'text/csv');
}
function exportDays(){
  var ids=Object.keys(A.bots).sort(function(a,b){return A.bots[b].h-A.bots[a].h});
  var rows=[['date'].concat(ids.map(function(id){return BMAP[id].name}),['visitors'])];
  Object.keys(A.days).sort().forEach(function(k){var D=A.days[k];rows.push([k].concat(ids.map(function(id){return D[id]||0}),[D._h||0]))});
  download('log-daily.csv',csv(rows),'text/csv');
}
function exportFind(){
  var rows=[['severity','finding']];S.findings.forEach(function(f){rows.push([f[0],f[1].replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')])});
  download('log-findings.csv',csv(rows),'text/csv');
}

/* ---------- Sample ---------- */
function sampleLog(){
  var seed=7;function rnd(){seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff}
  function pickA(a){return a[Math.floor(rnd()*a.length)]}
  var UA={
    mob:'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.204 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    desk:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.6778.204 Safari/537.36',
    img:'Googlebot-Image/1.0',
    bing:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36',
    gpt:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
    oai:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot',
    cgu:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
    claude:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    pplx:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    ahrefs:'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    semrush:'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
    human:['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36','Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1','Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15']
  };
  var pages=['/','/services/','/services/technical-seo/','/services/international-seo/','/services/site-migrations/','/about/','/contact/','/pricing/','/case-studies/','/blog/'];
  for(var i=1;i<=40;i++)pages.push('/blog/post-'+i+'/');
  var products=[];for(var j=1;j<=120;j++)products.push('/shop/product-'+j+'/');
  var params=[];['price','newest','popular'].forEach(function(s){for(var pg=1;pg<=12;pg++)params.push('/shop/?sort='+s+'&page='+pg)});['red','blue','black','green'].forEach(function(c){params.push('/shop/?filter_color='+c);params.push('/shop/?filter_color='+c+'&sort=price')});
  var old=[];for(var k=1;k<=25;k++)old.push('/old-blog/post-'+k+'/');
  var noslash=['/services','/about','/blog/post-3','/blog/post-7','/pricing'];
  var assets=['/wp-content/themes/site/style.css','/wp-content/themes/site/app.js','/wp-content/uploads/hero.webp'];
  function status(p,day,bot){
    if(p.indexOf('/old-blog/')===0)return 404;
    if(noslash.indexOf(p)>-1)return 301;
    if(day===9&&bot==='g'&&rnd()<0.12)return 503;
    if(bot==='ai403'&&rnd()<0.85)return 403;
    return 200;
  }
  function gbPath(){var r=rnd();if(r<0.30)return pickA(pages);if(r<0.55)return pickA(products.slice(0,60));if(r<0.78)return pickA(params);if(r<0.86)return pickA(old);if(r<0.93)return pickA(noslash);return pickA(assets)}
  var lines=[],start=Date.UTC(2026,9,23);
  function line(ip,t,p,s,ua){var d=new Date(t+3600000),M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],pad=function(n){return (n<10?'0':'')+n};
    lines.push(ip+' - - ['+pad(d.getUTCDate())+'/'+M[d.getUTCMonth()]+'/'+d.getUTCFullYear()+':'+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())+':'+pad(d.getUTCSeconds())+' +0100] "GET '+p+' HTTP/1.1" '+s+' '+(s===200?Math.floor(5000+rnd()*40000):s===301?0:612)+' "-" "'+ua+'"')}
  for(var day=0;day<14;day++){
    var base=start+day*86400000;
    function many(n,fn){for(var x=0;x<n;x++)fn(base+Math.floor(rnd()*86400000))}
    many(170+Math.floor(rnd()*40),function(t){var p=gbPath();line('66.249.66.'+Math.floor(1+rnd()*200),t,p,status(p,day,'g'),UA.mob)});
    many(22,function(t){var p=gbPath();line('66.249.79.'+Math.floor(1+rnd()*200),t,p,status(p,day,'g'),UA.desk)});
    many(10,function(t){line('66.249.66.'+Math.floor(1+rnd()*200),t,'/wp-content/uploads/img-'+Math.floor(rnd()*80)+'.webp',200,UA.img)});
    many(2,function(t){line('66.249.66.1',t,'/robots.txt',200,UA.mob)});
    many(1,function(t){line('66.249.66.1',t,'/sitemap_index.xml',200,UA.mob)});
    many(38,function(t){var p=gbPath();line(pickA(['157.55.39.','40.77.167.'])+Math.floor(1+rnd()*200),t,p,status(p,day,'b'),UA.bing)});
    many(55,function(t){var p=rnd()<0.5?pickA(pages):pickA(products);line('20.171.207.'+Math.floor(1+rnd()*200),t,p,status(p,day,'ai403'),UA.gpt)});
    many(30,function(t){var p=rnd()<0.6?pickA(pages):pickA(products);line('216.73.216.'+Math.floor(1+rnd()*200),t,p,status(p,day,'c'),UA.claude)});
    many(12,function(t){var p=pickA(pages);line('74.7.227.'+Math.floor(1+rnd()*200),t,p,200,UA.oai)});
    many(8,function(t){var p=pickA(pages);line('44.221.181.'+Math.floor(1+rnd()*200),t,p,200,UA.pplx)});
    many(5,function(t){var p=pickA(pages.slice(10));line('23.98.142.'+Math.floor(1+rnd()*200),t,p,200,UA.cgu)});
    many(48,function(t){var p=rnd()<0.5?pickA(pages):pickA(old.concat(params));line('54.36.148.'+Math.floor(1+rnd()*200),t,p,status(p,day,'a'),UA.ahrefs)});
    many(26,function(t){var p=pickA(pages.concat(products));line('85.208.98.'+Math.floor(1+rnd()*200),t,p,200,UA.semrush)});
    many(14,function(t){var p=pickA(pages.concat(products));line('185.191.171.'+Math.floor(1+rnd()*20),t,p,200,UA.mob)});
    many(280,function(t){var p=rnd()<0.7?pickA(pages):pickA(products.concat(assets));line(Math.floor(30+rnd()*190)+'.'+Math.floor(rnd()*255)+'.'+Math.floor(rnd()*255)+'.'+Math.floor(1+rnd()*254),t,p,status(p,day,'h'),pickA(UA.human))});
  }
  lines.sort(function(a,b){return a.slice(a.indexOf('[')).localeCompare(b.slice(b.indexOf('[')))});
  return lines.join('\n');
}
var SAMPLE_CMP=(function(){var u=['/','/services/','/services/technical-seo/','/services/international-seo/','/services/site-migrations/','/about/','/contact/','/pricing/','/case-studies/','/blog/'];for(var i=1;i<=40;i++)u.push('/blog/post-'+i+'/');for(var j=1;j<=120;j++)u.push('/shop/product-'+j+'/');return u.map(function(p){return 'https://example.com'+p}).join('\n')})();

/* ---------- Events ---------- */
function selectTab(w){['paste','cmp'].forEach(function(k){var on=k===w,t=$('lg-t-'+k);t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;$('lg-p-'+k).hidden=!on})}
function setFocus(f){S.focus=f;S.url.shown=100;S.url.fo='';renderFocusSelect();renderFocus();if(cmpList().length)renderOverview()}
function init(){
  var drop=$('lg-drop');
  $('lg-input').addEventListener('change',function(){if(this.files.length)readFiles(this.files);this.value=''});
  ['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over')})});
  ['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('over')})});
  drop.addEventListener('drop',function(ev){if(ev.dataTransfer&&ev.dataTransfer.files.length)readFiles(ev.dataTransfer.files)});
  $('lg-paste-go').addEventListener('click',function(){var t=$('lg-paste').value;if(!t.trim()){msg('Paste some log lines first.');return}msg('');addText(t,'pasted-'+(A.files.length+1)+'.log');$('lg-paste').value=''});
  $('lg-sample').addEventListener('click',function(){reset();uaCache.clear();S.focus='';S.ver=null;S.url={q:'',st:'',fo:'',sort:'h',shown:50};$('lg-uq').value='';S.cmpText=SAMPLE_CMP;$('lg-cmp').value=SAMPLE_CMP;addText(sampleLog(),'access-sample.log');$('lg-rep').scrollIntoView({behavior:'smooth',block:'start'})});
  $('lg-clear').addEventListener('click',function(){reset();S.focus='';S.ver=null;S.cmpText='';$('lg-cmp').value='';msg('');renderFiles();$('lg-rep').hidden=true;renderCompare()});
  $('lg-t-paste').addEventListener('click',function(){selectTab('paste')});
  $('lg-t-cmp').addEventListener('click',function(){selectTab('cmp')});
  document.querySelector('.lg-tabs').addEventListener('keydown',function(e){if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;var n=$('lg-t-paste').getAttribute('aria-selected')==='true'?'cmp':'paste';selectTab(n);$('lg-t-'+n).focus()});
  var ct;$('lg-cmp').addEventListener('input',function(){var v=this.value;clearTimeout(ct);ct=setTimeout(function(){S.cmpText=v;renderCompare();if(A.ok)renderOverview()},300)});
  $('lg-cmp-slash').addEventListener('change',function(){S.cmpSlash=this.checked;renderCompare();if(A.ok)renderOverview()});
  $('lg-cmp-file').addEventListener('change',function(){var f=this.files[0];if(!f)return;var r=new FileReader();r.onload=function(){$('lg-cmp').value=r.result;S.cmpText=r.result;renderCompare();if(A.ok)renderOverview()};r.readAsText(f);this.value=''});
  $('lg-ctable').addEventListener('click',function(e){var tr=e.target.closest('tr[data-bot]');if(!tr)return;setFocus(tr.dataset.bot);document.querySelector('.lg-focus').scrollIntoView({behavior:'smooth',block:'start'})});
  $('lg-focus').addEventListener('change',function(){setFocus(this.value)});
  $('lg-scls').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.scls=b.dataset.c;renderStatus()});
  $('lg-folders').addEventListener('click',function(e){var b=e.target.closest('[data-folder]');if(!b)return;S.url.fo=b.dataset.folder;S.url.shown=100;buildUrlFilters();renderUrls();$('lg-urls').scrollIntoView({behavior:'smooth',block:'start'})});
  var uq;$('lg-uq').addEventListener('input',function(){var v=this.value;clearTimeout(uq);uq=setTimeout(function(){S.url.q=v.trim();S.url.shown=100;renderUrls()},150)});
  [['lg-ust','st'],['lg-ufo','fo'],['lg-usort','sort']].forEach(function(x){$(x[0]).addEventListener('change',function(){S.url[x[1]]=this.value;S.url.shown=100;renderUrls()})});
  $('lg-umore').addEventListener('click',function(){S.url.shown+=300;renderUrls()});
  $('lg-cview').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.cview=b.dataset.c;renderCompare()});
  $('lg-cx').addEventListener('click',function(){var C=compare();if(!C)return;var L=S.cview==='never'?C.never:C.extra.map(function(x){return x[0]});download(S.cview==='never'?'never-requested.txt':'crawled-not-in-list.txt',L.join('\n')+'\n')});
  $('lg-vgo').addEventListener('click',runVerify);
  $('lg-x-urls').addEventListener('click',exportUrls);
  $('lg-x-bots').addEventListener('click',exportBots);
  $('lg-x-days').addEventListener('click',exportDays);
  $('lg-x-find').addEventListener('click',exportFind);
  if('IntersectionObserver' in window){
    var links={};document.querySelectorAll('#lg-nav a').forEach(function(a){links[a.getAttribute('href').slice(1)]=a});
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting)Object.keys(links).forEach(function(k){links[k].classList.toggle('on',k===x.target.id)})})},{rootMargin:'-30% 0px -60% 0px'});
    document.querySelectorAll('.lg-sec').forEach(function(s){io.observe(s)});
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

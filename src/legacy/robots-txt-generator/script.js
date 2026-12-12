(function(){
'use strict';
var $=function(id){return document.getElementById(id)};

/* ---------- Crawler data ---------- */
var CATS={
  search:{label:'AI search',sub:'Cited as a source in AI answers',color:'var(--rb-ok)'},
  user:{label:'User-triggered',sub:'When a user shares your link',color:'var(--rb-info)'},
  train:{label:'Model training',sub:'Training future AI models',color:'var(--rb-warn)'}
};
var BOTS=[
  {t:'OAI-SearchBot',co:'OpenAI',cat:'search',d:'ChatGPT search results and source links'},
  {t:'Claude-SearchBot',co:'Anthropic',cat:'search',d:'Search index for Claude'},
  {t:'PerplexityBot',co:'Perplexity',cat:'search',d:'Index for Perplexity answers'},
  {t:'DuckAssistBot',co:'DuckDuckGo',cat:'search',d:'AI answers in DuckDuckGo search'},
  {t:'ChatGPT-User',co:'OpenAI',cat:'user',d:'Opens a page when a user asks',soft:true},
  {t:'Claude-User',co:'Anthropic',cat:'user',d:'Opens a page when a user asks'},
  {t:'Perplexity-User',co:'Perplexity',cat:'user',d:'Opens a page when a user asks',soft:true},
  {t:'MistralAI-User',co:'Mistral',cat:'user',d:'Le Chat opens a page on request'},
  {t:'GPTBot',co:'OpenAI',cat:'train',d:'Training GPT models'},
  {t:'ClaudeBot',co:'Anthropic',cat:'train',d:'Training Claude models'},
  {t:'Google-Extended',co:'Google',cat:'train',d:'Gemini training and Gemini apps (not AI Overviews)'},
  {t:'Applebot-Extended',co:'Apple',cat:'train',d:'Training Apple Intelligence models'},
  {t:'Meta-ExternalAgent',co:'Meta',cat:'train',d:'Training Llama models and Meta AI'},
  {t:'CCBot',co:'Common Crawl',cat:'train',d:'Open dataset used by many AI models'},
  {t:'Amazonbot',co:'Amazon',cat:'train',d:'Alexa and Amazon AI services'},
  {t:'Bytespider',co:'ByteDance',cat:'train',d:'Training ByteDance (TikTok) models'}
];
var CLASSIC=[
  {t:'Googlebot',co:'Google',d:'Google Search, AI Overviews and AI Mode'},
  {t:'Bingbot',co:'Microsoft',d:'Bing search and Microsoft Copilot'}
];
var DEPRECATED={'anthropic-ai':'ClaudeBot','claude-web':'ClaudeBot / Claude-User'};
var NSEARCH=BOTS.filter(function(b){return b.cat==='search'}).length;

var PLATFORMS={
  wordpress:{dis:['/wp-admin/'],allow:['/wp-admin/admin-ajax.php'],sitemap:'/sitemap_index.xml',hint:'admin-ajax.php stays open because themes and plugins call it on the front end.'},
  woocommerce:{dis:['/wp-admin/','/cart/','/checkout/','/my-account/','/*?add-to-cart=','/*?orderby='],allow:['/wp-admin/admin-ajax.php'],sitemap:'/sitemap_index.xml',hint:'If your store uses translated slugs (for example /warenkorb/ or /kasse/), edit the paths.'},
  static:{dis:[],allow:[],sitemap:'/sitemap.xml',hint:'Only add folders you really want crawlers to skip.'},
  custom:null
};
var DEFHINT='Exceptions inside disallowed folders.';
var PRESETS={
  all:function(){return true},
  notrain:function(b){return b.cat!=='train'},
  none:function(){return false}
};

/* ---------- Helpers ---------- */
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function lines(v){return v.split(/\r?\n/).map(function(s){return s.trim()}).filter(Boolean)}
function cleanHost(v){
  v=(v||'').trim().toLowerCase();
  if(!v)return '';
  v=v.replace(/^[a-z]+:\/\//,'').replace(/[\/?#].*$/,'').replace(/:\d+$/,'');
  return /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(v)?v:'';
}
var toastT;
function toast(msg){var t=$('rb-toast');t.lastElementChild.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on')},2200)}
function copyText(txt){
  if(navigator.clipboard&&window.isSecureContext){return navigator.clipboard.writeText(txt)}
  return new Promise(function(res,rej){var ta=document.createElement('textarea');ta.value=txt;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');res()}catch(e){rej(e)}document.body.removeChild(ta)});
}
function note(type,html){
  var ic={ok:'check_circle',info:'info',warn:'warning',crit:'error'}[type];
  return '<div class="rb-note rb-note--'+type+'"><span class="ms" aria-hidden="true">'+ic+'</span><div>'+html+'</div></div>';
}
function highlight(txt){
  return txt.split('\n').map(function(l){
    if(/^\s*#/.test(l))return '<span class="c">'+esc(l)+'</span>';
    var m=l.match(/^([A-Za-z-]+)(\s*:\s*)(.*)$/);
    if(!m)return esc(l);
    var k=m[1].toLowerCase(),cls=k==='disallow'?'kd':(k==='allow'?'ka':'k');
    return '<span class="'+cls+'">'+esc(m[1])+'</span>'+esc(m[2])+esc(m[3]);
  }).join('\n');
}
function names(list){return list.map(function(b){return '<code>'+b.t+'</code>'}).join(', ')}

/* ---------- Generator ---------- */
var S={platform:'wordpress',sitemapTouched:false,bots:{}};
BOTS.forEach(function(b){S.bots[b.t]=true});

function renderBots(){
  var html='';
  ['search','user','train'].forEach(function(c){
    var C=CATS[c];
    html+='<div class="rb-cat"><div class="rb-cat-h"><b><span class="rb-dot" style="background:'+C.color+'"></span>'+C.label+'</b><small>'+C.sub+'</small></div>';
    BOTS.filter(function(b){return b.cat===c}).forEach(function(b){
      var on=S.bots[b.t];
      html+='<div class="rb-bot"><div class="rb-bot-i"><span class="rb-bot-n">'+b.t+'</span><span class="rb-bot-d"><b>'+b.co+'</b> · '+b.d+'</span></div>'+
        '<button type="button" class="rb-sw" role="switch" data-bot="'+b.t+'" aria-checked="'+on+'" aria-label="'+b.t+'"><span>'+(on?'Allowed':'Blocked')+'</span><i></i></button></div>';
    });
    html+='</div>';
  });
  $('g-bots').innerHTML=html;
}
function currentPreset(){
  for(var k in PRESETS){
    if(BOTS.every(function(b){return S.bots[b.t]===PRESETS[k](b)}))return k;
  }
  return null;
}
function syncPresetButtons(){
  var p=currentPreset();
  document.querySelectorAll('.rb-preset').forEach(function(btn){btn.setAttribute('aria-pressed',String(btn.dataset.preset===p))});
}
function applyPlatform(p,keepPaths){
  S.platform=p;$('g-platform').value=p;
  var P=PLATFORMS[p];
  if(P&&!keepPaths){$('g-dis').value=P.dis.join('\n');$('g-allow').value=P.allow.join('\n')}
  $('g-plat-hint').textContent=P?P.hint:DEFHINT;
  suggestSitemap();
}
function suggestSitemap(){
  if(S.sitemapTouched)return;
  var h=cleanHost($('g-domain').value),P=PLATFORMS[S.platform];
  $('g-sitemap').value=h&&P?'https://'+h+P.sitemap:'';
}

function build(){
  var host=cleanHost($('g-domain').value);
  var dis=lines($('g-dis').value),allow=lines($('g-allow').value),maps=lines($('g-sitemap').value);
  var base=dis.map(function(p){return 'Disallow: '+p}).concat(allow.map(function(p){return 'Allow: '+p}));
  if(!base.length)base=['Allow: /'];
  var out=['# robots.txt'+(host?' for '+host:''),'# Generated with vukstojkovic.com/robots-txt-generator/','','# All crawlers (Google, Bing and everyone else)','User-agent: *'].concat(base);
  var allowed=BOTS.filter(function(b){return S.bots[b.t]}),blocked=BOTS.filter(function(b){return !S.bots[b.t]});
  if($('g-explicit').checked&&allowed.length){
    out.push('','# AI crawlers: allowed');
    allowed.forEach(function(b){out.push('User-agent: '+b.t)});
    out=out.concat(base);
  }
  if(blocked.length){
    out.push('','# AI crawlers: blocked');
    blocked.forEach(function(b){out.push('User-agent: '+b.t)});
    out.push('Disallow: /');
  }
  if(maps.length){out.push('');maps.forEach(function(m){out.push('Sitemap: '+m)})}
  var txt=out.join('\n')+'\n';
  $('g-code').innerHTML=highlight(txt);
  $('g-lines').textContent=out.length+' lines';
  S.txt=txt;
  validate(host,dis,allow,maps,blocked);
  syncPresetButtons();
}
function validate(host,dis,allow,maps,blocked){
  var n=[];
  var badPath=dis.concat(allow).filter(function(p){return !/^[\/*]/.test(p)});
  if(dis.some(function(p){return p==='/'||p==='/*'}))n.push(note('crit','<b>You are blocking the whole site</b> for every crawler, Google included. Remove <code>/</code> from the disallowed paths unless this is a staging site.'));
  if(badPath.length)n.push(note('crit','Paths must start with <code>/</code> or <code>*</code>: '+badPath.map(function(p){return '<code>'+esc(p)+'</code>'}).join(', ')));
  if(dis.some(function(p){return /^\/wp-(content|includes)\/?$/.test(p)}))n.push(note('warn','Disallowing <code>/wp-content/</code> or <code>/wp-includes/</code> blocks CSS and JavaScript, so Google cannot render the page properly.'));
  var badMap=maps.filter(function(m){return !/^https?:\/\/[^\s\/]+\.[^\s\/]+/i.test(m)});
  if(badMap.length)n.push(note('crit','A sitemap must be a full URL, for example <code>https://'+esc(host||'example.com')+'/sitemap.xml</code>.'));
  else if(host&&maps.some(function(m){return cleanHost(m)!==host}))n.push(note('warn','The sitemap is on a different host than <code>'+esc(host)+'</code>. Check that this is deliberate (www vs. non-www, for example).'));
  if(!maps.length)n.push(note('info','Add a sitemap so Google and AI crawlers find every page faster.'));
  var bs=blocked.filter(function(b){return b.cat==='search'}),bu=blocked.filter(function(b){return b.cat==='user'}),bt=blocked.filter(function(b){return b.cat==='train'});
  if(bs.length)n.push(note('warn','<b>AI search blocked:</b> '+names(bs)+'. The site will not be a source in those AI answers.'));
  if(bu.some(function(b){return b.soft}))n.push(note('info','ChatGPT-User and Perplexity-User act on a user\'s request and, by their own documentation, may not follow robots.txt.'));
  if(bt.some(function(b){return b.t==='Google-Extended'}))n.push(note('info','Google-Extended does not affect Google Search or AI Overviews, only Gemini training and Gemini apps.'));
  if(!blocked.length)n.push(note('ok','<b>Every AI crawler has access.</b> The best setup for visibility in ChatGPT, Claude, Gemini and Perplexity.'));
  else if(!bs.length&&!bu.length&&bt.length)n.push(note('ok','<b>AI search has access.</b> You can be cited, and the blocked models cannot train on your content.'));
  $('g-notes').innerHTML=n.join('');
}

/* ---------- Parser and checker ---------- */
function parseRobots(text){
  var res={groups:[],sitemaps:[],issues:[],other:{}};
  text=text.replace(/^﻿/,'');
  if(/<\s*(!doctype|html|head|body)\b/i.test(text))res.issues.push(['crit','This looks like an HTML page, not a robots.txt. If your site serves it like this, crawlers see no rules at all.']);
  var cur=null,lastUA=false;
  text.split(/\r?\n/).forEach(function(raw,i){
    var line=raw.replace(/#.*$/,'').trim();
    if(!line)return;
    var m=line.match(/^([A-Za-z][A-Za-z_-]*)\s*:\s*(.*)$/);
    if(!m){res.issues.push(['warn','Line '+(i+1)+' is not valid: <code>'+esc(line.slice(0,60))+'</code>']);return}
    var k=m[1].toLowerCase(),v=m[2].trim();
    if(k==='user-agent'){
      if(!cur||!lastUA){cur={agents:[],rules:[],line:i+1};res.groups.push(cur)}
      cur.agents.push(v.toLowerCase());lastUA=true;return;
    }
    if(k==='allow'||k==='disallow'){
      if(!cur)res.issues.push(['warn','The rule on line '+(i+1)+' comes before any <code>User-agent</code> line, so crawlers ignore it.']);
      else cur.rules.push({type:k,path:v});
      lastUA=false;return;
    }
    if(k==='sitemap'){res.sitemaps.push(v);return}
    lastUA=false;
    if(k==='crawl-delay'){res.other.crawl=true;return}
    if(k==='noindex'||k==='nofollow'){res.other.noindex=true;return}
    if(k==='host'||k==='clean-param'){res.other.yandex=true;return}
    if(k==='useragent'||k==='user_agent')res.issues.push(['crit','Line '+(i+1)+': it is spelled <code>User-agent</code> (with a hyphen), otherwise crawlers do not recognise the group.']);
    else if(k==='dissallow'||k==='disalow')res.issues.push(['crit','Line '+(i+1)+': typo, the directive is <code>Disallow</code>.']);
    else res.issues.push(['warn','Unknown directive <code>'+esc(m[1])+'</code> on line '+(i+1)+'.']);
  });
  return res;
}
var reCache={};
function patMatch(pat,path){
  var re=reCache[pat];
  if(!re){
    var end=/\$$/.test(pat),p=end?pat.slice(0,-1):pat;
    re=new RegExp('^'+p.split('*').map(function(s){return s.replace(/[.+?^${}()|[\]\\]/g,'\\$&')}).join('.*')+(end?'$':''));
    reCache[pat]=re;
  }
  return re.test(path);
}
function isAllowed(rules,path){
  var best=null;
  rules.forEach(function(r){
    if(!r.path)return;
    if(!patMatch(r.path,path))return;
    var len=r.path.length;
    if(!best||len>best.len||(len===best.len&&r.type==='allow'))best={len:len,type:r.type};
  });
  return !best||best.type==='allow';
}
function groupsFor(parsed,token){
  var t=token.toLowerCase();
  var g=parsed.groups.filter(function(x){return x.agents.indexOf(t)>-1});
  if(g.length)return {groups:g,via:token};
  g=parsed.groups.filter(function(x){return x.agents.indexOf('*')>-1});
  return {groups:g,via:g.length?'*':null};
}
function evalBot(parsed,token){
  var r=groupsFor(parsed,token),rules=[];
  r.groups.forEach(function(g){rules=rules.concat(g.rules)});
  var root=isAllowed(rules,'/'),page=isAllowed(rules,'/example-page/');
  var st=(!root&&!page)?'bad':((!root||!page)?'mid':'ok');
  var limited=rules.some(function(x){return x.type==='disallow'&&x.path});
  return {status:st,via:r.via,limited:limited};
}
function pill(st,limited){
  if(st==='bad')return '<span class="rb-pill rb-pill--bad">Blocked</span>';
  if(st==='mid')return '<span class="rb-pill rb-pill--mid">Partly blocked</span>';
  return '<span class="rb-pill rb-pill--ok">Allowed</span>'+(limited?'<small>with exceptions</small>':'');
}
function viaText(v,token){
  if(v==='*')return 'Falls back to <code>User-agent: *</code>';
  if(v)return 'Own group <code>'+esc(token)+'</code>';
  return 'No rules, everything allowed';
}
var lastParsed=null;
function runCheck(){
  var text=$('c-text').value;
  if(!text.trim()){$('c-out').innerHTML='<div class="rb-empty"><span class="ms" aria-hidden="true">content_paste</span><b>Nothing to check yet</b>Paste the contents of your robots.txt first.</div>';$('c-detail').innerHTML='';return}
  var P=parseRobots(text);lastParsed=P;
  var res={};
  CLASSIC.concat(BOTS).forEach(function(b){res[b.t]=evalBot(P,b.t)});
  var findings=[];
  P.issues.filter(function(x){return x[0]==='crit'}).forEach(function(x){findings.push(note('crit',x[1]))});
  if(res.Googlebot.status!=='ok')findings.push(note('crit','<b>Googlebot is '+(res.Googlebot.status==='bad'?'blocked':'partly blocked')+'.</b> Without it there is no Google Search and no AI Overviews.'));
  if(res.Bingbot.status==='bad')findings.push(note('crit','<b>Bingbot is blocked.</b> You lose Bing search and Microsoft Copilot.'));
  var bS=BOTS.filter(function(b){return b.cat==='search'&&res[b.t].status!=='ok'});
  var bU=BOTS.filter(function(b){return b.cat==='user'&&res[b.t].status!=='ok'});
  var bT=BOTS.filter(function(b){return b.cat==='train'&&res[b.t].status!=='ok'});
  if(bS.length)findings.push(note('warn','<b>AI search cannot read the site:</b> '+names(bS)+'. You will not be cited as a source in those tools.'));
  if(bU.length)findings.push(note('warn','<b>AI assistants cannot open the site on request:</b> '+names(bU)+'.'));
  if(bT.length)findings.push(note('info','Training is blocked for '+names(bT)+'. That is a business choice and does not directly affect citations in AI search.'));
  var dep=[];P.groups.forEach(function(g){g.agents.forEach(function(a){if(DEPRECATED[a]&&dep.indexOf(a)<0)dep.push(a)})});
  if(dep.length)findings.push(note('warn','Outdated crawler names: '+dep.map(function(a){return '<code>'+esc(a)+'</code> (now '+DEPRECATED[a]+')'}).join(', ')+'. These rules no longer do anything.'));
  if(!P.sitemaps.length)findings.push(note('warn','No <code>Sitemap</code> line. Add one so crawlers find every page faster.'));
  else{var bad=P.sitemaps.filter(function(m){return !/^https?:\/\//i.test(m)});if(bad.length)findings.push(note('crit','A sitemap must be a full URL with https://: '+bad.map(function(m){return '<code>'+esc(m)+'</code>'}).join(', ')))}
  if(P.other.noindex)findings.push(note('warn','Google stopped supporting <code>Noindex</code> in robots.txt in 2019. Use a meta robots tag or X-Robots-Tag header instead.'));
  if(P.other.crawl)findings.push(note('info','Google ignores <code>Crawl-delay</code>. Some other crawlers respect it.'));
  if(P.other.yandex)findings.push(note('info','<code>Host</code> and <code>Clean-param</code> are Yandex-only directives. Other crawlers ignore them.'));
  P.issues.filter(function(x){return x[0]!=='crit'}).forEach(function(x){findings.push(note(x[0],x[1]))});
  if(!P.groups.length&&!P.issues.length)findings.push(note('info','The file has no <code>User-agent</code> group, so every crawler may access everything.'));
  var okAi=BOTS.filter(function(b){return res[b.t].status==='ok'}).length;
  if(!findings.some(function(f){return /rb-note--(crit|warn)/.test(f)}))findings.unshift(note('ok','<b>All good.</b> Google, Bing and AI search can all access the site.'));
  var gOk=res.Googlebot.status==='ok';

  var sum='<div class="rb-step-h"><span class="rb-step-n">02</span><h2>Result</h2></div>'+
    '<div class="rb-stats">'+
      '<div class="rb-tile '+(gOk?'rb-tile--ok':'rb-tile--err')+'"><b>'+(gOk?'Yes':'No')+'</b><span>Google has access</span></div>'+
      '<div class="rb-tile '+(bS.length?'rb-tile--err':'rb-tile--ok')+'"><b>'+(NSEARCH-bS.length)+'/'+NSEARCH+'</b><span>AI search crawlers allowed</span></div>'+
      '<div class="rb-tile"><b>'+okAi+'/'+BOTS.length+'</b><span>AI crawlers allowed in total</span></div>'+
    '</div><p class="rb-meta">'+P.groups.length+' rule group'+(P.groups.length===1?'':'s')+' · '+P.sitemaps.length+' sitemap line'+(P.sitemaps.length===1?'':'s')+'</p>'+
    '<div class="rb-notes">'+findings.join('')+'</div>'+
    '<div class="rb-actions" style="margin-top:16px"><button type="button" class="rb-btn rb-btn--acc" id="c-import"><span class="ms" aria-hidden="true">tune</span>Fix it in the generator</button></div>';
  $('c-out').innerHTML=sum;
  $('c-import').addEventListener('click',importToGen);

  var rows='<div class="rb-step"><div class="rb-step-h"><span class="rb-step-n">03</span><h2>Status per crawler</h2><p>How each crawler reads your robots.txt, using Google\'s matching rules.</p></div><div class="rb-tablewrap"><table class="rb-table"><thead><tr><th>Crawler</th><th>Status</th><th>Rule group used</th></tr></thead><tbody>';
  rows+='<tr class="grp"><td colspan="3">Search engines</td></tr>';
  CLASSIC.forEach(function(b){var r=res[b.t];rows+='<tr><td><code>'+b.t+'</code><small>'+b.co+' · '+b.d+'</small></td><td>'+pill(r.status,r.limited)+'</td><td>'+viaText(r.via,b.t)+'</td></tr>'});
  ['search','user','train'].forEach(function(c){
    rows+='<tr class="grp"><td colspan="3">'+CATS[c].label+'</td></tr>';
    BOTS.filter(function(b){return b.cat===c}).forEach(function(b){var r=res[b.t];rows+='<tr><td><code>'+b.t+'</code><small>'+b.co+' · '+b.d+'</small></td><td>'+pill(r.status,r.limited)+'</td><td>'+viaText(r.via,b.t)+'</td></tr>'});
  });
  rows+='</tbody></table></div></div>';
  $('c-detail').innerHTML=rows;
  S.lastRes=res;
}
function importToGen(){
  var P=lastParsed;if(!P)return;
  var star=P.groups.filter(function(g){return g.agents.indexOf('*')>-1}),dis=[],allow=[];
  star.forEach(function(g){g.rules.forEach(function(r){if(!r.path)return;(r.type==='disallow'?dis:allow).push(r.path)})});
  applyPlatform('custom',true);
  $('g-dis').value=dis.join('\n');$('g-allow').value=allow.join('\n');
  S.sitemapTouched=true;$('g-sitemap').value=P.sitemaps.join('\n');
  if(!cleanHost($('g-domain').value)&&P.sitemaps.length){var h=cleanHost(P.sitemaps[0]);if(h)$('g-domain').value=h}
  BOTS.forEach(function(b){S.bots[b.t]=S.lastRes[b.t].status!=='bad'});
  renderBots();build();selectTab('gen');
  $('tool').scrollIntoView({behavior:'smooth',block:'start'});
  toast('Rules copied into the generator');
}

var SAMPLE=['User-agent: *','Disallow: /wp-admin/','Allow: /wp-admin/admin-ajax.php','','User-agent: GPTBot','User-agent: OAI-SearchBot','Disallow: /','','User-agent: anthropic-ai','User-agent: Claude-Web','Disallow: /','','User-agent: PerplexityBot','Disallow: /','','Crawl-delay: 10',''].join('\n');

/* ---------- Tabs ---------- */
function selectTab(which){
  ['gen','chk'].forEach(function(k){
    var on=k===which,t=$('tab-'+k);
    t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;
    $('panel-'+k).hidden=!on;
  });
  try{history.replaceState(null,'',which==='chk'?'#check':location.pathname+location.search)}catch(e){}
}

/* ---------- Events ---------- */
function init(){
  renderBots();
  applyPlatform('wordpress');
  build();
  $('g-domain').addEventListener('input',function(){suggestSitemap();build()});
  $('g-platform').addEventListener('change',function(){applyPlatform(this.value);build()});
  ['g-dis','g-allow'].forEach(function(id){$(id).addEventListener('input',function(){if(S.platform!=='custom'){S.platform='custom';$('g-platform').value='custom';$('g-plat-hint').textContent=DEFHINT}build()})});
  $('g-sitemap').addEventListener('input',function(){S.sitemapTouched=this.value.trim()!=='';build()});
  $('g-explicit').addEventListener('change',build);
  $('g-bots').addEventListener('click',function(e){
    var sw=e.target.closest('.rb-sw');if(!sw)return;
    var t=sw.dataset.bot;S.bots[t]=!S.bots[t];
    sw.setAttribute('aria-checked',String(S.bots[t]));sw.firstElementChild.textContent=S.bots[t]?'Allowed':'Blocked';
    build();
  });
  $('g-presets').addEventListener('click',function(e){
    var b=e.target.closest('.rb-preset');if(!b)return;
    var f=PRESETS[b.dataset.preset];BOTS.forEach(function(x){S.bots[x.t]=f(x)});
    renderBots();build();
  });
  $('g-copy').addEventListener('click',function(){copyText(S.txt).then(function(){toast('robots.txt copied')},function(){toast('Copy failed, select the text manually')})});
  $('g-dl').addEventListener('click',function(){
    var a=document.createElement('a'),u=URL.createObjectURL(new Blob([S.txt],{type:'text/plain;charset=utf-8'}));
    a.href=u;a.download='robots.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);
    toast('robots.txt downloaded');
  });
  $('tab-gen').addEventListener('click',function(){selectTab('gen')});
  $('tab-chk').addEventListener('click',function(){selectTab('chk')});
  document.querySelector('.rb-tabs').addEventListener('keydown',function(e){
    if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;
    var next=$('tab-gen').getAttribute('aria-selected')==='true'?'chk':'gen';selectTab(next);$('tab-'+next).focus();
  });
  $('c-run').addEventListener('click',runCheck);
  $('c-sample').addEventListener('click',function(){$('c-text').value=SAMPLE;runCheck()});
  if(location.hash==='#check')selectTab('chk');
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

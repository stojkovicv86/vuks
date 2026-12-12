(function(){
'use strict';
var $=function(id){return document.getElementById(id)};

/* ---------- Code lists ---------- */
function toSet(s){var o={};s.split(' ').forEach(function(x){o[x]=1});return o}
var L=toSet('aa ab ae af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu');
var R=toSet('ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw');
var DEPR={iw:'he','in':'id',ji:'yi',jw:'jv',mo:'ro'};
var THREE={eng:'en',deu:'de',ger:'de',fra:'fr',fre:'fr',spa:'es',ita:'it',por:'pt',nld:'nl',dut:'nl',srp:'sr',hrv:'hr',bos:'bs',slv:'sl',pol:'pl',ces:'cs',cze:'cs',rus:'ru',ukr:'uk',jpn:'ja',zho:'zh',chi:'zh',kor:'ko',ara:'ar',tur:'tr',swe:'sv',dan:'da',nor:'no',fin:'fi',ell:'el',gre:'el',hun:'hu',ron:'ro',rum:'ro',bul:'bg',heb:'he',slk:'sk',slo:'sk',lit:'lt',lav:'lv',est:'et',mkd:'mk',mac:'mk'};
var REG2LANG={us:'en',gb:'en',au:'en',nz:'en',at:'de',mx:'es',cz:'cs',dk:'da',jp:'ja',cn:'zh',gr:'el',rs:'sr',ua:'uk',cl:'es',pe:'es',ve:'es',uy:'es',py:'es',ec:'es',ru:'ru'};

function canon(l,s,r){return l+(s?'-'+s.charAt(0).toUpperCase()+s.slice(1):'')+(r?'-'+r.toUpperCase():'')}
function bad(raw,msg,fix){return {ok:false,sev:'error',canon:String(raw).trim().toLowerCase(),msg:msg,fix:fix||null}}
var vcache={};
function vcode(raw){var k=String(raw);return vcache[k]||(vcache[k]=checkCode(k))}
function checkCode(raw){
  var s=raw.trim();
  if(!s)return bad(s,'Empty hreflang value.');
  var lo=s.toLowerCase();
  if(lo==='x-default')return {ok:true,canon:'x-default',xd:true};
  if(/^x[\s_]?-?[\s_]?default$/.test(lo)||lo==='default')return bad(s,'Write it exactly as x-default.','x-default');
  if(lo.indexOf('_')>-1){var alt=checkCode(lo.replace(/_/g,'-'));return bad(s,'Use a hyphen, not an underscore.',alt.ok?alt.canon:null)}
  var p=lo.split('-');
  if(p.length>3)return bad(s,'Too many parts. Use language, optional script and optional region, like zh-Hant-TW.');
  var lang=p[0];
  if(!/^[a-z]{2,3}$/.test(lang))return bad(s,'The first part must be a two-letter ISO 639-1 language code.');
  if(lang.length===3){var t=THREE[lang],fx=null;if(t){var a2=checkCode([t].concat(p.slice(1)).join('-'));if(a2.ok)fx=a2.canon}return bad(s,'Google expects two-letter ISO 639-1 language codes, not three-letter ones.',fx)}
  if(!L[lang]){
    if(p.length===2&&L[p[1]]&&R[lang])return bad(s,'Language and region are reversed.',canon(p[1],null,lang));
    if(R[lang])return bad(s,'"'+lang.toUpperCase()+'" is a region, not a language. hreflang must start with a language code.',(p.length===1&&REG2LANG[lang])?canon(REG2LANG[lang],null,lang):null);
    return bad(s,'"'+lang+'" is not an ISO 639-1 language code.');
  }
  var script=null,region=null;
  for(var i=1;i<p.length;i++){
    var x=p[i];
    if(/^[a-z]{4}$/.test(x)&&i===1){script=x;continue}
    if(/^[a-z]{2}$/.test(x)&&!region){region=x;continue}
    if(/^\d{3}$/.test(x)&&!region)return {ok:true,sev:'warn',canon:lang+(script?'-'+script.charAt(0).toUpperCase()+script.slice(1):'')+'-'+x,msg:'"'+x+'" is a UN M.49 region. It is valid BCP 47, but Google only supports two-letter ISO 3166-1 regions, so it may be ignored.',fix:canon(lang,script,null)};
    return bad(s,'"'+x+'" is not a valid script or region subtag.');
  }
  if(region&&!R[region]){
    if(region==='uk')return bad(s,'UK is not an ISO 3166-1 code. The United Kingdom is GB.',canon(lang,script,'gb'));
    if(region==='xk')return {ok:true,sev:'warn',canon:canon(lang,script,'xk'),msg:'XK (Kosovo) is a user-assigned code, not part of ISO 3166-1. Search engines may not recognise it.'};
    if(region==='eu'||region==='un'||region==='ww'||region==='la')return bad(s,'"'+region.toUpperCase()+'" is not a country. Regions must be ISO 3166-1 country codes. For a pan-regional version use the language alone or x-default.',canon(lang,script,null));
    return bad(s,'"'+region.toUpperCase()+'" is not an ISO 3166-1 country code.');
  }
  if(DEPR[lang])return {ok:true,sev:'warn',canon:canon(lang,script,region),msg:'"'+lang+'" is a deprecated code.',fix:canon(DEPR[lang],script,region)};
  return {ok:true,canon:canon(lang,script,region)};
}
function langOf(c){return c.split('-')[0]}

/* ---------- Helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function isUrl(v){return /^(https?:)?\/\//i.test(v)||/^\/[^\s]*$/.test(v)}
function isCodeish(v){return /^(x-default|[a-z]{2,3}(?:[-_][a-z0-9]{2,8}){0,2})$/i.test(v)}
function frac(rows,i,fn){var n=0,m=0;for(var r=0;r<rows.length;r++){var v=rows[r][i];if(v==null||v===''||v==='-'||v==='—')continue;n++;if(fn(v))m++}return n?m/n:0}
var toastT;
function toast(msg){var t=$('hv-toast');t.lastElementChild.textContent=msg;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on')},2200)}
function download(name,text,type){
  var a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:(type||'text/plain')+';charset=utf-8'}));
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);
  toast(name+' downloaded');
}
function csvCell(v){v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csv(rows){return '﻿'+rows.map(function(r){return r.map(csvCell).join(',')}).join('\r\n')+'\r\n'}
function xmlEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}

/* ---------- Parsing ---------- */
function detectDelim(t){
  var head=t.split(/\r?\n/).slice(0,8).join('\n'),c={',':0,';':0,'\t':0},q=false;
  for(var i=0;i<head.length;i++){var ch=head[i];if(ch==='"')q=!q;else if(!q&&ch in c)c[ch]++}
  if(c['\t']>0&&c['\t']>=c[',']&&c['\t']>=c[';'])return '\t';
  return c[';']>c[',']?';':',';
}
function parseCSV(t){
  var d=detectDelim(t),rows=[],row=[],f='',q=false,i=0,n=t.length;
  while(i<n){
    var ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){f+='"';i+=2;continue}q=false;i++;continue}f+=ch;i++;continue}
    if(ch==='"'&&f.trim()===''){q=true;f='';i++;continue}
    if(ch===d){row.push(f);f='';i++;continue}
    if(ch==='\r'){i++;continue}
    if(ch==='\n'){row.push(f);rows.push(row);row=[];f='';i++;continue}
    f+=ch;i++;
  }
  if(f!==''||row.length){row.push(f);rows.push(row)}
  return rows.map(function(r){return r.map(function(s){s=s.trim();return (s==='-'||s==='—')?'':s})}).filter(function(r){return r.some(Boolean)});
}
function parseXML(t){
  var doc=new DOMParser().parseFromString(t,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('The XML could not be parsed. Check that it is a complete sitemap.');
  if(doc.getElementsByTagNameNS('*','sitemapindex').length)throw new Error('This is a sitemap index. Load the child sitemap that contains the hreflang entries.');
  var urls=doc.getElementsByTagNameNS('*','url'),anns=[],pages=[];
  for(var i=0;i<urls.length;i++){
    var u=urls[i],loc='',links=[];
    for(var c=u.firstElementChild;c;c=c.nextElementSibling){
      if(c.localName==='loc')loc=c.textContent.trim();
      else if(c.localName==='link'&&(c.getAttribute('rel')||'').toLowerCase()==='alternate'&&c.hasAttribute('hreflang'))links.push([c.getAttribute('hreflang'),(c.getAttribute('href')||'').trim()]);
    }
    if(!loc)continue;
    pages.push(loc);
    links.forEach(function(l){anns.push({src:loc,code:l[0],tgt:l[1],row:i+1})});
  }
  if(!urls.length)throw new Error('No <url> entries found in this XML.');
  return {anns:anns,pages:pages,n:urls.length};
}

/* ---------- State ---------- */
var S={kind:null,rows:[],header:false,layout:'pairs',roles:[],xml:null,name:'',res:null,view:'issues',lv:'all',type:'',q:'',shown:100,cshown:20,onlyBad:false};
var ROLES={pairs:[['ignore','Ignore'],['page','Page URL'],['code','Hreflang'],['target','Alternate URL'],['plang','Page language']],matrix:[['ignore','Ignore'],['code','Hreflang (header)']]};

function msg(t){var m=$('hv-msg');if(!t){m.hidden=true;return}m.textContent=t;m.hidden=false}

function load(text,name){
  msg('');
  text=String(text||'').replace(/^﻿/,'');
  if(!text.trim()){msg('The file is empty.');return}
  S.name=name||'pasted data';$('hv-file').textContent=S.name;
  S.view='issues';S.lv='all';S.type='';S.q='';$('hv-q').value='';S.shown=100;S.cshown=20;
  var tr=text.trim();
  if(/^<(\?xml|urlset|sitemapindex)/i.test(tr)||/<urlset[\s>]/i.test(tr.slice(0,800))){
    try{S.xml=parseXML(tr)}catch(e){msg(e.message);return}
    S.kind='xml';S.rows=[];
  }else{
    var rows=parseCSV(text);
    if(!rows.length){msg('No rows found.');return}
    var w=rows.reduce(function(m,r){return Math.max(m,r.length)},0);
    if(w<2){msg('Only one column found. The file needs at least a page URL and its hreflang data.');return}
    rows.forEach(function(r){while(r.length<w)r.push('')});
    S.kind='csv';S.rows=rows;S.xml=null;
    autoDetect();
  }
  $('hv-step2').hidden=false;$('hv-step3').hidden=false;
  renderMap();run();
}

function autoDetect(){
  var rows=S.rows,h=rows[0],body=rows.slice(1,201),w=h.length;
  // Matrix: two or more columns with code-like headers and URL values
  var mcols=[];for(var i=0;i<w;i++){if(isCodeish(h[i])&&!isUrl(h[i])&&frac(body,i,isUrl)>=0.6)mcols.push(i)}
  if(mcols.length>=2){
    S.layout='matrix';S.header=true;
    S.roles=h.map(function(x,i){return mcols.indexOf(i)>-1?'code':'ignore'});
    return;
  }
  S.layout='pairs';
  S.header=!h.some(function(v){return /^https?:\/\//i.test(v)});
  guessPairRoles();
}
function guessPairRoles(){
  var rows=S.rows,h=S.header?rows[0]:[],body=(S.header?rows.slice(1):rows).slice(0,200),w=rows[0].length;
  var roles=[],urlCols=[],codeCols=[];
  for(var i=0;i<w;i++){
    roles.push('ignore');
    var name=(h[i]||'').toLowerCase().trim();
    if(/hreflang\s*\d+\s*url$/.test(name)){roles[i]='target';continue}
    if(/hreflang\s*\d+$/.test(name)){roles[i]='code';continue}
    var u=frac(body,i,isUrl),c=frac(body,i,isCodeish);
    if(u>=0.6)urlCols.push({i:i,n:name});
    else if(c>=0.6)codeCols.push({i:i,n:name});
  }
  var hasPairs=roles.indexOf('target')>-1;
  if(urlCols.length){
    var src=urlCols.filter(function(c){return /^(address|url|page|page.?url|source|from|loc|location)$/.test(c.n)||/page|source|address/.test(c.n)})[0]||urlCols[0];
    roles[src.i]='page';
    if(!hasPairs){
      var rest=urlCols.filter(function(c){return c!==src});
      var tg=rest.filter(function(c){return /target|href|alternate|alt|^to$|url/.test(c.n)})[0]||rest[0];
      if(tg)roles[tg.i]='target';
    }
  }
  if(!hasPairs&&codeCols.length){
    var hc=codeCols.filter(function(c){return /hreflang|href.?lang|alternate.?lang|alt.?lang/.test(c.n)})[0];
    var pl=codeCols.filter(function(c){return c!==hc&&/lang|locale|language/.test(c.n)&&!/hreflang/.test(c.n)})[0];
    if(!hc){hc=codeCols[codeCols.length-1];if(codeCols.length>1&&!pl)pl=codeCols[0]}
    roles[hc.i]='code';
    if(pl&&pl!==hc)roles[pl.i]='plang';
  }
  S.roles=roles;
}

/* ---------- Mapping UI ---------- */
function renderMap(){
  var box=$('hv-map'),m=$('hv-map-msg');
  if(S.kind==='xml'){
    $('hv-layout-box').hidden=true;$('hv-header-l').hidden=true;box.hidden=true;
    $('hv-step2-p').textContent='XML sitemap detected. Each <loc> is a page and each xhtml:link one of its annotations.';
    m.textContent=S.xml.n+' <url> entries, '+S.xml.anns.length+' hreflang links.';
    return;
  }
  $('hv-layout-box').hidden=false;$('hv-header-l').hidden=false;box.hidden=false;
  $('hv-step2-p').textContent='Detected automatically. Change the layout or any column role if something was guessed wrong.';
  $('hv-layout').value=S.layout;$('hv-header').checked=S.header;$('hv-header').disabled=S.layout==='matrix';
  var rows=S.rows,h=S.header?rows[0]:null,body=(S.header?rows.slice(1):rows).slice(0,6),opts=ROLES[S.layout];
  var html='<table class="hv-map"><thead><tr>';
  S.roles.forEach(function(r,i){
    html+='<th class="r-'+r+'"><select data-col="'+i+'" aria-label="Role of column '+(i+1)+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(o[0]===r?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select><span class="hv-colname">'+(h?esc(h[i]||'(no name)'):'Column '+(i+1))+'</span></th>';
  });
  html+='</tr></thead><tbody>';
  body.forEach(function(row){html+='<tr>'+row.map(function(v,i){return '<td class="r-'+S.roles[i]+'" title="'+esc(v)+'">'+esc(v)+'</td>'}).join('')+'</tr>'});
  html+='</tbody></table>';
  box.innerHTML=html;
  m.innerHTML=mapSummary();
}
function mapSummary(){
  var R=S.roles,cnt=function(r){return R.filter(function(x){return x===r}).length};
  var rowsN=S.rows.length-(S.header?1:0);
  if(S.layout==='matrix'){
    var c=cnt('code');
    if(c<2)return '<span style="color:var(--hv-err)">Pick at least two hreflang columns. Each column header is used as the hreflang code.</span>';
    return rowsN+' page sets, '+c+' language columns. Every URL in a row is checked as if it carries the whole row as annotations.';
  }
  if(!cnt('page'))return '<span style="color:var(--hv-err)">Pick the Page URL column.</span>';
  var c2=cnt('code'),t=cnt('target');
  if(!c2||!t)return '<span style="color:var(--hv-err)">Pick at least one Hreflang and one Alternate URL column.</span>';
  if(c2!==t)return '<span style="color:var(--hv-err)">'+c2+' Hreflang and '+t+' Alternate URL columns. They are paired left to right, so the counts must match.</span>';
  return rowsN+' rows, '+(c2===1?'one annotation per row':c2+' hreflang pairs per row, paired left to right')+'.'+(cnt('page')>1?' Only the first Page URL column is used.':'');
}

/* ---------- Collect annotations ---------- */
function collect(){
  if(S.kind==='xml')return {anns:S.xml.anns,pages:S.xml.pages,incomplete:[]};
  var out={anns:[],pages:[],incomplete:[]},R=S.roles,rows=S.rows,off=S.header?1:0,h=rows[0];
  if(S.layout==='matrix'){
    var cols=[];R.forEach(function(r,i){if(r==='code')cols.push(i)});
    if(cols.length<2)return null;
    for(var r=1;r<rows.length;r++){
      var cells=[],srcs=[];cols.forEach(function(i){var u=rows[r][i];if(u){cells.push({code:h[i],url:u});if(srcs.indexOf(u)<0)srcs.push(u)}});
      srcs.forEach(function(su){out.pages.push(su);cells.forEach(function(b){out.anns.push({src:su,code:b.code,tgt:b.url,row:r+1})})});
    }
    return out;
  }
  var page=R.indexOf('page'),pl=R.indexOf('plang'),codes=[],tgts=[];
  R.forEach(function(x,i){if(x==='code')codes.push(i);if(x==='target')tgts.push(i)});
  if(page<0||!codes.length||codes.length!==tgts.length)return null;
  for(var j=off;j<rows.length;j++){
    var row=rows[j],src=row[page];
    if(!src){continue}
    out.pages.push(src);
    for(var k=0;k<codes.length;k++){
      var c=row[codes[k]],t=row[tgts[k]];
      if(!c&&!t)continue;
      if(!c||!t){out.incomplete.push({src:src,code:c,tgt:t,row:j+1});continue}
      out.anns.push({src:src,code:c,tgt:t,pl:pl>-1?row[pl]:'',row:j+1});
    }
  }
  return out;
}

/* ---------- URL keys ---------- */
var O={};
function readOpts(){O={slash:$('hv-o-slash').checked,proto:$('hv-o-proto').checked,www:$('hv-o-www').checked,ci:$('hv-o-ci').checked}}
function mkKey(u,o){
  var s=u.replace(/#.*$/,'');
  try{
    var x=new URL(s),host=x.hostname.toLowerCase();
    if(o.www)host=host.replace(/^www\./,'');
    var path=x.pathname;if(o.ci)path=path.toLowerCase();
    if(o.slash&&path.length>1)path=path.replace(/\/+$/,'');
    return (o.proto?'':x.protocol)+'//'+host+(x.port?':'+x.port:'')+path+x.search;
  }catch(e){return s}
}
var LOOSE={slash:1,proto:1,www:1,ci:1};
function looseDiff(a,b){
  var d=[];
  try{var x=new URL(a),y=new URL(b);
    if(x.protocol!==y.protocol)d.push('protocol');
    if(x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')&&x.hostname!==y.hostname)d.push('www');
    var p=x.pathname,q=y.pathname;
    if(p.replace(/\/+$/,'')===q.replace(/\/+$/,'')&&p!==q)d.push('trailing slash');
    else if(p.toLowerCase()===q.toLowerCase()&&p!==q)d.push('letter case');
  }catch(e){}
  return d.join(' and ');
}

/* ---------- Analysis ---------- */
var TYPES={
  'invalid-code':['error','Invalid code'],
  'no-return':['error','Missing return link'],
  'conflict':['error','Conflicting targets'],
  'inconsistent':['error','Inconsistent mapping'],
  'relative':['error','Relative URL'],
  'incomplete':['error','Incomplete row'],
  'code-warning':['warn','Questionable code'],
  'no-self':['warn','Missing self-reference'],
  'no-data':['warn','Target has no data'],
  'protocol':['warn','HTTP alternate'],
  'no-xdefault':['info','No x-default'],
  'duplicate':['info','Duplicate annotation']
};
function analyze(){
  var data=collect();
  if(!data)return null;
  readOpts();
  var F=[],seen={},U={},P={},parent={},base=null;
  var baseIn=$('hv-base').value.trim();
  if(baseIn){try{base=new URL(/^https?:\/\//i.test(baseIn)?baseIn:'https://'+baseIn).origin}catch(e){}}
  if(!base){var all=data.anns.map(function(a){return a.src}).concat(data.anns.map(function(a){return a.tgt}),data.pages);for(var i=0;i<all.length;i++){if(/^https?:\/\//i.test(all[i])){try{base=new URL(all[i]).origin}catch(e){}break}}}
  function add(type,pk,code,tk,detail,ck){
    var key=type+'|'+pk+'|'+code+'|'+tk;if(seen[key])return;seen[key]=1;
    F.push({sev:TYPES[type][0],type:type,page:pk?U[pk]||pk:'',pk:pk,code:code||'',target:tk?U[tk]||tk:'',detail:detail,ck:ck===undefined?pk:ck});
  }
  function node(raw){
    var v=raw.trim(),rel=false;
    if(/^\/\//.test(v)){v='https:'+v;rel=true}
    else if(!/^https?:\/\//i.test(v)){rel=true;if(base)v=base+(v.charAt(0)==='/'?'':'/')+v}
    var k=mkKey(v,O);if(!U[k])U[k]=v;
    if(!(k in parent))parent[k]=k;
    return {k:k,rel:rel,raw:raw};
  }
  function find(k){while(parent[k]!==k){parent[k]=parent[parent[k]];k=parent[k]}return k}
  function union(a,b){a=find(a);b=find(b);if(a!==b)parent[a]=b}
  function page(k){return P[k]||(P[k]={k:k,anns:[],pl:'',by:{},tset:{}})}

  data.pages.forEach(function(raw){var n=node(raw);page(n.k)});
  var codeUse={},relSeen={},nAnn=0;
  data.incomplete.forEach(function(a){var n=node(a.src);page(n.k);add('incomplete',n.k,a.code,'',(a.code?'Hreflang '+esc(a.code)+' has no alternate URL':'An alternate URL has no hreflang code')+' (row '+a.row+').')});
  data.anns.forEach(function(a){
    var s=node(a.src),t=node(a.tgt),v=vcode(a.code);nAnn++;
    var p=page(s.k);
    if(a.pl&&!p.pl)p.pl=a.pl;
    union(s.k,t.k);
    var cu=codeUse[a.code]||(codeUse[a.code]={n:0,pk:s.k,v:v,ukHint:false});cu.n++;
    if(v.canon==='uk'&&/\/(en-)?uk(\/|$|-)|\.co\.uk/i.test(a.tgt))cu.ukHint=true;
    if(s.rel&&!relSeen[s.k]){relSeen[s.k]=1;add('relative',s.k,'','','Page URL <code>'+esc(a.src)+'</code> is not absolute. hreflang annotations must use fully qualified URLs.')}
    if(t.rel)add('relative',s.k,a.code,t.k,'<code>'+esc(a.tgt)+'</code> is not absolute. Use the full URL with protocol and host.');
    if(/^http:\/\//i.test(U[t.k])&&/^https:\/\//i.test(U[s.k]))add('protocol',s.k,a.code,t.k,'An HTTPS page points to an HTTP alternate. That URL usually redirects, and hreflang to a redirect is ignored.');
    p.anns.push({c:v.canon,ok:v.ok,xd:!!v.xd,t:t.k,raw:a.code});
    p.tset[t.k]=1;
  });
  // Code findings, aggregated per written value
  Object.keys(codeUse).forEach(function(raw){
    var u=codeUse[raw],v=u.v,times=' Used '+u.n+' time'+(u.n===1?'':'s')+'.';
    if(!v.ok)add('invalid-code',u.pk,raw,'',esc(v.msg)+(v.fix?' Use <code>'+esc(v.fix)+'</code>.':'')+times,'');
    else if(v.sev)add('code-warning',u.pk,raw,'',esc(v.msg)+(v.fix?' Consider <code>'+esc(v.fix)+'</code>.':'')+times,'');
    if(u.ukHint)add('code-warning',u.pk,raw,'','<code>uk</code> is the code for Ukrainian, but the URLs look British. For the United Kingdom use <code>en-GB</code>.'+times,'');
  });

  // Per page checks
  var keys=Object.keys(P);
  keys.forEach(function(k){
    var p=P[k],by={},self=false;
    p.anns.forEach(function(a){
      var g=by[a.c]||(by[a.c]={});
      if(g[a.t])add('duplicate',k,a.raw,a.t,'The same annotation appears more than once on this page.');
      g[a.t]=(g[a.t]||0)+1;
      if(a.t===k)self=true;
    });
    p.by=by;
    Object.keys(by).forEach(function(c){
      var ts=Object.keys(by[c]);
      if(ts.length>1)add('conflict',k,c,'',(c==='x-default'?'More than one x-default on this page: ':'<code>'+esc(c)+'</code> points to '+ts.length+' different URLs: ')+ts.map(function(t){return '<code>'+esc(U[t])+'</code>'}).join(', ')+'. Only one can be used.');
    });
    if(p.anns.length&&!self)add('no-self',k,'','','This page lists '+Object.keys(p.tset).length+' alternate'+(Object.keys(p.tset).length===1?'':'s')+' but not itself. Google asks every version to include a self-referencing annotation.');
  });

  // Clusters and expected URL per code
  var CL={};
  Object.keys(parent).forEach(function(k){var r=find(k);(CL[r]||(CL[r]={id:r,members:[],votes:{},exp:{},codes:{}})).members.push(k)});
  keys.forEach(function(k){
    var cl=CL[find(k)];
    P[k].anns.forEach(function(a){
      var v=cl.votes[a.c]||(cl.votes[a.c]={});
      v[a.t]=(v[a.t]||0)+1+(a.t===k?0.5:0);
      cl.codes[a.c]=a.ok;
    });
  });
  Object.keys(CL).forEach(function(r){
    var cl=CL[r];
    Object.keys(cl.votes).forEach(function(c){
      var v=cl.votes[c],best=null;
      Object.keys(v).forEach(function(t){if(best===null||v[t]>v[best])best=t});
      cl.exp[c]=best;
    });
    // URL labelled as two languages
    var langs={};
    Object.keys(cl.exp).forEach(function(c){if(c==='x-default'||!cl.codes[c])return;var u=cl.exp[c];(langs[u]||(langs[u]={}))[langOf(c)]=c});
    Object.keys(langs).forEach(function(u){var ls=Object.keys(langs[u]);if(ls.length>1)add('inconsistent',u,'','','This URL is used as '+ls.map(function(l){return '<code>'+esc(langs[u][l])+'</code>'}).join(' and ')+' at the same time. One URL can serve several regions of one language, not different languages.',u)});
  });

  // Mapping consistency, page language and return links
  var noData={},nearPair={},looseKnown={};
  keys.forEach(function(k){looseKnown[mkKey(U[k],LOOSE)]=1});
  keys.forEach(function(k){
    var p=P[k],cl=CL[find(k)];
    Object.keys(p.by).forEach(function(c){
      var ts=Object.keys(p.by[c]);
      if(ts.length===1&&cl.exp[c]&&ts[0]!==cl.exp[c]){
        var df=mkKey(U[ts[0]],LOOSE)===mkKey(U[cl.exp[c]],LOOSE)?looseDiff(U[ts[0]],U[cl.exp[c]]):'';
        if(df)nearPair[k+'>'+ts[0]]=1;
        add('inconsistent',k,c,ts[0],'This page says <code>'+esc(c)+'</code> is <code>'+esc(U[ts[0]])+'</code>, but the rest of the page set uses <code>'+esc(U[cl.exp[c]])+'</code>.'+(df?' Only the '+df+' differs, so the return link does not match.':''));
      }
    });
    if(p.pl){
      var pv=vcode(p.pl),mine=Object.keys(cl.exp).filter(function(c){return cl.exp[c]===k&&c!=='x-default'});
      if(pv.ok&&mine.length&&mine.indexOf(pv.canon)<0&&mine.map(langOf).indexOf(langOf(pv.canon))<0)add('inconsistent',k,p.pl,'','The page language column says <code>'+esc(p.pl)+'</code>, but the annotations treat this URL as '+mine.map(function(c){return '<code>'+esc(c)+'</code>'}).join(', ')+'.');
    }
  });
  keys.forEach(function(k){
    var p=P[k],cl=CL[find(k)];
    Object.keys(p.tset).forEach(function(t){
      if(t===k)return;
      var q=P[t];
      if(!q){if(!looseKnown[mkKey(U[t],LOOSE)]){var nd=noData[t]||(noData[t]={n:0,from:k});nd.n++}return}
      if(q.tset[k])return;
      var myCodes=Object.keys(cl.exp).filter(function(c){return cl.exp[c]===k&&c!=='x-default'&&cl.codes[c]}).concat(Object.keys(cl.exp).filter(function(c){return cl.exp[c]===k&&(c==='x-default'||!cl.codes[c])}));
      var near=null;
      Object.keys(q.tset).some(function(x){if(mkKey(U[x],LOOSE)===mkKey(U[k],LOOSE)){near=x;return true}return false});
      if(near&&nearPair[t+'>'+near])return;
      add('no-return',t,myCodes[0]||'',k,'<code>'+esc(U[k])+'</code> lists this page as an alternate, but this page has no hreflang pointing back to it.'+(near?' It points to <code>'+esc(U[near])+'</code> instead ('+looseDiff(U[near],U[k])+' differs).':''));
    });
  });
  Object.keys(noData).forEach(function(t){var nd=noData[t];add('no-data',t,'','','Referenced by '+nd.n+' page'+(nd.n===1?'':'s')+', but the file has no hreflang data for this URL, so its return links cannot be checked.')});
  Object.keys(CL).forEach(function(r){
    var cl=CL[r];
    if(cl.members.length>1&&!cl.exp['x-default']){
      var first=cl.members.filter(function(m){return P[m]})[0]||cl.members[0];
      add('no-xdefault',first,'','','This page set of '+cl.members.length+' URLs has no x-default. Optional, but useful when no version matches the user.',first);
    }
  });

  // Cluster ids for findings
  F.forEach(function(f){f.cl=f.ck&&(f.ck in parent)?find(f.ck):null});
  var order={error:0,warn:1,info:2};
  F.sort(function(a,b){return order[a.sev]-order[b.sev]||(a.type<b.type?-1:a.type>b.type?1:0)||(a.page<b.page?-1:a.page>b.page?1:0)});
  var cls=Object.keys(CL).map(function(r){return CL[r]});
  var clStat={};F.forEach(function(f){if(!f.cl)return;var s=clStat[f.cl]||(clStat[f.cl]={error:0,warn:0,info:0});s[f.sev]++});
  cls.forEach(function(c){c.stat=clStat[c.id]||{error:0,warn:0,info:0}});
  cls.sort(function(a,b){return (b.stat.error-a.stat.error)||(b.stat.warn-a.stat.warn)||(b.members.length-a.members.length)});
  return {F:F,U:U,P:P,CL:cls,find:find,nAnn:nAnn,nPages:keys.length,nUrls:Object.keys(U).length};
}

/* ---------- Rendering ---------- */
var runT;
function schedule(){clearTimeout(runT);runT=setTimeout(run,120)}
function run(){
  if(!S.kind)return;
  var t0=performance.now();
  var res=analyze();
  S.res=res;
  if(!res){$('hv-stats').innerHTML='';$('hv-meta').textContent='Set the column roles in step 02 to see results.';$('hv-tbody').innerHTML='';$('hv-cls').innerHTML='';$('hv-lv').innerHTML='';$('hv-types').innerHTML='';return}
  var c={error:0,warn:0,info:0};res.F.forEach(function(f){c[f.sev]++});
  var clean=res.CL.filter(function(x){return x.members.length>1&&!x.stat.error}).length,multi=res.CL.filter(function(x){return x.members.length>1}).length;
  $('hv-stats').innerHTML=
    tile(res.nPages,'Pages with data')+tile(res.nAnn,'Annotations')+tile(multi,'Page sets')+
    tile(c.error,'Errors',c.error?'err':'ok')+tile(c.warn,'Warnings',c.warn?'warn':'')+
    tile(multi?Math.round(clean/multi*100)+'%':'–','Page sets without errors',multi&&clean===multi?'ok':'');
  $('hv-meta').textContent=S.name+' · '+(S.kind==='xml'?'XML sitemap':S.layout==='matrix'?'matrix layout':'pairs layout')+' · '+res.nUrls+' unique URLs · checked in '+Math.max(1,Math.round(performance.now()-t0))+' ms';
  $('hv-lv').innerHTML=[['all','All',res.F.length],['error','Errors',c.error],['warn','Warnings',c.warn],['info','Notices',c.info]].map(function(x){return '<button type="button" data-lv="'+x[0]+'" aria-pressed="'+(S.lv===x[0])+'">'+x[1]+' <span>'+x[2]+'</span></button>'}).join('');
  renderResults();
}
function tile(v,l,cls){return '<div class="hv-tile'+(cls?' hv-tile--'+cls:'')+'"><b>'+v+'</b><span>'+l+'</span></div>'}
function matchQ(f){if(!S.q)return true;var q=S.q.toLowerCase();return (f.page+' '+f.target+' '+f.code).toLowerCase().indexOf(q)>-1}
function renderResults(){
  if(!S.res)return;
  document.querySelectorAll('#hv-view button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.view===S.view))});
  document.querySelectorAll('#hv-lv button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.lv===S.lv))});
  $('hv-v-issues').hidden=S.view!=='issues';$('hv-v-clusters').hidden=S.view!=='clusters';
  if(S.view==='issues')renderIssues();else renderClusters();
}
function renderIssues(){
  var F=S.res.F.filter(function(f){return (S.lv==='all'||f.sev===S.lv)&&matchQ(f)});
  var tc={};F.forEach(function(f){tc[f.type]=(tc[f.type]||0)+1});
  if(S.type&&!tc[S.type])S.type='';
  $('hv-types').innerHTML=Object.keys(TYPES).filter(function(t){return tc[t]}).map(function(t){return '<button type="button" class="hv-chip" data-type="'+t+'" aria-pressed="'+(S.type===t)+'">'+TYPES[t][1]+' <span>'+tc[t]+'</span></button>'}).join('');
  if(S.type)F=F.filter(function(f){return f.type===S.type});
  var sevName={error:'Error',warn:'Warning',info:'Notice'};
  var html=F.slice(0,S.shown).map(function(f){
    return '<tr class="s-'+f.sev+'"><td><div class="hv-url">'+(f.page?esc(f.page):'<span class="hv-dim">Whole file</span>')+'</div></td><td class="hv-codecell">'+(f.code?esc(f.code):'<span class="hv-dim">–</span>')+'</td><td><div class="hv-url">'+(f.target?esc(f.target):'<span class="hv-dim">–</span>')+'</div></td><td><span class="hv-pill hv-pill--'+f.sev+'">'+sevName[f.sev]+'</span><div style="margin-top:6px;font-size:13.5px;color:var(--ink2)">'+TYPES[f.type][1]+'</div></td><td class="hv-detail">'+f.detail+'</td></tr>';
  }).join('');
  if(!F.length)html='<tr><td colspan="5" class="hv-empty-row">'+(S.res.F.length?'No findings match this filter.':'No issues found. Every annotation is valid and confirmed by a return link.')+'</td></tr>';
  $('hv-tbody').innerHTML=html;
  $('hv-count').textContent=F.length?'Showing '+Math.min(S.shown,F.length)+' of '+F.length:'';
  $('hv-more').hidden=F.length<=S.shown;
}
function codeSort(a,b){if(a==='x-default')return 1;if(b==='x-default')return -1;return a<b?-1:a>b?1:0}
function renderClusters(){
  var R=S.res,U=R.U,P=R.P;
  var list=R.CL.filter(function(c){return c.members.length>1});
  if(S.onlyBad)list=list.filter(function(c){return c.stat.error||c.stat.warn});
  if(S.q){var q=S.q.toLowerCase();list=list.filter(function(c){return c.members.some(function(m){return U[m].toLowerCase().indexOf(q)>-1})||Object.keys(c.exp).some(function(x){return x.toLowerCase().indexOf(q)>-1})})}
  var html=list.slice(0,S.cshown).map(function(cl,ix){
    var codes=Object.keys(cl.exp).sort(function(a,b){var ia=cl.codes[a]?0:1,ib=cl.codes[b]?0:1;return ia-ib||codeSort(a,b)});
    var codeOf=function(m){return codes.filter(function(c){return cl.exp[c]===m&&cl.codes[c]})};
    var mem=cl.members.slice().sort(function(a,b){var ca=codeOf(a)[0]||'~',cb=codeOf(b)[0]||'~';return codeSort(ca,cb)||(U[a]<U[b]?-1:1)});
    var pills=(cl.stat.error?'<span class="hv-pill hv-pill--error">'+cl.stat.error+' error'+(cl.stat.error>1?'s':'')+'</span>':'')+(cl.stat.warn?'<span class="hv-pill hv-pill--warn">'+cl.stat.warn+' warning'+(cl.stat.warn>1?'s':'')+'</span>':'')+(!cl.stat.error&&!cl.stat.warn?'<span class="hv-pill hv-pill--ok">Clean</span>':'');
    var h='<div class="hv-cl"><div class="hv-cl-h"><b>Page set '+(ix+1)+'</b><span class="hv-dim">'+mem.length+' URLs · '+codes.length+' codes</span><span class="hv-pills">'+pills+'</span></div><div class="hv-mxwrap"><table class="hv-mx"><thead><tr><th>Page</th>'+
      codes.map(function(c){return '<th'+(cl.codes[c]?'':' class="bad" title="Invalid code"')+'>'+esc(c)+'</th>'}).join('')+'</tr></thead><tbody>';
    mem.forEach(function(m){
      var p=P[m],mc=codeOf(m);
      h+='<tr'+(p?'':' class="nodata"')+'><th><span class="u">'+esc(U[m])+'</span><span class="c">'+(mc.length?mc.join(', '):'no code')+(p?'':' · no data in file')+'</span></th>';
      codes.forEach(function(c){
        var e=cl.exp[c],cell;
        if(!p){cell=['na','–','No hreflang data for this URL in the file']}
        else if(!cl.codes[c]&&!(p.by[c]))cell=['na','–','Invalid code, not expected on every page']
        else{
          var g=p.by[c],ts=g?Object.keys(g):[];
          if(!ts.length)cell=['miss','✕','Missing: no hreflang="'+c+'"'+(e?' → '+U[e]:'')];
          else if(ts.length>1)cell=['bad','!','Conflict: '+ts.map(function(t){return U[t]}).join(' and ')];
          else if(ts[0]!==e)cell=['bad','!','Points to '+U[ts[0]]+', expected '+U[e]];
          else if(e===m)cell=['self','✓','Self-reference'];
          else if(P[e]&&!P[e].tset[m])cell=['warn','↩',U[e]+' does not link back to this page'];
          else if(!P[e])cell=['ok','✓',U[e]+' (no data to confirm the return link)'];
          else cell=['ok','✓',U[e]];
        }
        h+='<td><i class="hv-cell hv-cell--'+cell[0]+'" title="'+esc(c+': '+cell[2])+'">'+cell[1]+'</i></td>';
      });
      h+='</tr>';
    });
    return h+'</tbody></table></div></div>';
  }).join('');
  if(!list.length)html='<p class="hv-hint">'+(R.CL.some(function(c){return c.members.length>1})?'No page sets match this filter.':'No page sets with more than one URL.')+'</p>';
  $('hv-cls').innerHTML=html;
  $('hv-ccount').textContent=list.length?'Showing '+Math.min(S.cshown,list.length)+' of '+list.length+' page sets':'';
  $('hv-cmore').hidden=list.length<=S.cshown;
}

/* ---------- Exports ---------- */
function cleanSets(){
  var R=S.res,out=[];
  R.CL.forEach(function(cl){
    var codes=Object.keys(cl.exp).filter(function(c){return cl.codes[c]}).sort(codeSort);
    if(codes.length<1)return;
    var links=codes.map(function(c){return [c,R.U[cl.exp[c]]]});
    var urls=[];codes.forEach(function(c){var u=cl.exp[c];if(urls.indexOf(u)<0)urls.push(u)});
    if(urls.length<2&&codes.length<2)return;
    out.push({urls:urls.map(function(u){return R.U[u]}),links:links});
  });
  return out;
}
function exportXML(){
  var sets=cleanSets(),x=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
  sets.forEach(function(s){s.urls.forEach(function(u){
    x.push('  <url>','    <loc>'+xmlEsc(u)+'</loc>');
    s.links.forEach(function(l){x.push('    <xhtml:link rel="alternate" hreflang="'+xmlEsc(l[0])+'" href="'+xmlEsc(l[1])+'"/>')});
    x.push('  </url>');
  })});
  x.push('</urlset>');
  download('hreflang-sitemap.xml',x.join('\n')+'\n','application/xml');
}
function exportTags(){
  var rows=[['page_url','hreflang_tags']];
  cleanSets().forEach(function(s){
    var tags=s.links.map(function(l){return '<link rel="alternate" hreflang="'+xmlEsc(l[0])+'" href="'+xmlEsc(l[1])+'" />'}).join('\n');
    s.urls.forEach(function(u){rows.push([u,tags])});
  });
  download('hreflang-tags.csv',csv(rows),'text/csv');
}
function exportMatrix(){
  var sets=cleanSets(),all=[];
  sets.forEach(function(s){s.links.forEach(function(l){if(all.indexOf(l[0])<0)all.push(l[0])})});
  all.sort(codeSort);
  var rows=[['page_set'].concat(all)];
  sets.forEach(function(s,i){var m={};s.links.forEach(function(l){m[l[0]]=l[1]});rows.push([String(i+1)].concat(all.map(function(c){return m[c]||''})))});
  download('hreflang-matrix.csv',csv(rows),'text/csv');
}
function exportFindings(){
  var rows=[['severity','issue','page_to_fix','hreflang','alternate_url','details']];
  var sev={error:'Error',warn:'Warning',info:'Notice'};
  S.res.F.forEach(function(f){rows.push([sev[f.sev],TYPES[f.type][1],f.page,f.code,f.target,f.detail.replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')])});
  download('hreflang-findings.csv',csv(rows),'text/csv');
}

/* ---------- Samples ---------- */
var SAMPLES={
  rows:['page_url,page_language,hreflang,target_url',
    'https://example.com/en/,en,en,https://example.com/en/',
    'https://example.com/en/,en,de,https://example.com/de/',
    'https://example.com/en/,en,en-uk,https://example.com/uk/',
    'https://example.com/en/,en,x-default,https://example.com/en/',
    'https://example.com/de/,de,de,https://example.com/de/',
    'https://example.com/de/,de,en,https://example.com/en',
    'https://example.com/de/,de,x-default,https://example.com/en/',
    'https://example.com/uk/,en-gb,en-gb,https://example.com/uk/',
    'https://example.com/uk/,en-gb,en,https://example.com/en/',
    'https://example.com/uk/,en-gb,de,https://example.com/de/',
    'https://example.com/uk/,en-gb,de,https://example.com/at/',
    'https://example.com/fr/,fr,fr,https://example.com/fr/',
    'https://example.com/fr/,fr,en,https://example.com/en/'].join('\n'),
  matrix:['Template,en-gb,en-us,de-de,fr,es-419,x-default',
    'Home,https://example.com/en-gb/,https://example.com/en-us/,https://example.com/de/,https://example.com/fr/,https://example.com/es/,https://example.com/',
    'Pricing,https://example.com/en-gb/pricing/,https://example.com/en-us/pricing/,https://example.com/de/preise/,https://example.com/fr/tarifs/,,https://example.com/en-us/pricing/',
    'Blog,https://example.com/en-gb/blog/,https://example.com/en-us/blog/,https://example.com/de/blog/,https://example.com/de/blog/,,',
    'Contact,https://example.com/en-gb/contact/,https://example.com/en-us/contact/,https://example.com/de/kontakt/,https://example.com/fr/contact/,https://example.com/es/contacto/,https://example.com/contact/'].join('\n'),
  sf:['Address,Indexability,Occurrences,HTML hreflang 1,HTML hreflang 1 URL,HTML hreflang 2,HTML hreflang 2 URL,HTML hreflang 3,HTML hreflang 3 URL',
    'https://example.com/,Indexable,3,en,https://example.com/,de,https://example.com/de/,x-default,https://example.com/',
    'https://example.com/de/,Indexable,3,de,https://example.com/de/,en,https://example.com/,fr_FR,https://example.com/fr/',
    'https://example.com/fr/,Indexable,2,fr-FR,https://example.com/fr/,en,https://example.com/,,'].join('\n'),
  xml:['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    '  <url>','    <loc>https://example.com/en/</loc>',
    '    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/"/>',
    '    <xhtml:link rel="alternate" hreflang="sr-Latn" href="https://example.com/sr/"/>',
    '    <xhtml:link rel="alternate" hreflang="sr-Cyrl" href="https://example.com/sr-cyr/"/>',
    '    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/en/"/>','  </url>',
    '  <url>','    <loc>https://example.com/sr/</loc>',
    '    <xhtml:link rel="alternate" hreflang="sr-Latn" href="https://example.com/sr/"/>',
    '    <xhtml:link rel="alternate" hreflang="sr-Cyrl" href="https://example.com/sr-cyr/"/>',
    '    <xhtml:link rel="alternate" hreflang="en" href="http://example.com/en/"/>','  </url>',
    '  <url>','    <loc>https://example.com/sr-cyr/</loc>',
    '    <xhtml:link rel="alternate" hreflang="sr-Cyrl" href="https://example.com/sr-cyr/"/>',
    '    <xhtml:link rel="alternate" hreflang="sr-Latn" href="https://example.com/sr/"/>',
    '    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/"/>',
    '    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/en/"/>','  </url>',
    '</urlset>'].join('\n')
};
var SNAME={rows:'rows-sample.csv',matrix:'matrix-sample.csv',sf:'screaming-frog-sample.csv',xml:'sitemap-sample.xml'};

/* ---------- Events ---------- */
function readFile(f){
  if(f.size>30*1024*1024){msg('That file is over 30 MB. Split it or remove unused columns first.');return}
  var r=new FileReader();r.onload=function(){load(r.result,f.name)};r.onerror=function(){msg('Could not read the file.')};r.readAsText(f);
}
function clearAll(){
  S.kind=null;S.res=null;S.rows=[];S.xml=null;$('hv-file').textContent='No file selected';$('hv-input').value='';$('hv-paste').value='';msg('');
  $('hv-step2').hidden=true;$('hv-step3').hidden=true;
}
function init(){
  var drop=$('hv-drop');
  $('hv-input').addEventListener('change',function(){if(this.files[0])readFile(this.files[0])});
  ['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('hv-over')})});
  ['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('hv-over')})});
  drop.addEventListener('drop',function(ev){var f=ev.dataTransfer&&ev.dataTransfer.files[0];if(f)readFile(f)});
  $('hv-paste-go').addEventListener('click',function(){load($('hv-paste').value,'pasted data')});
  document.querySelectorAll('[data-sample]').forEach(function(b){b.addEventListener('click',function(){var k=b.dataset.sample;$('hv-paste').value=SAMPLES[k];load(SAMPLES[k],SNAME[k])})});
  $('hv-clear').addEventListener('click',clearAll);
  $('hv-layout').addEventListener('change',function(){
    S.layout=this.value;
    if(S.layout==='matrix'){S.header=true;var body=S.rows.slice(1,201);S.roles=S.rows[0].map(function(x,i){return isCodeish(x)&&frac(body,i,isUrl)>=0.3?'code':'ignore'})}
    else{S.header=!S.rows[0].some(function(v){return /^https?:\/\//i.test(v)});guessPairRoles()}
    renderMap();run();
  });
  $('hv-header').addEventListener('change',function(){S.header=this.checked;guessPairRoles();renderMap();run()});
  $('hv-map').addEventListener('change',function(e){
    var s=e.target.closest('select');if(!s)return;
    S.roles[+s.dataset.col]=s.value;renderMap();run();
  });
  ['hv-o-slash','hv-o-proto','hv-o-www','hv-o-ci'].forEach(function(id){$(id).addEventListener('change',run)});
  $('hv-base').addEventListener('input',schedule);
  $('hv-view').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.view=b.dataset.view;renderResults()});
  $('hv-lv').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.lv=b.dataset.lv;S.shown=100;if(S.view!=='issues')S.view='issues';renderResults()});
  $('hv-types').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.type=S.type===b.dataset.type?'':b.dataset.type;S.shown=100;renderIssues()});
  var qt;$('hv-q').addEventListener('input',function(){var v=this.value;clearTimeout(qt);qt=setTimeout(function(){S.q=v.trim();S.shown=100;S.cshown=20;renderResults()},150)});
  $('hv-onlybad').addEventListener('change',function(){S.onlyBad=this.checked;S.cshown=20;renderClusters()});
  $('hv-more').addEventListener('click',function(){S.shown+=200;renderIssues()});
  $('hv-cmore').addEventListener('click',function(){S.cshown+=30;renderClusters()});
  $('hv-x-xml').addEventListener('click',exportXML);
  $('hv-x-tags').addEventListener('click',exportTags);
  $('hv-x-matrix').addEventListener('click',exportMatrix);
  $('hv-x-find').addEventListener('click',exportFindings);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

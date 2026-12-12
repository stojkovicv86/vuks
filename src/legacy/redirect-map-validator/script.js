(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmt(n){return n.toLocaleString('en-US')}

/* ---------------- CSV ---------------- */
function countOutside(line,d){var q=false,n=0;for(var i=0;i<line.length;i++){var c=line[i];if(c==='"')q=!q;else if(!q&&c===d)n++}return n}
function detectDelim(text){
  var lines=text.split(/\r?\n/).filter(function(l){return l.trim()}).slice(0,15),best=',',bestScore=-1;
  [',',';','\t','|'].forEach(function(d){
    var c=lines.map(function(l){return countOutside(l,d)}),min=Math.min.apply(null,c);
    var score=min>0?min*10+(c.every(function(x){return x===c[0]})?5:0):(c[0]>0?1:0);
    if(score>bestScore){bestScore=score;best=d}
  });
  return best;
}
function parseCSV(text,d){
  var rows=[],row=[],cell='',q=false,i=0,c;
  text=text.replace(/^﻿/,'');
  while(i<text.length){
    c=text[i];
    if(q){
      if(c==='"'){if(text[i+1]==='"'){cell+='"';i+=2;continue}q=false;i++;continue}
      cell+=c;i++;continue;
    }
    if(c==='"'&&cell.trim()===''){q=true;cell='';i++;continue}
    if(c===d){row.push(cell);cell='';i++;continue}
    if(c==='\r'){i++;continue}
    if(c==='\n'){row.push(cell);rows.push(row);row=[];cell='';i++;continue}
    cell+=c;i++;
  }
  if(cell!==''||row.length){row.push(cell);rows.push(row)}
  return rows.filter(function(r){return r.some(function(x){return x.trim()!==''})});
}

/* ---------------- Vrednosti ---------------- */
var EMPTY=/^(|—|–|-|n\/a|na|none|null|undefined|#n\/a)$/i;
function clean(v){v=(v==null?'':String(v)).trim();return EMPTY.test(v)?'':v}
function isUrlish(v){return /^https?:\/\/\S+$/i.test(v)||/^\/\S*$/.test(v)||/^www\.[^\s\/]+\.[^\s]+/i.test(v)||/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(v)}
function isStatus(v){return /^[1-5]\d\d$/.test(v)}
function withScheme(v){if(/^www\./i.test(v)||(/^[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(v)&&!/^https?:/i.test(v)))return 'https://'+v;return v}
function validUrl(v){v=withScheme(v);if(/^\/\S*$/.test(v))return true;if(!/^https?:\/\/\S+$/i.test(v))return false;try{new URL(v);return true}catch(e){return false}}

var ROLES=[['source','Source URL'],['hop','Redirect hop'],['target','Target / final URL'],['rstatus','Redirect status code'],['fstatus','Final status code'],['ignore','Ignore']];
var S={rows:null,header:false,delim:',',roles:[],name:'',res:null,filter:'all',type:'',q:'',shown:100};

function autoHeader(rows){
  if(rows.length<2)return false;
  var r0=rows[0].map(clean);
  if(r0.some(isUrlish))return false;
  return rows.slice(1,6).some(function(r){return r.map(clean).some(isUrlish)})||r0.some(function(x){return /[a-z]/i.test(x)});
}
function autoRoles(rows,hasHeader){
  var hdr=hasHeader?rows[0].map(function(h){return clean(h).toLowerCase()}):[];
  var data=rows.slice(hasHeader?1:0,(hasHeader?1:0)+400);
  var ncol=rows.reduce(function(m,r){return Math.max(m,r.length)},0),roles=[],urlCols=[],stat=[];
  for(var c=0;c<ncol;c++){
    var vals=data.map(function(r){return clean(r[c])}).filter(Boolean);
    roles.push('ignore');
    if(!vals.length){stat.push(null);continue}
    var u=vals.filter(isUrlish).length/vals.length,s=vals.filter(isStatus).length/vals.length,r3=vals.filter(function(v){return /^3\d\d$/.test(v)}).length/vals.length;
    if(u>=0.5)urlCols.push(c);
    stat.push({s:s,r3:r3});
  }
  if(urlCols.length){
    var h=function(c){return hdr[c]||''};
    var src=urlCols.filter(function(c){return /^(address|source|from|old|original|url$|source url|old url|redirect from|start)/.test(h(c))})[0];
    if(src===undefined)src=urlCols[0];
    var rest=urlCols.filter(function(c){return c!==src});
    var tgt=rest.filter(function(c){return /final|destination|target|^to\b|new url|redirect to|end/.test(h(c))})[0];
    if(tgt===undefined)tgt=rest[rest.length-1];
    roles[src]='source';
    if(tgt!==undefined)roles[tgt]='target';
    rest.forEach(function(c){if(c!==tgt)roles[c]='hop'});
  }
  var fDone=false;
  stat.forEach(function(st,c){
    if(!st||roles[c]!=='ignore'||st.s<0.6)return;
    var hh=hdr[c]||'';
    if(/final/.test(hh)&&!fDone){roles[c]='fstatus';fDone=true}
    else if(st.r3>=0.6)roles[c]='rstatus';
    else if(/status/.test(hh)&&!fDone){roles[c]='fstatus';fDone=true}
  });
  return roles;
}

/* ---------------- Normalizacija ---------------- */
var OPT={slash:false,proto:false,www:false,ci:false},BASE='',RX={};
function key(raw){
  var u=withScheme(raw.trim()),x=null;
  try{x=/^https?:\/\//i.test(u)?new URL(u):(BASE?new URL(u,BASE):null)}catch(e){x=null}
  if(!x){
    var p=u.split('#')[0],q='',qi=p.indexOf('?');if(qi>-1){q=p.slice(qi);p=p.slice(0,qi)}
    if(OPT.ci)p=p.toLowerCase();if(OPT.slash&&p.length>1)p=p.replace(/\/+$/,'')||'/';
    return '~'+p+q;
  }
  var host=x.hostname.toLowerCase();if(OPT.www)host=host.replace(/^www\./,'');
  var path=x.pathname;if(OPT.ci)path=path.toLowerCase();if(OPT.slash&&path.length>1)path=path.replace(/\/+$/,'')||'/';
  return (OPT.proto?'':x.protocol)+'//'+host+(x.port?':'+x.port:'')+path+x.search;
}
function hostOf(raw){try{return new URL(withScheme(raw)).hostname.toLowerCase().replace(/^www\./,'')}catch(e){return ''}}
function protoOf(raw){var m=withScheme(raw).match(/^(https?):/i);return m?m[1].toLowerCase():''}

/* ---------------- Analiza ---------------- */
function analyze(){
  var rows=S.rows,roles=S.roles,start=S.header?1:0;
  var col=function(r){return roles.reduce(function(a,x,i){if(x===r)a.push(i);return a},[])};
  var srcC=col('source')[0],hopC=col('hop'),tgtC=col('target')[0],rsC=col('rstatus'),fsC=col('fstatus')[0];
  var base=($('rv-base').value||'').trim();
  BASE='';
  if(base){BASE=/^https?:\/\//i.test(base)?base:'https://'+base}
  else{
    for(var i=start;i<Math.min(rows.length,start+2000)&&!BASE;i++){var rr=rows[i];for(var j=0;j<rr.length;j++){var v=clean(rr[j]);if(/^https?:\/\//i.test(v)){try{BASE=new URL(v).origin}catch(e){}break}}}
  }
  try{new URL(BASE)}catch(e){BASE=''}
  var hasRel=false;
  var recs=[],edges=new Map(),disp=new Map(),srcRows=new Map(),byLine={},pend={};
  for(var r=start;r<rows.length;r++){
    var row=rows[r],line=r+1;
    var src=srcC!==undefined?clean(row[srcC]):'',hops=hopC.map(function(c){return clean(row[c])}).filter(Boolean),tgt=tgtC!==undefined?clean(row[tgtC]):'';
    if(!src&&!hops.length&&!tgt)continue;
    var rec={line:line,src:src,tgt:tgt||hops[hops.length-1]||'',f:[],rs:rsC.map(function(c){return clean(row[c])}).filter(isStatus),fs:fsC!==undefined?clean(row[fsC]):''};
    byLine[line]=rec;recs.push(rec);
    var raw=[src].concat(hops,[tgt]).filter(Boolean);
    if(!src)add(rec,'error','missing','Source URL is empty.');
    if(src&&!tgt&&!hops.length)add(rec,'error','missing','Target URL is empty.');
    var bad=raw.filter(function(v){return !validUrl(v)});
    bad.forEach(function(v){add(rec,'error','malformed','Not a valid URL: <code>'+esc(v.slice(0,80))+'</code>')});
    var good=raw.filter(validUrl);
    good.forEach(function(v){if(!/^https?:|^www\.|^[a-z0-9-]+\.[a-z]/i.test(v))hasRel=true});
    var keys=[];good.forEach(function(v){var k=key(v);if(!disp.has(k))disp.set(k,v);if(keys[keys.length-1]!==k)keys.push(k)});
    rec.keys=keys;
    if(src&&validUrl(src)&&good.length>=2&&keys.length===1)add(rec,'error','self','Redirects to itself'+(OPT.slash||OPT.proto||OPT.www||OPT.ci?' (with the current normalization settings).':'.'));
    if(src&&validUrl(src)){var sk=keys[0];if(!srcRows.has(sk))srcRows.set(sk,[]);srcRows.get(sk).push(rec)}
    for(var p=0;p+1<keys.length;p++){
      var a=keys[p],b=keys[p+1],e=edges.get(a);
      if(e){
        if(e.to!==b){
          add(rec,'error','conflict','<code>'+esc(disp.get(a))+'</code> already redirects to <code>'+esc(disp.get(e.to))+'</code> on row '+e.line+'.');
          (pend[e.line]=pend[e.line]||[]).push('<code>'+esc(disp.get(a))+'</code> also redirects to <code>'+esc(disp.get(b))+'</code> on row '+line+'.');
        }
      }else edges.set(a,{to:b,line:line});
    }
  }
  Object.keys(pend).forEach(function(l){var rc=byLine[l];if(!rc)return;var seen={};pend[l].forEach(function(m){if(!seen[m]){seen[m]=1;add(rc,'error','conflict',m)}})});
  srcRows.forEach(function(list){
    if(list.length<2)return;
    var t0=list[0].keys[1];
    if(list.every(function(x){return x.keys[1]===t0})){
      list.forEach(function(x,i){add(x,'warn','duplicate',i===0?'Same redirect repeated on row'+(list.length>2?'s ':' ')+list.slice(1).map(function(y){return y.line}).join(', ')+'.':'Duplicate of row '+list[0].line+'.')});
    }
  });
  var cache=new Map();
  function resolve(k){
    if(cache.has(k))return cache.get(k);
    var seen=[k],cur=k,n=0,lines=[];
    while(edges.has(cur)){
      var e=edges.get(cur);lines.push(e.line);cur=e.to;n++;
      if(seen.indexOf(cur)>-1||n>60){var res={loop:true,path:seen.concat([cur]),lines:lines};cache.set(k,res);return res}
      seen.push(cur);
    }
    var out={loop:false,final:cur,hops:n,path:seen,lines:lines};cache.set(k,out);return out;
  }
  recs.forEach(function(rec){
    if(!rec.keys||rec.keys.length<2||!rec.src||!validUrl(rec.src))return;
    var own=rec.keys,seen=own.slice(),cur=own[own.length-1],n=own.length-1,lines=[],loop=own.some(function(k,i){return own.indexOf(k)!==i});
    while(!loop&&edges.has(cur)){var e=edges.get(cur);lines.push(e.line);cur=e.to;n++;seen.push(cur);if(seen.indexOf(cur)<seen.length-1||n>60)loop=true}
    var R={loop:loop,path:seen,final:cur,hops:n,lines:lines};
    rec.path=R.path;
    var other=R.lines.filter(function(l,i,a){return l!==rec.line&&a.indexOf(l)===i});
    var via=other.length?' Continues via row'+(other.length>1?'s ':' ')+other.slice(0,5).join(', ')+(other.length>5?'…':'')+'.':'';
    if(R.loop){add(rec,'error','loop','Redirect loop: '+R.path.map(function(k){return '<code>'+esc(disp.get(k)||k)+'</code>'}).join(' → ')+'.'+via);return}
    rec.final=disp.get(R.final);rec.hops=R.hops;
    if(R.hops>=2)add(rec,'warn','chain',R.hops+' hops before the final URL. Point it straight to <code>'+esc(rec.final)+'</code>.'+via);
    for(var i=0;i+1<R.path.length;i++){if(protoOf(disp.get(R.path[i]))==='https'&&protoOf(disp.get(R.path[i+1]))==='http'){add(rec,'warn','downgrade','HTTPS → HTTP step: <code>'+esc(disp.get(R.path[i+1]))+'</code>.');break}}
    var hs=hostOf(rec.src),hf=hostOf(rec.final);
    if(hs&&hf&&hs!==hf)add(rec,'info','external','Final URL is on another host ('+esc(hf)+').');
  });
  recs.forEach(function(rec){
    var t=rec.rs.filter(function(s){return /^30[237]$/.test(s)});
    if(t.length)add(rec,'warn','temp','Temporary redirect ('+t[0]+'). Use 301 or 308 for a permanent move.');
    if(rec.fs&&isStatus(rec.fs)&&!/^2/.test(rec.fs))add(rec,rec.fs[0]==='3'?'warn':'error','final','Final URL returns '+rec.fs+'.');
    rec.lvl=rec.f.some(function(x){return x.l==='error'})?'error':(rec.f.some(function(x){return x.l==='warn'})?'warn':'ok');
  });
  var flat=[];
  edges.forEach(function(e,k){var R=resolve(k);if(!R.loop&&R.final!==k)flat.push([disp.get(k),disp.get(R.final)])});
  S.res={recs:recs,flat:flat,disp:disp,edges:edges.size,hasRel:hasRel,base:BASE,
    maxHops:recs.reduce(function(m,r){return Math.max(m,r.hops||0)},0)};
}
function add(rec,l,t,m){rec.f.push({l:l,t:t,m:m})}

/* ---------------- Prikaz ---------------- */
var TYPES=[['chain','Chains'],['loop','Loops'],['conflict','Conflicts'],['duplicate','Duplicates'],['self','Self-redirects'],['malformed','Malformed'],['missing','Missing values'],['temp','Temporary (302/307)'],['final','Final not 200'],['downgrade','HTTPS → HTTP'],['external','Other host']];
function renderMapping(){
  var rows=S.rows,ncol=rows.reduce(function(m,r){return Math.max(m,r.length)},0),start=S.header?1:0;
  var h='<table class="rv-map"><thead><tr>';
  for(var c=0;c<ncol;c++){
    h+='<th class="rv-role-'+S.roles[c]+'"><select data-col="'+c+'" aria-label="Role for column '+(c+1)+'">'+ROLES.map(function(r){return '<option value="'+r[0]+'"'+(S.roles[c]===r[0]?' selected':'')+'>'+r[1]+'</option>'}).join('')+'</select>'+
      '<span class="rv-colname">'+(S.header?esc(clean(rows[0][c])||'Column '+(c+1)):'Column '+(c+1))+'</span></th>';
  }
  h+='</tr></thead><tbody>';
  rows.slice(start,start+5).forEach(function(r){h+='<tr>';for(var c=0;c<ncol;c++){var v=clean(r[c]);h+='<td class="rv-role-'+S.roles[c]+'" title="'+esc(v)+'">'+(v?esc(v.length>60?v.slice(0,57)+'…':v):'<span class="rv-dim">—</span>')+'</td>'}h+='</tr>'});
  h+='</tbody></table>';
  $('rv-map').innerHTML=h;
  var src=S.roles.indexOf('source')>-1,dest=S.roles.indexOf('target')>-1||S.roles.indexOf('hop')>-1;
  $('rv-map-msg').innerHTML=!src?'<span class="rv-bad">Choose a <b>Source URL</b> column.</span>':(!dest?'<span class="rv-bad">Choose a <b>Target</b> or <b>Redirect hop</b> column.</span>':'');
  return src&&dest;
}
function run(){
  if(!S.rows)return;
  OPT.slash=$('rv-o-slash').checked;OPT.proto=$('rv-o-proto').checked;OPT.www=$('rv-o-www').checked;OPT.ci=$('rv-o-ci').checked;
  var ok=renderMapping();
  $('rv-step3').hidden=!ok;
  if(!ok)return;
  var t0=performance.now();analyze();S.ms=Math.round(performance.now()-t0);
  S.shown=100;renderResults();
}
function renderResults(){
  var R=S.res,recs=R.recs;
  var err=recs.filter(function(r){return r.lvl==='error'}).length,warn=recs.filter(function(r){return r.lvl==='warn'}).length,ok=recs.length-err-warn;
  var cnt={};recs.forEach(function(r){var seen={};r.f.forEach(function(x){if(!seen[x.t]){seen[x.t]=1;cnt[x.t]=(cnt[x.t]||0)+1}})});
  $('rv-stats').innerHTML=
    tile(fmt(recs.length),'rows checked','')+tile(fmt(err),'with errors',err?'err':'')+tile(fmt(warn),'with warnings',warn?'warn':'')+tile(fmt(ok),'clean',ok?'ok':'')+
    tile(fmt(R.flat.length),'redirects in flattened map','')+tile(R.maxHops||0,'longest chain (hops)',R.maxHops>1?'warn':'');
  $('rv-meta').textContent=(S.name?S.name+' · ':'')+fmt(recs.length)+(recs.length===1?' row · ':' rows · ')+(S.delim==='\t'?'tab':S.delim)+' separated · '+(S.header?'header row detected':'no header row')+(R.base&&R.hasRel?' · relative paths resolved against '+R.base:'')+' · '+S.ms+' ms';
  $('rv-relhint').hidden=!(R.hasRel&&!R.base);
  var lv=[['all','All',recs.length],['error','Errors',err],['warn','Warnings',warn],['ok','Clean',ok]];
  $('rv-lv').innerHTML=lv.map(function(x){return '<button type="button" data-lv="'+x[0]+'" aria-pressed="'+(S.filter===x[0])+'">'+x[1]+' <span>'+fmt(x[2])+'</span></button>'}).join('');
  $('rv-types').innerHTML=TYPES.filter(function(t){return cnt[t[0]]}).map(function(t){return '<button type="button" class="rv-chip" data-type="'+t[0]+'" aria-pressed="'+(S.type===t[0])+'">'+t[1]+' <span>'+fmt(cnt[t[0]])+'</span></button>'}).join('')||'<span class="rv-dim">No issues found.</span>';
  renderTable();
}
function tile(n,l,c){return '<div class="rv-tile'+(c?' rv-tile--'+c:'')+'"><b>'+n+'</b><span>'+l+'</span></div>'}
function filtered(){
  var q=S.q.toLowerCase();
  return S.res.recs.filter(function(r){
    if(S.filter!=='all'&&r.lvl!==S.filter)return false;
    if(S.type&&!r.f.some(function(x){return x.t===S.type}))return false;
    if(q&&(r.src+' '+r.tgt+' '+(r.final||'')).toLowerCase().indexOf(q)<0)return false;
    return true;
  });
}
function renderTable(){
  var list=filtered(),show=list.slice(0,S.shown);
  var h='';
  show.forEach(function(r){
    var path=r.path&&r.path.length>1?r.path:null;
    h+='<tr class="rv-tr-'+r.lvl+'"><td class="rv-num">'+r.line+'</td>'+
      '<td class="rv-url">'+(r.src?esc(r.src):'<span class="rv-dim">empty</span>')+'</td>'+
      '<td class="rv-url">'+(path?pathHtml(path):(r.tgt?esc(r.tgt):'<span class="rv-dim">empty</span>'))+'</td>'+
      '<td class="rv-num">'+(r.hops!=null?r.hops:'–')+'</td>'+
      '<td><span class="rv-pill rv-pill--'+r.lvl+'">'+({error:'Error',warn:'Warning',ok:'OK'})[r.lvl]+'</span></td>'+
      '<td class="rv-find">'+(r.f.length?'<ul>'+r.f.map(function(x){return '<li class="rv-f-'+x.l+'">'+x.m+'</li>'}).join('')+'</ul>':'<span class="rv-dim">No issues</span>')+'</td></tr>';
  });
  $('rv-tbody').innerHTML=h||'<tr><td colspan="6" class="rv-empty-row">No rows match this filter.</td></tr>';
  $('rv-count').textContent='Showing '+fmt(show.length)+' of '+fmt(list.length)+' rows';
  $('rv-more').hidden=list.length<=S.shown;
}
function pathHtml(path){
  var d=S.res.disp;
  return path.map(function(k,i){var v=d.get(k)||k.replace(/^~/,'');return (i>1?'<span class="rv-arrow">→</span>':'')+'<span class="rv-node'+(i===path.length-1?' rv-node--end':'')+'">'+esc(v)+'</span>'}).slice(1).join('');
}

/* ---------------- Export ---------------- */
function csvCell(v){v=String(v==null?'':v);return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function strip(html){return html.replace(/<[^>]+>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')}
function exportFindings(){
  var out=[['Row','Source URL','Target URL','Final URL','Hops','Result','Findings']];
  S.res.recs.forEach(function(r){out.push([r.line,r.src,r.tgt,r.final||'',r.hops!=null?r.hops:'',({error:'Error',warn:'Warning',ok:'OK'})[r.lvl],r.f.map(function(x){return strip(x.m)}).join(' | ')])});
  dl(out.map(function(r){return r.map(csvCell).join(',')}).join('\r\n'),'redirect-findings.csv','text/csv');
}
function exportFlat(){
  var out=[['source','target']].concat(S.res.flat);
  dl(out.map(function(r){return r.map(csvCell).join(',')}).join('\r\n'),'redirect-map-flattened.csv','text/csv');
}
function pathPart(u){u=withScheme(u);if(/^\//.test(u))return u;try{var x=new URL(u);return x.pathname+x.search}catch(e){return null}}
function reEsc(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}
function exportServer(kind){
  var hosts={},lines=[],skipped=0;
  S.res.flat.forEach(function(p){
    var h=hostOf(p[0]);if(h)hosts[h]=1;
    var path=pathPart(p[0]);
    if(!path||path.indexOf('?')>-1){skipped++;lines.push('# Skipped (query string needs a rewrite rule): '+p[0]);return}
    var to=p[1].replace(/\s/g,'%20'),from=path.replace(/\s/g,'%20');
    if(kind==='apache')lines.push('RedirectMatch 301 ^'+reEsc(from)+'$ '+to);
    else lines.push('location = '+from+' { return 301 '+to+'; }');
  });
  var head=['# '+(kind==='apache'?'Apache (.htaccess)':'Nginx')+' rules generated by vukstojkovic.com/redirect-map-validator/','# Every rule points straight to the final URL. Review before deploying.'];
  if(Object.keys(hosts).length>1)head.push('# Sources span several hosts ('+Object.keys(hosts).join(', ')+'). Split the rules per host.');
  if(kind==='nginx')head.push('# Paste inside the matching server { } block.');
  dl(head.concat([''],lines).join('\n')+'\n',kind==='apache'?'redirects.htaccess':'redirects.nginx.conf','text/plain');
}
function dl(txt,name,type){
  var u=URL.createObjectURL(new Blob(['﻿'.slice(type==='text/csv'?0:1)+txt],{type:type+';charset=utf-8'})),a=document.createElement('a');
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);
}

/* ---------------- Učitavanje ---------------- */
function load(text,name){
  text=String(text||'');
  if(!text.trim()){msg('The file is empty.');return}
  S.delim=detectDelim(text);
  var rows=parseCSV(text,S.delim);
  if(!rows.length){msg('No rows found.');return}
  S.rows=rows;S.name=name||'';S.header=autoHeader(rows);S.roles=autoRoles(rows,S.header);S.filter='all';S.type='';S.q='';$('rv-q').value='';
  $('rv-header').checked=S.header;
  $('rv-file').textContent=(name||'Pasted data')+' · '+fmt(rows.length-(S.header?1:0))+(rows.length-(S.header?1:0)===1?' row':' rows');
  $('rv-step2').hidden=false;
  msg('');
  run();
  $('rv-step2').scrollIntoView({behavior:'smooth',block:'start'});
}
function msg(t){$('rv-msg').textContent=t;$('rv-msg').hidden=!t}

var SAMPLE_CHAIN=['Source URL,Redirect URL 1,Redirect URL 2,Final URL,Status Code',
'/old-page/,/page-1/,/page-2/,/new-page/,200',
'/category/seo,/category/seo/,—,/category/seo/,200',
'/article-old/,/article-new/,—,/article-new/,200',
'/services/seo-audit/,/page-1/,—,/page-1/,200',
'/blog/,/news/,—,/news/,200',
'/news/,/blog/,—,/blog/,200',
'/contact-us/,—,—,/contact/,200',
'/contact-us/,—,—,/get-in-touch/,200',
'/about,—,—,/about-me/,200',
'/about,—,—,/about-me/,200',
'/pricing/,—,—,/pricing/,200',
'/promo/,—,—,/sale/,404',
'/team/,—,—,see new page,200'].join('\n');
var SAMPLE_SF=['"Address","Content Type","Status Code","Status","Indexability","Indexability Status","Inlinks","Response Time","Redirect URL","Redirect Type"',
'"https://example.com/index.html","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","3","0,013","https://example.com/","HTTP Redirect"',
'"https://example.com/services","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","12","0,021","https://example.com/services/","HTTP Redirect"',
'"http://example.com/blog/","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","5","0,009","https://example.com/blog/","HTTP Redirect"',
'"https://example.com/old-guide/","text/html; charset=UTF-8","302","Found","Non-Indexable","Redirected","8","0,034","https://example.com/guides/seo/","HTTP Redirect"',
'"https://example.com/guides/seo/","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","2","0,018","https://example.com/guides/technical-seo/","HTTP Redirect"',
'"https://example.com/promo/","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","1","0,011","http://example.com/sale/","HTTP Redirect"',
'"https://example.com/a/","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","1","0,010","https://example.com/b/","HTTP Redirect"',
'"https://example.com/b/","text/html; charset=UTF-8","301","Moved Permanently","Non-Indexable","Redirected","1","0,012","https://example.com/a/","HTTP Redirect"'].join('\n');

function init(){
  var dz=$('rv-drop'),fi=$('rv-input');
  fi.addEventListener('change',function(){var f=fi.files&&fi.files[0];if(f)readFile(f);fi.value=''});
  ['dragenter','dragover'].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.add('rv-over')})});
  ['dragleave','drop'].forEach(function(ev){dz.addEventListener(ev,function(e){e.preventDefault();dz.classList.remove('rv-over')})});
  dz.addEventListener('drop',function(e){var f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f)readFile(f)});
  $('rv-paste-go').addEventListener('click',function(){load($('rv-paste').value,'Pasted data')});
  $('rv-s-chain').addEventListener('click',function(){$('rv-base').value='example.com';load(SAMPLE_CHAIN,'sample-chain-sheet.csv')});
  $('rv-s-sf').addEventListener('click',function(){$('rv-base').value='';load(SAMPLE_SF,'sample-screaming-frog-3xx.csv')});
  $('rv-s-dl').addEventListener('click',function(){dl(SAMPLE_CHAIN,'redirect-map-sample.csv','text/csv')});
  $('rv-clear').addEventListener('click',function(){S.rows=null;S.res=null;$('rv-step2').hidden=true;$('rv-step3').hidden=true;$('rv-paste').value='';$('rv-base').value='';$('rv-file').textContent='No file selected';msg('')});
  $('rv-map').addEventListener('change',function(e){
    var s=e.target.closest('select');if(!s)return;var c=+s.dataset.col,v=s.value;
    if(v==='source'||v==='target'||v==='fstatus')S.roles=S.roles.map(function(x,i){return i!==c&&x===v?'ignore':x});
    S.roles[c]=v;run();
  });
  $('rv-header').addEventListener('change',function(){S.header=this.checked;S.roles=autoRoles(S.rows,S.header);run()});
  ['rv-o-slash','rv-o-proto','rv-o-www','rv-o-ci'].forEach(function(id){$(id).addEventListener('change',run)});
  var bt;$('rv-base').addEventListener('input',function(){clearTimeout(bt);bt=setTimeout(run,300)});
  $('rv-lv').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.filter=b.dataset.lv;S.shown=100;renderResults()});
  $('rv-types').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.type=S.type===b.dataset.type?'':b.dataset.type;S.shown=100;renderResults()});
  var qt;$('rv-q').addEventListener('input',function(){var v=this.value;clearTimeout(qt);qt=setTimeout(function(){S.q=v;S.shown=100;renderTable()},150)});
  $('rv-more').addEventListener('click',function(){S.shown+=200;renderTable()});
  $('rv-x-find').addEventListener('click',exportFindings);
  $('rv-x-flat').addEventListener('click',exportFlat);
  $('rv-x-apache').addEventListener('click',function(){exportServer('apache')});
  $('rv-x-nginx').addEventListener('click',function(){exportServer('nginx')});
}
function readFile(f){
  if(f.size>30*1024*1024){msg('That file is over 30 MB. Split it or remove unused columns first.');return}
  var r=new FileReader();r.onload=function(){load(r.result,f.name)};r.onerror=function(){msg('Could not read the file.')};r.readAsText(f);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

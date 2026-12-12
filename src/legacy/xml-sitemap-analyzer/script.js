(function(){
'use strict';
var $=function(id){return document.getElementById(id)};
var NS='http://www.sitemaps.org/schemas/sitemap/0.9';
var S={files:[],res:null,cmp:{text:'',slash:false,view:'missing'},iss:{lv:'all',type:'',q:'',shown:100},url:{q:'',flag:'',folder:'',file:'',shown:100}};
var uid=0;

/* ---------- Helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function fmtN(n){return Number(n).toLocaleString('en-US')}
function fmtB(b){return b>=1048576?(b/1048576).toFixed(1)+' MB':b>=1024?Math.round(b/1024)+' KB':b+' B'}
function plural(n,w,p){return fmtN(n)+' '+(n===1?w:(p||w+'s'))}
function msg(t){var m=$('sm-msg');if(!t){m.hidden=true;return}m.textContent=t;m.hidden=false}
var toastT;
function toast(t){var el=$('sm-toast');el.lastElementChild.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on')},2200)}
function download(name,text,type){
  var a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:(type||'text/plain')+';charset=utf-8'}));
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},1500);
}
function csvCell(v){v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csv(rows){return '﻿'+rows.map(function(r){return r.map(csvCell).join(',')}).join('\r\n')+'\r\n'}
function xmlEsc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')}
function strip(h){return String(h).replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&')}
function baseName(s){var p=String(s).split(/[?#]/)[0].split(/[\/\\]/).filter(Boolean);return (p.pop()||'').toLowerCase().replace(/\.gz$/,'')}
function isoDay(d){return d.toISOString().slice(0,10)}

/* W3C Datetime as used by sitemaps */
var W3C=/^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?)?)?$/;
function parseLm(v){
  var m=W3C.exec(v);if(!m)return null;
  var y=+m[1],mo=m[2]?+m[2]:1,d=m[3]?+m[3]:1;
  if(mo<1||mo>12||d<1||d>31)return null;
  if(m[4]&&(+m[4]>23||+m[5]>59||(m[6]&&+m[6]>59)))return null;
  var t=Date.parse(m[4]?v:(y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0')+'T00:00:00Z'));
  if(isNaN(t))return null;
  var chk=new Date(Date.UTC(y,mo-1,d));if(chk.getUTCDate()!==d)return null;
  return t;
}
function lmHint(v){
  if(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v))return 'Use T between date and time, not a space.';
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v))return 'A time needs a time zone, like Z or +01:00.';
  if(/^\d{1,2}[.\/]\d{1,2}[.\/]\d{4}/.test(v))return 'Use YYYY-MM-DD.';
  if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?[+-]\d{4}$/.test(v))return 'The time zone needs a colon, like +01:00.';
  return 'Use W3C Datetime, like 2026-03-15 or 2026-03-15T10:30:00+01:00.';
}

/* ---------- Reading files ---------- */
function readFiles(list){
  msg('');
  Array.prototype.forEach.call(list,function(f){
    if(f.size>300*1024*1024){msg(f.name+' is over 300 MB and was skipped.');return}
    f.arrayBuffer().then(function(buf){
      var u8=new Uint8Array(buf);
      if(u8[0]===0x1f&&u8[1]===0x8b){
        if(!('DecompressionStream' in window)){msg('This browser cannot unzip '+f.name+'. Unzip it first and load the .xml.');return}
        return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(function(t){addFile(f.name,t,buf.byteLength,true)});
      }
      addFile(f.name,new TextDecoder('utf-8').decode(u8),buf.byteLength,false);
    }).catch(function(){msg('Could not read '+f.name+'. If it is gzipped, check that it is a complete .gz file.')});
  });
}
function uniqueName(n){var base=n,i=2;while(S.files.some(function(f){return f.name===n})){n=base.replace(/(\.[a-z]+(\.gz)?)?$/i,' ('+(i++)+')$1')}return n}
function addFile(name,text,comp,gz){
  var f=parseFile(uniqueName(name),text,comp,gz);
  S.files.push(f);renderFiles();schedule();
}
function cleanErr(t){
  t=t.split(/Below is a rendering/i)[0];var m=t.match(/error on line (\d+) at column (\d+):\s*([^\n]+)/i);
  var out=m?'Line '+m[1]+', column '+m[2]+': '+m[3].trim():(t.match(/Line Number (\d+), Column (\d+)/)?'Line '+RegExp.$1+', column '+RegExp.$2+': '+t.split('\n')[0]:t.replace(/\s+/g,' ').slice(0,200));
  if(/EntityRef|xmlParseEntityRef|&|entity/i.test(out))out+=' This is usually an unescaped & in a URL. Write it as &amp;.';
  return out;
}
function parseFile(name,text,comp,gz){
  var f={id:++uid,name:name,gz:gz,comp:comp,size:new Blob([text]).size,kind:'error',err:'',enc:'',ns:'',urls:[],kids:[],ext:{img:0,vid:0,news:0,hl:0},cf:0,pr:0};
  var t=text.replace(/^﻿/,''),tr=t.replace(/^\s+/,'');
  if(!tr){f.err='The file is empty.';return f}
  if(tr.charAt(0)!=='<'){
    f.kind='text';
    t.split(/\r?\n/).forEach(function(l){var v=l.trim();if(v)f.urls.push({i:f.urls.length+1,loc:v,raw:v,lastmod:'',cf:'',pr:'',img:0,vid:0,news:0,hl:0})});
    return f;
  }
  var em=tr.match(/^<\?xml[^>]*encoding\s*=\s*["']([^"']+)["']/i);f.enc=em?em[1]:'';
  var doc=new DOMParser().parseFromString(t,'application/xml'),pe=doc.getElementsByTagName('parsererror')[0];
  if(pe){f.err=cleanErr(pe.textContent);return f}
  var root=doc.documentElement,ln=root.localName,c,d;
  f.ns=root.namespaceURI||'';
  if(ln==='urlset'){
    f.kind='urlset';
    for(c=root.firstElementChild;c;c=c.nextElementSibling){
      if(c.localName!=='url')continue;
      var e={i:f.urls.length+1,loc:'',raw:'',lastmod:'',cf:'',pr:'',img:0,vid:0,news:0,hl:0,noloc:true};
      for(d=c.firstElementChild;d;d=d.nextElementSibling){
        var n=d.localName;
        if(n==='loc'){e.raw=d.textContent;e.loc=e.raw.trim();e.noloc=false}
        else if(n==='lastmod')e.lastmod=d.textContent.trim();
        else if(n==='changefreq'){e.cf=d.textContent.trim();f.cf++}
        else if(n==='priority'){e.pr=d.textContent.trim();f.pr++}
        else if(n==='image'){e.img++;f.ext.img++}
        else if(n==='video'){e.vid++;f.ext.vid++}
        else if(n==='news'){e.news++;f.ext.news++}
        else if(n==='link'&&d.hasAttribute('hreflang')){e.hl++;f.ext.hl++}
      }
      f.urls.push(e);
    }
  }else if(ln==='sitemapindex'){
    f.kind='index';
    for(c=root.firstElementChild;c;c=c.nextElementSibling){
      if(c.localName!=='sitemap')continue;
      var k={i:f.kids.length+1,loc:'',raw:'',lastmod:''};
      for(d=c.firstElementChild;d;d=d.nextElementSibling){if(d.localName==='loc'){k.raw=d.textContent;k.loc=k.raw.trim()}else if(d.localName==='lastmod')k.lastmod=d.textContent.trim()}
      f.kids.push(k);
    }
  }else{
    f.err='The root element is <'+root.nodeName+'>. A sitemap must start with <urlset> or <sitemapindex>.';
    if(/^(html|rss|feed)$/i.test(ln))f.err+=' This looks like '+(ln.toLowerCase()==='html'?'an HTML page':'a feed')+', not a sitemap.';
  }
  return f;
}

/* ---------- Analysis ---------- */
var TYPES={
  'xml-error':['error','Invalid XML'],
  'namespace':['error','Wrong namespace'],
  'limit-urls':['error','Over 50,000 entries'],
  'limit-size':['error','Over 50 MB'],
  'loc-missing':['error','Missing <loc>'],
  'loc-relative':['error','Relative URL'],
  'loc-invalid':['error','Malformed URL'],
  'loc-long':['error','URL over 2,048 characters'],
  'nested-index':['error','Index inside an index'],
  'lm-invalid':['error','Invalid lastmod'],
  'encoding':['warn','Not UTF-8'],
  'limit-near':['warn','Close to the limit'],
  'empty':['warn','Empty sitemap'],
  'duplicate':['warn','Duplicate URL'],
  'near-dup':['warn','Near duplicate'],
  'cross-host':['warn','Other host'],
  'www-mix':['warn','www mismatch'],
  'proto-mix':['warn','Protocol mismatch'],
  'fragment':['warn','URL with #fragment'],
  'tracking':['warn','Tracking or session parameter'],
  'low-value':['warn','Cart, account or search URL'],
  'resource':['warn','File, not a page'],
  'lm-future':['warn','lastmod in the future'],
  'lm-uniform':['warn','Same lastmod everywhere'],
  'loc-space':['warn','Whitespace in <loc>'],
  'dup-child':['warn','Sitemap listed twice'],
  'pagination':['info','Paginated URL'],
  'archive':['info','Tag or author archive'],
  'query':['info','URL with parameters'],
  'lm-missing':['info','No lastmod'],
  'ignored':['info','priority and changefreq'],
  'tag-invalid':['info','Invalid priority or changefreq'],
  'child-missing':['info','Child sitemap not loaded'],
  'orphan':['info','Not in any index'],
  'index-lm':['info','Index lastmod is stale'],
  'hreflang':['info','Contains hreflang']
};
var PAT={
  tracking:/[?&;](utm_[a-z]+|gclid|fbclid|msclkid|dclid|mc_cid|mc_eid|_ga|_gl|yclid|sessionid|sid|phpsessid|jsessionid|zanpid)=|;jsessionid=/i,
  lowvalue:/\/(cart|basket|checkout|my-account|account|login|log-in|signin|sign-in|register|wp-admin|wp-login\.php|wp-json|cgi-bin|search|xmlrpc\.php)(\/|$)|\/feed\/?$|[?&](s|q|search|add-to-cart|add_to_cart|orderby|filter_[a-z_]+)=/i,
  pagination:/\/page\/\d+\/?$|[?&](page|pg|paged|p)=\d+/i,
  archive:/\/(tag|tags|author)\//i,
  resource:/\.(jpe?g|png|gif|webp|avif|svg|ico|css|js|json|woff2?|ttf|mp4|webm|mp3|zip|rar|gz|xml)$/i
};
function analyze(){
  var now=Date.now(),F=[],agg={};
  function add(type,file,url,detail,extra){var o={sev:TYPES[type][0],type:type,file:file||'',url:url||'',detail:detail};if(extra)for(var k in extra)o[k]=extra[k];F.push(o);return o}
  function aggr(type,file,e,note){var k=type+'|'+(file||'');var a=agg[k]||(agg[k]={type:type,file:file,n:0,ex:[],notes:{}});a.n++;if(a.ex.length<3)a.ex.push(e.loc||('#'+e.i));if(note)a.notes[note]=(a.notes[note]||0)+1;return a}
  function flag(e,t){if(e.flags.indexOf(t)<0)e.flags.push(t)}
  var files=S.files,all=[],hostC={},protoC={};
  files.forEach(function(f){
    f.maxLm=0;
    if(f.kind!=='urlset'&&f.kind!=='text')return;
    f.urls.forEach(function(e){
      e.f=f;e.flags=[];e.u=null;e.lm=null;
      if(/^https?:\/\//i.test(e.loc)&&!/\s/.test(e.loc)){try{e.u=new URL(e.loc)}catch(_){}}
      if(e.u){hostC[e.u.hostname]=(hostC[e.u.hostname]||0)+1;protoC[e.u.protocol]=(protoC[e.u.protocol]||0)+1}
      all.push(e);
    });
  });
  var mainHost=Object.keys(hostC).sort(function(a,b){return hostC[b]-hostC[a]})[0]||'';
  var mainProto=Object.keys(protoC).sort(function(a,b){return protoC[b]-protoC[a]})[0]||'https:';
  var bare=function(h){return h.replace(/^www\./,'')};

  /* file level */
  files.forEach(function(f){
    if(f.kind==='error'){add('xml-error',f.name,'',esc(f.err));return}
    if(f.enc&&!/^utf-?8$/i.test(f.enc))add('encoding',f.name,'','The file declares <code>encoding="'+esc(f.enc)+'"</code>. Sitemaps must be UTF-8.');
    if(f.kind!=='text'){
      if(!f.ns)add('namespace',f.name,'','The root element has no namespace. Add <code>xmlns="'+NS+'"</code>.');
      else if(f.ns!==NS)add('namespace',f.name,'','The namespace is <code>'+esc(f.ns)+'</code>. It must be exactly <code>'+NS+'</code>.');
    }
    var n=f.kind==='index'?f.kids.length:f.urls.length,what=f.kind==='index'?'sitemaps':'URLs';
    if(n>50000)add('limit-urls',f.name,'',fmtN(n)+' '+what+' in one file. The limit is 50,000. Split it'+(f.kind==='index'?' into several indexes.':' and list the parts in a sitemap index.'));
    else if(n>45000)add('limit-near',f.name,'',fmtN(n)+' '+what+'. The limit is 50,000, so the next content push may break it.');
    if(f.size>52428800)add('limit-size',f.name,'','Uncompressed size is '+fmtB(f.size)+'. The limit is 50 MB, even when the file is gzipped.');
    if(!n)add('empty',f.name,'','The file has no '+(f.kind==='index'?'&lt;sitemap&gt;':'&lt;url&gt;')+' entries.');
    if(f.cf||f.pr)add('ignored',f.name,'',(f.pr?plural(f.pr,'URL')+' with &lt;priority&gt;':'')+(f.pr&&f.cf?', ':'')+(f.cf?plural(f.cf,'URL')+' with &lt;changefreq&gt;':'')+'. Google ignores both, so they are harmless but not worth maintaining.');
    if(f.ext.hl)add('hreflang',f.name,'',plural(f.ext.hl,'hreflang link')+' in this sitemap. Check the annotations with the <a href="../hreflang-validator/">hreflang validator</a>.');
  });

  /* URL level */
  var seen={},near={},nUrlLm={};
  all.forEach(function(e){
    var f=e.f,fn=f.name;
    if(e.noloc||!e.loc){flag(e,'loc-missing');add('loc-missing',fn,'#'+e.i,'Entry #'+e.i+' has no &lt;loc&gt; value.');return}
    if(!/^https?:\/\//i.test(e.loc)){flag(e,'loc-relative');add('loc-relative',fn,e.loc,'Not an absolute URL. Every &lt;loc&gt; needs the protocol and host, like <code>https://example.com/page/</code>.');return}
    if(!e.u){flag(e,'loc-invalid');add('loc-invalid',fn,e.loc,/\s/.test(e.loc)?'The URL contains spaces. Encode them as <code>%20</code>.':'Not a valid URL.');return}
    if(e.raw!==e.loc){flag(e,'loc-space');aggr('loc-space',fn,e)}
    if(e.loc.length>2048){flag(e,'loc-long');add('loc-long',fn,e.loc,fmtN(e.loc.length)+' characters. Search engines may not process URLs over 2,048 characters.')}
    if(e.u.hash){flag(e,'fragment');aggr('fragment',fn,e)}
    if(e.u.hostname!==mainHost){
      if(bare(e.u.hostname)===bare(mainHost)){flag(e,'www-mix');aggr('www-mix','',e)}
      else{flag(e,'cross-host');aggr('cross-host','',e,e.u.hostname)}
    }else if(e.u.protocol!==mainProto){flag(e,'proto-mix');aggr('proto-mix','',e)}
    if(seen[e.loc]){var s0=seen[e.loc];flag(e,'duplicate');flag(s0,'duplicate');add('duplicate',fn,e.loc,'Listed more than once. First seen in <code>'+esc(s0.f.name)+'</code>, entry #'+s0.i+'.')}
    else{
      seen[e.loc]=e;
      var nk=e.u.protocol+'//'+e.u.hostname.toLowerCase()+e.u.pathname.toLowerCase().replace(/\/+$/,'')+e.u.search;
      if(near[nk]){flag(e,'near-dup');flag(near[nk],'near-dup');add('near-dup',fn,e.loc,'Differs from <code>'+esc(near[nk].loc)+'</code> only by trailing slash or letter case. Keep only the canonical version.')}
      else near[nk]=e;
    }
    var full=e.u.pathname+e.u.search;
    if(PAT.tracking.test(full)){flag(e,'tracking');aggr('tracking','',e)}
    else if(PAT.lowvalue.test(full)){flag(e,'low-value');aggr('low-value','',e)}
    else if(PAT.pagination.test(full)){flag(e,'pagination');aggr('pagination','',e)}
    else if(e.u.search){flag(e,'query');aggr('query','',e)}
    if(PAT.archive.test(e.u.pathname)){flag(e,'archive');aggr('archive','',e)}
    if(PAT.resource.test(e.u.pathname)){flag(e,'resource');aggr('resource','',e)}
    if(e.lastmod){
      var t=parseLm(e.lastmod);
      if(t===null){flag(e,'lm-invalid');aggr('lm-invalid',fn,e,e.lastmod)}
      else{e.lm=t;if(t>f.maxLm)f.maxLm=t;if(t>now+86400000){flag(e,'lm-future');aggr('lm-future',fn,e,isoDay(new Date(t)))}}
    }else flag(e,'lm-missing');
    if(e.pr&&!(/^(0(\.\d+)?|1(\.0+)?)$/.test(e.pr))){aggr('tag-invalid',fn,e,'priority '+e.pr)}
    if(e.cf&&!/^(always|hourly|daily|weekly|monthly|yearly|never)$/.test(e.cf)){aggr('tag-invalid',fn,e,'changefreq '+e.cf)}
  });

  /* lastmod per file */
  files.forEach(function(f){
    if(f.kind!=='urlset'&&f.kind!=='text')return;
    var tot=f.urls.length,withLm=0,vals={};
    f.urls.forEach(function(e){if(e.lm!=null){withLm++;var k=e.lastmod;vals[k]=(vals[k]||0)+1}});
    if(tot&&!withLm&&f.kind==='urlset')add('lm-missing',f.name,'','None of the '+plural(tot,'URL')+' has a &lt;lastmod&gt;. Accurate lastmod helps search engines recrawl changed pages first.');
    else if(withLm&&withLm<tot)add('lm-missing',f.name,'',plural(tot-withLm,'URL')+' of '+fmtN(tot)+' have no &lt;lastmod&gt;.');
    if(withLm>=20){var top=0,tv='';Object.keys(vals).forEach(function(k){if(vals[k]>top){top=vals[k];tv=k}});
      if(top/withLm>=0.95)add('lm-uniform',f.name,'',Math.round(top/withLm*100)+'% of URLs share the lastmod <code>'+esc(tv)+'</code>. That usually means the generator writes the build time, not the content change, and Google then ignores lastmod for the file.');}
  });

  /* aggregated findings */
  var AGG={
    'loc-space':function(a){return plural(a.n,'URL')+' with spaces or line breaks inside &lt;loc&gt;. Most parsers trim them, but the value should be exact.'},
    'fragment':function(a){return plural(a.n,'URL')+' with a #fragment. Search engines drop the fragment, so these duplicate other URLs.'},
    'www-mix':function(a){return plural(a.n,'URL')+(a.n===1?' uses':' use')+' the other www version than the main host <code>'+esc(mainHost)+'</code>. List only the version your canonicals use.'},
    'cross-host':function(a){return plural(a.n,'URL')+' on '+Object.keys(a.notes).map(function(h){return '<code>'+esc(h)+'</code>'}).slice(0,4).join(', ')+' instead of <code>'+esc(mainHost)+'</code>. Google only accepts other hosts when both are verified in the same Search Console account.'},
    'proto-mix':function(a){return plural(a.n,'URL')+(a.n===1?' uses ':' use ')+(mainProto==='https:'?'http://':'https://')+' while most use '+mainProto+'//. These usually redirect.'},
    'tracking':function(a){return plural(a.n,'URL')+' with tracking or session parameters. These are never canonical and should not be in a sitemap.'},
    'low-value':function(a){return plural(a.n,'URL')+(a.n===1?' looks':' look')+' like cart, checkout, account, login, search or feed pages. These are usually noindexed or blocked and do not belong in a sitemap.'},
    'pagination':function(a){return plural(a.n,'paginated URL')+'. Fine if '+(a.n===1?'it is':'they are')+' indexable and self-canonical, otherwise remove them.'},
    'archive':function(a){return plural(a.n,'tag or author archive URL')+'. Keep them only if these archives are indexable and useful landing pages.'},
    'query':function(a){return plural(a.n,'URL')+' with query parameters. Check that each one is the canonical version of its page.'},
    'resource':function(a){return plural(a.n,'URL')+(a.n===1?' points':' point')+' to files such as images, scripts or PDFs. List images with the image extension instead, and keep pages in &lt;loc&gt;.'},
    'lm-invalid':function(a){var v=Object.keys(a.notes);return plural(a.n,'lastmod value')+' not in W3C Datetime format, for example <code>'+esc(v[0])+'</code>. '+lmHint(v[0])},
    'lm-future':function(a){return plural(a.n,'URL')+' with a lastmod in the future, for example <code>'+esc(Object.keys(a.notes)[0])+'</code>. Check the generator\'s clock and time zone.'},
    'tag-invalid':function(a){return plural(a.n,'invalid value')+': '+Object.keys(a.notes).slice(0,3).map(function(x){return '<code>'+esc(x)+'</code>'}).join(', ')+'. Ignored by Google anyway, but worth cleaning up or removing.'}
  };
  Object.keys(agg).forEach(function(k){var a=agg[k];add(a.type,a.file||'',a.n>1?'':a.ex[0],AGG[a.type](a),{ex:a.ex,n:a.n})});

  /* indexes */
  var idx=files.filter(function(f){return f.kind==='index'}),byName={},ref={},missing=[];
  files.forEach(function(f){byName[baseName(f.name)]=f});
  idx.forEach(function(ix){
    var kseen={};
    ix.kids.forEach(function(k){
      if(!k.loc){add('loc-missing',ix.name,'#'+k.i,'Sitemap entry #'+k.i+' has no &lt;loc&gt;.');return}
      if(!/^https?:\/\//i.test(k.loc)){add('loc-relative',ix.name,k.loc,'Sitemap locations must be absolute URLs.');return}
      if(kseen[k.loc]){add('dup-child',ix.name,k.loc,'This sitemap is listed more than once in the index.');return}
      kseen[k.loc]=1;
      var ku=null;try{ku=new URL(k.loc)}catch(_){}
      if(ku&&mainHost&&bare(ku.hostname)!==bare(mainHost))add('cross-host',ix.name,k.loc,'Child sitemap on <code>'+esc(ku.hostname)+'</code>, while the URLs are on <code>'+esc(mainHost)+'</code>. Cross-host sitemaps need verification of both hosts.');
      var klm=null;
      if(k.lastmod){klm=parseLm(k.lastmod);if(klm===null)add('lm-invalid',ix.name,k.loc,'lastmod <code>'+esc(k.lastmod)+'</code> is not valid W3C Datetime. '+lmHint(k.lastmod))}
      var lf=byName[baseName(k.loc)];
      if(lf&&lf!==ix){
        ref[lf.id]=1;
        if(lf.kind==='index')add('nested-index',ix.name,k.loc,'This entry points to another sitemap index (<code>'+esc(lf.name)+'</code>). An index can only list sitemaps, not other indexes.');
        if(klm&&lf.maxLm&&lf.maxLm>klm+86400000)add('index-lm',ix.name,k.loc,'The index says this sitemap changed on '+isoDay(new Date(klm))+', but it contains URLs modified on '+isoDay(new Date(lf.maxLm))+'. Update the index lastmod whenever a child changes.');
      }else if(!lf)missing.push(k.loc);
    });
  });
  if(missing.length)add('child-missing','','',plural(missing.length,'sitemap')+' listed in the index '+(missing.length===1?'is':'are')+' not loaded, so '+(missing.length===1?'its':'their')+' URLs are not checked: '+missing.slice(0,4).map(function(x){return '<code>'+esc(baseName(x)||x)+'</code>'}).join(', ')+(missing.length>4?' and '+(missing.length-4)+' more':'')+'. Save them and drop them in with the index.',{ex:missing.slice(0,3),n:missing.length});
  if(idx.length)files.forEach(function(f){if((f.kind==='urlset'||f.kind==='text')&&!ref[f.id])add('orphan',f.name,'','Loaded, but not listed in any loaded sitemap index. Make sure search engines can find it through the index, robots.txt or Search Console.')});

  var order={error:0,warn:1,info:2};
  F.sort(function(a,b){return order[a.sev]-order[b.sev]||(Object.keys(TYPES).indexOf(a.type)-Object.keys(TYPES).indexOf(b.type))});
  return {F:F,all:all,mainHost:mainHost,mainProto:mainProto,hostC:hostC,uniq:Object.keys(seen).length,missing:missing};
}

/* ---------- Rendering ---------- */
var runT;
function schedule(){clearTimeout(runT);runT=setTimeout(run,60)}
function run(){
  if(!S.files.length){$('sm-rep').hidden=true;S.res=null;return}
  var t0=performance.now();
  S.res=analyze();
  S.res.ms=Math.max(1,Math.round(performance.now()-t0));
  $('sm-rep').hidden=false;
  renderOverview();renderIssues(true);renderStructure();renderFresh();buildUrlFilters();renderUrls();renderCompare();
}
function renderFiles(){
  var icons={urlset:'description',index:'account_tree',text:'notes',error:'error'};
  var label={urlset:['URL set','ok'],index:['Index','info'],text:['Text sitemap','dim'],error:['Error','error']};
  $('sm-files').innerHTML=S.files.map(function(f){
    var n=f.kind==='index'?plural(f.kids.length,'sitemap'):f.kind==='error'?'Could not be parsed':plural(f.urls.length,'URL');
    return '<div class="sm-file"><span class="ms" aria-hidden="true">'+icons[f.kind]+'</span><div style="min-width:0"><b title="'+esc(f.name)+'">'+esc(f.name)+'</b><small>'+n+' · '+fmtB(f.size)+(f.gz?' unzipped from '+fmtB(f.comp):'')+'</small></div><span class="sm-pill sm-pill--'+label[f.kind][1]+'">'+label[f.kind][0]+'</span><button type="button" data-rm="'+f.id+'" aria-label="Remove '+esc(f.name)+'"><span class="ms" aria-hidden="true">close</span></button></div>';
  }).join('');
}
function tile(v,l,c){return '<div class="sm-tile'+(c?' sm-tile--'+c:'')+'"><b>'+v+'</b><span>'+l+'</span></div>'}
function counts(){var c={error:0,warn:0,info:0};S.res.F.forEach(function(f){c[f.sev]++});return c}
function renderOverview(){
  var R=S.res,c=counts(),files=S.files;
  var nIdx=files.filter(function(f){return f.kind==='index'}).length,nSet=files.filter(function(f){return f.kind==='urlset'||f.kind==='text'}).length;
  var withLm=R.all.filter(function(e){return e.lm!=null}).length;
  var dups=R.F.filter(function(f){return f.type==='duplicate'}).length;
  $('sm-meta').textContent=plural(files.length,'file')+' · main host '+(R.mainHost||'–')+' · analysed in '+R.ms+' ms';
  var v=$('sm-verdict');
  if(c.error){v.className='sm-verdict sm-verdict--err';v.innerHTML='<span class="ms" aria-hidden="true">error</span><div><b>'+plural(c.error,'error')+' to fix before you submit.</b><span>Errors break the protocol or make URLs unusable. Start with those, then work through the warnings.</span></div>'}
  else if(c.warn){v.className='sm-verdict sm-verdict--warn';v.innerHTML='<span class="ms" aria-hidden="true">warning</span><div><b>Valid, with '+plural(c.warn,'warning')+'.</b><span>Search engines can read it. The warnings are URLs and dates that make the sitemap less trustworthy.</span></div>'}
  else{v.className='sm-verdict sm-verdict--ok';v.innerHTML='<span class="ms" aria-hidden="true">check_circle</span><div><b>Clean and ready to submit.</b><span>No protocol errors and no problem URLs found'+(c.info?'. A few notices below are worth a look.':'.')+'</span></div>'}
  $('sm-stats').innerHTML=tile(fmtN(R.uniq),'Unique URLs')+tile(nSet+(nIdx?' + '+nIdx:''),'Sitemaps'+(nIdx?' + indexes':''))+
    tile(c.error,'Errors',c.error?'err':'ok')+tile(c.warn,'Warnings',c.warn?'warn':'')+
    tile(R.all.length?Math.round(withLm/R.all.length*100)+'%':'–','URLs with lastmod')+tile(fmtN(Math.max(0,dups)),'Duplicate entries',dups>0?'warn':'');
  var ext={img:0,vid:0,news:0,hl:0};files.forEach(function(f){for(var k in ext)ext[k]+=f.ext[k]});
  var ex=[];if(ext.img)ex.push(plural(ext.img,'image'));if(ext.vid)ex.push(plural(ext.vid,'video'));if(ext.news)ex.push(plural(ext.news,'news entry','news entries'));if(ext.hl)ex.push(plural(ext.hl,'hreflang link'));
  $('sm-ext').innerHTML=ex.length?'<span>Extensions:</span>'+ex.map(function(x){return '<span class="sm-pill sm-pill--dim">'+x+'</span>'}).join(''):'';
  var fc={};R.F.forEach(function(f){if(!f.file)return;var o=fc[f.file]||(fc[f.file]={error:0,warn:0});if(f.sev!=='info')o[f.sev]++});
  var kindL={urlset:'URL set',index:'Index',text:'Text',error:'Error'};
  $('sm-ftable').innerHTML='<thead><tr><th>File</th><th>Type</th><th>Entries</th><th>Size</th><th>Newest lastmod</th><th>Problems</th></tr></thead><tbody>'+files.map(function(f){
    var o=fc[f.name]||{error:0,warn:0};
    return '<tr><td>'+esc(f.name)+'</td><td>'+kindL[f.kind]+'</td><td class="num">'+(f.kind==='error'?'–':fmtN(f.kind==='index'?f.kids.length:f.urls.length))+'</td><td class="num">'+fmtB(f.size)+(f.gz?' <span class="sm-dim">(gz)</span>':'')+'</td><td class="num">'+(f.maxLm?isoDay(new Date(f.maxLm)):'<span class="sm-dim">–</span>')+'</td><td>'+(o.error?'<span class="sm-pill sm-pill--error">'+o.error+' error'+(o.error>1?'s':'')+'</span> ':'')+(o.warn?'<span class="sm-pill sm-pill--warn">'+o.warn+' warning'+(o.warn>1?'s':'')+'</span>':'')+(!o.error&&!o.warn?'<span class="sm-pill sm-pill--ok">OK</span>':'')+'</td></tr>';
  }).join('')+'</tbody>';
  $('sm-nav-iss').textContent=R.F.length||'';
  $('sm-nav-urls').textContent=R.all.length?fmtN(R.all.length):'';
}
function renderIssues(reset){
  var R=S.res,I=S.iss;if(reset)I.shown=100;
  var c=counts();
  $('sm-lv').innerHTML=[['all','All',R.F.length],['error','Errors',c.error],['warn','Warnings',c.warn],['info','Notices',c.info]].map(function(x){return '<button type="button" data-lv="'+x[0]+'" aria-pressed="'+(I.lv===x[0])+'">'+x[1]+' <span>'+x[2]+'</span></button>'}).join('');
  var q=I.q.toLowerCase();
  var F=R.F.filter(function(f){return (I.lv==='all'||f.sev===I.lv)&&(!q||(f.file+' '+f.url+' '+strip(f.detail)+' '+TYPES[f.type][1]).toLowerCase().indexOf(q)>-1)});
  var tc={};F.forEach(function(f){tc[f.type]=(tc[f.type]||0)+1});
  if(I.type&&!tc[I.type])I.type='';
  $('sm-types').innerHTML=Object.keys(TYPES).filter(function(t){return tc[t]}).map(function(t){return '<button type="button" class="sm-chip" data-type="'+t+'" aria-pressed="'+(I.type===t)+'">'+esc(TYPES[t][1])+' <span>'+tc[t]+'</span></button>'}).join('');
  if(I.type)F=F.filter(function(f){return f.type===I.type});
  var sev={error:'Error',warn:'Warning',info:'Notice'};
  var html=F.slice(0,I.shown).map(function(f){
    var urlCell=f.url?'<div class="sm-url">'+esc(f.url)+'</div>':(f.ex&&f.ex.length?'<div class="sm-url sm-dim">'+f.ex.map(esc).join('<br>')+(f.n>f.ex.length?'<br>…':'')+'</div>':'<span class="sm-dim">–</span>');
    var more=(f.n>1&&FLAGGED[f.type])?' <button type="button" class="sm-btn sm-btn--sm" data-show="'+f.type+'" style="margin-top:8px">Show all '+fmtN(f.n)+'</button>':'';
    return '<tr class="s-'+f.sev+'"><td><span class="sm-pill sm-pill--'+f.sev+'">'+sev[f.sev]+'</span><div style="margin-top:6px;font-size:13.5px;color:var(--ink2);white-space:nowrap">'+esc(TYPES[f.type][1])+'</div></td><td class="sm-fn">'+(f.file?esc(f.file):'<span class="sm-dim">All files</span>')+'</td><td>'+urlCell+'</td><td class="sm-detail">'+f.detail+more+'</td></tr>';
  }).join('');
  if(!F.length)html='<tr><td colspan="4" class="sm-empty-row">'+(R.F.length?'No issues match this filter.':'No issues found.')+'</td></tr>';
  $('sm-itbody').innerHTML=html;
  $('sm-icount').textContent=F.length?'Showing '+Math.min(I.shown,F.length)+' of '+F.length:'';
  $('sm-imore').hidden=F.length<=I.shown;
}
var FLAGGED={'loc-space':1,'fragment':1,'www-mix':1,'cross-host':1,'proto-mix':1,'tracking':1,'low-value':1,'pagination':1,'archive':1,'query':1,'resource':1,'lm-invalid':1,'lm-future':1};
function hbars(el,rows,max,attr){
  el.innerHTML=rows.length?rows.map(function(r){return '<div class="sm-hb">'+(attr?'<button type="button" data-'+attr+'="'+esc(r[2]!=null?r[2]:r[0])+'" title="'+esc(r[0])+'">'+esc(r[0])+'</button>':'<span class="sm-mono" style="font-size:12.5px;color:var(--ink2)">'+esc(r[0])+'</span>')+'<i style="width:'+Math.max(1,Math.round(r[1]/max*100))+'%"></i><em>'+fmtN(r[1])+'</em></div>'}).join(''):'<p class="sm-hint">No URLs.</p>';
}
function folderOf(e){if(!e.u)return '(invalid)';var p=e.u.pathname.split('/').filter(Boolean);return p.length?'/'+decodeSafe(p[0])+'/':'/ (home)'}
function depthOf(e){return e.u?e.u.pathname.split('/').filter(Boolean).length:-1}
function decodeSafe(s){try{return decodeURIComponent(s)}catch(_){return s}}
function renderStructure(){
  var R=S.res,fc={},dc={},valid=R.all.filter(function(e){return e.u});
  valid.forEach(function(e){var f=folderOf(e);fc[f]=(fc[f]||0)+1;var d=depthOf(e);d=d>=6?'6+':String(d);dc[d]=(dc[d]||0)+1});
  var frows=Object.keys(fc).map(function(k){return [k,fc[k]]}).sort(function(a,b){return b[1]-a[1]});
  var rest=frows.slice(14).reduce(function(s,r){return s+r[1]},0);frows=frows.slice(0,14);
  var fmax=frows.length?frows[0][1]:1;
  hbars($('sm-folders'),frows,fmax,'folder');
  if(rest)$('sm-folders').insertAdjacentHTML('beforeend','<p class="sm-hint" style="margin:4px 0 0">'+fmtN(rest)+' more URLs in smaller sections.</p>');
  var drows=['0','1','2','3','4','5','6+'].filter(function(k){return dc[k]}).map(function(k){return [k==='0'?'Home (0)':k+(k==='1'?' level':' levels'),dc[k]]});
  hbars($('sm-depth'),drows,Math.max.apply(null,drows.map(function(r){return r[1]}).concat([1])));
  var hrows=Object.keys(R.hostC).map(function(h){return [h,R.hostC[h]]}).sort(function(a,b){return b[1]-a[1]}).slice(0,6);
  hbars($('sm-hosts'),hrows,hrows.length?hrows[0][1]:1);
}
function renderFresh(){
  var R=S.res,now=new Date(),months=[],lab=[],b={},old=0,none=0,fut=0,dates=[];
  for(var i=23;i>=0;i--){var d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-i,1));var k=d.toISOString().slice(0,7);months.push(k);b[k]=0}
  var first=months[0];
  R.all.forEach(function(e){
    if(e.lm==null){none++;return}
    dates.push(e.lm);
    if(e.lm>Date.now()+86400000){fut++;return}
    var k=new Date(e.lm).toISOString().slice(0,7);
    if(k<first)old++;else if(b[k]!=null)b[k]++;
  });
  var cols=[['Older',old,'alt','Before '+first]].concat(months.map(function(m){return [m,b[m],'',m]})).concat(fut?[['Future',fut,'fut','After today']]:[]);
  var max=Math.max.apply(null,cols.map(function(c){return c[1]}).concat([1]));
  $('sm-vbars').innerHTML=cols.map(function(c){return '<div class="sm-vb '+c[2]+'" title="'+esc(c[3])+': '+fmtN(c[1])+' URLs"><i style="height:'+(c[1]?Math.max(2,Math.round(c[1]/max*100)):0)+'%"></i></div>'}).join('');
  var M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  $('sm-vlab').innerHTML=cols.map(function(c){var tt='';if(c[2]==='alt')tt='Older';else if(c[2]==='fut')tt='Future';else{var mm=+c[0].slice(5,7);if(mm===1||mm===7)tt=M[mm-1]+' '+c[0].slice(2,4)}return '<span>'+tt+'</span>'}).join('');
  dates.sort(function(a,b){return a-b});
  var day=86400000,n=Date.now(),within=function(d){return dates.filter(function(t){return t>=n-d*day}).length};
  var pct=function(x){return R.all.length?Math.round(x/R.all.length*100)+'%':'–'};
  $('sm-fkv').innerHTML=[
    [dates.length?isoDay(new Date(dates[dates.length-1])):'–','Newest lastmod'],
    [dates.length?isoDay(new Date(dates[0])):'–','Oldest lastmod'],
    [pct(within(30)),'Changed in the last 30 days'],
    [pct(within(365)),'Changed in the last year'],
    [pct(none),'No lastmod']
  ].map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>'}).join('');
}
function buildUrlFilters(){
  var R=S.res,U=S.url,fl={},fo={};
  R.all.forEach(function(e){e.flags.forEach(function(t){fl[t]=(fl[t]||0)+1});var f=folderOf(e);fo[f]=(fo[f]||0)+1});
  var withIss=R.all.filter(function(e){return e.flags.some(function(t){return t!=='lm-missing'})}).length;
  $('sm-uflag').innerHTML='<option value="">All URLs ('+fmtN(R.all.length)+')</option><option value="any">With any issue ('+fmtN(withIss)+')</option>'+Object.keys(TYPES).filter(function(t){return fl[t]}).map(function(t){return '<option value="'+t+'">'+esc(TYPES[t][1])+' ('+fmtN(fl[t])+')</option>'}).join('');
  $('sm-ufolder').innerHTML='<option value="">All sections</option>'+Object.keys(fo).sort(function(a,b){return fo[b]-fo[a]}).slice(0,200).map(function(f){return '<option value="'+esc(f)+'">'+esc(f)+' ('+fmtN(fo[f])+')</option>'}).join('');
  var fs=S.files.filter(function(f){return f.kind==='urlset'||f.kind==='text'});
  $('sm-ufile').innerHTML='<option value="">All files</option>'+fs.map(function(f){return '<option value="'+f.id+'">'+esc(f.name)+'</option>'}).join('');
  $('sm-ufile').hidden=fs.length<2;
  if(U.flag&&!fl[U.flag]&&U.flag!=='any')U.flag='';
  if(U.folder&&!fo[U.folder])U.folder='';
  $('sm-uflag').value=U.flag;$('sm-ufolder').value=U.folder;$('sm-ufile').value=U.file;
}
function urlList(){
  var U=S.url,q=U.q.toLowerCase();
  return S.res.all.filter(function(e){
    if(U.flag==='any'&&!e.flags.some(function(t){return t!=='lm-missing'}))return false;
    if(U.flag&&U.flag!=='any'&&e.flags.indexOf(U.flag)<0)return false;
    if(U.folder&&folderOf(e)!==U.folder)return false;
    if(U.file&&String(e.f.id)!==String(U.file))return false;
    if(q&&e.loc.toLowerCase().indexOf(q)<0)return false;
    return true;
  });
}
function renderUrls(){
  var L=urlList(),U=S.url;
  var html=L.slice(0,U.shown).map(function(e){
    var fl=e.flags.filter(function(t){return t!=='lm-missing'}).map(function(t){return '<span class="sm-flag sm-pill--'+TYPES[t][0]+'">'+esc(TYPES[t][1])+'</span>'}).join('');
    return '<tr'+(e.flags.some(function(t){return TYPES[t][0]==='error'})?' class="s-error"':e.flags.some(function(t){return TYPES[t][0]==='warn'})?' class="s-warn"':'')+'><td><div class="sm-url">'+esc(e.loc||'#'+e.i)+'</div></td><td class="sm-fn">'+esc(e.f.name)+'</td><td class="sm-fn">'+(e.lastmod?esc(e.lastmod):'<span class="sm-dim">–</span>')+'</td><td>'+(fl||'<span class="sm-dim">–</span>')+'</td></tr>';
  }).join('');
  if(!L.length)html='<tr><td colspan="4" class="sm-empty-row">No URLs match these filters.</td></tr>';
  $('sm-utbody').innerHTML=html;
  $('sm-ucount').textContent=L.length?'Showing '+fmtN(Math.min(U.shown,L.length))+' of '+fmtN(L.length):'';
  $('sm-umore').hidden=L.length<=U.shown;
}
/* compare */
function cmpUrls(){var m=S.cmp.text.match(/https?:\/\/[^\s,;"'<>|]+/gi)||[];var o={},out=[];m.forEach(function(u){u=u.replace(/[).\]]+$/,'');if(!o[u]){o[u]=1;out.push(u)}});return out}
function cmpKey(u){return S.cmp.slash?u.replace(/\/+(?=$|\?)/,''):u}
function compareSets(){
  var list=cmpUrls();if(!list.length||!S.res)return null;
  var sm={},ls={};
  S.res.all.forEach(function(e){if(e.u)sm[cmpKey(e.loc)]=e.loc});
  list.forEach(function(u){ls[cmpKey(u)]=u});
  var missing=[],extra=[],both=0;
  Object.keys(ls).forEach(function(k){if(sm[k])both++;else missing.push(ls[k])});
  Object.keys(sm).forEach(function(k){if(!ls[k])extra.push(sm[k])});
  return {list:list.length,sm:Object.keys(sm).length,both:both,missing:missing,extra:extra};
}
function renderCompare(){
  var n=cmpUrls().length;$('sm-cmp-n').textContent=n?plural(n,'unique URL')+' in the list.':'';
  var C=S.res?compareSets():null;
  $('sm-compare').hidden=!C;$('sm-nav-cmp').hidden=!C;
  if(!C)return;
  $('sm-csub').textContent='Your list has '+plural(C.list,'URL')+', the sitemaps have '+plural(C.sm,'unique valid URL')+'.';
  $('sm-cstats').innerHTML=tile(fmtN(C.both),'In both','ok')+tile(fmtN(C.missing.length),'Missing from sitemap',C.missing.length?'err':'ok')+tile(fmtN(C.extra.length),'Only in sitemap',C.extra.length?'warn':'')+tile(C.list?Math.round(C.both/C.list*100)+'%':'–','Of your list is covered');
  document.querySelectorAll('#sm-cview button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.c===S.cmp.view))});
  var L=S.cmp.view==='missing'?C.missing:C.extra;
  var note=S.cmp.view==='missing'?'Pages from your list that no loaded sitemap contains. If they are indexable and canonical, add them.':'URLs in the sitemap that are not in your list. If the list is your indexable crawl, these are redirected, noindexed, canonicalised or orphaned. Fix or remove them.';
  $('sm-ctbody').innerHTML='<tr><td class="sm-hint" style="background:var(--bg2)">'+note+'</td></tr>'+(L.length?L.slice(0,300).map(function(u){return '<tr><td><div class="sm-url">'+esc(u)+'</div></td></tr>'}).join(''):'<tr><td class="sm-empty-row">Nothing here.</td></tr>');
  $('sm-ccount').textContent=L.length>300?'Showing 300 of '+fmtN(L.length)+'. Download for the full list.':L.length?fmtN(L.length)+' URLs':'';
  $('sm-cx').hidden=!L.length;
}

/* ---------- Exports ---------- */
function exportFindings(){
  var sev={error:'Error',warn:'Warning',info:'Notice'},rows=[['severity','issue','file','url','count','details','examples']];
  S.res.F.forEach(function(f){rows.push([sev[f.sev],TYPES[f.type][1],f.file,f.url,f.n||1,strip(f.detail),f.ex&&f.n>1?f.ex.join(' '):''])});
  download('sitemap-findings.csv',csv(rows),'text/csv');toast('sitemap-findings.csv downloaded');
}
function exportUrls(){
  var rows=[['url','file','entry','lastmod','changefreq','priority','images','videos','hreflang_links','section','depth','issues']];
  S.res.all.forEach(function(e){rows.push([e.loc,e.f.name,e.i,e.lastmod,e.cf,e.pr,e.img,e.vid,e.hl,folderOf(e),depthOf(e),e.flags.map(function(t){return TYPES[t][1]}).join('; ')])});
  download('sitemap-urls.csv',csv(rows),'text/csv');toast('sitemap-urls.csv downloaded');
}
function exportClean(){
  var R=S.res,bad={'loc-missing':1,'loc-relative':1,'loc-invalid':1,'loc-long':1,'fragment':1,'tracking':1,'cross-host':1,'www-mix':1,'proto-mix':1,'resource':1},seen={},keep=[];
  R.all.forEach(function(e){
    if(!e.u||e.flags.some(function(t){return bad[t]})||seen[e.loc])return;seen[e.loc]=1;keep.push(e);
  });
  if(!keep.length){toast('No URLs left to export');return}
  var chunks=[];for(var i=0;i<keep.length;i+=50000)chunks.push(keep.slice(i,i+50000));
  function xml(list){return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="'+NS+'">\n'+list.map(function(e){var lm=(e.lm!=null&&!(e.flags.indexOf('lm-future')>-1))?'\n    <lastmod>'+xmlEsc(e.lastmod)+'</lastmod>':'';return '  <url>\n    <loc>'+xmlEsc(e.loc)+'</loc>'+lm+'\n  </url>'}).join('\n')+'\n</urlset>\n'}
  if(chunks.length===1){download('sitemap-clean.xml',xml(keep),'application/xml');toast('sitemap-clean.xml: '+fmtN(keep.length)+' URLs');return}
  var origin=R.mainProto+'//'+R.mainHost;
  chunks.forEach(function(ch,ix){setTimeout(function(){download('sitemap-clean-'+(ix+1)+'.xml',xml(ch),'application/xml')},ix*400)});
  setTimeout(function(){
    var idx='<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="'+NS+'">\n'+chunks.map(function(_,ix){return '  <sitemap>\n    <loc>'+xmlEsc(origin+'/sitemap-clean-'+(ix+1)+'.xml')+'</loc>\n  </sitemap>'}).join('\n')+'\n</sitemapindex>\n';
    download('sitemap-clean-index.xml',idx,'application/xml');toast(fmtN(keep.length)+' URLs in '+chunks.length+' sitemaps + index');
  },chunks.length*400);
}
function exportCompare(){
  var C=compareSets();if(!C)return;var L=S.cmp.view==='missing'?C.missing:C.extra;
  download(S.cmp.view==='missing'?'missing-from-sitemap.txt':'only-in-sitemap.txt',L.join('\n')+'\n','text/plain');toast('List downloaded');
}

/* ---------- Samples ---------- */
var SAMPLES={
  urlset:[{n:'sitemap.xml',t:['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    '  <url><loc>https://example.com/</loc><lastmod>2026-10-28</lastmod><priority>1.0</priority><changefreq>daily</changefreq></url>',
    '  <url><loc>https://example.com/services/</loc><lastmod>2026-09-14T09:30:00+02:00</lastmod><priority>0.8</priority></url>',
    '  <url><loc>https://example.com/services</loc><lastmod>2026-09-14</lastmod></url>',
    '  <url><loc>https://example.com/about/</loc><lastmod>2026-02-03 10:00:00</lastmod></url>',
    '  <url><loc>https://example.com/blog/</loc><lastmod>2027-03-01</lastmod></url>',
    '  <url><loc>https://example.com/blog/hreflang-guide/</loc><lastmod>2026-06-30</lastmod><image:image><image:loc>https://example.com/img/hreflang.png</image:loc></image:image></url>',
    '  <url><loc>https://example.com/blog/hreflang-guide/</loc><lastmod>2026-06-30</lastmod></url>',
    '  <url><loc>https://example.com/blog/page/2/</loc><lastmod>2026-06-30</lastmod></url>',
    '  <url><loc>https://example.com/blog/tag/seo/</loc></url>',
    '  <url><loc>https://example.com/pricing/?utm_source=newsletter</loc><lastmod>2026-05-11</lastmod></url>',
    '  <url><loc>https://example.com/cart/</loc></url>',
    '  <url><loc>https://example.com/contact/#form</loc><lastmod>2025-11-20</lastmod></url>',
    '  <url><loc>http://example.com/case-studies/</loc><lastmod>2025-08-02</lastmod></url>',
    '  <url><loc>https://www.example.com/team/</loc><lastmod>2025-04-17</lastmod></url>',
    '  <url><loc>https://example.com/files/brochure.pdf</loc></url>',
    '  <url><loc>/privacy-policy/</loc><priority>1.5</priority></url>',
    '  <url><loc>https://example.com/products/?color=red&amp;size=m</loc><lastmod>2026-07-07</lastmod></url>',
    '</urlset>'].join('\n')}],
  index:[
    {n:'sitemap_index.xml',t:['<?xml version="1.0" encoding="UTF-8"?>','<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <sitemap><loc>https://example.com/page-sitemap.xml</loc><lastmod>2026-10-01T08:00:00+00:00</lastmod></sitemap>',
      '  <sitemap><loc>https://example.com/post-sitemap.xml</loc><lastmod>2026-03-01T08:00:00+00:00</lastmod></sitemap>',
      '  <sitemap><loc>https://example.com/product-sitemap.xml</loc><lastmod>2026-10-30T08:00:00+00:00</lastmod></sitemap>',
      '  <sitemap><loc>https://example.com/category-sitemap.xml</loc></sitemap>',
      '</sitemapindex>'].join('\n')},
    {n:'page-sitemap.xml',t:(function(){var r=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];['','about/','services/','services/technical-seo/','services/international-seo/','contact/','pricing/','case-studies/','faq/','privacy-policy/','terms/','careers/','partners/','press/','team/','locations/','locations/belgrade/','locations/berlin/','locations/london/','locations/new-york/','resources/','webinars/'].forEach(function(p){r.push('  <url><loc>https://example.com/'+p+'</loc><lastmod>2026-10-01T08:00:00+00:00</lastmod></url>')});r.push('</urlset>');return r.join('\n')})()},
    {n:'post-sitemap.xml',t:['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>https://example.com/blog/crawl-budget/</loc><lastmod>2026-02-11</lastmod></url>',
      '  <url><loc>https://example.com/blog/hreflang-guide/</loc><lastmod>2026-06-30</lastmod></url>',
      '  <url><loc>https://example.com/blog/site-migrations/</loc><lastmod>2026-09-02</lastmod></url>',
      '  <url><loc>https://example.com/blog/log-file-analysis/</loc><lastmod>2025-12-18</lastmod></url>',
      '  <url><loc>https://example.com/about/</loc><lastmod>2026-10-01</lastmod></url>',
      '</urlset>'].join('\n')},
    {n:'old-sitemap.xml',t:['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.google.com/schemas/sitemap/0.84">',
      '  <url><loc>https://example.com/old-landing/</loc><lastmod>2023-05-04</lastmod></url>','</urlset>'].join('\n')}
  ],
  broken:[{n:'broken-sitemap.xml',t:['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url><loc>https://example.com/</loc></url>',
    '  <url><loc>https://example.com/shop/?category=shoes&size=42</loc></url>',
    '</urlset>'].join('\n')}]
};
var CMP_SAMPLE=['https://example.com/','https://example.com/about/','https://example.com/services/','https://example.com/services/technical-seo/','https://example.com/services/international-seo/','https://example.com/services/site-migrations/','https://example.com/contact/','https://example.com/pricing/','https://example.com/blog/crawl-budget/','https://example.com/blog/hreflang-guide/','https://example.com/blog/site-migrations/','https://example.com/blog/log-file-analysis/','https://example.com/blog/core-web-vitals/','https://example.com/locations/belgrade/'].join('\n');

/* ---------- Events ---------- */
function selectTab(w){
  ['paste','cmp'].forEach(function(k){var on=k===w,t=$('sm-t-'+k);t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;$('sm-p-'+k).hidden=!on});
}
function clearAll(){S.files=[];S.cmp.text='';$('sm-cmp').value='';$('sm-paste').value='';$('sm-input').value='';msg('');renderFiles();run();renderCompare()}
function init(){
  var drop=$('sm-drop');
  $('sm-input').addEventListener('change',function(){if(this.files.length)readFiles(this.files);this.value=''});
  ['dragenter','dragover'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('over')})});
  ['dragleave','drop'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.remove('over')})});
  drop.addEventListener('drop',function(ev){if(ev.dataTransfer&&ev.dataTransfer.files.length)readFiles(ev.dataTransfer.files)});
  $('sm-paste-go').addEventListener('click',function(){var t=$('sm-paste').value;if(!t.trim()){msg('Paste a sitemap first.');return}msg('');var n=S.files.filter(function(f){return /^pasted-\d+/.test(f.name)}).length+1;addFile('pasted-'+n+'.xml',t,new Blob([t]).size,false);$('sm-paste').value=''});
  $('sm-files').addEventListener('click',function(e){var b=e.target.closest('[data-rm]');if(!b)return;S.files=S.files.filter(function(f){return String(f.id)!==b.dataset.rm});renderFiles();schedule()});
  document.querySelectorAll('[data-sample]').forEach(function(b){b.addEventListener('click',function(){
    var k=b.dataset.sample;S.files=[];msg('');
    SAMPLES[k].forEach(function(s){S.files.push(parseFile(s.n,s.t,new Blob([s.t]).size,false))});
    if(k==='index'){S.cmp.text=CMP_SAMPLE;$('sm-cmp').value=CMP_SAMPLE}else{S.cmp.text='';$('sm-cmp').value=''}
    S.iss={lv:'all',type:'',q:'',shown:100};S.url={q:'',flag:'',folder:'',file:'',shown:100};$('sm-iq').value='';$('sm-uq').value='';
    renderFiles();run();
    $('sm-rep').scrollIntoView({behavior:'smooth',block:'start'});
  })});
  $('sm-clear').addEventListener('click',clearAll);
  $('sm-t-paste').addEventListener('click',function(){selectTab('paste')});
  $('sm-t-cmp').addEventListener('click',function(){selectTab('cmp')});
  document.querySelector('.sm-tabs').addEventListener('keydown',function(e){if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;var n=$('sm-t-paste').getAttribute('aria-selected')==='true'?'cmp':'paste';selectTab(n);$('sm-t-'+n).focus()});
  var ct;$('sm-cmp').addEventListener('input',function(){var v=this.value;clearTimeout(ct);ct=setTimeout(function(){S.cmp.text=v;renderCompare()},250)});
  $('sm-cmp-slash').addEventListener('change',function(){S.cmp.slash=this.checked;renderCompare()});
  $('sm-cmp-file').addEventListener('change',function(){var f=this.files[0];if(!f)return;var r=new FileReader();r.onload=function(){$('sm-cmp').value=r.result;S.cmp.text=r.result;renderCompare()};r.readAsText(f);this.value=''});
  $('sm-cview').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.cmp.view=b.dataset.c;renderCompare()});
  $('sm-cx').addEventListener('click',exportCompare);
  $('sm-lv').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.iss.lv=b.dataset.lv;renderIssues(true)});
  $('sm-types').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.iss.type=S.iss.type===b.dataset.type?'':b.dataset.type;renderIssues(true)});
  var iq;$('sm-iq').addEventListener('input',function(){var v=this.value;clearTimeout(iq);iq=setTimeout(function(){S.iss.q=v.trim();renderIssues(true)},150)});
  $('sm-imore').addEventListener('click',function(){S.iss.shown+=200;renderIssues()});
  $('sm-itbody').addEventListener('click',function(e){var b=e.target.closest('[data-show]');if(!b)return;S.url={q:'',flag:b.dataset.show,folder:'',file:'',shown:100};$('sm-uq').value='';buildUrlFilters();renderUrls();$('sm-urls').scrollIntoView({behavior:'smooth',block:'start'})});
  $('sm-folders').addEventListener('click',function(e){var b=e.target.closest('[data-folder]');if(!b)return;S.url={q:'',flag:'',folder:b.dataset.folder,file:'',shown:100};$('sm-uq').value='';buildUrlFilters();renderUrls();$('sm-urls').scrollIntoView({behavior:'smooth',block:'start'})});
  var uq;$('sm-uq').addEventListener('input',function(){var v=this.value;clearTimeout(uq);uq=setTimeout(function(){S.url.q=v.trim();S.url.shown=100;renderUrls()},150)});
  ['sm-uflag','sm-ufolder','sm-ufile'].forEach(function(id){$(id).addEventListener('change',function(){S.url[{'sm-uflag':'flag','sm-ufolder':'folder','sm-ufile':'file'}[id]]=this.value;S.url.shown=100;renderUrls()})});
  $('sm-umore').addEventListener('click',function(){S.url.shown+=300;renderUrls()});
  $('sm-x-clean').addEventListener('click',exportClean);
  $('sm-x-find').addEventListener('click',exportFindings);
  $('sm-x-urls').addEventListener('click',exportUrls);
  // section highlighting
  if('IntersectionObserver' in window){
    var links={};document.querySelectorAll('#sm-nav a').forEach(function(a){links[a.getAttribute('href').slice(1)]=a});
    var io=new IntersectionObserver(function(en){en.forEach(function(x){if(x.isIntersecting){Object.keys(links).forEach(function(k){links[k].classList.toggle('on',k===x.target.id)})}})},{rootMargin:'-30% 0px -60% 0px'});
    document.querySelectorAll('.sm-sec').forEach(function(s){io.observe(s)});
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

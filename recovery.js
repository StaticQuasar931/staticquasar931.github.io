(() => {
  const el = id => document.getElementById(id);
  const input = el('urlSearchInput'), list = el('urlSearchResults'), status = el('urlSearchStatus');
  const catalog = new Map();
  const ranked = 'PolyTrack-0.6.3-Ranked';
  const aliases = {
    fnaf:'five nights at freddys freddy fazbear', ucn:'ultimate custom night',
    minecraft:'mc java', eaglercraft:'minecraft mc eaglecraft eagler craft',
    gd:'geometry dash', geometrydash:'gd', fridaynightfunkin:'fnf',
    gta:'grand theft auto', cs16:'counter strike', subwaysurfers:'sub surf subway surfers',
    worldshardestgame:'whg', webecomewhatwebehold:'wbwwb',
    baldisbasics:'baldi basics', pokemonemerald:'pokemon emerald',
    motox3m:'moto x3m motorcycle', retrobowl:'retro bowl football',
    intersteller:'interstellar', schoolfacotry:'school factory', plinkoballgme:'plinko ball game',
    escaperoad:'escape road car chase', ducklife:'duck life',
    fnae:'five nights at epsteins', polytrack:'poly track pollytrack polytrak pt kodub racing'
  };
  function decode(s) {
    try { return decodeURIComponent(s); } catch { return s; }
  }
  const clean = s => s.normalize('NFKD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase();
  const compact = s => clean(s).replace(/[^a-z0-9]/g,'');
  const words = s => clean(s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/(\d)\.(?=\d)/g,'$1'))
    .match(/[a-z]+|\d+/g) || [];
  const key = path => path.replace(/\/+$/,'').toLowerCase();
  const original = decode(location.pathname);
  const requested = key(original);
  let edited = false, redirected = false, limit = 12, pending = true;
  input.value = /^\/404\.html$/i.test(original) ? '' :
    original.replace(/\/index\.html?$/i,'').split('/').filter(Boolean).join(' ').slice(0,160);
  function track(path,term,type) {
    const url = new URL(path,location.origin);
    for(const [k,v] of Object.entries({source:'github_pages_404',medium:'referral',campaign:'link_recovery',term,content:type}))
      url.searchParams.set('utm_'+k,v);
    return url;
  }
  function add(repo,priority) {
    const {name} = repo;
    if(!/^[\w.-]+$/.test(name) || /^\.+$/.test(name) || name.toLowerCase() === 'staticquasar931.github.io') return;
    const path = repo.page ? '/'+name : '/'+name+'/';
    const id = key(path);
    if((catalog.get(id)?.priority || 0) > priority) return;
    const stem = repo.page ? name.replace(/\.html$/i,'') : name;
    const slug = compact(stem);
    const extra = Object.entries(aliases).filter(([prefix])=>slug.startsWith(prefix)).map(([,v])=>v).join(' ');
    const tokens = new Set([...words(stem),...words(stem.toLowerCase()),slug]);
    catalog.set(id,{...repo,path,priority,slug,tokens,aliases:new Set(words(extra)),
      tags:new Set(words(repo.keywords || '')),poly:slug.includes('polytrack'),
      popularity:2*(repo.stars || 0)+(repo.forks || 0)});
  }
  function redirect() {
    const hit = catalog.get(requested);
    if(edited || redirected || !hit || hit.path === original || /%2f|%5c/i.test(location.pathname) || /[\\%]/.test(location.pathname.replace(/%[\da-f]{2}/ig,''))) return;
    const url = track(hit.path,original.replace(/^\/|\/$/g,''),'capitalization');
    for(const [k,v] of new URLSearchParams(location.search)) if(!/^utm_/i.test(k)) url.searchParams.append(k,v);
    url.hash = location.hash;
    redirected = true;
    location.replace(url.href);
  }
  // Adjacent letter swaps cost one edit.
  function near(a,b,max) {
    if(Math.abs(a.length-b.length)>max || a.length>40) return false;
    let prev = Array.from({length:b.length+1},(_,i)=>i), older;
    for(let i=1;i<=a.length;i++){
      const row=[i];
      for(let j=1;j<=b.length;j++){
        row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
        if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1]) row[j]=Math.min(row[j],older[j-2]+1);
      }
      older=prev;
      prev=row;
    }
    return prev[b.length]<=max;
  }
  function queryFor(raw) {
    const text = raw.trim().replace(/^(?:https?:\/\/)?(?:staticquasar931\.github\.io|github\.com\/staticquasar931)\//i,'').split(/[?#]/)[0].slice(0,160);
    const parts = words(text.toLowerCase().replace(/\b(\d)[ _-](\d)[ _-](\d)\b/g,'$1$2$3'));
    const slug = compact(text);
    // Fold lookalike digits only for title recognition, preserving version numbers.
    const folded = slug.replace(/0/g,'o').replace(/4/g,'a').replace(/1/g,'l');
    const poly = /pol+yt(?:rac|rak)|polytrack/.test(folded) || near(folded.slice(0,9),'polytrack',2) ||
      parts.some(w=>w.length>9 && near(w.slice(0,9),'polytrack',2)) ||
      parts.some((w,i)=>['poly','polly','pt'].includes(w) || near(w,'polytrack',2) || near(w+(parts[i+1]||''),'polytrack',2));
    const rank = parts.some(w=>['rank','ranked','rankings','leaderboard','leaderboards'].includes(w) || near(w,'ranked',1)) ||
      slug.includes('ranked') || near(slug,'ranked',1);
    const corrected = (poly && !slug.includes('polytrack') && !parts.some(w=>['pt','poly','polly'].includes(w))) ||
      (rank && !/rank|leaderboard/.test(slug));
    const terms = [...new Set(parts.filter(w=>!['unblocked','play','github','html','staticquasar','931','www','https'].includes(w)))].slice(0,14);
    if(poly && !terms.includes('polytrack')) terms.push('polytrack');
    return {text,slug,poly,rank,corrected,terms:terms.length?terms:parts.slice(0,14)};
  }
  function score(p,q) {
    const exact = q.text.toLowerCase()===p.name.toLowerCase();
    const same = q.slug===p.slug;
    const special = q.rank && p.name===ranked;
    if(q.poly && !p.poly) return null;
    let points=0, typo=false, hits=0;
    for(const w of q.terms){
      const numeric = /^\d+$/.test(w);
      let value=0;
      if(p.tokens.has(w)) value= numeric ? 32 : 24;
      else if(p.aliases.has(w)) value=18;
      else if(w.length>=2 && p.slug.startsWith(w)) value=15;
      else if(w.length>=3 && p.slug.includes(w)) value=12;
      else if(!numeric && w.length>=4 && [...p.tokens].some(t=>near(w,t,w.length>=8?2:1))) {
        value=10; typo=true;
      } else if(w.length>=4 && p.tags.has(w)) value=4;
      if(value) hits++;
      points+=value;
    }
    const close = !same && q.slug.length>=5 && near(q.slug,p.slug,q.slug.length>=9?2:1);
    if(!hits && !same && !close && !special && !q.poly) return null;
    if(q.rank && !q.poly && q.terms.length===1 && !special && !exact && !p.slug.includes('rank')) return null;
    points+=hits*10/q.terms.length;
    if(special) points+=500;
    if(exact) points+=1000;
    else if(same) points+=300;
    else if(close) points+=45;
    else if(p.slug.startsWith(q.slug)) points+=20;
    if(p.poly && /test|nonoffical/i.test(p.name) && !/test|offic/i.test(q.text)) points-=15;
    if(/oldfail|notworking|dontplay|broken|bad$/i.test(p.name) && !same) points-=25;
    const type = exact ? (q.text===p.name?'exact_search':'capitalization') : same?'capitalization_or_formatting':
      (q.corrected || typo || (close && !p.slug.startsWith(q.slug)))?'spelling_correction':'partial_search';
    return {p,points,type,close,hits};
  }

  function bestMatch(matches,q) {
    const [first,second] = matches;
    if(!first || q.slug.length<3) return false;
    const gap = second ? first.points-second.points : Infinity;
    // A shared series name alone doesn't distinguish editions.
    if(q.poly && !q.rank && !q.terms.some(w=>/^\d+$/.test(w) ||
        ['archive','lab','testing','tests','official'].includes(w))) return false;
    if(q.rank && first.p.name===ranked)
      return !matches.slice(1).some(({p})=>p.tokens.has('ranked'));
    if(first.p.slug===q.slug)
      return !matches.slice(1).some(({p})=>p.slug===q.slug);
    return gap>=16 && (first.close || (first.hits===q.terms.length && first.points>=32));
  }

  const more = el('showMore');
  function render() {
    const q = queryFor(input.value);
    list.replaceChildren();
    more.hidden=true;
    el('urlSearchStats').textContent = catalog.size>2 ? catalog.size+' pages & projects' : '';
    if(!q.terms.length){ status.textContent='Try a game, a version number or part of a name.'; return; }
    const matches = [...catalog.values()].filter(p=>q.poly || p.path!==original || edited)
      .map(p=>score(p,q)).filter(Boolean)
      .sort((a,b)=>b.points-a.points || b.p.popularity-a.p.popularity ||
        (b.p.updated||'').localeCompare(a.p.updated||'') || a.p.name.localeCompare(b.p.name));
    const count = matches.length;
    const highlight = bestMatch(matches,q);
    const shown = q.poly ? count : Math.min(limit,count);
    status.textContent = count ? (shown<count ? shown+' of ' : '')+count+(q.poly?' PolyTrack':'')+(count===1?' match':' matches') :
      pending?'Looking for projects…':catalog.size?'No close matches. Try a shorter name or browse all projects.':'Search is unavailable. Try the project directory.';
    more.hidden=shown>=count;
    for(const [i,{p,type}] of matches.slice(0,shown).entries()){
      const li=document.createElement('li'), link=document.createElement('a');
      link.href=track(p.path,q.text,type).href;
      const title=document.createElement('strong'), detail=document.createElement('small');
      const featured = i===0 && highlight;
      title.textContent=p.poly ? p.name.replace(/^polytrack/i,'PolyTrack').replace(/-/g,' ') : p.name;
      const go=document.createElement('span');
      go.className='go';
      go.textContent=featured ? 'Open →' : '→';
      if(featured){
        link.className='best';
        const label=document.createElement('span');
        label.className='label';
        label.textContent='✦  Best match';
        link.append(label);
      }
      const details=[];
      if(p.page) details.push('Site page');
      if(p.stars!=null) details.push('★ '+p.stars, p.forks+(p.forks===1?' fork':' forks'));
      if(p.updated) details.push(('Updated '+new Date(p.updated).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})).replaceAll(' ','\u00a0'));
      detail.textContent=details.join('  ·  ') || p.path;
      link.append(title,detail,go);
      li.append(link);
      list.append(li);
    }
  }
  function update(){ redirect(); if(!redirected) render(); }
  function change(){edited=true;limit=12;render();}
  input.addEventListener('input',change);
  el('urlSearchForm').addEventListener('submit',e=>{e.preventDefault();change();list.querySelector('a')?.focus();});
  more.onclick=()=>{limit+=12;render();list.children[limit-12]?.firstChild.focus();};
  for(const button of document.querySelectorAll('[data-query]')) button.onclick=()=>{
    input.value=button.dataset.query;change();input.focus();
  };
  async function get(url,xml=false) {
    const res=await fetch(url,{signal:AbortSignal.timeout(6000),referrerPolicy:'no-referrer',cache:'no-cache'});
    if(!res.ok) throw Error('Unavailable');
    return xml?res.text():res.json();
  }
  let fullIndex=false;
  async function saved(){
    try {
      const data=await get('/projects.json');
      data.projects.forEach(p=>add(p,2));
      data.pages.forEach(name=>add({name,page:true},2));
      fullIndex=true;
    } catch {
      const xml=new DOMParser().parseFromString(await get('/sitemap.xml',true),'application/xml');
      for(const node of xml.querySelectorAll('loc')){
        const url=new URL(node.textContent.trim());
        if(url.origin==='https://staticquasar931.github.io' && /^\/[\w.-]+\/?$/.test(url.pathname))
          add({name:url.pathname.split('/')[1],page:!url.pathname.endsWith('/')},1);
      }
    }
    update();
  }
  function fromGitHub(r){
    if(r.has_pages && !r.private && r.owner.login.toLowerCase()==='staticquasar931')
      add({name:r.name,stars:r.stargazers_count,forks:r.forks_count,updated:r.pushed_at,
        keywords:[...(r.topics||[]),r.description||''].join(' ').slice(0,240)},3);
  }
  async function refresh(){
    const base='https://api.github.com/';
    const slug=original.split('/')[1];
    if(/^\/[\w.-]{1,100}\/?$/.test(original) && !catalog.has(requested) && !/\.html?$/i.test(slug)){
      try {fromGitHub(await get(base+'repos/StaticQuasar931/'+slug));update();} catch {}
    }
    if(redirected) return;
    // Query only the account, keeping visitor search terms in the browser.
    const cacheKey='sq-recent-v4';
    let cached;
    try { cached=JSON.parse(sessionStorage.getItem(cacheKey)); } catch {}
    if(cached && Date.now()-cached.at<900000 && fullIndex){
      cached.items.forEach(fromGitHub);update();return;
    }
    const data=await get(base+'search/repositories?q=user%3AStaticQuasar931+fork%3Atrue&sort=updated&per_page=100').catch(()=>({items:[],unavailable:true}));
    data.items.forEach(fromGitHub);
    if(data.items.length) try {
      const items=data.items.map(({name,owner,has_pages,stargazers_count,forks_count,pushed_at,topics,description})=>
        ({name,owner:{login:owner.login},has_pages,stargazers_count,forks_count,pushed_at,topics,description}));
      sessionStorage.setItem(cacheKey,JSON.stringify({at:Date.now(),items}));
    } catch {}
    update();
    if(!fullIndex || data.incomplete_results || data.total_count>1000){
      for(let page=1; ;page++){
        const batch=await get(base+'users/StaticQuasar931/repos?type=owner&sort=full_name&per_page=100&page='+page);
        batch.forEach(fromGitHub);update();
        if(batch.length<100) break;
      }
    }
  }
  add({name:ranked},1);
  add({name:'index.html',page:true},1);
  update();
  if(!redirected) saved().catch(()=>{}).then(()=>{if(!redirected) return refresh();})
    .catch(()=>{}).finally(()=>{pending=false;update();});
})();

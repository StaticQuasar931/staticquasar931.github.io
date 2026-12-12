import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
const origin = 'https://staticquasar931.github.io';
const owner = 'StaticQuasar931';
async function list() {
  const repos = [];
  for (let page = 1; ; page++) {
    const response = await fetch('https://api.github.com/users/'+owner+'/repos?type=owner&sort=full_name&per_page=100&page='+page,
      {headers:{'User-Agent':'StaticQuasar931-directory'},signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('GitHub returned '+response.status);
    const batch = await response.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const profile = await fetch('https://api.github.com/users/'+owner,{signal:AbortSignal.timeout(15000)});
  if (!profile.ok || new Set(repos.map(r=>r.name)).size !== (await profile.json()).public_repos)
    throw Error('Incomplete inventory. Keeping saved directory.');
  return repos;
}
const repos = await list();
const projects = repos.filter(r=>r.has_pages && !r.private && r.name.toLowerCase() !== 'staticquasar931.github.io')
  .map(r=>({name:r.name,stars:r.stargazers_count,forks:r.forks_count,updated:r.pushed_at,
    keywords:[...r.topics,r.description || ''].join(' ').slice(0,240)}))
  .sort((a,b)=>a.name.localeCompare(b.name,'en'));
if (!projects.length) throw Error('No Pages projects found');
const pages = readdirSync('.').filter(f=>f.endsWith('.html') && !['404.html','index.html','projects.html'].includes(f)
  && !/noindex/i.test(readFileSync(f,'utf8'))).concat('projects.html');
const paths = ['/',...pages.map(f=>'/'+f),...projects.map(p=>'/'+encodeURIComponent(p.name)+'/')];
const xml = ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...paths.map(path=>'  <url><loc>'+origin+path+'</loc></url>'),'</urlset>'].join('\n');
const groups = Map.groupBy(projects,p=>/^polytrack/i.test(p.name)?'PolyTrack':/^[a-z]/i.test(p.name)?p.name[0].toUpperCase():'0-9');
const keys = ['PolyTrack',...Array.from(groups.keys()).filter(k=>k!=='PolyTrack').sort()];
const directory = keys.map(k=>'<section id="group-'+k+'"><h2>'+k+'</h2><ul>'+groups.get(k).map(p=>
  '<li><a href="/'+encodeURIComponent(p.name)+'/">'+p.name+'</a></li>').join('\n')+'</ul></section>').join('\n');
const html = readFileSync('.github/projects.template','utf8')
  .replace('DIRECTORY_LINKS',directory).replace('GROUP_LINKS',keys.map(k=>'<a href="#group-'+k+'">'+k+'</a>').join(' '));
writeFileSync('projects.html',html+'\n');
writeFileSync('projects.json',JSON.stringify({pages,projects})+'\n');
writeFileSync('sitemap.xml',xml+'\n');
console.log(repos.length+' public repositories, '+projects.length+' projects, '+paths.length+' sitemap URLs');

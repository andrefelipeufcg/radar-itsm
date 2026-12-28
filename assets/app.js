(async()=>{
'use strict';
const TEMAS=['Todos','GLPI 11','Google','gov.br','Segurança','Plugins','ITSM','ITIL'];
const VISTAS={news:'Novidades',alerts:'Alertas',versions:'Comparar versões',saved:'Para revisar',sources:'Fontes e método'};
const CHAVE='radar-itsm-revisar';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=u=>/^https:\/\//.test(u)?esc(u):'#';
const MES=['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'];
const dt=d=>{const[a,m,x]=d.slice(0,10).split('-');return `${x} de ${MES[m-1]} de ${a}`};
const dtLocal=iso=>dt(new Date(new Date(iso).getTime()-3*36e5).toISOString());
let salvos=[];try{salvos=JSON.parse(localStorage.getItem(CHAVE))||[]}catch(e){}
let data,vista='news',tema='Todos',busca='';
try{
  data=window.__EDITION__;
  if(!data){const r=await fetch('data/edition.json?t='+Date.now());if(!r.ok)throw 0;data=await r.json()}
}catch(e){$('#content').innerHTML='<div class="empty">Não foi possível carregar a curadoria. Tente atualizar a página.</div>';return}

const revisar=()=>data.items.filter(i=>salvos.includes(i.id));
function card(i){const s=salvos.includes(i.id);return `<article class="card" id="item-${esc(i.id)}"><div class="cardtop"><span class="tag ${i.priority==='Crítico'?'critical':''}">${esc(i.priority.toUpperCase())} · ${esc(i.kind)}</span><button class="save ${s?'saved':''}" data-save="${esc(i.id)}" aria-label="${s?'Remover da revisão':'Salvar para revisão'}: ${esc(i.title)}" aria-pressed="${s}">${s?'▣':'▢'}</button></div><h3>${esc(i.title)}</h3><div class="topics">${i.themes.map(esc).join(' / ')}</div><p class="summary">${esc(i.summary)}</p><div class="impact"><b>IMPACTO PRÁTICO · ANÁLISE DO RADAR</b>${esc(i.impact)}</div><details><summary>Checklist para configuração e suporte</summary><ul>${i.actions.map(a=>`<li>${esc(a)}</li>`).join('')}</ul></details><div class="meta"><span>${esc(i.source)}<br>${i.kind==='Guia'?'Verificado em ':'Publicado em '}${dt(i.date)}</span><a href="${link(i.url)}" target="_blank" rel="noopener">Fonte oficial ↗</a></div></article>`}
function lista(){
  const q=busca.trim().toLocaleLowerCase('pt-BR');
  const l=data.items.filter(i=>(vista!=='alerts'||i.kind==='Alerta')&&(vista!=='saved'||salvos.includes(i.id))&&(tema==='Todos'||i.themes.includes(tema))&&(!q||[i.title,i.summary,i.impact,i.source,...i.themes,...i.actions].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  const vazio=vista==='saved'&&!revisar().length?'Sua fila está vazia. Use ▢ em um item para guardá-lo aqui.':'Nenhum item encontrado com esses filtros.';
  $('.grid').innerHTML=l.length?l.map(card).join(''):`<div class="empty">${vazio}</div>`;
}
function topo(){
  const n=data.items.filter(i=>i.date>=data.edition&&['Novidade','Alerta'].includes(i.kind)).length;
  const st=(l,v,i)=>`<div class="stat"><div><span class="l">${l}</span><strong>${v}</strong></div><span class="stat-icon" aria-hidden="true">${i}</span></div>`;
  return `<section class="hero"><div><div class="eyebrow">Briefing diário · semana de ${dt(data.edition)}</div><h2>Uma pausa no ruído. Um olhar no essencial.</h2><p>${esc(data.note)}</p><a href="#list">Explorar a curadoria ↓</a></div><div class="hero-badge"><strong>${n}</strong><small>novidade${n===1?'':'s'} na janela</small></div></section><div class="stats">${st('Itens na curadoria',data.items.length,'▦')}${st('Alertas para avaliar',data.items.filter(i=>i.kind==='Alerta').length,'△')}${st('Para revisar',revisar().length,'♧')}</div>`}
function versoes(){return `<div class="sectionhead"><h2>Comparar versões</h2><small>Referência da edição atual</small></div><p class="sub">Compare o caminho de atualização. Compatibilidade de plugins deve ser validada por pacote.</p><div class="tablewrap" tabindex="0" role="region" aria-label="Tabela de versões"><table><thead><tr><th>VERSÃO</th><th>LEITURA PRÁTICA</th><th>O QUE MUDA</th><th>FONTE</th></tr></thead><tbody>${data.versions.map(v=>`<tr><td><b>${esc(v.version)}</b></td><td>${esc(v.status)}</td><td>${esc(v.detail)}</td><td><a href="${link(v.url)}" target="_blank" rel="noopener">Consultar ↗</a></td></tr>`).join('')}</tbody></table></div><div class="note">Antes da produção: backup recuperável, homologação do banco e PHP, testes dos plugins e do login local/SSO. Uma versão corrigida do núcleo não garante todos os plugins compatíveis.</div>`}
function fontes(){const f=[['GLPI e Teclib’','https://www.glpi-project.org/en/news/','Comunicados do projeto, releases, segurança e plugins.'],['Código e advisories do GLPI','https://github.com/glpi-project/glpi/releases','Changelogs e versões; consultar também a aba Security do projeto.'],['Google for Developers','https://developers.google.com/identity/openid-connect/openid-connect','Autenticação, OpenID Connect e políticas do provedor.'],['Login Único gov.br','https://acesso.gov.br/roteiro-tecnico/','Roteiro de integração, escopos, níveis e alterações técnicas.']];
  return `<div class="sectionhead"><h2>Fontes e método</h2></div><p class="sub">Novidade tem data e evidência. Recomendação técnica aparece como análise do Radar.</p>${f.map(x=>`<div class="source-card"><a href="${x[1]}" target="_blank" rel="noopener">${x[0]} ↗</a><p>${x[2]}</p></div>`).join('')}<div class="note">Janela de acompanhamento: 7 dias até a verificação. Alertas anteriores e guias permanentes são identificados separadamente. Falha de consulta não equivale a ausência de novidades. Itens marcados são guardados somente neste navegador.</div>`}
function render(){
  $('#crumb').textContent=VISTAS[vista];$('#count').textContent=revisar().length;
  document.querySelectorAll('nav button').forEach(b=>{const a=b.dataset.view===vista;b.classList.toggle('active',a);a?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')});
  const c=$('#content');
  if(vista==='versions'){c.innerHTML=versoes();return}
  if(vista==='sources'){c.innerHTML=fontes();return}
  const t={news:'No seu radar',alerts:'Atualizações que exigem atenção',saved:'Sua fila de revisão'}[vista];
  c.innerHTML=(vista==='news'?topo():'')+`<div class="sectionhead" id="list"><h2>${t}</h2><small>${esc(data.status)}</small></div><div class="tools"><div class="filters">${TEMAS.map(x=>`<button data-theme="${x}" class="${x===tema?'active':''}" aria-pressed="${x===tema}">${x}</button>`).join('')}</div><input type="search" aria-label="Buscar na curadoria" placeholder="Buscar no radar…" value="${esc(busca)}"></div><div class="grid"></div>`;
  lista();
}
document.addEventListener('click',e=>{
  const n=e.target.closest('nav button'),f=e.target.closest('[data-theme]'),s=e.target.closest('[data-save]');
  if(n){vista=n.dataset.view;tema='Todos';busca='';render();if(vista!=='news')$('#content').scrollIntoView({block:'start'})}
  else if(f){tema=f.dataset.theme;document.querySelectorAll('[data-theme]').forEach(b=>{const a=b===f;b.classList.toggle('active',a);b.setAttribute('aria-pressed',a)});lista()}
  else if(s){const id=s.dataset.save;salvos=salvos.includes(id)?salvos.filter(x=>x!==id):[...salvos,id];try{localStorage.setItem(CHAVE,JSON.stringify(salvos))}catch(_){}
    $('#count').textContent=revisar().length;const st=document.querySelectorAll('.stat strong')[2];if(st)st.textContent=revisar().length;
    lista();const b=document.querySelector(`[data-save="${CSS.escape(id)}"]`);if(b)b.focus()}
});
document.addEventListener('input',e=>{if(e.target.matches('.tools input')){busca=e.target.value;lista()}});
$('#updated').textContent='Última verificação: '+dtLocal(data.checkedAt);
render();
const alvo=new URLSearchParams(location.search).get('item');
if(alvo){const el=document.getElementById('item-'+alvo);if(el){el.classList.add('alvo');el.querySelector('details').open=true;el.scrollIntoView({block:'center'})}}
})();

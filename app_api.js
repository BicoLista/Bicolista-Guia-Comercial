
// BicoLista frontend - modernized UI, vertical list layout, API integration with token, offline fallback
const API = location.hostname==='localhost' ? 'http://localhost:8080' : '/';
const LS_FALLBACK = 'bico_fallback_v2';
function setFallbackMode(v){ localStorage.setItem(LS_FALLBACK, v? '1':'0'); renderFallbackBadge(); }
function isFallback(){ return localStorage.getItem(LS_FALLBACK)==='1'; }
function authHeaders(){ const t = localStorage.getItem('bico_token'); return t? { 'Authorization': 'Bearer '+t } : {}; }
async function apiFetch(path, opts={}){ const url = API+path; try{ const res = await fetch(url, Object.assign({headers:{'Content-Type':'application/json', ...opts.headers}}, opts)); if(!res.ok) throw res; return res.json(); }catch(err){ if(opts.method && opts.method!=='GET') throw err; if(isFallback()){ const data = JSON.parse(localStorage.getItem(LS_FALLBACK+'_data')||'{}'); return data[path] || []; } throw err; } }

function fileToDataURL(file){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=e=>res(e.target.result); r.onerror=rej; r.readAsDataURL(file); }); }
function phoneMask(el){ el.addEventListener('input', ()=>{ let v=el.value.replace(/\D/g,''); if(v.startsWith('55')) v=v.slice(2); if(v.length>11) v=v.slice(0,11); if(v.length>6) v=v.replace(/(\d{2})(\d{5})(\d{0,4})/,'+$1 $2-$3'); else if(v.length>2) v=v.replace(/(\d{2})(\d{0,5})/,'+$1 $2'); el.value=v; }); }
function showMsg(m){ const el=document.getElementById('msg'); if(el) el.textContent = m; else console.log(m); }
function renderFallbackBadge(){ const b=document.getElementById('fallbackBadge'); if(b) b.textContent = isFallback()? 'Modo Offline ativo' : 'Online'; }

// render list
document.addEventListener('DOMContentLoaded', ()=>{
  renderFallbackBadge();
  const search = document.getElementById('search');
  const catFilter = document.getElementById('catFilter');
  const cityFilter = document.getElementById('cityFilter');
  const catalog = document.getElementById('catalog');
  const exportBtn = document.getElementById('exportBtn');
  const importFile = document.getElementById('importFile');
  const fallbackToggle = document.getElementById('fallbackToggle');
  if(fallbackToggle) fallbackToggle.addEventListener('click', ()=> setFallbackMode(!isFallback()));
  async function load(){ try{ const list = await apiFetch('/businesses'); renderList(list); populateFilters(list); localStorage.setItem(LS_FALLBACK+'_data', JSON.stringify({'/businesses': list})); }catch(e){ if(isFallback()){ const list = JSON.parse(localStorage.getItem(LS_FALLBACK+'_data')||'{}')['/businesses']||[]; renderList(list); populateFilters(list); } else { showMsg('Erro ao conectar API. Ative Modo Offline.'); } } }
  function renderList(list){ catalog.innerHTML=''; const q= (search?.value||'').toLowerCase(); const cat = catFilter?.value; const city = cityFilter?.value; const filtered = list.filter(b=>{ if(cat && b.category!==cat) return false; if(city && b.city!==city) return false; if(!q) return true; return (b.name||'').toLowerCase().includes(q) || (b.category||'').toLowerCase().includes(q) || (b.city||'').toLowerCase().includes(q) || (b.desc||'').toLowerCase().includes(q); }); if(!filtered.length){ catalog.innerHTML = '<div class="small">Nenhum resultado.</div>'; return; } filtered.forEach(b=>{ const card = document.createElement('div'); card.className='card'; card.innerHTML = `
      <div class="thumb">${b.photo?`<img src="${b.photo}" alt="${b.name}"/>`:'<svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="24" height="24" rx="4" fill="#e6e7ef"/></svg>'}</div>
      <div class="meta">
        <h3>${b.name} <span class="small" style="color:var(--lilac);font-weight:600;margin-left:6px">· ${b.category}</span></h3>
        <div class="sub">${b.city} • ${b.phone||'—'}</div>
        <p>${b.desc||''}</p>
        <div class="actions">
          <a class="button btn-ghost" href="profile.html?id=${b.id}">Ver perfil</a>
          <a class="button btn-primary" href="https://wa.me/${(b.phone||'').replace(/\D/g,'')}" target="_blank">WhatsApp</a>
          <div style="margin-left:auto"></div>
          <div class="badge-price">${b.price? b.price : '—'}</div>
        </div>
      </div>`; catalog.appendChild(card); }); }
  function populateFilters(list){ const cats = Array.from(new Set(list.map(x=>x.category))).filter(Boolean); const cities = Array.from(new Set(list.map(x=>x.city))).filter(Boolean); if(catFilter) catFilter.innerHTML = '<option value="">Todas as categorias</option>'+cats.map(c=>`<option value="${c}">${c}</option>`).join(''); if(cityFilter) cityFilter.innerHTML = '<option value="">Todas as cidades</option>'+cities.map(c=>`<option value="${c}">${c}</option>`).join(''); }
  search?.addEventListener('input', load); catFilter?.addEventListener('change', load); cityFilter?.addEventListener('change', load);
  exportBtn?.addEventListener('click', async ()=>{ try{ const businesses = await apiFetch('/businesses'); const users = await apiFetch('/users'); const blob = new Blob([JSON.stringify({businesses, users, exportedAt:new Date().toISOString()},null,2)], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'bicolista_backup.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }catch(e){ showMsg('Erro ao exportar'); } });
  importFile?.addEventListener('change', (e)=>{ const f = e.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = ()=>{ try{ const obj = JSON.parse(r.result); if(Array.isArray(obj.businesses)){ if(!isFallback()){ Promise.all(obj.businesses.map(b=> fetch(API+'/businesses',{ method:'POST', headers: Object.assign({'Content-Type':'application/json'}, authHeaders()), body: JSON.stringify(b) }))).then(()=>load()).catch(()=>showMsg('Erro ao importar para API')); } else { localStorage.setItem(LS_FALLBACK+'_data', JSON.stringify({'/businesses': obj.businesses})); load(); } } }catch(err){ showMsg('Arquivo inválido'); } }; r.readAsText(f); });
  load();
});

// Auth functions used by signup/login pages
async function registerUser(name,email,password){ const res = await fetch(API+'/auth/register',{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name,email,password}) }); if(!res.ok) throw res; const obj = await res.json(); localStorage.setItem('bico_token', obj.token); localStorage.setItem('bico_user', JSON.stringify(obj.user)); return obj; }
async function loginUser(email,password){ const res = await fetch(API+'/auth/login',{ method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({email,password}) }); if(!res.ok) throw res; const obj = await res.json(); localStorage.setItem('bico_token', obj.token); localStorage.setItem('bico_user', JSON.stringify(obj.user)); return obj; }
function logout(){ localStorage.removeItem('bico_token'); localStorage.removeItem('bico_user'); }

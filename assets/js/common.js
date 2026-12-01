const ROOT=document.documentElement.dataset.root||'./';
const FALLBACK_URL=`${ROOT}data/fallback.json`,API_ENDPOINT='',CACHE_KEY='kopo.cms';
let SITE;
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function fetchJson(url){const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json()}
async function loadData(){if(!API_ENDPOINT)return fetchJson(FALLBACK_URL);try{const data=await fetchJson(`${API_ENDPOINT}?resource=bootstrap`);if(!data.ok)throw new Error('Invalid API response');localStorage.setItem(CACHE_KEY,JSON.stringify(data));return data}catch(error){try{const cached=JSON.parse(localStorage.getItem(CACHE_KEY));if(cached?.ok)return cached}catch(_){}return fetchJson(FALLBACK_URL)}}
function nowInSeoul(){return new Date()}
function getRoundState(round,now=new Date()){if(round.status_override&&round.status_override!=='AUTO')return round.status_override;return now<new Date(round.application_start)?'UPCOMING':now<=new Date(round.application_end)?'OPEN':'CLOSED'}
function getActiveRound(rounds,now=new Date()){return rounds.find(r=>getRoundState(r,now)==='OPEN')||rounds.find(r=>getRoundState(r,now)==='UPCOMING')||rounds.at(-1)}
function seoulDayNumber(date){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));return Date.UTC(parts.year,parts.month-1,parts.day)/86400000}
function getDDay(round,now=new Date()){const state=getRoundState(round,now);if(state==='CLOSED')return'접수 종료';const target=state==='OPEN'?round.application_end.slice(0,10):round.application_start.slice(0,10);const [year,month,day]=target.split('-').map(Number);const days=Math.max(0,Date.UTC(year,month-1,day)/86400000-seoulDayNumber(now));if(state==='OPEN'&&days===0)return'오늘 23:59 마감';if(state==='OPEN'&&days===1)return'내일 마감';return state==='OPEN'?`마감 D-${days}`:`접수 D-${days}`}
function formatDate(value,showTime=false){
  if(!value)return'';
  const date=new Date(value.length===10?`${value}T00:00:00+09:00`:value);
  if(Number.isNaN(date.getTime()))return'';
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{
    timeZone:'Asia/Seoul',
    year:'numeric',month:'2-digit',day:'2-digit',
    ...(showTime?{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{})
  }).formatToParts(date).filter(part=>part.type!=='literal').map(part=>[part.type,part.value]));
  return `${parts.year}.${parts.month}.${parts.day}${showTime?` ${parts.hour}:${parts.minute}`:''}`;
}
function formatDateRange(start,end,showEndTime=false){
  if(!start||!end)return formatDate(start||end,showEndTime);
  const first=formatDate(start);
  const last=formatDate(end,showEndTime);
  return start.slice(0,4)===end.slice(0,4)
    ?`${first} ~ ${last.replace(/^\d{4}\./,'')}`
    :`${first} ~ ${last}`;
}
function applyUrl(round,now=new Date()){return getRoundState(round,now)==='OPEN'&&round.apply_url?round.apply_url:SITE.data.links.application_guide}
function renderAdmissionState(){
  const round=getActiveRound(SITE.data.schedule);
  if(!round)return;
  const state=getRoundState(round);
  const label=state==='OPEN'?'접수 중':state==='UPCOMING'?'접수 예정':'접수 종료';
  document.querySelectorAll('[data-round]').forEach(n=>n.textContent=`2027학년도 ${round.round_name} ${label}`);
  document.querySelectorAll('[data-dday]').forEach(n=>n.textContent=getDDay(round));
  document.querySelectorAll('[data-period]').forEach(n=>n.textContent=formatDateRange(round.application_start,round.application_end,true));
  document.querySelectorAll('[data-apply]').forEach(n=>{
    const compact=Boolean(n.closest('.mobile-nav, .admission-alert, .nav'));
    const hasDirect=state==='OPEN'&&Boolean(round.apply_url);
    const target=state==='CLOSED'?(round.guide_url||SITE.data.links.official_admission):applyUrl(round);
    const message=state==='CLOSED'
      ?(compact?'모집요강':'모집요강 확인 ↗')
      :hasDirect
        ?(compact?'원서접수':'원서접수 바로가기 ↗')
        :(compact?'접수안내':'공식 원서접수 안내 ↗');
    n.href=target;
    n.textContent=message;
    n.setAttribute('aria-label',`2027학년도 ${round.round_name} ${message.replace(/[↗]/g,'').trim()} (새 창)`);
  });
  document.querySelectorAll('[data-guide]').forEach(n=>n.href=round.guide_url||SITE.data.links.official_admission);
}
function currentQuota(dept){const r=getActiveRound(SITE.data.schedule);if(!r||getRoundState(r)==='CLOSED')return null;const seats=r.round_id==='SUSI2'?dept.susi2_seats:r.round_id==='JEONGSI'?dept.jeongsi_seats:null;return Number.isInteger(seats)?{name:r.round_name,seats}:null}
function renderDepartmentCards(){document.querySelectorAll('[data-department-cards]').forEach(root=>{const prefix=root.dataset.assetPrefix||'./';root.innerHTML=SITE.data.departments.map(d=>{const q=currentQuota(d);return `<a class="dept-card" href="${escapeHtml(d.url)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(d.name)} 공식 학과 홈페이지 새 창 열기"><span class="dept-card-media"><img src="${d.slug==='bigdata'?'https://ai.k-bigdata.kr/assets/activities/official-original/766164-1.jpg':prefix+'assets/images/departments/dept-'+d.slug+'.webp'}" width="1200" height="900" loading="lazy" alt="${d.slug==='bigdata'?'2025 서울시 새싹 해커톤 대상 수상 현장 사진':escapeHtml(d.short)+' 교육 분야를 표현한 AI 생성 홍보 이미지'}"></span><span class="dept-card-body"><span class="tag">${escapeHtml(d.short)}</span>${q?`<span class="quota">${escapeHtml(q.name)} 모집인원 ${q.seats}명 (정원 내·외 합산)</span>`:''}<strong>${escapeHtml(d.name)}</strong><span class="dept-copy">${escapeHtml(d.tag)}</span><span class="chips">${d.keys.slice(0,4).map(k=>`<span class="chip">${escapeHtml(k)}</span>`).join('')}</span><span class="text-link">공식 학과 홈페이지 →</span></span></a>`}).join('')})}
function renderAdmissionSchedule(){document.querySelectorAll('[data-admission-schedule]').forEach(root=>{const active=getActiveRound(SITE.data.schedule);const rounds=[active,...SITE.data.schedule.filter(r=>r!==active).sort((a,b)=>Number(getRoundState(a)==='CLOSED')-Number(getRoundState(b)==='CLOSED')||new Date(a.application_start)-new Date(b.application_start))];root.innerHTML=rounds.map(r=>{const state=getRoundState(r),current=r===active;const events=[['원서접수',formatDateRange(r.application_start,r.application_end,true)],r.documents_deadline&&['서류제출 마감',formatDate(r.documents_deadline,true)],r.interview_date&&['면접',formatDate(r.interview_date)],r.result_date&&['최초 합격자 발표',formatDate(r.result_date)],r.registration_start&&['최초 등록',formatDateRange(r.registration_start,r.registration_end)],(r.additional_registration_end||r.additional_registration_label)&&['충원합격 발표·등록',r.additional_registration_label||`${formatDate(r.additional_registration_end)}까지`],r.final_registration_start&&['수시 합격자 최종등록',formatDateRange(r.final_registration_start,r.final_registration_end)]].filter(Boolean);const buttonText=state==='CLOSED'?'모집요강 확인 ↗':r.apply_url&&state==='OPEN'?'원서접수 바로가기 ↗':'공식 원서접수 안내 ↗';const buttonUrl=state==='CLOSED'?r.guide_url:applyUrl(r);return`<article class="admission-round${current?' is-active':''}" aria-label="2027학년도 ${escapeHtml(r.round_name)}"><div class="round-heading"><span>${state==='OPEN'?'접수 중':state==='CLOSED'?'접수 종료':getDDay(r)}</span><h3>2027학년도 ${escapeHtml(r.round_name)}</h3>${current&&state!=='CLOSED'&&r.seats_total?`<p class="round-capacity">6개 학과 총 ${r.seats_total}명 모집 · 정원 내·외 합산</p>`:''}</div><div class="date-list">${events.map(([title,date])=>`<div><small>${escapeHtml(title)}</small><strong>${escapeHtml(date)}</strong></div>`).join('')}</div><div class="round-actions"><a class="btn" href="${escapeHtml(buttonUrl)}" target="_blank" rel="noopener noreferrer">${buttonText}</a><a class="btn secondary" href="${escapeHtml(r.guide_url)}" target="_blank" rel="noopener noreferrer">공식 모집요강 ↗</a></div></article>`}).join('')})}
function renderDepartmentDetail(){const hero=document.querySelector('.dept-hero');if(!hero)return;const name=hero.querySelector('h1')?.textContent?.trim();const dept=SITE.data.departments.find(d=>d.name===name);const q=dept&&currentQuota(dept);if(!q)return;const lead=hero.querySelector('.lead');if(!lead||hero.querySelector('.dept-capacity'))return;const item=document.createElement('p');item.className='dept-capacity';item.textContent=`2027학년도 ${q.name} 모집인원: ${q.seats}명 (정원 내·외 합산)`;lead.insertAdjacentElement('afterend',item)}
function setupNavigationReadability(){
  document.querySelectorAll('[data-apply]').forEach(link=>{if(!link.hasAttribute('href'))link.href='https://www.kopo.ac.kr/kangseo/content.do?menu=1714'});
  document.querySelectorAll('[data-guide]').forEach(link=>{if(!link.hasAttribute('href'))link.href='https://www.kopo.ac.kr/kangseo/content.do?menu=321'});
  const normalize=pathname=>pathname.replace(/\\/g,'/').replace(/\/index\.html$/,'/').replace(/\/+$/,'/')||'/';
  const current=normalize(location.pathname);
  document.querySelectorAll('.mobile-nav a[href]').forEach(link=>{
    try{
      const target=new URL(link.getAttribute('href'),location.href);
      if(target.origin===location.origin&&normalize(target.pathname)===current){link.setAttribute('aria-current','page')}
      else{link.removeAttribute('aria-current')}
    }catch(error){console.warn('Navigation href could not be parsed',error)}
  });
}
function setupMenu(){document.querySelectorAll('.nav').forEach(nav=>{const links=nav.querySelector('.links');if(!links)return;let button=nav.querySelector('.menu');if(!button){button=document.createElement('button');button.type='button';button.className='menu';button.textContent='☰';nav.insertBefore(button,links)}button.setAttribute('aria-label','메뉴 열기');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','primary-links');links.id='primary-links';const close=()=>{links.classList.remove('open');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','메뉴 열기')};button.addEventListener('click',()=>{const open=links.classList.toggle('open');button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기')});links.addEventListener('click',event=>{if(event.target.closest('a'))close()});document.addEventListener('keydown',event=>{if(event.key==='Escape')close()})})}
function setupFaq(){const input=document.querySelector('[data-faq-search]');document.querySelectorAll('[data-faq-list]').forEach(list=>{const render=()=>{const query=(input?.value||'').toLowerCase(),limit=Number(list.dataset.limit||SITE.data.faq.length),rows=SITE.data.faq.filter(x=>(x.q+x.a).toLowerCase().includes(query)).slice(0,limit);list.innerHTML=rows.map((x,i)=>`<div class="accordion"><button type="button" aria-expanded="false" aria-controls="faq-${limit}-${i}">${escapeHtml(x.q)}<span aria-hidden="true">＋</span></button><div class="answer" id="faq-${limit}-${i}" hidden>${escapeHtml(x.a)}</div></div>`).join('')||'<p class="empty">검색 결과가 없습니다.</p>';list.querySelectorAll('button').forEach(b=>b.onclick=()=>{const open=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!open);b.lastElementChild.textContent=open?'＋':'−';b.nextElementSibling.hidden=open})};input?.addEventListener('input',render);render()})}
function setupFinder(){const root=document.querySelector('[data-finder]');if(!root)return;const questions=['가장 해보고 싶은 일은 무엇인가요?','어떤 결과물을 만들고 싶나요?','관심 있는 작업 방식은 무엇인가요?','배우고 싶은 도구는 무엇인가요?','졸업 후 관심 분야는 무엇인가요?'];let index=0;const scores=Object.fromEntries(SITE.data.departments.map(d=>[d.id,0]));const render=()=>{if(index===questions.length){const ranked=[...SITE.data.departments].sort((a,b)=>scores[b.id]-scores[a.id]);root.innerHTML=`<p class="eyebrow">먼저 살펴볼 학과</p><h2>${escapeHtml(ranked[0].name)}</h2><p class="lead">${escapeHtml(ranked[0].tag)}</p><div class="chips">${ranked[0].keys.map(k=>`<span class="chip">${escapeHtml(k)}</span>`).join('')}</div><div class="actions"><a class="btn" href="${escapeHtml(ranked[0].url)}" target="_blank" rel="noopener noreferrer">공식 학과 홈페이지 ↗</a><button class="btn secondary" type="button" data-restart>다시 찾기</button></div><p class="source">이 결과는 진로 적성검사가 아닌 학과 탐색 안내입니다. 함께 살펴볼 학과: ${escapeHtml(ranked[1].name)}</p>`;root.querySelector('[data-restart]').onclick=()=>{index=0;Object.keys(scores).forEach(k=>scores[k]=0);render()};return}root.innerHTML=`<div class="progress" aria-label="진행률"><span style="width:${(index+1)/questions.length*100}%"></span></div><p>${index+1} / ${questions.length}</p><h2>${questions[index]}</h2>${SITE.data.departments.map(d=>`<button class="option" type="button" data-id="${d.id}">${escapeHtml(d.keys[index%d.keys.length])} — ${escapeHtml(d.short)}</button>`).join('')}`;root.querySelectorAll('.option').forEach(b=>b.onclick=()=>{scores[b.dataset.id]+=2;index++;render()})};render()}
document.addEventListener('DOMContentLoaded',async()=>{setupMenu();setupNavigationReadability();try{SITE=await loadData();renderAdmissionState();renderDepartmentCards();renderDepartmentDetail();renderAdmissionSchedule();setupFaq();setupFinder();let lastScheduleState=SITE.data.schedule.map(r=>getRoundState(r)+getDDay(r)).join('|');setInterval(()=>{renderAdmissionState();const next=SITE.data.schedule.map(r=>getRoundState(r)+getDDay(r)).join('|');if(next!==lastScheduleState){renderAdmissionSchedule();lastScheduleState=next}},60000)}catch(error){console.error('입시 데이터를 불러오지 못했습니다.',error)}});

// Load optional GA4 on the production admissions domain only. This runs
// after DOMContentLoaded and does not affect local or GitHub Pages previews.
document.addEventListener('DOMContentLoaded', () => {
  if (typeof location === 'undefined' || location.hostname !== 'ipsi.k-bigdata.kr') return;
  const analyticsScript = document.createElement('script');
  analyticsScript.async = true;
  analyticsScript.src = ROOT + 'assets/js/analytics.js?v=20261113-ga4';
  document.head.appendChild(analyticsScript);
});

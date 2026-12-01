/* GrievanceIQ - user interface. Needs logic.js and i18n.js to be loaded first. */
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let A=null,AIText='',RuleText='';

/* ---------- rendering ---------- */
function render(){
 const a=A;$('#results').hidden=false;
 const ct=a.hot.reduce((s,h)=>s+h.n,0);
 $('#kpis').innerHTML=[
  [a.total,'complaints analysed ('+fmt(a.minD)+' → '+fmt(a.maxD)+')'],
  [pct(a.repeats,a.total)+'%','are repeats (same ward + issue within 45 days)'],
  [a.closedPrev?pct(a.failed,a.closedPrev)+'%':'n/a','of closures followed by the same complaint within 30 days ("failed fix")'],
  [a.avg==null?'n/a':a.avg.toFixed(1)+' d','average resolution time'],
  [a.hot.length,'ward-issue hotspots with 3+ complaints']
 ].map(([b,s])=>`<div class="kpi"><b>${b}</b><span>${esc(s)}</span></div>`).join('');

 const top=a.hot.slice(0,10);
 $('#hotTbl').innerHTML=`<tr><th>#</th><th>Ward</th><th>Issue</th><th>Complaints</th><th>Repeat</th><th>Failed fix</th><th>Avg days</th><th>Peak</th></tr>`+
  top.map((h,i)=>`<tr class="hot" data-i="${i}"><td>${i+1}</td><td>${esc(h.ward)}</td><td>${esc(THEMES[h.theme].label)}</td><td>${h.n}</td>
  <td><span class="tag ${h.rp/h.n>.6?'r':'o'}">${pct(h.rp,h.n)}%</span></td><td>${h.ff}</td><td>${h.avg==null?'–':h.avg.toFixed(1)}</td><td>${h.peak?h.peak[0]:''}</td></tr>
  <tr class="play" id="pl${i}" hidden><td></td><td colspan="7">${playbook(h)}</td></tr>`).join('');
 document.querySelectorAll('.hot').forEach(r=>r.onclick=()=>{const p=$('#pl'+r.dataset.i);p.hidden=!p.hidden});

 const ts=Object.entries(a.th).sort((x,y)=>y[1].n-x[1].n),mx=ts[0][1].n;
 $('#themeBars').innerHTML=ts.map(([k,v])=>`<div style="margin:6px 0"><div class="row" style="justify-content:space-between"><span>${esc(THEMES[k].label)}</span><span class="muted">${v.n} · ${pct(v.rp,v.n)}% repeat</span></div><div class="bar"><i style="width:${100*v.n/mx}%"></i></div></div>`).join('');

 // trend
 const months=[];{let d=new Date(a.minD.getFullYear(),a.minD.getMonth(),1);while(d<=a.maxD){months.push(mk(d));d=new Date(d.getFullYear(),d.getMonth()+1,1)}}
 const t4=ts.slice(0,4).map(x=>x[0]),cols=['#1e3a8a','#b45309','#2563eb','#b91c1c'];
 const series=t4.map(k=>months.map(m=>a.recs.filter(x=>x.theme===k&&mk(x.date)===m).length));
 const ymax=Math.max(1,...series.flat()),W=520,H=200,P=28;
 const X=i=>P+(months.length>1?i*(W-2*P)/(months.length-1):0),Y=v=>H-P-(v/ymax)*(H-2*P);
 $('#trend').innerHTML=`<svg viewBox="0 0 ${W} ${H+20}" width="100%" role="img" aria-label="Monthly complaints by theme">
  <line x1="${P}" y1="${H-P}" x2="${W-P}" y2="${H-P}" stroke="#cbd5db"/><text x="4" y="${P}" font-size="11" fill="#5d6b76">${ymax}</text>
  ${months.map((m,i)=>`<text x="${X(i)}" y="${H-8}" font-size="10" text-anchor="middle" fill="#5d6b76">${m.slice(5)}/${m.slice(2,4)}</text>`).join('')}
  ${series.map((s,j)=>`<polyline fill="none" stroke="${cols[j]}" stroke-width="2.5" points="${s.map((v,i)=>X(i)+','+Y(v)).join(' ')}"/>`).join('')}
  </svg><div class="row" style="gap:14px">${t4.map((k,j)=>`<span class="muted"><b style="color:${cols[j]}">●</b> ${esc(THEMES[k].label)}</span>`).join('')}</div>`;

 // heatmap
 const hc=ts.slice(0,8).map(x=>x[0]);let hm=1;const cell={};
 a.recs.forEach(x=>{const k=x.ward+'|'+x.theme;cell[k]=(cell[k]||0)+1;if(hc.includes(x.theme))hm=Math.max(hm,cell[k])});
 $('#heat').innerHTML=`<table><tr><th>Ward</th>${hc.map(k=>`<th>${esc(THEMES[k].label.split(' /')[0])}</th>`).join('')}</tr>`+
  a.wards.map(w=>`<tr><td>${esc(w)}</td>${hc.map(k=>{const v=cell[w+'|'+k]||0;return `<td style="background:rgba(30,58,138,${v?0.12+0.78*v/hm:0});color:${v/hm>.55?'#fff':'inherit'}">${v||''}</td>`}).join('')}</tr>`).join('')+`</table>`;

 $('#warn').innerHTML=a.warn.length?`<table><tr><th>Ward</th><th>Issue</th><th>Last 30 days</th><th>Usual per 30 days</th><th>Action</th></tr>`+
  a.warn.map(w=>`<tr><td>${esc(w.ward)}</td><td>${esc(THEMES[w.theme].label)}</td><td><span class="tag r">${w.last}</span></td><td>${w.base.toFixed(1)}</td><td>${esc(THEMES[w.theme].now[0])}</td></tr>`).join('')+`</table>`
  :'<span class="muted">No abnormal spikes in the latest 30 days.</span>';
}
function playbook(h){
 const T=THEMES[h.theme];
 const slaTxt=h.avg==null?'':` Average closure takes ${h.avg.toFixed(1)} days${h.avg>T.sla?` (target ≈ ${T.sla})`:''}.`;
 return `<h3>${esc(h.ward)} · ${esc(T.label)}</h3>
 <p class="muted" style="margin:0 0 6px"><b>Evidence:</b> ${h.n} complaints, ${pct(h.rp,h.n)}% repeat filings, ${h.ff} filed within 30 days of a closure.${slaTxt} Peak month: ${h.peak?h.peak[0]:'–'}.</p>
 <p style="margin:0 0 6px"><b>Root-cause hypothesis (verify on ground):</b> ${esc(T.cause)}</p>
 <b>Immediate</b><ul>${T.now.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
 <b>Systemic prevention</b><ul>${T.sys.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
 <p style="margin:0"><b>Owner:</b> ${esc(T.owner)} · <b>KPI:</b> ${esc(T.kpi)}</p>
 <p class="muted" style="margin:6px 0 0">Sample complaints: ${h.samples.map(esc).join(' | ')}</p>
 ${h.places&&h.places.length?`<p class="muted" style="margin:6px 0 0"><b>Reported locations:</b> ${h.places.map(p=>esc(p.a)+(p.geo?` (<a href="https://www.google.com/maps?q=${+p.geo.lat},${+p.geo.lng}" target="_blank" rel="noopener">map</a>)`:'')).join(' | ')}</p>`:''}`;
}

/* ---------- reports ---------- */
function mdLite(t){
 return esc(t).replace(/^#{1,4}\s*(.+)$/gm,'<h4>$1</h4>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/^\s*[-•]\s+/gm,'• ');
}
function showReport(md,label){$('#report').innerHTML=(label?`<div class="muted" style="margin-bottom:6px">${esc(label)}</div>`:'')+mdLite(md)}
async function aiReport(){
 const key=$('#key').value.trim();
 if(!key){$('#report').innerHTML='<div class="err">Open "AI settings" and paste your own Anthropic API key first, or use the rule-based report.</div>';return}
 const a=A;const btn=$('#btnAI');btn.disabled=true;btn.textContent='Analysing…';
 const data={period:fmt(a.minD)+' to '+fmt(a.maxD),total:a.total,repeatPct:pct(a.repeats,a.total),failedFixPct:a.closedPrev?pct(a.failed,a.closedPrev):null,avgDays:a.avg&&+a.avg.toFixed(1),
  hotspots:a.hot.slice(0,6).map(h=>({ward:h.ward,issue:THEMES[h.theme].label,complaints:h.n,repeatPct:pct(h.rp,h.n),failedFixes:h.ff,avgDays:h.avg&&+h.avg.toFixed(1),peakMonth:h.peak&&h.peak[0],sampleTexts:h.samples})),
  earlyWarnings:a.warn.slice(0,5).map(w=>({ward:w.ward,issue:THEMES[w.theme].label,last30:w.last,usualPer30:+w.base.toFixed(1)}))};
 const prompt=`You are a public-service grievance analyst. Using ONLY this aggregated data, write a concise root-cause and prevention report.\n\nFor each of the top 4 hotspots give: (1) likely root cause with the evidence from the numbers and what to verify on the ground, (2) one immediate action, (3) one systemic prevention measure, (4) owner and KPI. Then add "Early warnings" and "Cross-cutting insights" (why tickets are closed but complaints return, and one process change at intake/closure). Be specific, avoid generic advice, state uncertainty honestly, max 500 words, plain text with short headings and "-" bullets.\n\nDATA:\n${JSON.stringify(data)}`;
 try{
  const res=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
   body:JSON.stringify({model:'claude-sonnet-5-5',max_tokens:1500,messages:[{role:'user',content:prompt}]})});
  const j=await res.json();if(!res.ok)throw new Error(j.error&&j.error.message||('HTTP '+res.status));
  AIText=(j.content||[]).map(c=>c.text||'').join('');showReport(AIText,'AI-generated (Claude) — hypotheses to verify');
 }catch(e){$('#report').innerHTML='<div class="err">AI request failed: '+esc(e.message)+'. You can still use the rule-based report.</div>'}
 btn.disabled=false;btn.textContent='Generate AI report (own API key)';
}

/* ---------- wiring ---------- */
function run(recs,msg){setTab('officer');A=analyse(recs);AIText='';render();$('#report').innerHTML='<span class="muted">Click a generate button.</span>';
 $('#loadMsg').innerHTML=`<div class="note" style="margin-top:10px">${esc(msg)}</div>`;
 showReport(ruleReport(A),'Rule-based report (auto-generated)');$('#results').scrollIntoView({behavior:'smooth'})}
function loadText(t){try{const {recs,skipped}=fromRows(parseCSV(t));run(recs,`Loaded ${recs.length} complaints${skipped?` (${skipped} rows skipped: unreadable date)`:''}.`)}catch(e){$('#loadMsg').innerHTML='<div class="err" style="margin-top:10px">'+esc(e.message)+'</div>'}}
$('#btnDemo').onclick=()=>{const d=genDemo();run(d,'Loaded '+d.length+' synthetic demo complaints for 12 wards (Jun–Nov 2026). Hotspots and one emerging spike were planted to demonstrate detection.')};
$('#file').onchange=e=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>loadText(r.result);r.readAsText(f)};
$('#btnPaste').onclick=()=>loadText($('#paste').value);
$('#btnRule').onclick=()=>showReport(ruleReport(A),'Rule-based report');
$('#btnAI').onclick=aiReport;
$('#btnPrint').onclick=()=>window.print();
function dl(name,text,type){const b=new Blob([text],{type});const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),500)}
$('#btnDl').onclick=()=>dl('grievance-report.md',(AIText?AIText+'\n\n---\n\n':'')+ruleReport(A),'text/markdown');
let LANG='en';try{LANG=localStorage.getItem('gq_lang')==='hi'?'hi':'en'}catch(e){}
const t=(k,v)=>{let s=(I18N[LANG]&&I18N[LANG][k])||I18N.en[k]||k;if(v)for(const x in v)s=s.replace('{'+x+'}',v[x]);return s};
const tl=k=>LANG==='hi'?(TH_HI[k]||TH_HI.other):THEMES[k].label;
const dl2=d=>LANG==='hi'?(DEPT_HI[d]||d):d;
/* ---------- tabs & tracking ---------- */
function setTab(t){document.querySelectorAll('.view').forEach(v=>v.classList.toggle('on',v.dataset.view===t));document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));window.scrollTo(0,0)}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
/* ---------- citizen complaint form ---------- */
const LS='grievanceiq_complaints';
const getC=()=>{try{return JSON.parse(localStorage.getItem(LS)||'[]')}catch(e){return[]}};
const setC=a=>{try{localStorage.setItem(LS,JSON.stringify(a));return true}catch(e){return false}};
function fillForm(){
 const cur=$('#cCat').value,st=$('#cState').value;
 $('#cCat').innerHTML='<option value="">'+esc(t('cat_auto'))+'</option>'+Object.keys(THEMES).map(k=>`<option value="${k}">${esc(k==='other'?t('opt_other'):tl(k))}</option>`).join('');
 $('#cCat').value=cur;
 $('#cState').innerHTML='<option value="">'+esc(t('state_ph'))+'</option>'+STATES.map(s=>`<option value="${esc(s[0])}">${esc(LANG==='hi'?s[1]:s[0])}</option>`).join('');
 $('#cState').value=st;
 $('#wardList').innerHTML=Array.from({length:12},(_,i)=>`<option value="${LANG==='hi'?'वार्ड':'Ward'} ${i+1}">`).join('');
}
const cCount=()=>{$('#cCount').textContent=t('c_count',{n:getC().length})};
function applyLang(){
 document.documentElement.lang=LANG;
 document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=t(e.dataset.i18n));
 document.querySelectorAll('[data-i18n-html]').forEach(e=>e.innerHTML=t(e.dataset.i18nHtml));
 document.querySelectorAll('[data-i18n-ph]').forEach(e=>e.placeholder=t(e.dataset.i18nPh));
 $('#lang').value=LANG;fillForm();cCount();
 $('#cMsg').innerHTML='';$('#tOut').innerHTML='';$('#geoMsg').textContent='';
}
$('#lang').onchange=e=>{LANG=e.target.value==='hi'?'hi':'en';try{localStorage.setItem('gq_lang',LANG)}catch(x){}applyLang()};
fillForm();cCount();
$('#cForm').onsubmit=e=>{e.preventDefault();
 const v=id=>$('#'+id).value.trim();
 const bad=k=>{$('#cMsg').innerHTML='<span class="err">'+esc(t(k))+'</span>'};
 let mobile=v('cMob').replace(/[\s-]/g,'');if(/^(\+91|91|0)\d{10}$/.test(mobile))mobile=mobile.slice(-10);
 const name=v('cName'),state=$('#cState').value,district=v('cDist'),city=v('cCity'),pin=v('cPin'),addr=v('cAddr'),land=v('cLand'),text=v('cText'),cat=$('#cCat').value;
 let ward=v('cWard').replace(/^वार्ड\s*/,'Ward ');
 if(name.length<2)return bad('msg_name');
 if(!/^[6-9]\d{9}$/.test(mobile))return bad('msg_mob');
 if(!state)return bad('msg_state');
 if(!district)return bad('msg_dist');
 if(!city)return bad('msg_city');
 if(!/^\d{6}$/.test(pin))return bad('msg_pin');
 if(addr.length<5)return bad('msg_addr');
 if(text.length<10)return bad('msg_short');
 if(!ward)ward=city+' – PIN '+pin;
 const theme=cat||classify(text,'');
 const address=[addr,land,city,district,state,pin].filter(Boolean).join(', ');
 const c={id:'GR-'+Date.now().toString(36).toUpperCase(),date:new Date().toLocaleDateString('en-CA'),ward,dept:THEMES[theme].dept,text,theme,address,geo:GEO,name,mobile,state,district,city,pin,land};
 const all=getC();all.push(c);
 if(!setC(all))return bad('msg_store');
 $('#cMsg').innerHTML='<span class="okline">'+TICK+esc(t('ok_title'))+' · '+esc(c.id)+'</span>';showOk(c);
 $('#cText').value='';$('#cAddr').value='';$('#cLand').value='';GEO=null;$('#geoMsg').textContent='';cCount();
};
const TICK='<svg class="ti" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#15803d"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function showOk(c){
 const T=THEMES[c.theme]||THEMES.other,due=new Date(new Date(c.date+'T00:00:00').getTime()+T.sla*DAY).toLocaleDateString('en-CA');
 const masked=c.mobile.slice(0,2)+'XXXXX'+c.mobile.slice(-3);
 $('#okId').textContent=c.id;
 $('#smsLabel').textContent=t('sms_label',{m:'+91 '+masked});
 $('#smsBody').textContent=t('sms_text',{id:c.id,date:due});
 $('#okModal').hidden=false;$('#okBtn').focus();
}
const closeOk=()=>{$('#okModal').hidden=true;$('#cName').focus()};
$('#okBtn').onclick=closeOk;
$('#okModal').onclick=e=>{if(e.target.id==='okModal')closeOk()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#okModal').hidden)closeOk()});
let GEO=null;
$('#btnGeo').onclick=()=>{
 if(!navigator.geolocation){$('#geoMsg').textContent=t('geo_nosup');return}
 $('#geoMsg').textContent=t('geo_get');
 navigator.geolocation.getCurrentPosition(p=>{GEO={lat:+p.coords.latitude.toFixed(5),lng:+p.coords.longitude.toFixed(5)};$('#geoMsg').textContent=t('geo_ok')},
  ()=>{$('#geoMsg').textContent=t('geo_fail')},{timeout:10000});
};
$('#tForm').onsubmit=e=>{e.preventDefault();
 const id=$('#tId').value.trim().toUpperCase();
 let mob=$('#tMob').value.replace(/[\s-]/g,'');if(/^(\+91|91|0)\d{10}$/.test(mob))mob=mob.slice(-10);
 const c=getC().find(x=>x.id===id&&x.mobile===mob);
 if(!c){$('#tOut').innerHTML='<div class="err">'+esc(t('tr_none'))+'</div>';return}
 const T=THEMES[c.theme]||THEMES.other,due=new Date(new Date(c.date+'T00:00:00').getTime()+T.sla*DAY).toLocaleDateString('en-CA');
 const row=(k,v)=>`<tr><th>${esc(t(k))}</th><td>${v}</td></tr>`;
 $('#tOut').innerHTML='<table>'+row('th_ticket',esc(c.id))+row('th_filed',esc(c.date))+row('th_status','<span class="tag g okline">'+TICK+esc(t('st_reg',{d:dl2(T.dept)}))+'</span>')+row('th_issue',esc(tl(c.theme in THEMES?c.theme:'other')))+row('th_ward',esc(LANG==='hi'?c.ward.replace(/^Ward /,'वार्ड '):c.ward))+row('th_addr',esc(c.address||''))+row('th_target',esc(t('by',{date:due,n:T.sla})))+'</table>'};
$('#btnAnalyseMine').onclick=()=>{const c=getC();if(!c.length){$('#loadMsg').innerHTML='<div class="err" style="margin-top:10px">'+esc(t('no_c'))+'</div>';return}
 run(c.map(x=>({id:x.id,date:new Date(x.date+'T00:00:00'),ward:x.ward,dept:x.dept,text:x.text,status:'Open',closed:null,theme:x.theme,address:x.address,geo:x.geo})),`Analysing ${c.length} complaint(s) submitted through the form on this device.`)};
const csvOut=pii=>{const q=s=>'"'+String(s==null?'':s).replace(/"/g,'""')+'"';
 const head=['date','ticket','ward',...(pii?['name','mobile']:[]),'state','district','city','pincode','address','landmark','latitude','longitude','category','department','description','status','closed_date'];
 const rows=getC().map(x=>[x.date,x.id,x.ward,...(pii?[x.name,x.mobile]:[]),x.state||'',x.district||'',x.city||'',x.pin||'',x.address||'',x.land||'',x.geo?x.geo.lat:'',x.geo?x.geo.lng:'',(THEMES[x.theme]||THEMES.other).label,x.dept,x.text,'Open',''].map(q).join(','));
 dl(pii?'submitted-complaints-with-contacts.csv':'submitted-complaints.csv',head.join(',')+'\n'+rows.join('\n'),'text/csv')};
$('#btnCsvMine').onclick=()=>csvOut(false);
$('#btnCsvPii').onclick=()=>csvOut(true);
$('#btnClearMine').onclick=()=>{if(confirm(t('confirm'))){setC([]);cCount()}};
$('#btnSample').onclick=()=>dl('grievance-template.csv','date,ward,department,description,status,closed_date\n2026-10-02,Ward 4,Water,No water supply for 3 days,Closed,2026-10-05\n2026-10-20,Ward 4,Water,Low water pressure again,Open,\n','text/csv');
applyLang();

/**
 * GrievanceIQ - core logic (no DOM access, so it runs in the browser and in Node tests).
 *
 *  - classify():   assigns a complaint text to an issue theme (keyword scoring)
 *  - fromRows():   turns CSV rows into complaint records with auto-detected columns
 *  - analyse():    finds repeat complaints, failed fixes, hotspots and early-warning spikes
 *  - ruleReport(): builds the root-cause and prevention report as Markdown
 */
const DAY=864e5;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const fmt=d=>d.toLocaleDateString('en-CA');
const mk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const pct=(a,b)=>b?Math.round(100*a/b):0;

/* ---------- theme library (classifier + root-cause knowledge) ---------- */
const THEMES={
water_supply:{label:'Water supply / pressure',dept:'Water',sla:4,
 kw:['no water','water supply','low pressure','water pressure','tap water not','leak','pipeline','not received water','supply timing'],
 texts:['No water supply in our lane for 3 days','Very low water pressure in taps since last week','Tap water not received this morning again','Pipeline leakage near main road, supply reduced'],
 cause:'Ageing distribution pipelines, pump downtime and ad-hoc valve operations causing tail-end starvation; repairs are patched rather than the failing segment replaced.',
 now:['Dispatch a tanker roster to the affected lanes within 24h','Publish and enforce a fixed valve-operation timetable','Tag each complaint to a pipeline segment, not just a ward'],
 sys:['Replace/rehabilitate the highest-leak pipeline segments in this ward','Install pressure sensors at tail-end nodes for automatic alerts','Preventive maintenance calendar for pumps (not breakdown-only)'],
 owner:'Water Works / Jal Nigam',kpi:'Repeat water complaints per 1,000 households; hours of supply per day at tail-end'},
water_quality:{label:'Water quality / contamination',dept:'Water',sla:5,
 kw:['dirty','contaminat','smell','muddy','turbid','foul water','discolou'],
 texts:['Dirty muddy water coming from taps','Contaminated water with bad smell since yesterday','Turbid water in the morning supply, children fell ill'],
 cause:'Cross-contamination where water mains run close to damaged sewer lines, or sediment disturbed after pressure fluctuations / repairs without flushing.',
 now:['Flush mains and test residual chlorine in the ward within 24h','Issue boil-water advisory where tests fail','Inspect sewer–water main crossings near complaint cluster'],
 sys:['Schedule post-repair flushing as a mandatory closure step','Map and relocate water mains lying in sewer trenches','Weekly sampling at complaint-dense points'],
 owner:'Water Works + Public Health',kpi:'% samples failing quality tests; repeat contamination complaints within 30 days'},
pothole:{label:'Potholes / damaged roads',dept:'Roads',sla:7,
 kw:['pothole','crater','road damage','broken road','road repair','damaged road'],
 texts:['Large pothole near school gate, not repaired','Road broken after pipeline work, bikes skidding','Crater on main road since monsoon'],
 cause:'Surface patching without fixing drainage/base layer, and utility cuts restored poorly, so the same stretch fails after each rain.',
 now:['Cold-mix patch within 48h on high-traffic stretches','Barricade and mark hazards'],
 sys:['Re-lay full-depth repair where a stretch failed more than twice','Make utility agencies post a restoration bond for road cuts','Fix side-drains before resurfacing'],
 owner:'Roads / PWD',kpi:'Re-failure rate of repaired stretches within 90 days'},
waterlogging:{label:'Waterlogging / flooding',dept:'Drainage',sla:3,
 kw:['waterlog','flood','stagnant','water standing'],
 texts:['Water stagnant on road after rain, waterlogging for two days','Colony flooded, no outlet for rainwater'],
 cause:'Choked stormwater outlets and encroached nalas combined with levels that no longer drain by gravity after road raising.',
 now:['Deploy pumps at known low points before forecast rain','Clear inlets and gratings'],
 sys:['Pre-monsoon de-silting audit with photo proof','Re-grade low points / add outlets','Clear nala encroachments'],
 owner:'Drainage / Storm-water cell',kpi:'Hours to clear water after 50 mm rain'},
garbage:{label:'Garbage collection',dept:'Sanitation',sla:2,
 kw:['garbage','waste','trash','dump','not collected','dustbin','litter'],
 texts:['Garbage not collected for 4 days','Waste dumped at corner, overflowing dustbin','Trash piles near market, foul smell'],
 cause:'Route design and vehicle capacity do not match actual waste volume; missed pick-ups are not tracked per route, so the same points are skipped repeatedly.',
 now:['Clear the visible dump points the same day','Add a second pick-up for market/commercial points'],
 sys:['GPS-track collection vehicles and publish route adherence','Re-plan routes using complaint density','Door-to-door segregation drive + penalties for dumping'],
 owner:'Sanitation / Solid Waste',kpi:'Route adherence %; repeat dump-point complaints'},
sewer:{label:'Sewer / drain overflow',dept:'Sanitation',sla:3,
 kw:['sewer','manhole','drain','overflow','choke','sewage'],
 texts:['Drain overflowing near market, sewage on road','Sewer line choked, manhole overflowing','Open drain blocked, mosquitoes breeding'],
 cause:'Under-sized or silted sewer lines with grease/solid-waste blockages; jetting clears the symptom but trunk capacity and dumping habits remain.',
 now:['Super-sucker / jetting machine at the blocked line within 24h','Cover open manholes'],
 sys:['CCTV-inspect trunk lines in repeat wards','Grease traps for food markets','Scheduled de-silting by line, not on complaint'],
 owner:'Sewerage Dept',kpi:'Blockage complaints per km of sewer; time between repeat blockages'},
power_cut:{label:'Power cuts / voltage',dept:'Electricity',sla:2,
 kw:['power cut','outage','no electricity','load shedding','voltage','transformer','blackout','power failure'],
 texts:['Frequent power cuts every evening','Low voltage, transformer overloaded','No electricity since morning, third time this week'],
 cause:'Distribution transformer / feeder overload from unplanned load growth; faults are restored by re-fusing without upgrading capacity.',
 now:['Load-balance across feeders during peak hours','Temporary transformer if overload is confirmed'],
 sys:['Upgrade transformer capacity in the repeat zone','Pre-summer thermal scan of lines and joints','SMS alerts for planned outages'],
 owner:'Electricity Distribution Co.',kpi:'Feeder trips per month; SAIFI/SAIDI for the ward'},
streetlight:{label:'Street lights',dept:'Electricity',sla:5,
 kw:['street light','streetlight','lamp','dark lane'],
 texts:['Street light not working for two weeks','Dark lane, lamp post fused near park'],
 cause:'Reactive fixing of single lamps with no ward-level maintenance cycle or spare-stock tracking.',
 now:['Batch-repair all reported lamps in one visit'],
 sys:['Switch to remote-monitored LED with auto fault reporting','Quarterly ward-wise maintenance round'],
 owner:'Street-lighting cell',kpi:'% lamps working (night audit)'},
ration:{label:'Ration / PDS issues',dept:'Food & Civil Supplies',sla:6,
 kw:['ration','pds','fair price','shop closed','card'],
 texts:['Ration shop closed on distribution days','Got less quantity of ration than entitled','Ration card not updated, grain denied'],
 cause:'Shop-level irregularity (timings, short-weighing) with no routine inspection; digital records lag behind beneficiary changes.',
 now:['Surprise inspection of the named shop','Display entitlements and timings at shop'],
 sys:['E-PoS + SMS receipts for each issue','Shop-level complaint scorecard triggering inspections','Monthly beneficiary data sync'],
 owner:'Food & Civil Supplies',kpi:'Complaints per shop; inspection coverage %'},
health:{label:'Health centre services',dept:'Health',sla:6,
 kw:['doctor','medicine','phc','hospital','nurse','clinic'],
 texts:['Doctor absent at PHC again','Medicine out of stock at the clinic','No nurse available, long waiting at hospital'],
 cause:'Staff attendance and drug-stock gaps at the facility: indents are raised late and posts are vacant, so shortages recur monthly.',
 now:['Deploy a rotation doctor / mobile unit','Emergency local purchase of essential drugs'],
 sys:['Biometric attendance with public dashboard','Auto-reorder at minimum stock levels','Fill vacancies / cluster-based staffing'],
 owner:'Health Dept / CMHO',kpi:'Days of stock-out per month; OPD doctor availability %'},
encroachment:{label:'Encroachment / illegal construction',dept:'Town Planning',sla:10,
 kw:['encroach','illegal construction','unauthorised','unauthorized','footpath blocked','illegal shop'],
 texts:['Shopkeepers have encroached the footpath, pedestrians walk on the road','Illegal construction going on without permission near the market'],
 cause:'Encroachments are removed in one-off drives without follow-up, so they return within weeks; there is no ward-level register of cleared sites.',
 now:['Inspect and issue a notice for the reported site','Clear the obstruction in the next enforcement drive'],
 sys:['Keep a register of cleared sites and re-inspect monthly','Mark vending zones so legal vendors have a place','Geo-tag complaints and track repeat sites'],
 owner:'Town Planning / Enforcement',kpi:'% of cleared sites re-encroached within 90 days'},
stray_animals:{label:'Stray animals / dogs',dept:'Animal Control',sla:5,
 kw:['stray','dog bite','dogs','cattle','monkey','animal'],
 texts:['Pack of stray dogs attacking people in our lane','Stray cattle roaming on the main road at night'],
 cause:'Sterilisation and vaccination coverage is low and open food waste keeps stray populations in the same spots.',
 now:['Dispatch the animal-control team to the reported spot','Run a cattle-catching van on the road at night'],
 sys:['Ward-wise sterilisation and vaccination drive','Fix garbage dump points that feed strays','Add shelter capacity for cattle'],
 owner:'Animal Control / Municipal Veterinary',kpi:'Dog-bite incidents per month; sterilisation coverage %'},
pollution:{label:'Noise / air pollution',dept:'Pollution Control',sla:7,
 kw:['noise','loudspeaker','smoke','pollution','burning','dust','factory'],
 texts:['Loudspeaker noise late at night disturbing residents','Heavy smoke from burning waste near homes'],
 cause:'Enforcement is complaint-driven with no monitoring at repeat locations, so offenders resume after each warning.',
 now:['Inspect the source and issue a notice','Stop open burning immediately'],
 sys:['Install low-cost noise / air monitors at repeat locations','Escalating penalties for repeat offenders','Publish permitted hours and limits'],
 owner:'Pollution Control Board / Municipal enforcement',kpi:'Repeat violations per source'},
toilet:{label:'Public toilets',dept:'Sanitation',sla:3,
 kw:['toilet','urinal','latrine'],
 texts:['Public toilet is locked and very dirty','No water in the community toilet'],
 cause:'Cleaning contracts are not monitored and the water connection to the facility is unreliable.',
 now:['Clean and reopen the facility','Restore the water supply'],
 sys:['Link contractor payment to cleanliness ratings (QR feedback)','Dedicated water tank or connection','Daily cleaning checklist'],
 owner:'Sanitation Dept',kpi:'Cleanliness rating; days closed per month'},
park:{label:'Parks / public spaces',dept:'Horticulture',sla:10,
 kw:['park','garden','playground','bench','public space'],
 texts:['Park is not maintained, broken swings and overgrown grass','Garden lights are off after sunset'],
 cause:'Maintenance is reactive; there is no schedule or asset register for equipment and lighting.',
 now:['Repair broken equipment and cut the grass'],
 sys:['Maintenance calendar per park','Asset register for equipment','Resident park committees'],
 owner:'Horticulture / Parks',kpi:'% of parks meeting the condition checklist'},
transport:{label:'Public transport / traffic',dept:'Transport',sla:7,
 kw:['bus stop','bus service','bus ','traffic','signal','parking','transport','auto rickshaw'],
 texts:['Buses on our route are very irregular','Traffic signal not working at the junction','Illegal parking blocking the road daily'],
 cause:'Route schedules and signal maintenance are not tracked against complaints, and illegal parking persists without enforcement at hotspots.',
 now:['Fix the signal or deploy traffic personnel at peak hours'],
 sys:['Publish and monitor bus schedules (GPS)','Signal maintenance contract with an uptime SLA','Targeted parking enforcement at hotspots'],
 owner:'Transport / Traffic Police',kpi:'Signal uptime %; bus punctuality %'},
education:{label:'Schools / education',dept:'Education',sla:8,
 kw:['school','teacher','scholarship','mid-day meal','classroom','student'],
 texts:['Teacher is absent for many days in the government school','Mid-day meal is not served regularly'],
 cause:'Vacancies and attendance gaps are not tracked school-wise, and meal supply delays recur every month.',
 now:['Deploy a substitute teacher','Check the meal supply for the school this week'],
 sys:['Teacher attendance dashboard','Fill vacancies by cluster','Meal supply tracking with delivery confirmation'],
 owner:'Education Dept',kpi:'Teacher availability %; meal days served %'},
welfare:{label:'Pension / welfare schemes',dept:'Social Welfare',sla:15,
 kw:['pension','scheme','subsidy','welfare','benefit','widow'],
 texts:['Pension not received for three months','Applied for a welfare scheme, no response for weeks'],
 cause:'Applications stall at verification stages with no status visibility, and beneficiary data mismatches cause payment failures.',
 now:['Trace the application and clear the pending stage'],
 sys:['SMS status tracking at every stage','Auto-flag payment failures and resolve within a set time','Annual beneficiary data cleaning'],
 owner:'Social Welfare Dept',kpi:'Average days to sanction; payment failure rate'},
land_records:{label:'Land / property records & certificates',dept:'Revenue',sla:15,
 kw:['land record','mutation','khasra','khatauni','property tax','certificate','patta','registry'],
 texts:['Land mutation pending for months','Income certificate not issued despite applying'],
 cause:'Multi-stage approvals without time limits and repeated document demands create queues; delays recur at the same desks.',
 now:['Escalate the pending file to the competent officer'],
 sys:['Statutory timelines per service with auto-escalation','Single-window document verification','Publish pendency by office'],
 owner:'Revenue Dept',kpi:'% of services delivered within the statutory time'},
corruption:{label:'Bribery / staff misconduct',dept:'Vigilance',sla:10,
 kw:['bribe','bribery','corrupt','demanded money','misbehav','rude'],
 texts:['An official demanded money to process my application','Staff behaved rudely at the counter'],
 cause:'Discretion without transparency and no anonymous feedback channel allow repeat misconduct at the same desks.',
 now:['Refer to the vigilance cell for a confidential inquiry'],
 sys:['Digitise the service to reduce in-person touchpoints','Counter-level feedback (QR) and staff rotation','Protect complainants from retaliation'],
 owner:'Vigilance / Department head',kpi:'Misconduct complaints per office'},
safety:{label:'Public safety (non-emergency)',dept:'Police',sla:5,
 kw:['theft','unsafe','crime','eve teasing','harassment','suspicious','police'],
 texts:['Frequent theft in our lane at night','Women feel unsafe walking in the lane at night due to drinking in the street'],
 cause:'Patrolling is not aligned with complaint hotspots, and poor lighting and blind spots add to the risk.',
 now:['Increase night patrols in the reported lane','For emergencies, call 112'],
 sys:['Map complaint hotspots to patrol plans','Fix lighting and blind spots','Hold community policing meetings'],
 owner:'Police / Ward committee',kpi:'Incidents per 1,000 residents in hotspot wards'},
other:{label:'Other / unclassified',dept:'General',sla:7,kw:[],texts:['General service complaint'],
 cause:'Not enough signal in the text to propose a cause — improve category tagging at intake.',
 now:['Review samples manually'],sys:['Add structured issue-type field at complaint intake'],owner:'Grievance cell',kpi:'% complaints with specific issue code'}
};
/** Returns the theme key whose keywords best match `text`; falls back to the department, then "other". */
function classify(text,dept){
 const t=(text||'').toLowerCase();let best='other',bs=0;
 for(const k in THEMES){const s=THEMES[k].kw.reduce((a,w)=>a+(t.includes(w)?1:0),0);if(s>bs){bs=s;best=k}}
 if(bs===0&&dept){const d=dept.toLowerCase();for(const k in THEMES){if(k!=='other'&&(d.includes(THEMES[k].dept.toLowerCase().split(' ')[0]))){return k}}}
 return best;
}

/* ---------- demo data ---------- */
/** Builds a deterministic synthetic dataset (fixed seed) with planted hotspots and one emerging spike. */
function genDemo(){
 const r=rng(42),recs=[];
 const start=new Date('2026-06-01T00:00:00'),end=new Date('2026-11-30T00:00:00'),span=Math.round((end-start)/DAY);
 const pick=a=>a[Math.floor(r()*a.length)];
 const add=(w,th,n)=>{
  const T=THEMES[th],d=new Date(start.getTime()+Math.min(span,Math.max(0,Math.round(n)))*DAY);
  const dur=Math.max(1,Math.round(T.sla*(0.6+r()*1.2)));
  const c=new Date(d.getTime()+dur*DAY),open=c>end;
  recs.push({date:d,ward:'Ward '+w,dept:T.dept,text:pick(T.texts),status:open?'Open':'Closed',closed:open?null:c});
 };
 [[4,'water_supply'],[7,'garbage'],[2,'power_cut'],[9,'sewer'],[11,'pothole'],[5,'health'],[3,'ration']].forEach(([w,t])=>{
  let n=r()*10;while(n<span){add(w,t,n);n+=6+r()*16}
 });
 for(let i=0;i<220;i++){const ks=Object.keys(THEMES).filter(k=>k!=='other');add(1+Math.floor(r()*12),pick(ks),r()*span)}
 for(let n=148;n<span;n+=2+r()*2)add(6,'water_quality',n); // emerging issue
 recs.sort((a,b)=>a.date-b.date);
 recs.forEach((x,i)=>x.id='GR-'+(1001+i));
 return recs;
}

/* ---------- CSV ---------- */
/** Minimal RFC 4180 style CSV parser (quoted fields, escaped quotes, CRLF). Returns an array of rows. */
function parseCSV(t){const rows=[];let row=[],cur='',q=false;
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c=='"'){if(t[i+1]=='"'){cur+='"';i++}else q=false}else cur+=c}
  else if(c=='"')q=true;else if(c==','){row.push(cur);cur=''}
  else if(c=='\n'||c=='\r'){if(c=='\r'&&t[i+1]=='\n')i++;row.push(cur);rows.push(row);row=[];cur=''}
  else cur+=c}
 if(cur!==''||row.length){row.push(cur);rows.push(row)}
 return rows.filter(r=>r.some(x=>x.trim()!==''));}
/** Parses ISO dates and Indian dd/mm/yyyy dates. Returns a Date or null. */
function pdate(s){s=(s||'').trim();if(!s)return null;
 let m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);if(m)return new Date(+m[3],+m[2]-1,+m[1]);
 const d=new Date(s);return isNaN(d)?null:d;}
/** Converts parsed CSV rows into records. Throws a readable Error when required columns are missing. */
function fromRows(rows){
 const h=rows[0].map(x=>x.toLowerCase().trim());
 const find=(...res)=>{for(const re of res){const i=h.findIndex(x=>re.test(x));if(i>=0)return i}return -1};
 const ic=find(/clos|resolv/),idt=find(/^date$/,/date|filed|created|received|registered/);
 let id=idt;if(id===ic)id=h.findIndex((x,i)=>/date/.test(x)&&i!==ic);
 const ia=find(/address|street|landmark/),ilat=find(/^lat/),ilng=find(/^(lng|lon)/);
 const iw=find(/ward|area|locality|zone|location|village|block/),idp=find(/dept|department|category|type|service/),
  it=find(/desc|complaint|grievance|text|detail|issue|subject|remark/),is=find(/status/);
 if(id<0)throw new Error('Could not find a date column (e.g. "date" or "filed_date").');
 if(it<0&&idp<0)throw new Error('Need a description or department/category column.');
 const recs=[];let skipped=0;
 rows.slice(1).forEach((r,i)=>{
  const d=pdate(r[id]);if(!d){skipped++;return}
  const text=it>=0?r[it]:r[idp];const c=ic>=0?pdate(r[ic]):null;
  let st=is>=0?(r[is]||''):(c?'Closed':'Open');
  recs.push({id:'R'+(i+1),date:d,ward:((iw>=0&&r[iw])||'Unknown').trim(),dept:idp>=0?(r[idp]||'').trim():'',text:text||'',status:st,closed:c,address:ia>=0?(r[ia]||'').trim():'',geo:(ilat>=0&&ilng>=0&&isFinite(parseFloat(r[ilat]))&&isFinite(parseFloat(r[ilng])))?{lat:parseFloat(r[ilat]),lng:parseFloat(r[ilng])}:null});
 });
 if(!recs.length)throw new Error('No valid rows found.');
 recs.sort((a,b)=>a.date-b.date);return {recs,skipped};
}

/* ---------- analysis ---------- */
function placesOf(g){const seen=new Set(),out=[];g.forEach(x=>{if(x.address&&!seen.has(x.address)&&out.length<5){seen.add(x.address);out.push({a:x.address,geo:x.geo})}});return out}
/**
 * Repeat = same ward + theme within 45 days of the previous complaint.
 * Failed fix = same ward + theme filed within 30 days after the previous one was closed.
 * Early warning = 4+ complaints in the last 30 days and at least 1.5x the earlier monthly baseline.
 */
function analyse(recs){
 recs.forEach(x=>{x.theme=x.theme||classify(x.text,x.dept);x.days=x.closed?Math.max(0,Math.round((x.closed-x.date)/DAY)):null});
 const maxD=new Date(Math.max(...recs.map(x=>x.date))),minD=new Date(Math.min(...recs.map(x=>x.date)));
 const groups={};recs.forEach(x=>{const k=x.ward+'|'+x.theme;(groups[k]=groups[k]||[]).push(x)});
 let repeats=0,failed=0,closedPrev=0;
 const hot=[];
 const monthsPrior=Math.max(1,(maxD-minD)/DAY/30-1);
 const warn=[];
 for(const k in groups){
  const g=groups[k].sort((a,b)=>a.date-b.date);let rp=0,ff=0;
  g.forEach((x,i)=>{if(i>0){const p=g[i-1];
   if((x.date-p.date)/DAY<=45){rp++;x.repeat=true}
   if(p.closed){closedPrev++;const gap=(x.date-p.closed)/DAY;if(gap>=0&&gap<=30){ff++;x.failedFix=true}}}});
  repeats+=rp;failed+=ff;
  const [ward,theme]=k.split('|');
  const closed=g.filter(x=>x.days!=null),avg=closed.length?closed.reduce((a,x)=>a+x.days,0)/closed.length:null;
  const mon={};g.forEach(x=>mon[mk(x.date)]=(mon[mk(x.date)]||0)+1);
  const peak=Object.entries(mon).sort((a,b)=>b[1]-a[1])[0];
  const last=g.filter(x=>(maxD-x.date)/DAY<30).length;
  const base=(g.length-last)/monthsPrior;
  hot.push({ward,theme,n:g.length,rp,ff,avg,peak,score:g.length+2*rp,samples:[...new Set(g.map(x=>x.text))].slice(0,3),places:placesOf(g),last,base});
  if(last>=4&&last>=1.5*Math.max(base,.5))warn.push({ward,theme,last,base});
 }
 hot.sort((a,b)=>b.score-a.score);warn.sort((a,b)=>b.last-a.last);
 const th={};recs.forEach(x=>{const t=th[x.theme]=th[x.theme]||{n:0,rp:0,d:0,dn:0};t.n++;if(x.repeat)t.rp++;if(x.days!=null){t.d+=x.days;t.dn++}});
 const done=recs.filter(x=>x.days!=null);
 return {recs,maxD,minD,hot:hot.filter(h=>h.n>=3),warn,th,
  total:recs.length,repeats,failed,closedPrev,
  open:recs.filter(x=>x.days==null).length,
  avg:done.length?done.reduce((a,x)=>a+x.days,0)/done.length:null,
  wards:[...new Set(recs.map(x=>x.ward))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))};
}

/** Markdown report of the top hotspots with root-cause hypotheses and prevention actions. `a` is the result of analyse(). */
function ruleReport(a){
 const L=[];
 L.push(`# Grievance Root-Cause & Prevention Report`,`Period: ${fmt(a.minD)} to ${fmt(a.maxD)} · ${a.total} complaints · ${pct(a.repeats,a.total)}% repeats · failed-fix rate ${a.closedPrev?pct(a.failed,a.closedPrev)+'%':'n/a'}`,'');
 L.push(`## Key finding`,`A small number of ward–issue pairs generate most repeat complaints. Closing tickets quickly is not preventing recurrence: ${a.closedPrev?pct(a.failed,a.closedPrev)+'% of closures were followed by the same complaint within 30 days.':'add a closed-date column to measure this.'}`,'');
 L.push(`## Top hotspots`);
 a.hot.slice(0,5).forEach((h,i)=>{const T=THEMES[h.theme];
  L.push(`### ${i+1}. ${h.ward} — ${T.label}`,`- Evidence: ${h.n} complaints, ${pct(h.rp,h.n)}% repeat, ${h.ff} failed fixes${h.avg!=null?`, avg ${h.avg.toFixed(1)} days to close`:''}`,`- Root-cause hypothesis: ${T.cause}`,`- Immediate: ${T.now.join('; ')}`,`- Systemic: ${T.sys.join('; ')}`,`- Owner: ${T.owner} · KPI: ${T.kpi}`,...(h.places&&h.places.length?[`- Reported locations: ${h.places.map(p=>p.a).join(' | ')}`]:[]),'')});
 L.push(`## Early warnings`);
 if(a.warn.length)a.warn.forEach(w=>L.push(`- ${w.ward} — ${THEMES[w.theme].label}: ${w.last} complaints in last 30 days vs ${w.base.toFixed(1)} usual → ${THEMES[w.theme].now[0]}`));else L.push('- None');
 L.push('','_Root causes are data-driven hypotheses to be verified by field inspection._');
 return L.join('\n');
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { THEMES, classify, genDemo, parseCSV, pdate, fromRows, placesOf, analyse, ruleReport, rng, fmt, mk, pct, DAY };
}

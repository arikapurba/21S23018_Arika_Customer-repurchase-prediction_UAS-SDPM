'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { route: 'dashboard', split: 'validation', overview: null, models: null, segmentation: null, scenarioMeta: null, recommendations: null };
const ROUTES = {
  dashboard: 'Business Overview',
  'model-performance': 'Model Performance',
  'customer-segmentation': 'Customer Segmentation',
  'business-scenario': 'Business Scenario Simulation',
  recommendation: 'Business Recommendation'
};
const fmtInt = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Number(value));
const fmtPct = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 }).format(Number(value));
const fmtMoney = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? 'Belum tersedia' : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value));
const fmtMetric = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : Number(value).toFixed(3);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const numberOrNull = v => v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v);

async function api(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  let payload;
  try { payload = await response.json(); } catch (_) { throw new Error('Respons server tidak dapat dibaca.'); }
  if (!response.ok) throw new Error(payload.error || payload.message || 'Permintaan ke server gagal.');
  return payload;
}
function showAlert(targetId, message, type = 'info') {
  const target = document.getElementById(targetId);
  if (!target) return;
  target.replaceChildren();
  if (!message) return;
  const div = document.createElement('div'); div.className = `alert ${type}`; div.textContent = message; target.append(div);
}
function empty(targetId, message) {
  const el = document.getElementById(targetId); if (!el) return;
  const div = document.createElement('div'); div.className = 'empty-state'; div.textContent = message; el.replaceChildren(div);
}
function setRoute() {
  const hash = location.hash.replace(/^#/, '') || 'dashboard';
  state.route = ROUTES[hash] ? hash : 'dashboard';
  $$('.page').forEach(page => page.classList.toggle('active', page.id === `page-${state.route}`));
  $$('.nav-link').forEach(link => link.classList.toggle('active', link.dataset.route === state.route));
  $('#crumbTitle').textContent = ROUTES[state.route];
  $('#sidebar').classList.remove('open');
  if (state.route === 'dashboard' && !state.overview) loadOverview();
  if (state.route === 'model-performance' && !state.models) loadModels();
  if (state.route === 'customer-segmentation' && !state.segmentation) loadSegmentation();
  if (state.route === 'business-scenario' && !state.scenarioMeta) loadScenarioMeta();
  if (state.route === 'recommendation' && !state.recommendations) loadRecommendations();
}

function kpi(label, value, sub, icon) {
  return `<article class="kpi-card"><span class="kpi-icon">${icon}</span><div class="kpi-label">${esc(label)}</div><div class="kpi-value">${esc(value)}</div><div class="kpi-sub">${esc(sub)}</div></article>`;
}
function renderOverview(data) {
  const cohort = data.cohort || {};
  const rep = data.repurchase || {};
  const tx = data.transaction || {};
  const total = numberOrNull(cohort.totalCustomers ?? cohort.total_customers);
  const repeat = numberOrNull(rep.repeatCustomers ?? rep.repeat_customers ?? cohort.repeatCustomers);
  const nonRepeat = numberOrNull(rep.nonRepeatCustomers ?? rep.non_repeat_customers ?? cohort.nonRepeatCustomers);
  const rate = numberOrNull(rep.repeatRate ?? rep.repeat_rate ?? cohort.repeatRate);
  const validRows = numberOrNull(tx.validRowsAfterPreprocessing ?? tx.valid_rows ?? tx.validTransactionRows);
  const monetaryTotal = numberOrNull(data.monetaryDistribution?.total);
  $('#overviewKpis').innerHTML = [
    kpi('Customers Analyzed', fmtInt(total), 'Cohort pemodelan', '◉'),
    kpi('Valid Transaction Records', fmtInt(validRows), 'Baris setelah preprocessing', '▤'),
    kpi('Total Monetary Value', fmtMoney(monetaryTotal), 'Akumulasi Monetary cohort; jika tersedia', 'Rp'),
    kpi('Repurchase Rate', fmtPct(rate), 'Proporsi RepeatPurchase = 1', '↗'),
    kpi('Repeat Customers', fmtInt(repeat), 'Label RepeatPurchase = 1', '＋'),
    kpi('Non-Repurchase Customers', fmtInt(nonRepeat), 'Label RepeatPurchase = 0', '⌁')
  ].join('');
  if (total === null || repeat === null || nonRepeat === null) showAlert('overviewAlerts', 'Sebagian KPI cohort belum tersedia. Periksa actual_run_summary.json atau customer_features_target.csv.', 'info');
  else showAlert('overviewAlerts', `Cohort pemodelan: ${fmtInt(total)} pelanggan. Data test untuk segmentasi dan simulasi merupakan subset terpisah.`, 'info');

  const chart = $('#repurchaseChart');
  if (repeat !== null && nonRepeat !== null && repeat + nonRepeat > 0) {
    const rp = repeat / (repeat + nonRepeat) * 100;
    chart.innerHTML = `<div class="donut-wrap"><div class="donut" style="background:conic-gradient(#4b98ce 0 ${rp}%,#dce8f0 ${rp}% 100%)"><div class="donut-center"><strong>${fmtPct(rp/100)}</strong><small>Repeat rate</small></div></div><div class="donut-legend"><div><div class="legend-line"><i class="legend-dot" style="background:#4b98ce"></i>Repeat purchase</div><strong>${fmtInt(repeat)}</strong><small>${fmtPct(repeat/(repeat+nonRepeat))} dari cohort</small></div><div><div class="legend-line"><i class="legend-dot" style="background:#dce8f0"></i>No repurchase</div><strong>${fmtInt(nonRepeat)}</strong><small>${fmtPct(nonRepeat/(repeat+nonRepeat))} dari cohort</small></div></div></div>`;
  } else chart.innerHTML = '<div class="empty-state">Distribusi repurchase belum tersedia pada file output.</div>';

  const monetary = data.monetaryDistribution;
  const monetaryEl = $('#monetaryChart');
  if (monetary && [monetary.min, monetary.median, monetary.max].every(v => numberOrNull(v) !== null)) {
    const vals = [{label:'Minimum',v:monetary.min},{label:'Median',v:monetary.median},{label:'Maximum',v:monetary.max}];
    const max = Math.max(...vals.map(x=>x.v),1);
    monetaryEl.innerHTML = `<div class="bar-list">${vals.map(x=>`<div class="bar-row"><span>${x.label}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.max(2,x.v/max*100)}%"></div></div><span class="bar-value">${fmtMoney(x.v)}</span></div>`).join('')}</div><div class="chart-legend">Total Monetary: <strong>${fmtMoney(monetary.total)}</strong></div>`;
  } else monetaryEl.innerHTML = '<div class="empty-state">Distribusi Monetary belum tersedia. File customer_features_target.csv diperlukan; tidak ada nilai ilustrasi yang ditampilkan.</div>';

  const charEl = $('#characteristics');
  if (data.customerCharacteristics) {
    const labels = {Recency:'Recency (hari)',Frequency:'Frequency',Monetary:'Monetary',AOV:'Average Order Value',TotalQuantity:'Total Quantity',ProductDiversity:'Product Diversity'};
    charEl.innerHTML = Object.entries(labels).map(([k,label])=>`<div class="character-item"><span>${label}</span><strong>${data.customerCharacteristics[k] === null ? 'Belum tersedia' : (k==='Monetary'||k==='AOV'?fmtMoney(data.customerCharacteristics[k]):fmtInt(data.customerCharacteristics[k]))}</strong></div>`).join('');
  } else charEl.innerHTML = '<div class="empty-state">Karakteristik pelanggan memerlukan customer_features_target.csv.</div>';

  const audit = $('#auditTable');
  if (Array.isArray(data.preprocessingAudit) && data.preprocessingAudit.length) {
    audit.innerHTML = `<table><thead><tr><th>Preprocessing Rule</th><th>Rows Before</th><th>Removed</th><th>Rows After</th></tr></thead><tbody>${data.preprocessingAudit.map(r=>`<tr><td>${esc(r.rule)}</td><td>${fmtInt(numberOrNull(r.rows_before))}</td><td>${fmtInt(numberOrNull(r.rows_removed))}</td><td><strong>${fmtInt(numberOrNull(r.rows_after))}</strong></td></tr>`).join('')}</tbody></table>`;
  } else audit.innerHTML = '<div class="empty-state">File preprocessing_audit.csv belum tersedia.</div>';
}
async function loadOverview() {
  try { state.overview = await api('/api/overview'); renderOverview(state.overview); }
  catch (e) { showAlert('overviewAlerts', e.message, 'error'); empty('overviewKpis', 'Data overview gagal dimuat.'); }
}

function renderMetrics() {
  if (!state.models || !state.models.available) { empty('metricsTable', state.models?.message || 'Metrik model belum tersedia.'); return; }
  const split = state.split;
  const rows = state.models[split] || [];
  $('#metricSplitTag').textContent = split.toUpperCase();
  if (!rows.length) { empty('metricsTable', `Metrik ${split} belum tersedia.`); empty('metricChart', `Metrik ${split} belum tersedia.`); return; }
  const best = rows.reduce((a,b)=>!a || (b.f1 ?? -1)>(a.f1 ?? -1)?b:a,null);
  $('#metricsTable').innerHTML = `<table class="metric-table"><thead><tr><th>Model</th><th>Threshold</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1-Score</th><th>ROC-AUC</th><th>PR-AUC</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.model===best?.model?'best-row':''}"><td><strong>${esc(r.model)}</strong></td><td>${fmtMetric(r.threshold)}</td><td>${fmtPct(r.accuracy)}</td><td>${fmtPct(r.precision)}</td><td>${fmtPct(r.recall)}</td><td><strong>${fmtPct(r.f1)}</strong></td><td>${fmtMetric(r.rocAuc)}</td><td>${fmtMetric(r.prAuc)}</td></tr>`).join('')}</tbody></table>`;
  const metricNames = [['Accuracy','accuracy'],['Precision','precision'],['Recall','recall'],['F1-Score','f1'],['ROC-AUC','rocAuc'],['PR-AUC','prAuc']];
  $('#metricChart').innerHTML = `<div class="metric-bars">${metricNames.map(([label,key])=>`<div class="metric-group"><div class="metric-name">${label}</div><div class="metric-series">${rows.map(r=>`<div class="series-line"><span>${esc(r.model)}</span><div class="series-track"><div class="series-fill" style="width:${Math.max(0,Math.min(100,(r[key]||0)*100))}%"></div></div><b>${fmtMetric(r[key])}</b></div>`).join('')}</div></div>`).join('')}</div>`;
}
function renderTuned(data) {
  $('#bestModel').textContent = data.selectedModel || 'Belum tersedia';
  $('#bestModelMeta').textContent = `Dipilih berdasarkan ${data.selectionMetric || 'F1 validation'} · threshold ${fmtMetric(data.selectedThreshold)}`;
  const tuned = data.tunedTestMetrics;
  if (tuned && Object.keys(tuned).length) {
    const pairs = [['Accuracy',tuned.accuracy],['Precision',tuned.precision],['Recall',tuned.recall],['F1-Score',tuned.f1],['ROC-AUC',tuned.roc_auc ?? tuned.rocAuc],['PR-AUC',tuned.pr_auc ?? tuned.prAuc]];
    $('#tunedMetrics').innerHTML = pairs.map(([k,v])=>`<div class="tuned-metric"><small>${k}</small><strong>${fmtPct(numberOrNull(v))}</strong></div>`).join('');
  } else $('#tunedMetrics').innerHTML = '<div class="empty-state">Metrik test pada threshold tuning belum tersedia.</div>';
  const cm = data.confusionMatrix;
  if (cm?.available && cm.rows?.length) {
    const rows = cm.rows; const keys = Object.keys(rows[0]);
    $('#confusionMatrix').innerHTML = `<table><thead><tr>${keys.map(k=>`<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${keys.map(k=>`<td>${esc(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  } else empty('confusionMatrix', 'confusion_matrix_final.csv belum tersedia.');
  if (data.curves && Object.keys(data.curves).length) {
    const names = Object.keys(data.curves);
    const initial = data.selectedModel && data.curves[data.selectedModel] ? data.selectedModel : names[0];
    $('#curves').innerHTML = `<div class="curve-control"><label for="curveModelSelect">Model kurva</label><select id="curveModelSelect">${names.map(n=>`<option value="${esc(n)}" ${n===initial?'selected':''}>${esc(n)}</option>`).join('')}</select></div><div id="curvePlot"></div>`;
    const draw = () => {
      const model = $('#curveModelSelect').value; const curve = data.curves[model];
      const svg = (points, title, xLabel, yLabel, baseline) => {
        const W=340,H=190,L=34,T=12,R=12,B=30, iw=W-L-R, ih=H-T-B;
        const coords = points.map(p=>`${(L+p.x*iw).toFixed(1)},${(T+(1-p.y)*ih).toFixed(1)}`).join(' ');
        const grid = [0,.5,1].map(v=>`<line x1="${L}" y1="${T+(1-v)*ih}" x2="${W-R}" y2="${T+(1-v)*ih}" stroke="#e8eef3"/><text x="${L-8}" y="${T+(1-v)*ih+3}" text-anchor="end" font-size="8" fill="#8797a6">${v.toFixed(1)}</text><text x="${L+v*iw}" y="${H-14}" text-anchor="middle" font-size="8" fill="#8797a6">${v.toFixed(1)}</text>`).join('');
        return `<div class="curve-box"><div class="curve-title">${title}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${grid}${baseline?`<line x1="${L}" y1="${T+ih}" x2="${W-R}" y2="${T}" stroke="#b7c5d0" stroke-dasharray="4 4"/>`:''}<polyline points="${coords}" fill="none" stroke="#4b98ce" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><text x="${W/2}" y="${H-2}" text-anchor="middle" font-size="8" fill="#71869a">${xLabel}</text><text x="11" y="${H/2}" transform="rotate(-90 11 ${H/2})" text-anchor="middle" font-size="8" fill="#71869a">${yLabel}</text></svg></div>`;
      };
      $('#curvePlot').innerHTML = `<div class="curve-grid">${svg(curve.roc,`ROC Curve · AUC ${fmtMetric(curve.rocAuc)}`,'False Positive Rate','True Positive Rate',true)}${svg(curve.pr,`Precision–Recall · AUC ${fmtMetric(curve.prAuc)}`,'Recall','Precision',false)}</div><div class="chart-legend">Berdasarkan ${fmtInt(curve.n)} baris prediksi test yang memiliki label dan probabilitas valid.</div>`;
    };
    $('#curveModelSelect').addEventListener('change',draw); draw();
  } else empty('curves', 'ROC dan Precision-Recall curve belum tersedia atau kolom label/probabilitas tidak lengkap.');
  if (data.notes?.length) showAlert('modelAlerts', data.notes.join(' '), 'info');
}
async function loadModels() {
  try { state.models = await api('/api/models'); if (!state.models.available) { showAlert('modelAlerts', state.models.message, 'info'); return; } renderTuned(state.models); renderMetrics(); }
  catch (e) { showAlert('modelAlerts', e.message, 'error'); }
}

const segmentClass = name => name === 'High Retention Risk' ? 'risk' : name === 'Medium Risk' ? 'medium' : 'loyal';
const segmentBadge = name => name === 'High Retention Risk' ? 'badge-risk' : name === 'Medium Risk' ? 'badge-medium' : 'badge-loyal';
function renderSegmentation(data) {
  if (!data.available) { showAlert('segmentAlerts', data.message, 'info'); empty('segmentCards', 'Data segmentasi belum tersedia.'); return; }
  $('#segmentCards').innerHTML = data.summary.map(s=>`<article class="segment-card ${segmentClass(s.segment)}"><div class="segment-title">${esc(s.segment)}</div><div class="segment-count">${fmtInt(s.customers)}</div><div class="segment-share">${fmtPct(s.percentage)} dari test sample</div><div class="segment-prob">Avg. repurchase probability <strong>${fmtPct(s.averageProbability)}</strong></div></article>`).join('');
  const total = data.sampleSize || 0;
  const colors = ['#d78383','#d8ad5d','#63aa96'];
  let offset = 0; const stops = data.summary.map((s,i)=>{const start=offset;offset += total ? s.customers/total*100 : 0;return `${colors[i]} ${start}% ${offset}%`;}).join(',');
  $('#segmentChart').innerHTML = `<div class="donut-wrap"><div class="donut" style="background:conic-gradient(${stops})"><div class="donut-center"><strong>${fmtInt(total)}</strong><small>Test customers</small></div></div><div class="donut-legend">${data.summary.map((s,i)=>`<div><div class="legend-line"><i class="legend-dot" style="background:${colors[i]}"></i>${esc(s.segment)}</div><strong>${fmtInt(s.customers)}</strong><small>${fmtPct(s.percentage)}</small></div>`).join('')}</div></div>`;
  const fields = [['Recency','Recency'],['Frequency','Frequency'],['Monetary','Monetary'],['AOV','AOV'],['TotalQuantity','Total Quantity'],['ProductDiversity','Product Diversity']];
  $('#segmentCharacteristics').innerHTML = `<table><thead><tr><th>Feature</th>${data.summary.map(s=>`<th>${esc(s.segment)}</th>`).join('')}</tr></thead><tbody>${fields.map(([k,label])=>`<tr><td>${label}</td>${data.summary.map(s=>`<td>${s.characteristics?.[k]===null||s.characteristics?.[k]===undefined?'Belum tersedia':(k==='Monetary'||k==='AOV'?fmtMoney(s.characteristics[k]):fmtInt(s.characteristics[k]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  $('#customerCountTag').textContent = `${fmtInt(data.sampleSize)} CUSTOMERS`;
  $('#customerTable').innerHTML = `<table><thead><tr><th>Anonymous ID</th><th>Segment</th><th>Repurchase Probability</th><th>Recency</th><th>Frequency</th><th>Monetary</th><th>AOV</th></tr></thead><tbody>${data.customers.map(c=>`<tr><td><strong>${esc(c.anonymousId)}</strong></td><td><span class="badge ${segmentBadge(c.segment)}">${esc(c.segment)}</span></td><td>${fmtPct(c.probability)}</td><td>${fmtInt(c.recency)}</td><td>${fmtInt(c.frequency)}</td><td>${c.monetary===null?'—':fmtMoney(c.monetary)}</td><td>${c.aov===null?'—':fmtMoney(c.aov)}</td></tr>`).join('')}</tbody></table>`;
  showAlert('segmentAlerts', data.note, 'info');
}
async function loadSegmentation() {
  try { state.segmentation = await api('/api/segmentation'); renderSegmentation(state.segmentation); }
  catch (e) { showAlert('segmentAlerts', e.message, 'error'); }
}

async function loadScenarioMeta() {
  try {
    state.scenarioMeta = await api('/api/scenario');
    if (!state.scenarioMeta.available) { showAlert('scenarioAlerts', state.scenarioMeta.message, 'info'); return; }
    const select = $('#segmentInput');
    [...select.options].forEach(o=>{const item=state.scenarioMeta.segments.find(s=>s.segment===o.value); if(item) o.textContent=`${o.value} · ${fmtInt(item.eligibleCustomers)} pelanggan`;});
  } catch (e) { showAlert('scenarioAlerts', e.message, 'error'); }
}
function renderScenario(data) {
  const el = $('#scenarioResults');
  if (!data.available) { empty('scenarioResults', data.message); return; }
  el.innerHTML = `<div class="result-hero"><small>ESTIMATED POTENTIAL REPURCHASE</small><strong>${fmtInt(data.expectedRepurchaseRounded)} pelanggan</strong><span>Expected value: ${Number(data.expectedRepurchaseCustomers).toFixed(2)} pelanggan</span></div><div class="result-grid"><div class="result-item"><small>Reachable Customers</small><strong>${fmtInt(data.reachableCustomers)}</strong></div><div class="result-item"><small>Selected Customers</small><strong>${fmtInt(data.selectedCustomers)}</strong></div><div class="result-item"><small>Average Repurchase Probability</small><strong>${fmtPct(data.averageRepurchaseProbability)}</strong></div><div class="result-item"><small>Eligible Customers in Segment</small><strong>${fmtInt(data.eligibleCustomers)}</strong></div><div class="result-item"><small>Estimated Campaign Budget</small><strong>${fmtMoney(data.estimatedBudget)}</strong></div><div class="result-item"><small>Remaining Budget</small><strong>${fmtMoney(data.remainingBudget)}</strong></div></div><div class="result-note">${esc(data.note)}</div>`;
}
$('#scenarioForm').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('#simulateButton');
  const budget = Number($('#budgetInput').value); const costPerCustomer = Number($('#costInput').value); const segment = $('#segmentInput').value;
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isFinite(costPerCustomer) || costPerCustomer <= 0) { showAlert('scenarioAlerts','Anggaran dan biaya per pelanggan harus berupa angka lebih dari Rp0.','error'); return; }
  button.disabled = true; button.textContent = 'Menghitung...'; showAlert('scenarioAlerts','', 'info');
  try { const result = await api('/api/scenario', { method:'POST', body:JSON.stringify({budget,costPerCustomer,segment}) }); renderScenario(result); showAlert('scenarioAlerts','Simulasi berhasil dihitung dari probabilitas pelanggan pada file output aktual.','info'); }
  catch (e) { showAlert('scenarioAlerts',e.message,'error'); empty('scenarioResults','Simulasi tidak dapat dihitung. Periksa input dan ketersediaan file output.'); }
  finally { button.disabled = false; button.innerHTML = 'Hitung Simulasi <span>→</span>'; }
});

async function loadRecommendations() {
  try {
    state.recommendations = await api('/api/recommendations');
    const data = state.recommendations;
    if (!data.available) { showAlert('recommendationAlerts', data.message, 'info'); empty('recommendationCards','Data segmentasi belum tersedia.'); return; }
    $('#recommendationCards').innerHTML = data.recommendations.map(r=>`<article class="recommendation-card"><span class="badge ${segmentBadge(r.segment)}">${esc(r.segment)}</span><h3>${esc(r.segment)}</h3><div class="rec-count">${fmtInt(r.customers)} pelanggan · Avg. P(repurchase) ${fmtPct(r.averageProbability)}</div><h4>Customer Condition</h4><p>${esc(r.condition)}</p><h4>Business Issue / Opportunity</h4><p>${esc(r.issue)}</p><h4>Recommended Actions</h4><ul>${r.actions.map(a=>`<li>${esc(a)}</li>`).join('')}</ul><div class="goal-box"><strong>Objective</strong><br>${esc(r.goal)}</div></article>`).join('');
    $('#measurementPlan').innerHTML = data.measurement.map((m,i)=>`<div class="measurement-item"><strong>${['01 · Experimental design','02 · Performance measurement','03 · Responsible deployment'][i]}</strong>${esc(m)}</div>`).join('');
    showAlert('recommendationAlerts', data.note, 'info');
  } catch (e) { showAlert('recommendationAlerts',e.message,'error'); }
}

$('#menuToggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
window.addEventListener('hashchange',setRoute);
$('#splitTabs').addEventListener('click',event=>{const btn=event.target.closest('[data-split]');if(!btn)return;state.split=btn.dataset.split;$$('.tab').forEach(x=>x.classList.toggle('active',x===btn));renderMetrics();});
setRoute();

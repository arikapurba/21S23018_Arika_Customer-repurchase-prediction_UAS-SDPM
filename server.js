'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const os = require('os');

const app = express();
const PORT = 3000;
const ROOT = __dirname;
const OUT = path.join(ROOT, 'outputs');
const PUBLIC = path.join(ROOT, 'public');
const CONFIG_PATH = path.join(ROOT, 'data.json');

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use(express.static(PUBLIC, { extensions: ['html'] }));

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); }
  catch (_) { return { project: { selectedModel: 'Random Forest', selectedThreshold: 0.37, segmentThresholds: { highRetentionRiskMax: 0.35, mediumRiskMax: 0.65 } }, simulation: { maxBudget: 1e12, maxCostPerCustomer: 1e9 } }; }
}
const config = readConfig();

function parseCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field.replace(/\r$/, '')); if (row.some(v => v !== '')) rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field.length || row.length) { row.push(field.replace(/\r$/, '')); if (row.some(v => v !== '')) rows.push(row); }
  if (!rows.length) return [];
  const headers = rows.shift().map(h => h.trim().replace(/^\uFEFF/, ''));
  return rows.map(values => Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ''])));
}

function readCSV(filename) {
  const file = path.join(OUT, filename);
  if (!fs.existsSync(file)) return { available: false, file: filename, message: `File ${filename} belum tersedia di folder outputs/.` };
  try { return { available: true, file: filename, rows: parseCSV(fs.readFileSync(file, 'utf8')) }; }
  catch (_) { return { available: false, file: filename, message: `File ${filename} tidak dapat dibaca.` }; }
}
function readJSON(filename) {
  const file = path.join(OUT, filename);
  if (!fs.existsSync(file)) return { available: false, file: filename, message: `File ${filename} belum tersedia di folder outputs/.` };
  try { return { available: true, file: filename, data: JSON.parse(fs.readFileSync(file, 'utf8')) }; }
  catch (_) { return { available: false, file: filename, message: `File ${filename} tidak dapat dibaca.` }; }
}
function num(v) { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; }
function mean(values) { const a = values.map(num).filter(v => v !== null); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null; }
function safeError(res, status, message) { return res.status(status).json({ error: message }); }

function buildCurves(rows) {
  if (!rows || !rows.length) return null;
  const probabilityColumns = { 'Random Forest': 'prob_random_forest', 'MLP': 'prob_mlp', 'CNN 1D': 'prob_cnn', 'LSTM': 'prob_lstm' };
  const output = {};
  for (const [model, column] of Object.entries(probabilityColumns)) {
    const valid = rows.map(r => ({ y: num(r.RepeatPurchase), p: num(r[column]) })).filter(x => (x.y === 0 || x.y === 1) && x.p !== null && x.p >= 0 && x.p <= 1);
    if (valid.length < 2 || new Set(valid.map(x => x.y)).size !== 2) continue;
    const thresholds = [...new Set([1, ...valid.map(x => x.p), 0])].sort((a,b)=>b-a);
    const positives = valid.filter(x=>x.y===1).length, negatives = valid.length - positives;
    const roc = [], pr = [];
    for (const t of thresholds) {
      let tp=0, fp=0;
      for (const x of valid) if (x.p >= t) { if (x.y===1) tp++; else fp++; }
      const recall = tp / positives, fpr = fp / negatives;
      const precision = tp + fp ? tp / (tp + fp) : 1;
      roc.push({x:fpr,y:recall}); pr.push({x:recall,y:precision});
    }
    roc.sort((a,b)=>a.x-b.x);
    let rocAuc=0; for(let i=1;i<roc.length;i++) rocAuc += (roc[i].x-roc[i-1].x)*(roc[i].y+roc[i-1].y)/2;
    pr.sort((a,b)=>a.x-b.x);
    let prAuc=0; for(let i=1;i<pr.length;i++) prAuc += (pr[i].x-pr[i-1].x)*(pr[i].y+pr[i-1].y)/2;
    output[model] = { roc, pr, rocAuc, prAuc, n: valid.length };
  }
  return Object.keys(output).length ? output : null;
}

function getSegmentData() {
  const source = readCSV('business_decision_segments_actual.csv');
  if (!source.available) return source;
  const rows = source.rows;
  const pCol = ['selected_model_probability', 'ProbabilityRepeat', 'probability', 'prob_random_forest'].find(k => rows.some(r => r[k] !== undefined));
  const riskCol = ['RetentionRisk', 'segment', 'Segment'].find(k => rows.some(r => r[k] !== undefined));
  if (!pCol || !riskCol) return { available: false, file: source.file, message: 'Kolom probabilitas model atau segmentasi tidak ditemukan pada business_decision_segments_actual.csv.' };
  const normalized = rows.map((r, i) => {
    const p = num(r[pCol]);
    const raw = String(r[riskCol] || '').trim().toLowerCase();
    let segment;
    if (raw.includes('high') && !raw.includes('repeat')) segment = 'High Retention Risk';
    else if (raw.includes('medium')) segment = 'Medium Risk';
    else if (raw.includes('low')) segment = 'High Repeat Likelihood';
    else if (p !== null && p <= 0.35) segment = 'High Retention Risk';
    else if (p !== null && p <= 0.65) segment = 'Medium Risk';
    else if (p !== null) segment = 'High Repeat Likelihood';
    else segment = 'Unclassified';
    return { source: r, rowIndex: i, probability: p, segment };
  }).filter(r => r.probability !== null && r.probability >= 0 && r.probability <= 1);
  return { available: true, file: source.file, rows: normalized, probabilityColumn: pCol };
}

app.get('/api/overview', (req, res) => {
  const summary = readJSON('actual_run_summary.json');
  const features = readCSV('customer_features_target.csv');
  const audit = readCSV('preprocessing_audit.csv');
  const segments = getSegmentData();
  const result = { source: 'outputs/', project: config.project, cohort: null, transaction: null, repurchase: null, monetaryDistribution: null, customerCharacteristics: null, preprocessingAudit: audit.available ? audit.rows : null, availability: [] };
  if (summary.available) {
    const d = summary.data;
    result.cohort = d.cohort || d.customer_cohort || null;
    result.transaction = d.transactions || d.transaction_summary || null;
    result.repurchase = d.repurchase || d.target_distribution || null;
  }
  if (features.available) {
    const rows = features.rows;
    const label = rows.map(r => num(r.RepeatPurchase)).filter(v => v !== null);
    const monetary = rows.map(r => num(r.Monetary)).filter(v => v !== null);
    result.cohort = result.cohort || { totalCustomers: rows.length };
    result.repurchase = result.repurchase || (label.length ? { repeatCustomers: label.filter(v => v === 1).length, nonRepeatCustomers: label.filter(v => v === 0).length, repeatRate: label.filter(v => v === 1).length / label.length } : null);
    result.monetaryDistribution = monetary.length ? { min: Math.min(...monetary), median: monetary.slice().sort((a,b)=>a-b)[Math.floor(monetary.length/2)], max: Math.max(...monetary), total: monetary.reduce((a,b)=>a+b,0) } : null;
    const fields = ['Recency','Frequency','Monetary','AOV','TotalQuantity','ProductDiversity'];
    result.customerCharacteristics = Object.fromEntries(fields.map(f => [f, mean(rows.map(r => r[f]))]));
  }
  if (segments.available) {
    result.testSample = { customers: segments.rows.length, note: 'Sampel test untuk segmentasi; bukan keseluruhan cohort.' };
    result.segmentStatus = ['High Retention Risk','Medium Risk','High Repeat Likelihood'].map(name => {
      const a = segments.rows.filter(r => r.segment === name);
      return { segment: name, customers: a.length, repeatRateActual: mean(a.map(r => r.source.RepeatPurchase)) };
    });
  }
  for (const x of [summary, features, audit, segments]) if (!x.available) result.availability.push(x.message);
  res.json(result);
});

app.get('/api/models', (req, res) => {
  const metrics = readCSV('model_metrics_actual.csv');
  const summary = readJSON('actual_run_summary.json');
  const experiments = readCSV('experiment_results_actual.csv');
  if (!metrics.available) return res.json({ available: false, message: metrics.message, validation: [], test: [], selectedModel: null });
  const rows = metrics.rows.map(r => ({ model: r.model, split: String(r.split || '').toLowerCase(), threshold: num(r.threshold), accuracy: num(r.accuracy), precision: num(r.precision), recall: num(r.recall), f1: num(r.f1), rocAuc: num(r.roc_auc ?? r.rocAuc), prAuc: num(r.pr_auc ?? r.prAuc) }));
  const d = summary.available ? summary.data : {};
  const selection = d.model_selection || {};
  const predictions = readCSV('test_predictions_actual.csv');
  res.json({ available: true, validation: rows.filter(r => r.split === 'validation'), test: rows.filter(r => r.split === 'test'), selectedModel: selection.selected_model || config.project.selectedModel || null, selectionMetric: 'F1-Score validation', selectedThreshold: num(selection.threshold) ?? num(config.project.selectedThreshold), tunedTestMetrics: selection.test_metrics || null, confusionMatrix: readCSV('confusion_matrix_final.csv'), predictions, curves: predictions.available ? buildCurves(predictions.rows) : null, experiments: experiments.available ? experiments.rows : null, notes: [!summary.available ? summary.message : null, !readCSV('confusion_matrix_final.csv').available ? 'Confusion matrix belum tersedia.' : null, !predictions.available ? 'ROC dan Precision-Recall curve memerlukan test_predictions_actual.csv.' : null].filter(Boolean) });
});

app.get('/api/segmentation', (req, res) => {
  const data = getSegmentData();
  if (!data.available) return res.json(data);
  const names = ['High Retention Risk','Medium Risk','High Repeat Likelihood'];
  const total = data.rows.length;
  const characteristics = ['Recency','Frequency','Monetary','AOV','TotalQuantity','ProductDiversity'];
  const summary = names.map(name => {
    const group = data.rows.filter(r => r.segment === name);
    const averages = Object.fromEntries(characteristics.map(k => [k, mean(group.map(x => x.source[k]))]));
    return { segment: name, customers: group.length, percentage: total ? group.length / total : 0, averageProbability: mean(group.map(x => x.probability)), actualRepeatRate: mean(group.map(x => x.source.RepeatPurchase)), characteristics: averages };
  });
  const customers = data.rows.map((x, i) => ({ anonymousId: `Customer ${String(i + 1).padStart(3, '0')}`, segment: x.segment, probability: x.probability, recency: num(x.source.Recency), frequency: num(x.source.Frequency), monetary: num(x.source.Monetary), aov: num(x.source.AOV), totalQuantity: num(x.source.TotalQuantity), productDiversity: num(x.source.ProductDiversity) }));
  res.json({ available: true, source: data.file, sampleSize: total, probabilityColumn: data.probabilityColumn, thresholds: config.project.segmentThresholds, summary, customers, note: 'Segmentasi menggunakan pelanggan pada test set. ID pelanggan diganti dengan label anonim pada respons API.' });
});

function calculateScenario({ budget, costPerCustomer, segment }) {
  const data = getSegmentData();
  if (!data.available) return { available: false, message: data.message };
  const eligible = data.rows.filter(r => r.segment === segment).sort((a, b) => segment === 'High Retention Risk' ? a.probability - b.probability : b.probability - a.probability);
  const capacity = Math.floor(budget / costPerCustomer);
  const selected = eligible.slice(0, Math.min(capacity, eligible.length));
  const spend = selected.length * costPerCustomer;
  const avg = mean(selected.map(x => x.probability));
  const expected = selected.reduce((sum, x) => sum + x.probability, 0);
  return { available: true, segment, eligibleCustomers: eligible.length, reachableCustomers: selected.length, selectedCustomers: selected.length, budget, costPerCustomer, estimatedBudget: spend, remainingBudget: budget - spend, averageRepurchaseProbability: avg, expectedRepurchaseCustomers: expected, expectedRepurchaseRounded: Math.round(expected), note: 'Skenario hipotetis berbasis probabilitas prediksi aktual. Bukan hasil kampanye aktual; tidak menghitung ROI atau pendapatan.' };
}
app.get('/api/scenario', (req, res) => {
  const data = getSegmentData();
  if (!data.available) return res.json(data);
  res.json({ available: true, defaults: { segment: 'High Retention Risk' }, segments: ['High Retention Risk','Medium Risk','High Repeat Likelihood'].map(segment => ({ segment, eligibleCustomers: data.rows.filter(x => x.segment === segment).length })), limits: config.simulation, note: 'Nilai input awal hanya contoh parameter simulasi, bukan data kampanye aktual.' });
});
app.post('/api/scenario', (req, res) => {
  const body = req.body || {};
  const budget = num(body.budget);
  const costPerCustomer = num(body.costPerCustomer);
  const segment = String(body.segment || '');
  const allowed = ['High Retention Risk','Medium Risk','High Repeat Likelihood'];
  if (budget === null || !Number.isFinite(budget) || budget <= 0 || budget > config.simulation.maxBudget) return safeError(res, 400, 'Anggaran harus berupa angka lebih dari Rp0 dan tidak melebihi batas simulasi.');
  if (costPerCustomer === null || !Number.isFinite(costPerCustomer) || costPerCustomer <= 0 || costPerCustomer > config.simulation.maxCostPerCustomer) return safeError(res, 400, 'Biaya kampanye per pelanggan harus berupa angka lebih dari Rp0 dan dalam batas simulasi.');
  if (!allowed.includes(segment)) return safeError(res, 400, 'Pilih segmen pelanggan yang tersedia.');
  const result = calculateScenario({ budget, costPerCustomer, segment });
  if (!result.available) return safeError(res, 503, result.message);
  res.json(result);
});

app.get('/api/recommendations', (req, res) => {
  const data = getSegmentData();
  if (!data.available) return res.json({ available: false, message: data.message, recommendations: [] });
  const descriptions = {
    'High Retention Risk': { condition: 'Probabilitas repurchase rendah (≤ 0,35).', issue: 'Kelompok ini memiliki kemungkinan pembelian ulang yang relatif lebih rendah pada prediksi model.', actions: ['Lakukan re-engagement melalui kanal yang disetujui pelanggan.','Uji voucher win-back dengan batas biaya dan masa berlaku.','Tinjau recency dan riwayat kategori sebelum menentukan pesan.'], goal: 'Menguji peningkatan incremental repurchase dibanding kelompok kontrol.' },
    'Medium Risk': { condition: 'Probabilitas repurchase menengah (0,35–0,65).', issue: 'Peluang pembelian ulang belum kuat dan masih memerlukan dorongan yang relevan.', actions: ['Kirim reminder pembelian berdasarkan pola transaksi.','Uji rekomendasi produk terkait dan penawaran personal.','Bandingkan respons antarvariasi pesan melalui A/B test.'], goal: 'Mendorong pembelian ulang dengan penawaran yang relevan dan terukur.' },
    'High Repeat Likelihood': { condition: 'Probabilitas repurchase tinggi (> 0,65).', issue: 'Kelompok ini menunjukkan kecenderungan pembelian ulang yang relatif tinggi.', actions: ['Tawarkan program loyalitas dan benefit eksklusif.','Uji cross-selling produk komplementer.','Prioritaskan pengalaman pelanggan dan ketersediaan produk.'], goal: 'Mempertahankan hubungan pelanggan dan menguji peluang nilai tambah.' }
  };
  const recommendations = Object.entries(descriptions).map(([segment, detail]) => ({ segment, customers: data.rows.filter(x => x.segment === segment).length, averageProbability: mean(data.rows.filter(x => x.segment === segment).map(x => x.probability)), ...detail }));
  res.json({ available: true, recommendations, measurement: ['Gunakan control group untuk mengukur incremental repurchase rate.','Catat biaya kampanye, margin kontribusi, dan unsubscribe/complaint rate.','Jalankan pilot terkontrol sebelum memperluas strategi.'], note: 'Rekomendasi merupakan hipotesis tindakan berdasarkan prediksi dan deskripsi data; efektivitasnya belum diuji.' });
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.get(/.*/, (req, res) => res.sendFile(path.join(PUBLIC, 'index.html')));
app.use((err, req, res, next) => { if (res.headersSent) return next(err); res.status(500).json({ error: 'Terjadi kesalahan pada server. Periksa konfigurasi dan ketersediaan file output.' }); });

function networkAddresses() {
  const found = [];
  for (const list of Object.values(os.networkInterfaces())) for (const item of list || []) if (item.family === 'IPv4' && !item.internal) found.push(item.address);
  return found;
}
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Customer Repurchase Intelligence Dashboard berjalan.`);
  console.log(`Local: http://localhost:${PORT}`);
  const ips = networkAddresses();
  if (ips.length) ips.forEach(ip => console.log(`Network: http://${ip}:${PORT}`));
  else console.log('Network IP tidak terdeteksi.');
});

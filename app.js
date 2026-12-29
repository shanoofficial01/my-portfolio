const SOURCE_RECORDS = [
  {
    id: 'REC-101',
    source: 'ERP_SAP',
    trust: 98,
    name: 'Arun Kumar',
    email: 'arun.kumar@acme-india.com',
    phone: '+91 98400 11223',
    city: 'Chennai',
    state: 'TN',
    postal: '600001',
    updated: '2026-11-18',
  },
  {
    id: 'REC-204',
    source: 'CRM_SFDC',
    trust: 90,
    name: '  arun   kumar ',
    email: 'ARUN.KUMAR@acme-india.com',
    phone: '9840011223',
    city: 'chennai ',
    state: 'Tamil Nadu',
    postal: '600001',
    updated: '2026-12-10',
  },
  {
    id: 'REC-319',
    source: 'WEB_PORTAL',
    trust: 72,
    name: 'A. Kumar',
    email: 'arun.kumar@acme-india.com',
    phone: '+91-98400-11223',
    city: null,
    state: 'TN',
    postal: '600001',
    updated: '2026-12-15',
  },
  {
    id: 'REC-408',
    source: 'LEGACY_BILLING',
    trust: 58,
    name: 'Arun Kumaar',
    email: 'akumar@legacy-invalid',
    phone: '98400-1122',
    city: 'Chn',
    state: null,
    postal: '600001',
    updated: '2025-04-02',
  },
];

const CITY_MAP = {
  chn: 'Chennai',
  chennai: 'Chennai',
};

const STATE_MAP = {
  tn: 'TN',
  'tamil nadu': 'TN',
};

const POSTAL_LOOKUP = {
  '600001': { city: 'Chennai', state: 'TN' },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function levenshtein(a, b) {
  const s = a || '';
  const t = b || '';
  const m = s.length;
  const n = t.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function stringSimilarity(a, b) {
  if (!a || !b) return 0;
  const cleanA = String(a).toLowerCase().trim();
  const cleanB = String(b).toLowerCase().trim();
  if (cleanA === cleanB) return 1;
  const dist = levenshtein(cleanA, cleanB);
  const maxLen = Math.max(cleanA.length, cleanB.length);
  return maxLen === 0 ? 1 : Math.max(0, 1 - dist / maxLen);
}

function tokenJaccard(a, b) {
  if (!a || !b) return 0;
  const tokA = new Set(String(a).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
  const tokB = new Set(String(b).toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean));
  if (!tokA.size || !tokB.size) return 0;
  let inter = 0;
  tokA.forEach((tok) => {
    if (tokB.has(tok)) inter += 1;
  });
  return inter / (tokA.size + tokB.size - inter);
}

function toTitleCase(str) {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((part) => (part.length <= 2 && part.endsWith('.') ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()))
    .join(' ');
}

function standardizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  const local = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
  if (local.length === 10) {
    return { formatted: `+91 ${local.slice(0, 5)} ${local.slice(5)}`, valid: true, digits: local };
  }
  return { formatted: raw || '', valid: false, digits: local };
}

function applyCdqRules(record, opts) {
  const out = {
    ...record,
    nameRaw: record.name,
    emailValid: true,
    phoneValid: true,
    cityEnriched: false,
    stateEnriched: false,
  };

  if (opts.std) {
    out.name = toTitleCase(record.name);
    out.email = (record.email || '').trim().toLowerCase();
    const phoneInfo = standardizePhone(record.phone);
    out.phone = phoneInfo.formatted;
    out.phoneDigits = phoneInfo.digits;
    if (record.city) {
      const key = record.city.trim().toLowerCase();
      out.city = CITY_MAP[key] || toTitleCase(record.city);
    }
    if (record.state) {
      const key = record.state.trim().toLowerCase();
      out.state = STATE_MAP[key] || record.state.trim().toUpperCase();
    }
  } else {
    out.phoneDigits = String(record.phone || '').replace(/\D/g, '');
  }

  if (opts.val) {
    out.emailValid = EMAIL_RE.test(out.email || '');
    const digits = String(out.phone || '').replace(/\D/g, '');
    const local = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
    out.phoneValid = local.length === 10;
  }

  if (opts.nullFix && POSTAL_LOOKUP[record.postal]) {
    if (!out.city) {
      out.city = POSTAL_LOOKUP[record.postal].city;
      out.cityEnriched = true;
    }
    if (!out.state) {
      out.state = POSTAL_LOOKUP[record.postal].state;
      out.stateEnriched = true;
    }
  }

  return out;
}

function computePairScore(a, b) {
  const nameSim = Math.max(stringSimilarity(a.name, b.name), tokenJaccard(a.name, b.name) * 0.92);
  const emailSim = stringSimilarity(a.email, b.email);
  const phoneSim = stringSimilarity(a.phoneDigits, b.phoneDigits);
  const citySim = a.city && b.city ? stringSimilarity(a.city, b.city) : 0;
  const weighted = nameSim * 0.34 + emailSim * 0.30 + phoneSim * 0.24 + citySim * 0.12;
  return Math.round(weighted * 100);
}

function clusterRecords(records, threshold) {
  const n = records.length;
  const parent = Array.from({ length: n }, (_, i) => i);

  function find(x) {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  function union(x, y) {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent[ry] = rx;
  }

  const maxMatchToPrimary = new Array(n).fill(100);
  for (let i = 0; i < n; i += 1) {
    if (i > 0) {
      maxMatchToPrimary[i] = computePairScore(records[0], records[i]);
    }
    for (let j = i + 1; j < n; j += 1) {
      const score = computePairScore(records[i], records[j]);
      if (score >= threshold) {
        union(i, j);
      }
    }
  }

  const groups = new Map();
  for (let i = 0; i < n; i += 1) {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push({ rec: records[i], idx: i });
  }

  return {
    clusters: Array.from(groups.values()),
    matchScores: maxMatchToPrimary,
  };
}

function surviveField(clusterItems, field, policy, validityKey) {
  const sorted = [...clusterItems].sort((x, y) => {
    const aValid = validityKey ? (x.rec[validityKey] ? 1 : 0) : 1;
    const bValid = validityKey ? (y.rec[validityKey] ? 1 : 0) : 1;
    if (bValid !== aValid) return bValid - aValid;

    const aHas = x.rec[field] ? 1 : 0;
    const bHas = y.rec[field] ? 1 : 0;
    if (bHas !== aHas) return bHas - aHas;

    if (policy === 'recency') {
      return y.rec.updated.localeCompare(x.rec.updated);
    }
    return y.rec.trust - x.rec.trust;
  });

  const winner = sorted[0].rec;
  const value = winner[field];
  return {
    value: value || 'NULL',
    lineage: value ? winner.source : 'UNRESOLVED',
  };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMdmWorkbench() {
  const std = document.getElementById('rule-std').checked;
  const val = document.getElementById('rule-val').checked;
  const nullFix = document.getElementById('rule-null').checked;
  const threshold = Number(document.getElementById('match-threshold').value);
  const policyEl = document.querySelector('input[name="survivorship"]:checked');
  const policy = policyEl ? policyEl.value : 'trust';

  document.getElementById('match-threshold-out').textContent = `${threshold}%`;

  const processed = SOURCE_RECORDS.map((r) => applyCdqRules(r, { std, val, nullFix }));
  const { clusters, matchScores } = clusterRecords(processed, threshold);

  // Build cluster index lookup per record
  const clusterIndexByRecord = new Map();
  clusters.forEach((group, cIdx) => {
    group.forEach(({ idx }) => clusterIndexByRecord.set(idx, cIdx));
  });

  // Scorecard calculations
  const fieldsToCheck = ['name', 'email', 'phone', 'city', 'state'];
  let populated = 0;
  processed.forEach((r) => {
    fieldsToCheck.forEach((f) => {
      if (r[f] && String(r[f]).trim().length > 0) populated += 1;
    });
  });
  const completeness = Math.round((populated / (processed.length * fieldsToCheck.length)) * 100);

  let validChecks = 0;
  const totalChecks = processed.length * 2;
  processed.forEach((r) => {
    const emailOk = EMAIL_RE.test(r.email || '');
    const digits = String(r.phone || '').replace(/\D/g, '');
    const local = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
    const phoneOk = local.length === 10 && (!std || r.phone.startsWith('+91 '));
    if (emailOk) validChecks += 1;
    if (phoneOk) validChecks += 1;
  });
  const validity = Math.round((validChecks / totalChecks) * 100);

  // Higher uniqueness reflects stronger consolidation into unique master entities
  const uniqueness = Math.round((1 - (clusters.length - 1) / processed.length) * 100);
  const overall = Math.round(completeness * 0.35 + validity * 0.35 + uniqueness * 0.3);

  const setMetric = (id, barId, pct) => {
    document.getElementById(id).textContent = `${pct}%`;
    document.getElementById(barId).style.width = `${pct}%`;
  };
  setMetric('score-completeness', 'bar-completeness', completeness);
  setMetric('score-validity', 'bar-validity', validity);
  setMetric('score-uniqueness', 'bar-uniqueness', uniqueness);
  setMetric('score-overall', 'bar-overall', overall);

  // Render source table
  const tbody = document.getElementById('source-records-body');
  tbody.innerHTML = processed
    .map((r, idx) => {
      const cIdx = clusterIndexByRecord.get(idx);
      const emailClass = val && !r.emailValid ? 'flag-invalid' : '';
      const phoneClass = val && !r.phoneValid ? 'flag-invalid' : 'cell-secondary';
      const cityHtml = r.city
        ? `<span class="${r.cityEnriched ? 'flag-enriched' : ''}">${escapeHtml(r.city)}</span>`
        : '<span class="flag-missing">NULL</span>';
      const stateHtml = r.state
        ? `<span class="${r.stateEnriched ? 'flag-enriched' : ''}">${escapeHtml(r.state)}</span>`
        : '<span class="flag-missing">NULL</span>';
      const scoreText = idx === 0 ? 'ANCHOR' : `${matchScores[idx]}%`;
      return `
        <tr>
          <td>
            <span class="src-badge">${escapeHtml(r.source)}</span>
            <span class="trust-meta">Trust ${r.trust}</span>
          </td>
          <td>${escapeHtml(r.name)}</td>
          <td>
            <span class="${emailClass}">${escapeHtml(r.email)}</span>
            <span class="${phoneClass}${val && !r.phoneValid ? ' cell-secondary' : ''}">${escapeHtml(r.phone)}</span>
          </td>
          <td>${cityHtml}<span class="cell-secondary">${stateHtml} &middot; ${escapeHtml(r.postal)}</span></td>
          <td class="mono-cell">${escapeHtml(r.updated)}</td>
          <td>
            <span class="cluster-chip cluster-${cIdx % 4}">G${cIdx + 1} &middot; ${scoreText}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  // Render Golden Records
  const goldenWrap = document.getElementById('golden-records-container');
  document.getElementById('golden-count-label').textContent =
    `${clusters.length} master ${clusters.length === 1 ? 'entity' : 'entities'}`;

  goldenWrap.innerHTML = clusters
    .map((group, cIdx) => {
      const nameSurv = surviveField(group, 'name', policy);
      const emailSurv = surviveField(group, 'email', policy, val ? 'emailValid' : null);
      const phoneSurv = surviveField(group, 'phone', policy, val ? 'phoneValid' : null);
      const citySurv = surviveField(group, 'city', policy);
      const stateSurv = surviveField(group, 'state', policy);
      const contributing = group.map((g) => g.rec.source).join(', ');
      return `
        <article class="golden-card">
          <div class="golden-card-head">
            <span class="golden-id">MASTER_ID: GOLD-00${cIdx + 1}</span>
            <span class="golden-sources">${escapeHtml(contributing)}</span>
          </div>
          <dl class="golden-fields">
            <div class="golden-field-row">
              <dt>Name</dt>
              <dd>${escapeHtml(nameSurv.value)}</dd>
              <span class="lineage-tag">${escapeHtml(nameSurv.lineage)}</span>
            </div>
            <div class="golden-field-row">
              <dt>Email</dt>
              <dd>${escapeHtml(emailSurv.value)}</dd>
              <span class="lineage-tag">${escapeHtml(emailSurv.lineage)}</span>
            </div>
            <div class="golden-field-row">
              <dt>Phone</dt>
              <dd>${escapeHtml(phoneSurv.value)}</dd>
              <span class="lineage-tag">${escapeHtml(phoneSurv.lineage)}</span>
            </div>
            <div class="golden-field-row">
              <dt>Location</dt>
              <dd>${escapeHtml(citySurv.value)}, ${escapeHtml(stateSurv.value)}</dd>
              <span class="lineage-tag">${escapeHtml(citySurv.lineage)}</span>
            </div>
          </dl>
        </article>
      `;
    })
    .join('');
}

/* TAB 2: MEDALLION PIPELINE */
const PIPELINE_STAGES = {
  bronze: {
    badge: 'BRONZE LAYER · INGESTION',
    title: 'Raw Source Ingestion via IDMC CDI',
    desc: 'Multi-source customer and operational feeds land unchanged with audit metadata, ingestion timestamps, and source system lineage tags so every downstream transformation remains traceable and replayable.',
    specs: [
      ['Connector Layer', 'Informatica IDMC Cloud Data Integration'],
      ['Format', 'Delta Lake (Append-Only Bronze)'],
      ['Lineage Metadata', 'source_system, batch_id, ingested_at'],
      ['Failure Mode', 'Dead-letter quarantine table'],
    ],
    file: '01_bronze_ingestion.sql',
    lang: 'SQL · DATABRICKS',
    code: `CREATE TABLE IF NOT EXISTS bronze.customer_raw (
  record_id       STRING NOT NULL,
  source_system   STRING NOT NULL,
  full_name       STRING,
  email           STRING,
  phone           STRING,
  city            STRING,
  state           STRING,
  postal_code     STRING,
  updated_at      DATE,
  ingested_at     TIMESTAMP DEFAULT current_timestamp()
) USING DELTA;`,
  },
  cdq: {
    badge: 'SILVER LAYER · QUALITY GATE',
    title: 'Informatica CDQ Profiling & Cleansing',
    desc: 'Automated Cloud Data Quality rule specifications standardize naming casing, phone numbers, and state codes, validate email/phone schemas, and emit per-record completeness & validity metrics before matching.',
    specs: [
      ['Quality Engine', 'Informatica IDMC Cloud Data Quality'],
      ['Rule Checks', 'CDQ-01 Standardize · CDQ-02 Validate · CDQ-03 Enrich'],
      ['Pass Gate', 'Quarantine rows with invalid critical identifiers'],
      ['KPI Output', 'Completeness, Validity, Uniqueness scores'],
    ],
    file: '02_silver_cdq_cleanse.py',
    lang: 'PYSPARK · DATABRICKS',
    code: `from pyspark.sql import functions as F

silver_cdq = (
    spark.table("bronze.customer_raw")
    .withColumn("name_clean", F.initcap(F.trim(F.regexp_replace("full_name", r"\\s+", " "))))
    .withColumn("email_clean", F.lower(F.trim("email")))
    .withColumn("email_valid", F.col("email_clean").rlike(r"^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$"))
    .withColumn("phone_digits", F.regexp_replace("phone", r"\\D", ""))
    .withColumn("state_code", F.when(F.lower(F.trim("state")) == "tamil nadu", "TN")
                               .otherwise(F.upper(F.trim("state"))))
    .withColumn("cdq_passed", F.col("email_valid") & (F.length("phone_digits") >= 10))
)`,
  },
  mdm: {
    badge: 'SILVER LAYER · MASTER DATA',
    title: 'MDM Match, Merge & Survivorship Rules',
    desc: 'Standardized records undergo deterministic + fuzzy entity matching. Matched pairs consolidate under a single master_id, selecting each winning attribute via Source Trust Priority or Most Recent Timestamp while preserving full crosswalk lineage.',
    specs: [
      ['Match Strategy', 'Fuzzy Name + Exact Email / Phone Digits'],
      ['Survivorship', 'Source Trust Rank & Recency Tie-Break'],
      ['Auditability', 'XREF Crosswalk Table per Master Entity'],
      ['Stewardship', 'Manual Review Queue for Borderline Pairs'],
    ],
    file: '03_mdm_survivorship.sql',
    lang: 'SQL · MDM XREF',
    code: `WITH ranked_attributes AS (
  SELECT
    cluster_id AS master_id,
    source_system,
    name_clean,
    email_clean,
    phone_digits,
    trust_score,
    updated_at,
    ROW_NUMBER() OVER (
      PARTITION BY cluster_id
      ORDER BY email_valid DESC, trust_score DESC, updated_at DESC
    ) AS rn
  FROM silver.customer_matched
)
SELECT
  master_id,
  name_clean   AS golden_name,
  email_clean  AS golden_email,
  phone_digits AS golden_phone,
  source_system AS surviving_source
FROM ranked_attributes
WHERE rn = 1;`,
  },
  gold: {
    badge: 'GOLD LAYER · CONSUMPTION',
    title: 'Analytics-Ready Databricks Gold Tables',
    desc: 'Trusted golden records power downstream Power BI dashboards, executive KPIs, and clean Scikit-learn feature tables — eliminating duplicate customer counts and inconsistent reporting across departments.',
    specs: [
      ['Consumers', 'Power BI · SQL Analytics · ML Feature Store'],
      ['Governance', 'Lineage & Role-Based Access Controls'],
      ['SLA Target', 'Consistent Master Keys Across All Joins'],
      ['Data Quality', 'Continuous Drift & Completeness Monitoring'],
    ],
    file: '04_gold_customer_360.sql',
    lang: 'SQL · DELTA GOLD',
    code: `CREATE OR REPLACE TABLE gold.dim_customer_360 AS
SELECT
  g.master_id,
  g.golden_name,
  g.golden_email,
  g.golden_phone,
  g.city,
  g.state_code,
  COUNT(DISTINCT x.source_system) AS linked_sources,
  MAX(x.updated_at)               AS last_activity_date
FROM silver.customer_golden g
LEFT JOIN silver.customer_xref x
  ON g.master_id = x.master_id
GROUP BY
  g.master_id, g.golden_name, g.golden_email,
  g.golden_phone, g.city, g.state_code;`,
  },
};

function renderPipelineStage(stageKey) {
  const stage = PIPELINE_STAGES[stageKey];
  if (!stage) return;

  document.querySelectorAll('.stage-node').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.stage === stageKey);
    btn.setAttribute('aria-pressed', btn.dataset.stage === stageKey ? 'true' : 'false');
  });

  document.getElementById('stage-badge').textContent = stage.badge;
  document.getElementById('stage-title').textContent = stage.title;
  document.getElementById('stage-desc').textContent = stage.desc;
  document.getElementById('stage-code-label').textContent = stage.file;
  document.getElementById('stage-code-lang').textContent = stage.lang;
  document.getElementById('stage-code').textContent = stage.code;

  document.getElementById('stage-specs').innerHTML = stage.specs
    .map(
      ([k, v]) => `
      <div class="stage-spec-item">
        <dt>${escapeHtml(k)}</dt>
        <dd>${escapeHtml(v)}</dd>
      </div>`
    )
    .join('');
}

/* TAB 3: PYTHON & ML EVALUATION LAB */
const ML_VALIDATION_SAMPLE = [
  [1, 0.94], [1, 0.91], [1, 0.87], [1, 0.84], [1, 0.79],
  [1, 0.76], [1, 0.73], [1, 0.69], [1, 0.64], [1, 0.61],
  [1, 0.58], [1, 0.54], [1, 0.49], [1, 0.45], [1, 0.42],
  [1, 0.37], [1, 0.32], [1, 0.27], [1, 0.66], [1, 0.82],
  [0, 0.78], [0, 0.68], [0, 0.62], [0, 0.56], [0, 0.52],
  [0, 0.47], [0, 0.43], [0, 0.39], [0, 0.35], [0, 0.31],
  [0, 0.28], [0, 0.24], [0, 0.21], [0, 0.18], [0, 0.15],
  [0, 0.12], [0, 0.09], [0, 0.07], [0, 0.05], [0, 0.03],
];

function renderMlLab() {
  const threshold = Number(document.getElementById('ml-threshold').value);
  document.getElementById('ml-threshold-out').textContent = threshold.toFixed(2);

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  ML_VALIDATION_SAMPLE.forEach(([yTrue, prob]) => {
    const pred = prob >= threshold ? 1 : 0;
    if (yTrue === 1 && pred === 1) tp += 1;
    else if (yTrue === 0 && pred === 1) fp += 1;
    else if (yTrue === 0 && pred === 0) tn += 1;
    else fn += 1;
  });

  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  const accuracy = (tp + tn) / ML_VALIDATION_SAMPLE.length;

  document.getElementById('ml-precision').textContent = `${(precision * 100).toFixed(1)}%`;
  document.getElementById('ml-recall').textContent = `${(recall * 100).toFixed(1)}%`;
  document.getElementById('ml-f1').textContent = `${(f1 * 100).toFixed(1)}%`;
  document.getElementById('ml-accuracy').textContent = `${(accuracy * 100).toFixed(1)}%`;

  document.getElementById('cm-tp').textContent = String(tp);
  document.getElementById('cm-fp').textContent = String(fp);
  document.getElementById('cm-fn').textContent = String(fn);
  document.getElementById('cm-tn').textContent = String(tn);

  document.getElementById('ml-python-code').textContent = `import pandas as pd
from sklearn.metrics import precision_score, recall_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

# Clean & split dataset (CureConnect-style triage workflow)
X_train, X_test, y_train, y_test = train_test_split(
    X_features, y_target, test_size=0.25, stratify=y_target, random_state=42
)

pipe = Pipeline([
    ("scaler", StandardScaler()),
    ("clf", LogisticRegression(max_iter=500)),
])
pipe.fit(X_train, y_train)

# Apply selected decision threshold
THRESHOLD = ${threshold.toFixed(2)}
probs = pipe.predict_proba(X_test)[:, 1]
preds = (probs >= THRESHOLD).astype(int)

print({
    "precision": round(precision_score(y_test, preds, zero_division=0), 3),
    "recall":    round(recall_score(y_test, preds, zero_division=0), 3),
    "f1_score":  round(f1_score(y_test, preds, zero_division=0), 3),
})`;
}

/* TABS ACCESSIBILITY */
function initTabs() {
  const tabs = Array.from(document.querySelectorAll('.wb-tab'));
  const panels = Array.from(document.querySelectorAll('.wb-panel'));

  function activateTab(targetTab) {
    tabs.forEach((tab) => {
      const active = tab === targetTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach((panel) => {
      const active = panel.id === targetTab.getAttribute('aria-controls');
      panel.classList.toggle('is-active', active);
      panel.hidden = !active;
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', (e) => {
      let nextIdx = null;
      if (e.key === 'ArrowRight') nextIdx = (index + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabs.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        tabs[nextIdx].focus();
        activateTab(tabs[nextIdx]);
      }
    });
  });
}

/* PROJECT FILTER */
function initProjectFilters() {
  const buttons = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.project-card');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      cards.forEach((card) => {
        const cats = (card.dataset.categories || '').split(' ');
        card.hidden = filter !== 'all' && !cats.includes(filter);
      });
    });
  });
}

/* CERTIFICATE LIGHTBOX MODAL */
function initCertModal() {
  const modal = document.getElementById('cert-modal');
  const closeBtn = document.getElementById('cert-modal-close');
  let lastTrigger = null;

  function openModal(trigger) {
    lastTrigger = trigger;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll('.open-cert-btn').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn));
  });

  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });
}

/* MOBILE NAV */
function initMobileNav() {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('mobile-nav');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    nav.hidden = !open;
  }

  toggle.addEventListener('click', () => {
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
    setOpen(!isExpanded);
  });

  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
}

/* COPY EMAIL */
function initCopyEmail() {
  const btn = document.getElementById('copy-email-btn');
  const label = document.getElementById('copy-email-label');
  const status = document.getElementById('copy-status');
  const email = 'shanoofficial01@gmail.com';
  let timer = null;

  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    label.textContent = 'Copied to Clipboard';
    status.textContent = 'Email address shanoofficial01@gmail.com copied to clipboard.';
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = 'Copy Email Address';
      status.textContent = '';
    }, 2600);
  });
}

/* SCROLL SPY & REVEAL */
function initScrollEffects() {
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04 }
    );
    revealEls.forEach((el) => revealObs.observe(el));

    const navLinks = Array.from(document.querySelectorAll('.primary-nav .nav-link'));
    const sections = navLinks
      .map((l) => document.querySelector(l.getAttribute('href')))
      .filter(Boolean);

    const spyObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            navLinks.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === id));
          }
        });
      },
      { rootMargin: '-38% 0px -55% 0px' }
    );
    sections.forEach((s) => spyObs.observe(s));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('current-year').textContent = String(new Date().getFullYear());

  // Tab 1 bindings
  ['rule-std', 'rule-val', 'rule-null', 'match-threshold'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderMdmWorkbench);
  });
  document.querySelectorAll('input[name="survivorship"]').forEach((el) => {
    el.addEventListener('change', renderMdmWorkbench);
  });
  renderMdmWorkbench();

  // Tab 2 bindings
  document.querySelectorAll('.stage-node').forEach((btn) => {
    btn.addEventListener('click', () => renderPipelineStage(btn.dataset.stage));
  });
  renderPipelineStage('bronze');

  // Tab 3 bindings
  document.getElementById('ml-threshold').addEventListener('input', renderMlLab);
  renderMlLab();

  initTabs();
  initProjectFilters();
  initCertModal();
  initMobileNav();
  initCopyEmail();
  initScrollEffects();
});

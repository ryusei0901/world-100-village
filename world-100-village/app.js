import { CATEGORIES, VILLAGE_METRICS, COMPARE_FIELDS } from './data.js';

// プライバシー保護のため、入力状態はメモリ上のみで保持し、localStorage等には一切保存しません。
let activeCategory = 'all';
const userAnswers = {};

const categoryTabsEl = document.getElementById('category-tabs');
const metricsContainerEl = document.getElementById('metrics-container');
const compareFormEl = document.getElementById('compare-form');
const compareResultsEl = document.getElementById('compare-results');
const resetCompareBtn = document.getElementById('reset-compare-btn');
const auditDialog = document.getElementById('audit-dialog');
const openAuditBtn = document.getElementById('open-audit-btn');
const closeAuditBtn = document.getElementById('close-audit-btn');

function renderCategoryTabs() {
  categoryTabsEl.innerHTML = '';
  CATEGORIES.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-tab ${activeCategory === cat.id ? 'active' : ''}`;
    btn.style.setProperty('--cat-color', cat.color);
    btn.textContent = `${cat.icon} ${cat.label}`;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      renderCategoryTabs();
      renderMetrics();
    });
    categoryTabsEl.appendChild(btn);
  });
}

function getUserMatchForMetric(metricId) {
  const field = COMPARE_FIELDS.find((f) => f.metricId === metricId);
  if (!field) return null;
  return userAnswers[field.id] || null;
}

function createWaffleCardContent(metric) {
  const wrap = document.createElement('div');
  wrap.className = 'waffle-wrap';

  const userMatchKey = getUserMatchForMetric(metric.id);
  let highlightedKey = null;

  const grid = document.createElement('div');
  grid.className = 'waffle-grid';
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `${metric.title}の100人図解`);

  // 100人の配列を作成
  const dots = [];
  let youPlaced = false;
  metric.items.forEach((item) => {
    for (let i = 0; i < item.count; i++) {
      const isYou = Boolean(userMatchKey && item.key === userMatchKey && !youPlaced);
      if (isYou) youPlaced = true;
      dots.push({
        key: item.key,
        label: item.label,
        count: item.count,
        pct: item.pct,
        color: item.color,
        isYou,
      });
    }
  });

  // 念のため100個に調整
  const dotEls = [];
  dots.slice(0, 100).forEach((d, idx) => {
    const dot = document.createElement('div');
    dot.className = `villager-dot${d.isYou ? ' is-you' : ''}`;
    dot.style.backgroundColor = d.color;
    dot.title = `${idx + 1}人目: ${d.label}（100人中 ${d.count}人 / ${d.pct}%）${d.isYou ? ' ★あなた' : ''}`;
    dot.dataset.key = d.key;
    dot.addEventListener('mouseenter', () => setHighlight(d.key));
    dot.addEventListener('mouseleave', () => setHighlight(null));
    dotEls.push(dot);
    grid.appendChild(dot);
  });

  const legend = document.createElement('div');
  legend.className = 'legend-list';

  const rowEls = [];
  metric.items.forEach((item) => {
    const isMatched = userMatchKey === item.key;
    const row = document.createElement('div');
    row.className = `legend-row${isMatched ? ' is-user-match' : ''}`;
    row.dataset.key = item.key;

    const left = document.createElement('div');
    left.className = 'legend-left';
    const swatch = document.createElement('span');
    swatch.className = 'legend-swatch';
    swatch.style.backgroundColor = item.color;
    const name = document.createElement('span');
    name.className = 'legend-name';
    name.textContent = item.label;
    left.append(swatch, name);

    if (isMatched) {
      const youBadge = document.createElement('span');
      youBadge.className = 'you-tag';
      youBadge.textContent = '★ あなた';
      left.appendChild(youBadge);
    }

    const right = document.createElement('div');
    right.className = 'legend-right';
    right.innerHTML = `${item.count}人<span class="legend-pct">(${item.pct}%)</span>`;

    row.append(left, right);
    row.addEventListener('mouseenter', () => setHighlight(item.key));
    row.addEventListener('mouseleave', () => setHighlight(null));
    row.addEventListener('click', () => {
      highlightedKey = highlightedKey === item.key ? null : item.key;
      setHighlight(highlightedKey);
    });
    rowEls.push(row);
    legend.appendChild(row);
  });

  function setHighlight(key) {
    dotEls.forEach((el) => {
      el.classList.toggle('dimmed', Boolean(key && el.dataset.key !== key));
    });
    rowEls.forEach((el) => {
      el.classList.toggle('active', Boolean(key && el.dataset.key === key));
    });
  }

  wrap.append(grid, legend);
  return wrap;
}

function createMetricCard(metric, catColor) {
  const card = document.createElement('article');
  card.className = 'metric-card';

  const top = document.createElement('div');

  const badges = document.createElement('div');
  badges.className = 'card-badges';

  const yearBadge = document.createElement('span');
  yearBadge.className = `badge ${metric.isOlderData || metric.hasDataGap ? 'badge-warn' : 'badge-year'}`;
  yearBadge.textContent = `📅 ${metric.year}`;
  badges.appendChild(yearBadge);

  const denomBadge = document.createElement('span');
  denomBadge.className = 'badge badge-denom';
  denomBadge.textContent = `分母: ${metric.denominator}`;
  badges.appendChild(denomBadge);

  const title = document.createElement('h3');
  title.textContent = metric.title;

  const sub = document.createElement('p');
  sub.className = 'card-subtitle';
  sub.textContent = metric.subtitle;

  top.append(badges, title, sub);

  let body;
  if (metric.type === 'waffle') {
    body = createWaffleCardContent(metric);
  } else {
    body = document.createElement('div');
    body.className = 'stat-box';
    body.style.borderColor = catColor;
    body.innerHTML = `
      <div class="stat-value">${metric.statValue}</div>
      <div class="stat-sub">${metric.statSub}</div>
    `;
  }

  const bottom = document.createElement('div');
  const note = document.createElement('p');
  note.className = 'card-note';
  note.textContent = metric.note;

  const source = document.createElement('div');
  source.className = 'card-source';
  source.innerHTML = `出典: <a href="${metric.sourceUrl}" target="_blank" rel="noopener noreferrer">${metric.sourceName} ↗</a>`;

  bottom.append(note, source);
  card.append(top, body, bottom);
  return card;
}

function renderMetrics() {
  metricsContainerEl.innerHTML = '';
  const visibleCategories = CATEGORIES.filter(
    (c) => c.id !== 'all' && (activeCategory === 'all' || activeCategory === c.id)
  );

  visibleCategories.forEach((cat) => {
    const section = document.createElement('section');
    section.className = 'category-section';
    section.style.setProperty('--cat-color', cat.color);

    const header = document.createElement('div');
    header.className = 'category-section-header';

    const h = document.createElement('h3');
    h.className = 'category-title';
    h.innerHTML = `<span>${cat.icon}</span><span>${cat.label}</span>`;

    const pill = document.createElement('span');
    pill.className = 'cat-pill';
    pill.style.backgroundColor = cat.color;
    const count = VILLAGE_METRICS.filter((m) => m.category === cat.id).length;
    pill.textContent = `${count}指標`;

    header.append(h, pill);

    const grid = document.createElement('div');
    grid.className = 'cards-grid';
    VILLAGE_METRICS.filter((m) => m.category === cat.id).forEach((m) => {
      grid.appendChild(createMetricCard(m, cat.color));
    });

    section.append(header, grid);
    metricsContainerEl.appendChild(section);
  });
}

function renderCompareForm() {
  compareFormEl.innerHTML = '';
  COMPARE_FIELDS.forEach((field) => {
    const group = document.createElement('div');
    group.className = 'field-group';

    const label = document.createElement('label');
    label.setAttribute('for', `input-${field.id}`);
    label.textContent = field.label;

    const hint = document.createElement('span');
    hint.className = 'field-hint';
    hint.textContent = field.hint;

    const select = document.createElement('select');
    select.id = `input-${field.id}`;

    const skipOpt = document.createElement('option');
    skipOpt.value = '';
    skipOpt.textContent = '— 未回答（スキップ）';
    select.appendChild(skipOpt);

    field.options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (userAnswers[field.id] === opt.value) o.selected = true;
      select.appendChild(o);
    });

    select.addEventListener('change', (e) => {
      if (e.target.value) {
        userAnswers[field.id] = e.target.value;
      } else {
        delete userAnswers[field.id];
      }
      renderCompareResults();
      renderMetrics();
    });

    group.append(label, hint, select);
    compareFormEl.appendChild(group);
  });
}

function renderCompareResults() {
  const answeredFields = COMPARE_FIELDS.filter((f) => Boolean(userAnswers[f.id]));
  compareResultsEl.innerHTML = '';

  if (answeredFields.length === 0) {
    compareResultsEl.innerHTML = `
      <div class="compare-empty">
        <p><strong>左の項目から気になるものを選んでみてください。</strong></p>
        <p style="font-size:0.85rem;">選んだ項目について、あなたが「100人の村」の中で何人のグループに属するかが表示され、下の100人ドット図にも「★あなた」の位置がリアルタイムで反映されます。</p>
      </div>
    `;
    return;
  }

  let combinedProb = 1;
  const rowsHtml = [];

  answeredFields.forEach((field) => {
    const metric = VILLAGE_METRICS.find((m) => m.id === field.metricId);
    const chosenVal = userAnswers[field.id];
    const item = metric.items.find((it) => it.key === chosenVal);
    if (!item) return;

    combinedProb *= item.pct / 100;
    const positionText =
      item.count >= 50
        ? `村の過半数（多数派）に含まれるグループです`
        : item.count >= 20
        ? `村の約${Math.round(100 / item.count)}人に1人のグループです`
        : `村の中では少数派（100人中 ${item.count}人）のグループです`;

    rowsHtml.push(`
      <div class="compare-result-row">
        <div class="compare-result-top">
          <span class="compare-result-label">${field.label}：${item.label}</span>
          <span class="compare-result-count">100人中 ${item.count}人 (${item.pct}%)</span>
        </div>
        <div class="compare-bar-track">
          <div class="compare-bar-fill" style="width:${item.pct}%;background:${item.color};"></div>
        </div>
        <div class="compare-result-meta">
          ${positionText} ／ 分母: ${metric.denominator}（${metric.year}）
        </div>
      </div>
    `);
  });

  const estTogether = (combinedProb * 100).toFixed(1);
  const summaryBox = document.createElement('div');
  summaryBox.className = 'compare-summary-box';
  summaryBox.innerHTML = `
    <div class="compare-summary-title">
      回答した ${answeredFields.length}項目でのあなたの位置（すべて独立と仮定した参考値：100人中 約${estTogether}人）
    </div>
    <p class="compare-summary-note">
      ※地域・所得・言語などには実際の相関があるため、複合人数は各割合を掛け合わせた統計上の参考値です。各項目単体の「100人中何人」と下のドット図上の「★あなた」をご覧ください。
    </p>
  `;

  const list = document.createElement('div');
  list.className = 'compare-item-list';
  list.innerHTML = rowsHtml.join('');

  compareResultsEl.append(summaryBox, list);
}

resetCompareBtn.addEventListener('click', () => {
  Object.keys(userAnswers).forEach((k) => delete userAnswers[k]);
  renderCompareForm();
  renderCompareResults();
  renderMetrics();
});

openAuditBtn.addEventListener('click', () => auditDialog.showModal());
closeAuditBtn.addEventListener('click', () => auditDialog.close());
auditDialog.addEventListener('click', (e) => {
  if (e.target === auditDialog) auditDialog.close();
});

renderCategoryTabs();
renderCompareForm();
renderCompareResults();
renderMetrics();

(function () {
  let lang = 'ar';
  let role = localStorage.getItem('pg_role') || 'resident';
  let userEmail = localStorage.getItem('pg_user') || '';
  const rawNodes = window.PG_SIM.generateReadings();
  const summary = window.PG_DETECTOR.summarize(rawNodes);
  let selectedId = summary.flagged[0]?.id || summary.enriched[0]?.id;
  let map = null;
  let markers = {};

  const $ = id => document.getElementById(id);

  function getReports() {
    return JSON.parse(localStorage.getItem('pg_reports') || '[]');
  }

  function renderText() {
    const t = window.PG_I18N[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = t.dir;
    $('ui-brand').textContent = t.brand;
    $('nav-grid').textContent = t.nav_grid;
    $('nav-analytics').textContent = t.nav_analytics;
    $('nav-report').textContent = t.nav_report;
    $('nav-method').textContent = t.nav_method;
    $('hero-badge').textContent = t.hero_badge;
    $('hero-title').textContent = t.hero_title;
    $('hero-sub').textContent = t.hero_sub;
    $('btn-print').textContent = t.print_report;
    $('auth-btn').textContent = role === 'resident' ? t.btn_auth : (userEmail || t['role_' + role]);
    $('sec-grid').textContent = t.section_grid;
    $('sec-analytics').textContent = t.section_analytics;
    $('sec-report').textContent = t.section_report;
    $('sec-method').textContent = t.section_method;
    $('lbl-kwh').textContent = t.stat_unexplained;
    $('lbl-egp').textContent = t.stat_egp;
    $('lbl-co2').textContent = t.stat_co2;
    $('lbl-flag').textContent = t.stat_flagged;
    $('btn-submit-rep').textContent = t.submit_report;
    $('disclaimer-text').textContent = t.note_disclaimer;
    $('lang-toggle').textContent = lang === 'ar' ? 'EN' : 'AR';
    $('role-label').textContent = t['role_' + role];

    const dot = $('role-dot');
    dot.className = 'status-dot ' + (role === 'admin' ? 'coral' : role === 'inspector' ? 'gold' : 'mint');

    const staffPanel = $('staff-panel');
    if (role === 'inspector' || role === 'admin') {
      staffPanel.style.display = 'block';
      $('staff-panel-title').textContent =
        role === 'admin' ? 'لوحة المهندس / المدير // صلاحية كاملة' : 'لوحة المفتش الميداني // صلاحية نشطة';
      renderStaffReports();
    } else {
      staffPanel.style.display = 'none';
    }
  }

  function renderStaffReports() {
    const box = $('staff-reports-list');
    const reports = getReports();
    if (!reports.length) {
      box.innerHTML = `<div class="mono-item"><span>لا توجد بلاغات بعد — أرسل بلاغًا من القسم 03 لتختبر اللوحة.</span></div>`;
      return;
    }
    box.innerHTML = reports
      .slice()
      .reverse()
      .map((r, i) => `
        <div class="mono-item">
          <div>
            <b>${r.tx}</b> — ${r.notes}
            <div style="opacity:0.7; font-size:10px;">${r.contact || 'No contact'} · ${r.status || 'pending'}</div>
          </div>
          <button class="btn btn-ghost" style="padding:4px 8px;" onclick="window.pgCloseReport(${reports.length - 1 - i})">إغلاق</button>
        </div>
      `)
      .join('');
  }

  window.pgCloseReport = function (idx) {
    const reports = getReports();
    if (reports[idx]) {
      reports[idx].status = 'closed';
      localStorage.setItem('pg_reports', JSON.stringify(reports));
      renderStaffReports();
    }
  };

  function renderKPIs() {
    $('kpi-kwh').textContent = summary.totalUnexplained.toLocaleString();
    $('kpi-egp').textContent = summary.estEgp.toLocaleString();
    $('kpi-co2').textContent = summary.estCo2Tons;
    $('kpi-flag').textContent = summary.flagged.length;
  }

  function renderMetersForSelected() {
    const node = summary.enriched.find(n => n.id === selectedId) || summary.enriched[0];
    const box = $('meters-list');
    if (!node || !node.flaggedMeters.length) {
      box.innerHTML = `<div class="mono-item"><span>${lang === 'ar' ? 'لا يوجد عداد لافت في هذا المحول.' : 'No anomalous meters on this node.'}</span></div>`;
      return;
    }
    box.innerHTML = node.flaggedMeters
      .map(m => `<div class="mono-item"><span><b>${m.id}</b> · ${m.note}</span><span style="color:#c0392b;">-${m.dropPct}%</span></div>`)
      .join('');
  }

  function focusNode(id) {
    selectedId = id;
    renderGrid();
    renderMetersForSelected();
    const node = summary.enriched.find(n => n.id === id);
    if (node && map && markers[id]) {
      map.setView([node.lat, node.lng], 13, { animate: true });
      markers[id].openPopup();
    }
  }

  function renderPriority() {
    const box = $('priority-list');
    box.innerHTML = '';
    summary.flagged.forEach((n, idx) => {
      const name = lang === 'ar' ? n.name_ar : n.name_en;
      const item = document.createElement('div');
      item.className = 'mono-item';
      item.innerHTML = `<span><b>${idx + 1}. ${name}</b></span><span>${n.unexplainedMonthKwh} kWh/mo</span>`;
      item.onclick = () => focusNode(n.id);
      box.appendChild(item);
    });
  }

  function renderGrid() {
    const t = window.PG_I18N[lang];
    const grid = $('tx-grid');
    const select = $('rep-tx');
    grid.innerHTML = '';
    if (!select.options.length) {
      summary.enriched.forEach(n => {
        const opt = document.createElement('option');
        opt.value = n.id;
        opt.textContent = `${lang === 'ar' ? n.name_ar : n.name_en} (${n.id})`;
        select.appendChild(opt);
      });
    }

    summary.enriched.forEach(n => {
      const name = lang === 'ar' ? n.name_ar : n.name_en;
      const badgeDot = n.status === 'alert' ? 'coral' : n.status === 'check' ? 'gold' : 'mint';
      const statusTxt = n.status === 'alert' ? t.status_alert : n.status === 'check' ? t.status_check : t.status_ok;

      const card = document.createElement('div');
      card.className = `tx-card ${n.status} ${n.id === selectedId ? 'active' : ''}`;
      card.innerHTML = `
        <div class="status-badge"><span class="status-dot ${badgeDot}"></span><span>${statusTxt}</span></div>
        <h3 style="font-family:var(--font-display); margin-top:12px; color:var(--forest);">${name}</h3>
        <div class="tx-meta"><span>${n.currentLossPct}% LOSS</span><span>${n.unexplainedMonthKwh} kWh/mo</span></div>
      `;
      card.onclick = () => {
        focusNode(n.id);
        $('analytics').scrollIntoView({ behavior: 'smooth' });
      };
      grid.appendChild(card);
    });
  }

  function initMap() {
    if (typeof L === 'undefined') {
      $('map').innerHTML = `<div style="padding:20px; font-family:var(--font-mono); font-size:12px;">تعذر تحميل الخريطة — تأكد من الاتصال بالإنترنت.</div>`;
      return;
    }
    map = L.map('map').setView([30.0444, 31.2357], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(map);

    summary.enriched.forEach(n => {
      const color = n.status === 'alert' ? '#FF8C69' : n.status === 'check' ? '#F4D35E' : '#1A3C2B';
      const m = L.circleMarker([n.lat, n.lng], {
        radius: 9,
        color: '#3A3A38',
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.92
      })
        .addTo(map)
        .bindPopup(`<b>${n.name_ar} / ${n.name_en}</b><br/>${n.currentLossPct}% loss · ${n.unexplainedMonthKwh} kWh/mo`);
      m.on('click', () => {
        selectedId = n.id;
        renderGrid();
        renderMetersForSelected();
      });
      markers[n.id] = m;
    });

    setTimeout(() => map.invalidateSize(), 300);
  }

  // Events
  $('lang-toggle').onclick = () => {
    lang = lang === 'ar' ? 'en' : 'ar';
    renderText();
    renderGrid();
    renderPriority();
    renderMetersForSelected();
  };

  $('auth-btn').onclick = () => {
    $('auth-status').textContent = '';
    $('auth-modal').classList.add('open');
  };
  $('auth-close').onclick = () => $('auth-modal').classList.remove('open');

  $('auth-form').onsubmit = e => {
    e.preventDefault();
    const email = $('auth-email').value.trim();
    const code = $('access-code-input').value.trim();
    const codes = window.PG_CONFIG.ACCESS_CODES;

    if (!code) {
      role = 'resident';
    } else if (code === codes.ENGINEER) {
      role = 'admin';
    } else if (code === codes.INSPECTOR) {
      role = 'inspector';
    } else {
      $('auth-status').style.color = '#c0392b';
      $('auth-status').textContent = 'كود غير صحيح — جرّب PG-INSP-2026 أو PG-ENG-2026.';
      return;
    }

    userEmail = email;
    localStorage.setItem('pg_role', role);
    localStorage.setItem('pg_user', userEmail);
    renderText();
    $('auth-status').style.color = '#1A3C2B';
    $('auth-status').textContent = `تم التفعيل بنجاح: ${role.toUpperCase()}`;
    setTimeout(() => $('auth-modal').classList.remove('open'), 450);
  };

  $('btn-logout').onclick = () => {
    role = 'resident';
    userEmail = '';
    localStorage.setItem('pg_role', 'resident');
    localStorage.removeItem('pg_user');
    renderText();
  };

  $('report-form').onsubmit = e => {
    e.preventDefault();
    const reports = getReports();
    reports.push({
      tx: $('rep-tx').value,
      notes: $('rep-notes').value,
      contact: $('rep-contact').value,
      status: 'pending',
      at: new Date().toISOString()
    });
    localStorage.setItem('pg_reports', JSON.stringify(reports));
    $('rep-msg').textContent = lang === 'ar' ? 'تم تسجيل البلاغ بنجاح.' : 'Report saved.';
    e.target.reset();
    if (role !== 'resident') renderStaffReports();
  };

  renderText();
  renderKPIs();
  renderGrid();
  renderPriority();
  renderMetersForSelected();
  initMap();
})();

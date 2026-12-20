(function () {
  'use strict';

  const excelScript = new URL('vendor/exceljs-4.4.0.min.js', document.currentScript.src).href;
  const fileType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const colors = { ink: 'FF24241F', dark: 'FF34372F', accent: 'FFFFD400', white: 'FFFFFFFF',
    light: 'FFF6F5F2', muted: 'FF575D52', line: 'FFE1DED4', link: 'FF1D5294' };
  const integer = '#,##0';
  const currency = '"Rp" #,##0';
  const percentage = '0.0%';
  const dateFormat = 'dd mmm yyyy';
  const gpsFormat = '0.000000';
  const reviewDistance = 200;
  const historicalEvidenceFrom = '2026-11-30';
  const historicalEvidenceTo = '2026-12-04';
  const knownCompetitorBrands = new Set([
    'AISIN', 'SEIKEN', 'AKEBONO', 'ADVICS', 'MIYACO', 'MANDO', 'TBK', 'FIC/JKC', 'BENDIX',
    'BOSCH', 'NISSHINBO', 'FBL', 'ATE', 'TEXTAR', 'PAGID', 'JFBK', 'NOZUMI', 'KYB',
    'MONROE', 'TOKICO', 'MASUMA', 'KJ SHOCK', '555 SANKEI', 'RBI', 'LKS'
  ]);
  const gpsReview = {
    near: 'Dalam ambang', far: 'Tinjau jarak', noCheckin: 'Check In belum terhubung',
    noCheckout: 'Check Out belum tercatat', noGps: 'Koordinat GPS belum lengkap',
    invalidTime: 'Waktu Check In / Out perlu ditinjau',
    noAccuracy: 'Akurasi GPS tidak tersedia', weakGps: 'Akurasi GPS rendah'
  };
  let loadingExcel;

  function loadExcel() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if (!loadingExcel) {
      loadingExcel = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = excelScript;
        function finish() {
          clearTimeout(timer);
          script.remove();
          if (window.ExcelJS) resolve(window.ExcelJS);
          else reject(new Error('Pembuat file Excel tidak berhasil dimuat. Coba unduh lagi.'));
        }
        const timer = setTimeout(finish, 15000);
        script.onload = finish;
        script.onerror = finish;
        document.head.appendChild(script);
      }).catch((error) => {
        loadingExcel = null;
        throw error;
      });
    }
    return loadingExcel;
  }

  function groupBy(rows, key) {
    const groups = new Map();
    rows.forEach((row) => {
      const value = String(row[key] ?? '');
      if (!groups.has(value)) groups.set(value, []);
      groups.get(value).push(row);
    });
    return groups;
  }

  function collect(rows, key, transform = (value) => value) {
    const values = rows.map((row) => transform(row[key])).filter((v) => v !== undefined && v !== null && v !== '');
    return Array.from(new Set(values)).join('\n');
  }

  function yesNo(value) {
    const key = String(value ?? '').trim().toLowerCase();
    if (['true', '1', 'yes', 'ya'].includes(key)) return 'Ya';
    if (['false', '0', 'no', 'tidak'].includes(key)) return 'Tidak';
    return value ?? '';
  }

  function qualificationStatus(row) {
    if (yesNo(row.eligible) === 'Tidak') return 'Tidak qualified';
    if (yesNo(row.eligible) === 'Ya') return yesNo(row.evidence_ok) === 'Ya' ? 'Qualified' : 'Bukti belum lengkap';
    return 'Belum dinilai';
  }

  function visitStatus(row) {
    return row.status === 'STORE_CLOSED' ? 'Toko tutup' : row.status;
  }

  function numeric(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const raw = String(value ?? '').trim();
    const digits = raw.replace(/^rp\s*/i, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(digits)) return Number(digits.replace(/\./g, '').replace(',', '.'));
    if (/^\d+([.,]\d+)?$/.test(digits)) return Number(digits.replace(',', '.'));
    return raw;
  }

  function intentScore(value) {
    return /^[1-5]$/.test(String(value ?? '')) ? Number(value) : null;
  }

  function excelDate(value) {
    return value ? new Date(value + 'T00:00:00Z') : null;
  }

  function mostRecent(rows, time) {
    return rows.reduce((best, row) => !best || time(row) >= time(best) ? row : best, null);
  }

  function reportedTurnover(outlet, survey) {
    const detail = survey?.field_details;
    if (detail?.questionnaire_revision === 5) return {};
    const answer = detail?.turnover;
    if (String(answer ?? '').trim() && String(answer).trim() !== String(detail?.spending_monthly ?? '')) {
      return { value: answer, source: 'Jawaban FM per kunjungan' };
    }
    if (detail?.spending_monthly != null || detail?.unknown_numbers?.includes('spending_monthly')) return {};
    return { value: outlet.b2b_sales, source: outlet.b2b_sales_source };
  }

  function surveyCoverage(row, turnover) {
    const survey = row.survey;
    const detail = survey?.field_details;
    const closed = row.status === 'STORE_CLOSED';
    const evidenceChecks = [
      ['Foto jalan/sekitar', row.surroundings],
      ['Status kartu nama', row.business_card_available]
    ];
    if (row.business_card_available === 'Ya') evidenceChecks.push(['Foto kartu nama', row.businessCard]);
    const missing = (fields) => fields.filter(([, value]) => value == null || value === '').map(([label]) => label);
    if (closed || !survey) return {
      gaps: missing(evidenceChecks).join(', '),
      status: closed ? 'Survei tidak berlaku · toko tutup' : 'Survei belum tercatat'
    };

    let competitorPresence = detail?.competitor_presence;
    let competitorSource = competitorPresence ? 'Jawaban FM' : null;
    if (!competitorPresence) {
      const brands = Array.from(new Set([survey.current_brand, survey.competitor_brand]
        .flatMap((value) => String(value ?? '').split(/[,;\n]+/))
        .map((value) => value.trim().toUpperCase()).filter((brand) => knownCompetitorBrands.has(brand)))).sort();
      if (brands.length) {
        competitorPresence = 'Ada';
        competitorSource = 'Nama merek lama yang tercatat: ' + brands.join(', ');
      }
    }

    const checks = [
      ['Spending bulanan', detail?.unknown_numbers?.includes('spending_monthly') ? true : detail?.spending_monthly],
      ['Kesan terhadap TRW', detail?.trw_brand_impression], ['Varian TRW', detail?.trw_variants],
      ['Aftersales TRW', detail?.trw_aftersales], ...evidenceChecks, ['Status kompetitor', competitorPresence],
      ['Urgent Follow-Up', detail?.urgent === undefined ? null : true],
      ['Alamat terkonfirmasi', detail?.verified_address], ['Skor potensi', detail?.score]
    ];
    if (detail?.questionnaire_revision !== 5 && detail?.spending_monthly == null &&
        !detail?.unknown_numbers?.includes('spending_monthly')) checks.push(['B2B historis', turnover.value]);
    if (competitorPresence === 'Ada') {
      checks.push(['Rating kompetitor per merek', detail?.competitors?.length ? true : null]);
    }
    if (/bengkel|workshop/i.test(row.qualification.outlet_type || row.outlet.type || '')) {
      checks.push(['Status stok bengkel', detail?.outlet_stock]);
      if (detail?.outlet_stock === 'Tidak') checks.push(['Sumber pembelian bengkel', detail.workshop_purchase_source]);
    }
    if (row.posm.some((record) => record.action === 'Pasang baru')) {
      checks.push(['Checklist pemasangan POSM', detail?.posm_install_checklist?.status]);
    }
    const gaps = missing(checks);
    return {
      competitorPresence, competitorSource, gaps: gaps.join(', '),
      status: gaps.length ? 'Sebagian field belum tercatat' : 'Field yang berlaku tercatat'
    };
  }

  function evidenceCell(photos, kind, title) {
    const links = Array.from(new Set(photos.filter((photo) => photo.kind === kind).map((photo) => photo.url)));
    if (links.length > 1) return links.join('\n');
    return links.length ? { text: title, hyperlink: links[0] } : null;
  }

  function tint(argb) { return { type: 'pattern', pattern: 'solid', fgColor: { argb } }; }

  function reportSheet(workbook, spec) {
    const sheet = workbook.addWorksheet(spec.name);
    const { title, subtitle, columns } = spec;
    sheet.views = [{ state: 'frozen', ySplit: 5, xSplit: spec.freeze || 0, showGridLines: false }];
    sheet.properties.defaultRowHeight = 20;
    sheet.properties.tabColor = { argb: spec.accent ? colors.accent : colors.dark };
    sheet.columns = columns.map((column) => ({ width: column[1] || 23 }));
    const endOfTitle = Math.min(columns.length, 6);
    sheet.mergeCells(1, 1, 1, endOfTitle);
    sheet.mergeCells(2, 1, 2, endOfTitle);
    const titleCell = sheet.getCell('A1');
    titleCell.value = title;
    titleCell.fill = tint(colors.ink);
    titleCell.font = { name: 'Calibri', size: 19, bold: true, color: { argb: colors.white } };
    titleCell.alignment = { vertical: 'middle', indent: 1 };
    sheet.getRow(1).height = 36;
    const subtitleCell = sheet.getCell('A2');
    subtitleCell.value = subtitle;
    subtitleCell.fill = tint(colors.light);
    subtitleCell.font = { name: 'Calibri', size: 11, color: { argb: colors.muted } };
    subtitleCell.alignment = { vertical: 'middle', wrapText: true, indent: 1 };
    subtitleCell.border = { bottom: { style: 'medium', color: { argb: colors.accent } } };
    sheet.getRow(2).height = 30;
    sheet.getRow(3).height = 8;

    if (spec.groups) {
      let first = 1;
      spec.groups.forEach(([group, definitions]) => {
        const last = first + definitions.length - 1;
        if (first < last) sheet.mergeCells(4, first, 4, last);
        const cell = sheet.getCell(4, first);
        cell.value = group;
        cell.fill = tint(colors.accent);
        cell.font = { name: 'Calibri', bold: true, color: { argb: colors.ink } };
        cell.alignment = { vertical: 'middle', indent: 1 };
        first = last + 1;
      });
      sheet.getRow(4).height = 23;
    }
    reportTable(sheet, spec, 5);
    return sheet;
  }

  function reportTable(sheet, { columns, rows, filter, empty }, headerRow) {
    const header = sheet.getRow(headerRow);
    header.values = columns.map((column) => column[0]);
    header.height = 34;
    header.eachCell((cell) => {
      cell.fill = tint(colors.dark);
      cell.font = { name: 'Calibri', bold: true, color: { argb: colors.white } };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });
    if (rows.length && filter !== false) {
      sheet.autoFilter = { from: { row: headerRow, column: 1 }, to: { row: headerRow + rows.length, column: columns.length } };
    }
    rows.forEach((values, index) => {
      const row = sheet.addRow(values);
      let lines = 1;
      columns.forEach((column, j) => {
        const cell = row.getCell(j + 1);
        const value = cell.value;
        const isLink = value?.hyperlink;
        cell.font = { name: 'Calibri', size: 11, color: { argb: isLink ? colors.link : colors.ink }, underline: Boolean(isLink) };
        cell.alignment = { vertical: 'top', wrapText: true };
        cell.fill = tint(index % 2 === 0 ? colors.white : colors.light);
        cell.border = { bottom: { style: 'hair', color: { argb: colors.line } } };
        if (column[2] && (typeof cell.value === 'number' || cell.value instanceof Date)) cell.numFmt = column[2];
        if (typeof cell.value === 'string') {
          const width = Math.max(10, (column[1] || 23) - 4);
          const count = cell.value.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / width)), 0);
          lines = Math.max(lines, count);
        }
      });
      row.height = Math.min(120, Math.max(21, 13 * lines + 7));
    });
    if (!rows.length) {
      const row = headerRow + 1;
      sheet.mergeCells(row, 1, row, Math.min(columns.length, 4));
      const cell = sheet.getCell(row, 1);
      cell.value = empty || 'Belum ada data pada periode ini.';
      cell.font = { italic: true, color: { argb: colors.muted } };
      cell.alignment = { wrapText: true, vertical: 'middle', indent: 1 };
      sheet.getRow(row).height = 30;
    }
  }

  function gpsNumber(value) {
    if (!['number', 'string'].includes(typeof value) || !String(value).trim()) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function gpsPoint(lat, lng) {
    const point = [gpsNumber(lat), gpsNumber(lng)];
    return point.includes(null) || Math.abs(point[0]) > 90 || Math.abs(point[1]) > 180 ||
      (point[0] === 0 && point[1] === 0) ? null : point;
  }

  function mapsLink(query, label) {
    return query ? { text: label, hyperlink: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query) } : null;
  }

  function outletMaps(outlet) {
    const point = gpsPoint(outlet.lat, outlet.lng);
    const address = [outlet.outlet_name, outlet.address, outlet.city].filter(Boolean).join(', ');
    return point ? mapsLink(point.join(','), 'Buka titik outlet') : mapsLink(address, 'Cari outlet di Maps');
  }

  function gpsDistance(a, b) {
    const rad = Math.PI / 180;
    const hav = Math.sin((b[0] - a[0]) * rad / 2) ** 2 +
      Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin((b[1] - a[1]) * rad / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(hav)));
  }

  function attendanceComparison(visit, maxAccuracy) {
    const checkin = gpsPoint(visit.checkin_lat, visit.checkin_lng);
    const checkout = gpsPoint(visit.checkout_lat, visit.checkout_lng);
    const checkinAccuracy = gpsNumber(visit.checkin_accuracy);
    const checkoutAccuracy = gpsNumber(visit.checkout_accuracy);
    const start = Date.parse(visit.checkin_at);
    const end = Date.parse(visit.checkout_at);
    const elapsed = (end - start) / 60000;
    const duration = Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null;
    const distance = checkin && checkout && visit.checkout_at ? gpsDistance(checkin, checkout) : null;
    let review = 'near';
    if (!visit.checkin_at) review = 'noCheckin';
    else if (!visit.checkout_at) review = visit.attendance_status === 'CLOSED' ? 'invalidTime' : 'noCheckout';
    else if (duration === null) review = 'invalidTime';
    else if (!checkin || !checkout) review = 'noGps';
    else if (!(checkinAccuracy > 0) || !(checkoutAccuracy > 0)) review = 'noAccuracy';
    else if (Math.max(checkinAccuracy, checkoutAccuracy) > maxAccuracy) review = 'weakGps';
    else if (distance > reviewDistance) review = 'far';
    return { checkin, checkout, checkinAccuracy, checkoutAccuracy, start, end, duration, distance, review };
  }

  function leadingAnswers(rows, field) {
    const answers = new Map();
    rows.forEach(({ survey }) => {
      const name = String(survey[field] || '').trim();
      if (!name || /^(belum diketahui|tidak diketahui|belum diisi)$/i.test(name)) return;
      const key = name.toLowerCase();
      const entry = answers.get(key) || { name, count: 0 };
      entry.count += 1;
      answers.set(key, entry);
    });
    const ranked = Array.from(answers.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'id'));
    const count = ranked[0]?.count ?? null;
    return [ranked.filter((entry) => entry.count === count).map((entry) => entry.name).join(', '), count];
  }

  function marketRows(surveys) {
    const groups = new Map();
    function add(city, segment, item) {
      const key = JSON.stringify([city, segment]);
      if (!groups.has(key)) groups.set(key, { city, segment, rows: [] });
      groups.get(key).rows.push(item);
    }
    surveys.forEach((item) => {
      add('Semua wilayah', 'Semua segmen', item);
      add(item.outlet.city || 'Belum tercatat', item.segment || 'Belum diklasifikasi', item);
    });
    return Array.from(groups.values()).map(({ city, segment, rows }) => {
      let stocked = 0;
      let noStock = 0;
      let unknownStock = 0;
      let validIntent = 0;
      let highIntent = 0;
      let measuredAwareness = 0;
      let positiveAwareness = 0;
      rows.forEach(({ survey }) => {
        const stock = yesNo(survey.trw_stock);
        if (stock === 'Ya') stocked += 1;
        if (stock === 'Tidak') noStock += 1;
        if (String(stock).trim().toLowerCase() === 'belum diketahui') unknownStock += 1;
        const intent = intentScore(survey.purchase_intent);
        if (intent !== null) validIntent += 1;
        if (intent >= 4) highIntent += 1;
        const impression = survey.field_details?.trw_brand_impression;
        if (['Positif', 'Netral', 'Negatif', 'Belum bisa menilai', 'Belum tahu TRW'].includes(impression)) measuredAwareness += 1;
        if (impression === 'Positif') positiveAwareness += 1;
      });
      const validStock = stocked + noStock;
      return [city, segment, rows.length, stocked, noStock, unknownStock, rows.length - validStock - unknownStock,
        validStock, validStock ? stocked / validStock : null, validIntent, highIntent, validIntent ? highIntent / validIntent : null,
        ...leadingAnswers(rows, 'competitor_brand'), ...leadingAnswers(rows, 'barrier_switching'),
        ...leadingAnswers(rows, 'preferred_sku'), ...leadingAnswers(rows, 'brand_awareness'),
        measuredAwareness, positiveAwareness, measuredAwareness ? positiveAwareness / measuredAwareness : null];
    }).sort((a, b) => (a[0] === 'Semua wilayah' ? -1 : b[0] === 'Semua wilayah' ? 1 : a[0].localeCompare(b[0], 'id') || a[1].localeCompare(b[1], 'id')));
  }

  function shapeReport(data) {
    const outletMap = new Map(data.outlets.map((row) => [String(row.outlet_id), row]));
    const qualifications = groupBy(data.qualifications, 'visit_id');
    const posm = groupBy(data.posm, 'visit_id');
    const education = groupBy(data.education, 'visit_id');
    const photos = groupBy(data.evidence, 'visit_id');
    const visitsById = new Map();
    const visits = data.visits.map((visit) => {
      const key = String(visit.visit_id);
      const outlet = outletMap.get(String(visit.outlet_id)) || {};
      const qualification = mostRecent(qualifications.get(key) || [], (row) => String(row.created_at || '')) || {};
      const images = photos.get(key) || [];
      const record = {
        ...visit, outlet, qualification, qualificationStatus: qualificationStatus(qualification),
        segment: qualification.segment_final || outlet.segment_final || outlet.segment_indicative || '',
        posm: posm.get(key) || [], education: education.get(key) || [],
        front: evidenceCell(images, 'OUTLET_FRONT', 'Foto depan'),
        inside: evidenceCell(images, 'OUTLET_INSIDE', 'Foto dalam'),
        surroundings: evidenceCell(images, 'OUTLET_SURROUNDINGS', 'Foto jalan/sekitar'),
        businessCard: evidenceCell(images, 'OUTLET_BUSINESS_CARD', 'Foto kartu nama'),
        checkinPhoto: evidenceCell(images, 'CHECKIN', 'Buka foto Check In'),
        checkoutPhoto: evidenceCell(images, 'CHECKOUT', 'Buka foto Check Out'),
        before: evidenceCell(images, 'POSM_BEFORE', 'Foto POSM sebelum'),
        after: evidenceCell(images, 'POSM_AFTER', 'Foto POSM sesudah')
      };
      visitsById.set(key, record);
      return record;
    }).sort((a, b) => b.visit_date.localeCompare(a.visit_date) || String(a.visit_id).localeCompare(String(b.visit_id)));
    const surveys = data.surveys.map((survey) => ({ ...visitsById.get(String(survey.visit_id)), survey }))
      .sort((a, b) => b.visit_date.localeCompare(a.visit_date) || String(b.survey.created_at || '').localeCompare(String(a.survey.created_at || '')));

    const surveysByOutlet = groupBy(surveys, 'outlet_id');
    const outlets = [];
    groupBy(visits, 'outlet_id').forEach((records, id) => {
      if (!id) return;
      const latest = records[0];
      const qualifiedVisit = mostRecent(records.filter((record) => record.qualification.eligible !== undefined),
        (record) => record.visit_date + (record.qualification.created_at || '')) || latest;
      const latestSurvey = (surveysByOutlet.get(id) || [])[0];
      const survey = latestSurvey?.survey || {};
      const stock = yesNo(survey.trw_stock);
      const score = intentScore(survey.purchase_intent);
      let action = '';
      if (qualifiedVisit.qualificationStatus === 'Qualified' && score >= 4 && stock === 'Tidak') {
        action = 'Konfirmasi kebutuhan SKU dan tindak lanjuti ketersediaan stok.';
      } else if (qualifiedVisit.qualificationStatus === 'Qualified' && score >= 4 && stock === 'Ya') {
        action = 'Konfirmasi SKU prioritas dan rencana restock.';
      } else if (score >= 4 && qualifiedVisit.qualificationStatus === 'Qualified') {
        action = 'Verifikasi ketersediaan stok TRW.';
      }
      const urgent = survey.field_details?.urgent;
      if (urgent) action = 'Prioritaskan kebutuhan produk dan hubungi PIC.';
      outlets.push({ id, latest, qualifiedVisit, latestSurvey, count: records.length, stock, score, action, urgent });
    });
    return { visits, surveys, outlets };
  }

  function insightRows(visits, surveys, outlets, priorities, allMarket, locationRows, qualifiedCount) {
    const open = visits.filter((row) => row.status !== 'STORE_CLOSED');
    const surveyed = new Set(surveys.map((row) => String(row.visit_id)));
    const surveyedOpen = open.filter((row) => surveyed.has(String(row.visit_id))).length;
    const far = locationRows.filter((row) => row.gps.review === 'far').length;
    const comparable = far + locationRows.filter((row) => row.gps.review === 'near').length;
    const missingPhotos = visits.filter((row) => !row.front || !row.inside).length;
    function metric(focus, finding, count, base, action) {
      return [focus, finding, count, base, base ? count / base : null, action];
    }
    function topAnswer(finding, field, action) {
      const [names, votes] = leadingAnswers(surveys, field);
      return ['Pasar', finding, votes, null, null, names ? names + ' · ' + action : 'Belum ada jawaban yang tercatat.'];
    }
    return [
      metric('Operasional', 'Outlet dengan status Qualified terakhir', qualifiedCount, outlets.length, 'Basis mencakup semua outlet yang dikunjungi. Gunakan tab 05 untuk memulai follow-up.'),
      metric('Operasional', 'Kunjungan toko tutup', visits.length - open.length, visits.length, 'Cek kembali hari dan jam operasional sebelum menjadwalkan ulang.'),
      metric('Operasional', 'Cakupan survei kunjungan toko buka', surveyedOpen, open.length, 'Satu kunjungan dihitung sekali. Cek baris toko buka dengan ID survei kosong di tab 06.'),
      metric('Peluang', 'Qualified, minat 4–5, dan belum stok TRW', priorities.filter((row) => row.stock === 'Tidak').length, priorities.length, 'Basisnya seluruh outlet prioritas di tab 05. Konfirmasi SKU dan ketersediaan barang.'),
      metric('Peluang', 'Tidak stok TRW', allMarket[4] || 0, allMarket[7] || 0, 'Basisnya jawaban stok Ya / Tidak pada tab 03.'),
      metric('Peluang', 'Minat beli 4–5', allMarket[10] || 0, allMarket[9] || 0, 'Basisnya jawaban minat 1–5 pada tab 03.'),
      topAnswer('Merek pembanding teratas', 'competitor_brand', 'Gunakan sebagai acuan review positioning dan harga.'),
      topAnswer('Hambatan berpindah teratas', 'barrier_switching', 'Tinjau hambatan ini sebelum menentukan materi follow-up.'),
      topAnswer('SKU pilihan teratas', 'preferred_sku', 'Cek ketersediaan SKU sebelum sales follow-up.'),
      metric('Anomali', 'Selisih Check In–Out di atas ' + reviewDistance + ' m', far, comparable, 'Filter Tinjau jarak pada tab 07. Cek kedua titik, akurasi, dan konteks kunjungannya.'),
      metric('Anomali', 'Urutan atau waktu absensi perlu ditinjau', locationRows.filter((row) => row.gps.review === 'invalidTime').length, visits.length, 'Cek waktu Check In dan Check Out di tab 07.'),
      metric('Operasional', 'Check Out belum tercatat', locationRows.filter((row) => row.gps.review === 'noCheckout').length,
        locationRows.filter((row) => row.checkin_at).length, 'Basisnya kunjungan dengan Check In terhubung. Cek apakah Check Out masih aktif atau menunggu sync.'),
      metric('Kualitas data', 'Pasangan GPS belum bisa divalidasi', visits.length - comparable, visits.length, 'Cek rincian status pada tab 07. Termasuk Check Out belum tercatat atau GPS tidak memadai.'),
      metric('Kualitas data', 'Kunjungan kurang bukti foto outlet', missingPhotos, visits.length, 'Cek tautan foto depan dan dalam pada tab 04. Akses foto mengikuti izin Drive.')
    ];
  }

  function fieldPerformance(locationRows, surveys) {
    const surveyed = new Set(surveys.map((row) => String(row.visit_id)));
    const groups = groupBy(locationRows, 'user_id');
    return Array.from(groups, ([id, rows]) => {
      const latest = rows[0];
      const open = rows.filter((row) => row.status !== 'STORE_CLOSED');
      const surveyedOpen = open.filter((row) => surveyed.has(String(row.visit_id))).length;
      const unique = new Set(rows.map((row) => String(row.outlet_id || '')).filter(Boolean)).size;
      const qualified = open.filter((row) => row.qualificationStatus === 'Qualified').length;
      const unqualified = open.filter((row) => row.qualificationStatus === 'Tidak qualified').length;
      const far = rows.filter((row) => row.gps.review === 'far').length;
      const incomplete = rows.filter((row) => !row.front || !row.inside).length;
      return [latest.fm_name || (id ? id : 'Petugas tidak tercatat'), [id, latest.field_role].filter(Boolean).join(' · '),
        rows.length, unique, rows.length - open.length, open.length, surveyedOpen, open.length ? surveyedOpen / open.length : null,
        qualified, unqualified, far, incomplete];
    }).sort((a, b) => b[2] - a[2] || a[0].localeCompare(b[0], 'id'));
  }

  function appendReportTable(sheet, title, columns, rows, empty) {
    columns.forEach((column, index) => {
      const destination = sheet.getColumn(index + 1);
      destination.width = Math.max(destination.width || 0, column[1]);
    });
    const row = sheet.lastRow.number + 2;
    sheet.mergeCells(row, 1, row, columns.length);
    const heading = sheet.getCell(row, 1);
    heading.value = title;
    heading.font = { name: 'Calibri', bold: true, color: { argb: colors.ink } };
    heading.fill = tint(colors.accent);
    heading.alignment = { vertical: 'middle', indent: 1, wrapText: true };
    sheet.getRow(row).height = 27;
    reportTable(sheet, { columns, rows, empty }, row + 1);
  }

  const routeStatuses = {
    reported: 'Laporan kunjungan tercatat', closed: 'Toko tutup · jadwalkan ulang', unreported: 'Check In tanpa laporan',
    missing: 'Belum ada Check In atau laporan', today: 'Dijadwalkan hari ini', future: 'Jadwal mendatang', outside: 'Di luar rencana'
  };

  function writeRouteSheet(workbook, data, visits, period) {
    const available = Array.isArray(data.route_plans) && data.route_as_of;
    const key = (date, userId, outletId) => JSON.stringify([date, String(userId), String(outletId)]);
    const visitIndex = new Map();
    const routes = [];
    if (available) {
      const plans = new Map(data.route_plans.map((plan) => [key(plan.date, plan.user_id, plan.outlet_id), plan]));
      visits.forEach((visit) => {
        const id = key(visit.visit_date, visit.user_id, visit.outlet_id);
        if (!visitIndex.has(id)) visitIndex.set(id, []);
        visitIndex.get(id).push(visit);
        if (!plans.has(id)) routes.push({ ...visit, date: visit.visit_date, state: 'outside', reports: [visit] });
      });
      plans.forEach((plan, id) => {
        const reports = visitIndex.get(id) || [];
        let state;
        if (reports.some((visit) => visit.status !== 'STORE_CLOSED')) state = 'reported';
        else if (reports.length) state = 'closed';
        else if (plan.checked_in) state = 'unreported';
        else if (plan.date < data.route_as_of) state = 'missing';
        else state = plan.date === data.route_as_of ? 'today' : 'future';
        routes.push({ ...plan, state, reports });
      });
    }
    const routeSummary = Array.from(groupBy(routes, 'user_id'), ([id, items]) => {
      const planned = items.filter((row) => row.state !== 'outside');
      const due = planned.filter((row) => row.date < data.route_as_of);
      const dueReached = due.filter((row) => row.state !== 'missing').length;
      const count = (state) => planned.filter((row) => row.state === state).length;
      return [items[0].fm_name || id || 'Petugas tidak tercatat', id, planned.length, due.length, dueReached,
        due.length ? dueReached / due.length : null, count('missing'), count('closed'), count('unreported'),
        count('today') + count('future'), items.length - planned.length];
    }).sort((a, b) => a[0].localeCompare(b[0], 'id') || a[1].localeCompare(b[1]));
    const sheet = reportSheet(workbook, {
      name: '09 Rencana vs Realisasi', title: 'Rencana vs Realisasi Rute FM',
      subtitle: period + (available ? ' · Basis jatuh tempo sebelum ' + data.route_as_of : ' · Data rencana rute memerlukan backend v1.6.18'),
      columns: [['FM / petugas', 28], ['ID petugas', 20], ['Total rencana', 17, integer], ['Rencana jatuh tempo', 21, integer],
        ['Dikunjungi dari yang jatuh tempo', 27, integer], ['Realisasi jatuh tempo', 22, percentage], ['Belum dikunjungi', 22, integer],
        ['Toko tutup', 17, integer], ['Check In tanpa laporan', 25, integer], ['Hari ini / mendatang', 22, integer], ['Kunjungan di luar rencana', 25, integer]],
      rows: routeSummary, filter: false, accent: true
    });
    const details = routes.sort((a, b) => a.date.localeCompare(b.date) ||
      String(a.fm_name || a.user_id || '').localeCompare(String(b.fm_name || b.user_id || ''), 'id') ||
      String(a.outlet.outlet_name || a.outlet_id || '').localeCompare(String(b.outlet.outlet_name || b.outlet_id || ''), 'id'));
    appendReportTable(sheet, 'Detail rute · Toko tutup dan Check In tercatat dihitung sebagai dikunjungi',
      [['FM / petugas', 28], ['ID petugas', 20], ['Tanggal (WIB)', 17, dateFormat], ['ID outlet', 21], ['Nama outlet', 32],
        ['Kota', 22], ['Status realisasi', 34], ['Laporan', 17, integer], ['ID kunjungan', 26], ['Google Maps Outlet', 24]],
      details.map((row) => [row.fm_name || row.user_id, row.user_id, excelDate(row.date), row.outlet_id, row.outlet.outlet_name,
        row.outlet.city, routeStatuses[row.state], row.reports.length, row.reports.map((visit) => visit.visit_id).join('\n'), outletMaps(row.outlet)]),
      'Tidak ada detail rute pada periode ini.');
  }

  function writeOpportunitySheet(workbook, outlets, period) {
    const groups = new Map();
    outlets.forEach((row) => {
      const city = String(row.latest.outlet.city || '').trim() || 'Kota belum tercatat';
      const segment = String(row.qualifiedVisit.segment || '').trim() || 'Segmen belum tercatat';
      const key = JSON.stringify([city.toLowerCase(), segment.toLowerCase()]);
      if (!groups.has(key)) groups.set(key, { city, segment, outlets: [] });
      groups.get(key).outlets.push(row);
    });
    const details = [];
    const results = Array.from(groups.values(), ({ city, segment, outlets }) => {
      const assessed = outlets.filter((row) => ['Ya', 'Tidak'].includes(yesNo(row.qualifiedVisit.qualification.eligible)));
      const interested = assessed.filter((row) => row.qualifiedVisit.qualificationStatus === 'Qualified' && row.score >= 4);
      const available = interested.filter((row) => row.stock === 'Ya');
      const noStock = interested.filter((row) => row.stock === 'Tidak');
      const unconfirmed = interested.filter((row) => !['Ya', 'Tidak'].includes(row.stock));
      const [sku, skuCount] = leadingAnswers(noStock.map((row) => row.latestSurvey), 'preferred_sku');
      noStock.forEach((row) => details.push({ row, city, segment, action: 'Sales follow-up', priority: 0 }));
      unconfirmed.forEach((row) => details.push({ row, city, segment, action: 'Verifikasi stok', priority: 1 }));
      return [city, segment, outlets.length, outlets.filter((row) => row.latestSurvey).length, assessed.length,
        interested.length, noStock.length, unconfirmed.length, available.length, sku || null, skuCount];
    }).sort((a, b) => b[6] - a[6] || b[7] - a[7] || a[0].localeCompare(b[0], 'id') || a[1].localeCompare(b[1], 'id'));
    const sheet = reportSheet(workbook, {
      name: '10 Peluang TRW per Wilayah', title: 'Peluang TRW per Kota dan Segmen',
      subtitle: period + ' · Outlet unik · Penilaian dan survei terbaru dalam periode',
      columns: [['Kota', 24], ['Segmen', 24], ['Dikunjungi', 19, integer], ['Ada survei', 19, integer], ['Dinilai', 18, integer],
        ['Qualified · minat 4–5', 24, integer], ['Belum stok TRW', 22, integer], ['Stok perlu verifikasi', 24, integer],
        ['Sudah stok TRW', 22, integer], ['SKU teratas · belum stok', 35], ['Outlet memilih SKU teratas', 24, integer]],
      rows: results, filter: false, accent: true
    });
    details.sort((a, b) => a.priority - b.priority || b.row.score - a.row.score || a.city.localeCompare(b.city, 'id') ||
      String(a.row.latest.outlet.outlet_name || a.row.id).localeCompare(String(b.row.latest.outlet.outlet_name || b.row.id), 'id'));
    appendReportTable(sheet, 'Daftar tindak lanjut · Outlet Qualified dengan minat beli 4–5',
      [['Kota', 24], ['Segmen', 24], ['ID outlet', 19], ['Nama outlet', 32], ['Minat beli', 18, integer], ['Stok TRW', 24],
        ['Tindak lanjut', 25], ['SKU pilihan', 29], ['Tanggal survei', 22, dateFormat], ['Google Maps Outlet', 35]],
      details.map(({ row, city, segment, action }) => [city, segment, row.id, row.latest.outlet.outlet_name, row.score,
        row.stock === 'Tidak' ? 'Tidak' : 'Belum diketahui', action, row.latestSurvey.survey.preferred_sku,
        excelDate(row.latestSurvey.visit_date), outletMaps(row.latest.outlet)]), 'Belum ada outlet yang perlu sales follow-up atau verifikasi stok.');
  }

  function submittedByDay(locationRows) {
    const fm = locationRows.filter((row) => row.user_id && row.field_role === 'FM');
    return Array.from(groupBy(fm,'user_id'), ([id, rows]) =>
      Array.from(groupBy(rows,'visit_date'), ([date, visits]) => ({
        id, fm: rows[0].fm_name || id, date,
        submitted: new Set(visits.filter((visit) => visit.status === 'SUBMITTED' && visit.outlet_id)
          .map((visit) => String(visit.outlet_id))).size
      }))
    ).flat().sort((a,b) => a.fm.localeCompare(b.fm,'id') || a.date.localeCompare(b.date));
  }

  function writeCompetitorRatings(workbook, surveys, period) {
    const rows = surveys.flatMap((row) => (row.survey.field_details?.competitors || []).map((rating) => [
      excelDate(row.visit_date),row.visit_id,row.survey.survey_id,row.outlet_id,row.outlet.outlet_name,
      row.fm_name || row.user_id,rating.category,rating.brand,rating.quality,rating.variants,rating.aftersales
    ]));
    reportSheet(workbook, {
      name:'11 Penilaian Kompetitor', title:'Kualitas, Varian, dan Aftersales Kompetitor',
      subtitle:period + ' · Satu baris per merek per kategori pada setiap survei',
      freeze:2,
      columns:[['Tanggal kunjungan',22,dateFormat],['ID kunjungan',23],['ID survei',23],['ID outlet',20],
        ['Nama outlet',32],['FM / petugas',28],['Kategori produk',23],['Merek kompetitor',25],
        ['Kualitas',21],['Varian produk',22],['Aftersales',23]],
      rows,empty:'Belum ada penilaian kompetitor per kategori pada periode ini.'
    });
  }

  async function build(data) {
    const ExcelJS = await loadExcel();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'TRW Field';
    workbook.title = 'TRW Field — Laporan Survei FM';
    const period = 'Periode ' + data.from + ' s.d. ' + data.to + ' (WIB, inklusif)';
    const { visits, surveys, outlets } = shapeReport(data);
    const priorities = outlets.filter((row) => row.action).sort((a,b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)));
    const potentialOutlets = outlets.filter((row) => row.latestSurvey?.survey.field_details);
    const fmTarget = data.fm_submission_target || { daily:8, workDays:60, total:480 };
    const market = marketRows(surveys);
    const allMarket = market[0] || [];
    const qualifiedCount = outlets.filter((row) => row.qualifiedVisit.qualificationStatus === 'Qualified').length;
    const maxAccuracy = Number(data.gps_max_accuracy) || 150;
    const locationNote = data.gps_max_accuracy ? 'Sumber detail pada tab 03–07' : 'Data lokasi dan petugas memerlukan backend v1.6.17';
    const locationRows = visits.map((row) => ({ ...row, gps: attendanceComparison(row, maxAccuracy) }));
    const total = data.targets;
    const submissions = submittedByDay(locationRows);
    const summary = reportSheet(workbook, {
      name: '01 Ringkasan Program', title: 'TRW Field · Laporan Survei FM',
      subtitle: period + ' · Tanggal kunjungan sebagai dasar filter',
      columns: [['Indikator', 31], ['Realisasi periode ini', 20, integer], ['Target total program', 20, integer], ['Cara baca', 56]],
      rows: [
        ['Outlet unik dikunjungi', outlets.length, total.uniqueOutlets, 'Satu outlet dihitung sekali berdasarkan ID outlet.'],
        ['Kunjungan FM', visits.length, total.fmVisits, 'Kunjungan berulang dihitung sebagai kunjungan terpisah.'],
        ['Outlet qualified', qualifiedCount, null, 'Berdasarkan penilaian terakhir yang tersedia dalam periode.'],
        ['Respons survei FM', surveys.length, null, 'Dihitung dari respons yang tersimpan untuk periode ini.'],
        ['Kunjungan dengan audit POSM', visits.filter((row) => row.posm.length).length, null, 'Termasuk audit tanpa perubahan POSM.'],
        ['Kunjungan dengan edukasi', visits.filter((row) => row.education.some((entry) => yesNo(entry.education_done) === 'Ya')).length, null, 'Edukasi tercatat sebagai diberikan.'],
        ['Respons dengan stok TRW', allMarket[3] || 0, null, 'Dari ' + (allMarket[7] || 0) + ' jawaban Ya atau Tidak.'],
        ['Positive Awareness TRW', allMarket[21] || 0, null, 'Dari ' + (allMarket[20] || 0) + ' respons dengan status kesan tercatat. Persentase tersedia di tab 03.'],
        ['Respons dengan minat 4–5', allMarket[10] || 0, null, 'Dari ' + (allMarket[9] || 0) + ' jawaban minat yang valid.'],
        ['Outlet prioritas tindak lanjut', priorities.length, null, 'Kunjungan Qualified dengan minat 4–5 serta outlet yang masuk Urgent Follow-Up.'],
        ['Outlet submitted FM', submissions.reduce((sum,day) => sum + day.submitted,0), null, 'Outlet unik per FM per hari berstatus SUBMITTED. Toko tutup dihitung pada Kunjungan FM.'],
        ['Target outlet submitted per FM per hari', null, fmTarget.daily, 'Target harian untuk setiap FM.'],
        ['Target WD per FM', null, fmTarget.workDays, 'Hari kerja yang ditargetkan selama program.'],
        ['Target outlet submitted per FM', null, fmTarget.total, 'Target harian dikali target WD.'],
        ...['Very Potential','Potential','Consideration'].map((level) =>
          [level, potentialOutlets.filter((row) => row.latestSurvey.survey.field_details.level === level).length, null, 'Outlet unik berdasarkan survei terakhir yang tersimpan.']),
        ['Urgent Follow-Up', priorities.filter((row) => row.urgent).length, null, 'Jawaban Ya untuk urgent follow-up dengan detail tindak lanjut.']
      ], accent: true, filter: false
    });
    const noteRow = summary.lastRow.number + 2;
    summary.mergeCells(noteRow, 1, noteRow, 4);
    const note = summary.getCell(noteRow, 1);
    note.value = 'Kontak historis dapat berasal dari data master. Nilai B2B dari Master Outlet atau Master Prospek mencerminkan data saat export. Tautan foto mengikuti izin Google Drive.';
    note.font = { italic: true, color: { argb: colors.muted } };
    note.alignment = { wrapText: true, vertical: 'middle' };
    summary.getRow(noteRow).height = 34;
    summary.mergeCells(noteRow + 1, 1, noteRow + 1, 4);
    const asOf = new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: data.timezone
    }).format(new Date(data.exported_at));
    summary.getCell(noteRow + 1, 1).value = 'Data ditarik ' + asOf + ' WIB';
    summary.getCell(noteRow + 1, 1).font = { size: 10, color: { argb: colors.muted } };

    const picColumns = [['Nama Pemilik / PIC Toko', 32], ['Nomor Telepon PIC', 23]];
    const turnoverSourceColumn = ['Sumber estimasi turnover / B2B Sales', 33];
    const picCells = (row) => [row.contact_name || null, String(row.contact_phone ?? '') || null];
    reportSheet(workbook, {
      name: '02 Master Outlet', title: 'Master Outlet', subtitle: period + ' · Satu baris per outlet yang dikunjungi',
      freeze: 2,
      columns: [['ID outlet', 20], ['Nama outlet', 32], ['Kota', 23], ['Area', 22], ['Alamat', 42], ...picColumns,
        ['Segmen', 22], ['Tipe outlet', 24], ['Kunjungan', 16, integer], ['Terakhir dikunjungi', 21, dateFormat],
        ['Kualifikasi', 22], ['Alasan kualifikasi', 38], ['Stok TRW', 18], ['Minat beli', 14, integer],
        ['Tanggal survei terakhir', 24, dateFormat], ['Google Maps Outlet', 24],
        ['Spending bulanan (Rp)', 24, currency], ['Klasifikasi spending',26], ['Skor potensi',17,integer],
        ['Level potensi',27], ['Urgent Follow-Up',22], ['Kesan terhadap TRW',24],
        ['Estimasi turnover / B2B Sales', 28], turnoverSourceColumn],
      rows: outlets.map(({ id, latest, qualifiedVisit, latestSurvey, count, stock, score }) => {
        const turnover = reportedTurnover(latest.outlet, latestSurvey?.survey);
        return [
          id, latest.outlet.outlet_name, latest.outlet.city, latest.outlet.area, latest.outlet.address, ...picCells(latest.outlet),
          qualifiedVisit.segment, qualifiedVisit.qualification.outlet_type || latest.outlet.type, count, excelDate(latest.visit_date),
          qualifiedVisit.qualificationStatus, qualifiedVisit.qualification.reason, stock, score, excelDate(latestSurvey?.visit_date), outletMaps(latest.outlet),
          latestSurvey?.survey.field_details?.spending_monthly, latestSurvey?.survey.field_details?.spending_segment,
          latestSurvey?.survey.field_details?.score, latestSurvey?.survey.field_details?.level,
          latestSurvey?.survey.field_details?.urgent ? 'Ya' : null, latestSurvey?.survey.field_details?.trw_brand_impression,
          turnover.value, turnover.source
        ];
      })
    });

    reportSheet(workbook, {
      name: '03 Market Insight', title: 'Market Insight', subtitle: period + ' · Persentase dihitung dari jawaban valid',
      freeze: 2,
      columns: [['Kota', 23], ['Segmen', 23], ['Respons', 14, integer], ['Stok TRW Ya', 16, integer],
        ['Stok TRW Tidak', 18, integer], ['Stok belum diketahui', 22, integer], ['Stok kosong / lainnya', 25, integer],
        ['Jawaban stok valid', 22, integer], ['% tersedia', 16, percentage], ['Jawaban minat valid', 23, integer],
        ['Minat 4–5', 14, integer], ['% minat 4–5', 16, percentage], ['Merek pembanding terbanyak', 36], ['Respons per merek teratas', 26, integer],
        ['Hambatan terbanyak', 34], ['Respons per hambatan teratas', 25, integer],
        ['Jawaban SKU terbanyak', 36], ['Respons per jawaban SKU', 23, integer],
        ['Awareness terbanyak', 28], ['Respons per tingkat awareness', 26, integer],
        ['Respons dengan status kesan', 28, integer], ['Positive Awareness TRW', 26, integer],
        ['% Positive Awareness TRW', 28, percentage]],
      rows: market
    });

    const visitColumns = [['Tanggal kunjungan', 22, dateFormat], ['Nama outlet', 31], ['ID kunjungan', 23],
      ['ID outlet', 20], ['Kota', 22], ['Area', 22], ['Tipe kunjungan', 20], ...picColumns, ['Sumber kontak PIC', 22]];
    const visitCells = (row) => [excelDate(row.visit_date), row.outlet.outlet_name, row.visit_id,
      row.outlet_id, row.outlet.city, row.outlet.area, row.visit_type, ...picCells(row), row.contact_source];
    const evidenceColumns = [['Foto depan', 24], ['Foto dalam', 24], ['Foto POSM sebelum', 24], ['Foto POSM sesudah', 24]];
    const extraEvidenceColumns = [['Foto jalan/sekitar', 25], ['Foto Kartu Nama', 25]];
    const evidenceCells = (row) => {
      const historicalClosedVisit = row.status === 'STORE_CLOSED' &&
        row.visit_date >= historicalEvidenceFrom && row.visit_date <= historicalEvidenceTo;
      const alternate = (photo, label) => historicalClosedVisit && photo?.hyperlink
        ? { text: 'Bukti alternatif · ' + label, hyperlink: photo.hyperlink }
        : null;
      return [
        row.front || alternate(row.checkinPhoto, 'Check In'),
        row.inside || alternate(row.checkoutPhoto, 'Check Out'),
        row.before, row.after
      ];
    };
    const surveysByVisit = groupBy(surveys, 'visit_id');
    const posmChecklistByVisit = new Map(Array.from(surveysByVisit, ([id, rows]) => [
      id, rows[0].survey.field_details?.posm_install_checklist
    ]));
    const staffEvidenceColumns = [['FM / petugas', 28], ['Foto Check In', 24], ['Foto Check Out', 24]];
    const staffEvidenceCells = (row) => [row.fm_name || row.user_id, row.checkinPhoto, row.checkoutPhoto];
    reportSheet(workbook, {
      name: '04 Kunjungan dan Bukti', title: 'Kunjungan dan Bukti', subtitle: period + ' · Tautan foto mengikuti izin Drive',
      freeze: 3,
      columns: [...visitColumns, ['Status kunjungan', 20], ['Kualifikasi', 22], ['Tindakan POSM', 26],
        ['Edukasi diberikan', 19], ...evidenceColumns, ['Google Maps Outlet', 24], ...staffEvidenceColumns,
        ...extraEvidenceColumns, ['Kartu nama tersedia',24], ['Catatan kunjungan',50], ['Status checklist pemasangan POSM',30]],
      rows: visits.map((row) => [...visitCells(row), visitStatus(row), row.qualificationStatus, collect(row.posm, 'action'),
        collect(row.education, 'education_done', yesNo), ...evidenceCells(row), outletMaps(row.outlet),
        ...staffEvidenceCells(row),row.surroundings,row.businessCard,row.business_card_available,row.notes,posmChecklistByVisit.get(String(row.visit_id))?.status])
    });

    reportSheet(workbook, {
      name: '05 Prioritas Tindak Lanjut', title: 'Prioritas Tindak Lanjut', subtitle: period + ' · Urgent Follow-Up diurutkan paling atas',
      freeze: 2,
      columns: [['ID outlet', 20], ['Nama outlet', 32], ['Kota', 22], ...picColumns, ['Kualifikasi', 22], ['Minat beli', 16, integer],
        ['Stok TRW', 19], ['SKU pilihan', 36], ['Tindak lanjut yang disarankan', 50], ['Penanggung jawab', 23],
        ['Tenggat', 18, dateFormat], ['Status tindak lanjut', 23], ['Google Maps Outlet', 24], ...staffEvidenceColumns,
        ['Urgent Follow-Up',22],['Skor potensi',17,integer],['Level potensi',27],['Kebutuhan TRW',36],
        ['Waktu pembelian',24],['Cara menghubungi PIC',24],['Estimasi jumlah',22],['Catatan urgent',48]],
      rows: priorities.map(({ id, latest, qualifiedVisit, latestSurvey, stock, score, action, urgent }) => [
        id, latest.outlet.outlet_name, latest.outlet.city, ...picCells(urgent ? latestSurvey : latest.outlet), qualifiedVisit.qualificationStatus, score, stock,
        latestSurvey.survey.preferred_sku, action, null, null, null, outletMaps(latest.outlet), ...staffEvidenceCells(latestSurvey),
        urgent ? 'Ya' : null,latestSurvey.survey.field_details?.score,latestSurvey.survey.field_details?.level,
        urgent?.need,urgent?.timing,urgent?.channel,urgent?.quantity,urgent?.notes
      ]),
      empty: 'Belum ada outlet yang memenuhi kriteria prioritas pada periode ini.'
    });

    const groups = [
      ['Kunjungan', [...visitColumns, ['ID survei', 23], ['Status kunjungan', 20]]],
      ['Kualifikasi outlet', [['Segmen', 22], ['Tipe outlet', 23], ['Status kualifikasi', 22], ['Alasan kualifikasi', 44],
        ['Bukti kualifikasi lengkap', 25], ['Active bay', 15, integer], ['Stok kategori terverifikasi', 26],
        ['Jumlah merek', 17, integer], ['Jumlah SKU', 16, integer], ['Pembelian 6 bulan', 25], ['Bersedia diedukasi', 23],
        ['Rentang SKU', 39], ['Frekuensi beli', 23], ['TRW di rak', 20], ['Merek stok aktif', 33],
        ['Volume pengambilan per merek', 42], ['Merek paling laku', 24], ['Porsi merek paling laku', 26],
        ['Kategori rem dibeli', 32], ['Stok TRW saat kualifikasi', 26]]],
      ['POSM', [['Jenis POSM', 22], ['Titik POSM', 23], ['Kondisi sebelum', 24], ['Tindakan POSM', 24],
        ['Kondisi sesudah', 24], ['Persetujuan POSM', 23], ['Izin pemasangan POSM', 25],
        ['Jenis POSM baru', 28], ['Jumlah POSM baru (unit)', 22, integer], ['Titik sesuai kesepakatan', 24],
        ['Pemasangan rapi dan kokoh', 26], ['Logo atau pesan TRW terbaca', 26], ['Status checklist pemasangan POSM', 30]]],
      ['Edukasi', [['Edukasi diberikan', 23], ['Jenis edukasi', 24], ['Materi edukasi', 40], ['Promo dijelaskan', 22], ['Edukasi terverifikasi', 24]]],
      ['Market Insight', [['Merek kompetitor yang digunakan', 38], ['Volume sekarang', 30], ['Stok TRW', 19],
        ['Harga TRW (Rp)', 22, currency], ['Merek pembanding utama', 28], ['Harga kompetitor (Rp)', 24, currency],
        ['Harga netto & program kompetitor', 44], ['Kategori kompetitor', 35], ['Program TRW', 36], ['Sumber pembelian TRW', 26],
        ['Minat beli 1–5', 18, integer], ['Hambatan berpindah', 36], ['Alasan hambatan', 40],
        ['Frekuensi restock', 23], ['SKU pilihan', 33], ['Awareness TRW', 22], ['Kesan terhadap TRW', 24], ['Persepsi kualitas', 24], ['Persepsi harga', 24],
        ['Kebutuhan belum terpenuhi', 52], ['Insight & rekomendasi', 54]]],
      ['Bukti', evidenceColumns], ['Lokasi', [['Google Maps Outlet', 24]]],
      ['Petugas & Bukti Tambahan', staffEvidenceColumns],
      ['Bukti dan catatan', [...extraEvidenceColumns, ['Kartu nama tersedia',24], ['Catatan kunjungan',50], ['Catatan kualifikasi FM',44],
        ['Catatan POSM',42], ['Jawaban persetujuan POSM',28], ['PIC edukasi',25], ['Catatan edukasi',42]]],
      ['Spending dan potensi outlet', [['Estimasi turnover / B2B Sales',28], ['Spending bulanan (Rp)',24,currency],
        ['Klasifikasi spending',26], ['Alamat saat kunjungan',45], ['Kriteria spending',20], ['Kriteria kompetitor',20],
        ['Kriteria minat TRW',20], ['Kriteria lokasi dan kontak',24], ['Skor potensi',18,integer], ['Level potensi',28]]],
      ['Penilaian produk dan stok bengkel', [['Status merek kompetitor',26], ['Penilaian kompetitor per kategori (lihat tab 11)',58],
        ['Varian TRW',21], ['Aftersales TRW',23], ['Bengkel memiliki stok sendiri',26], ['Sumber pembelian bengkel tanpa stok',42]]],
      ['Urgent Follow-Up', [['Urgent Follow-Up',22], ['Kebutuhan TRW',36], ['Waktu pembelian',24],
        ['Cara menghubungi PIC',24], ['Estimasi jumlah',22], ['Catatan urgent',48]]],
      ['Kelengkapan jawaban', [['Angka belum diketahui',52]]],
      ['Sumber data', [turnoverSourceColumn]],
      ['Rekonsiliasi historis', [['Sumber status merek kompetitor', 48],
        ['Field baru belum tercatat', 72], ['Status kelengkapan historis', 36]]]
    ];
    const surveyedVisitIds = new Set(surveys.map((row) => String(row.visit_id)));
    const detailRows = [...surveys, ...visits.filter((row) => !surveyedVisitIds.has(String(row.visit_id)))]
      .sort((a, b) => b.visit_date.localeCompare(a.visit_date));
    reportSheet(workbook, {
      name: '06 Hasil Survey Lengkap', title: 'Hasil Survey Lengkap', subtitle: period + ' · Mencakup semua kunjungan FM, termasuk toko tutup',
      freeze: 3, groups, columns: groups.flatMap(([, columns]) => columns),
      rows: detailRows.map((row) => {
        const q = row.qualification;
        const s = row.survey || {};
        const d = s.field_details;
        const turnover = row.survey && row.status !== 'STORE_CLOSED' ? reportedTurnover(row.outlet, row.survey) : {};
        const coverage = surveyCoverage(row, turnover);
        const urgent = d?.urgent;
        const posmChecklist = d?.posm_install_checklist;
        const ownerApproval = d?.posm_owner_response || collect(row.posm, 'owner_approval', yesNo);
        const installPermission = collect(row.posm, 'posm_allowed', yesNo);
        const synthesizedCondition = posmChecklist?.status === 'Perlu follow-up' ? 'Perlu follow-up' : 'Baik dan terlihat';
        const conditionAfter = collect(row.posm, 'condition_after');
        const ratings = d?.competitors?.map((r) => r.category + ' · ' + r.brand + ' | ' +
          [r.quality || '—',r.variants || '—',r.aftersales || '—'].join(' / ')).join('\n');
        return [...visitCells(row), s.survey_id, visitStatus(row), row.segment, q.outlet_type || row.outlet.type,
          row.qualificationStatus, q.reason, yesNo(q.evidence_ok), numeric(q.active_bays), yesNo(q.brake_steering_stock_confirmed),
          numeric(q.brand_count), numeric(q.sku_count), q.purchase_history_signal, yesNo(q.owner_engagement),
          q.sku_range === s.preferred_sku ? null : q.sku_range, q.purchase_frequency === s.restock_frequency ? null : q.purchase_frequency, yesNo(q.trw_shelf_presence), q.brake_brands_stocked, q.brand_monthly_volume,
          q.fastest_moving_brand, q.fastest_moving_pct, q.brake_categories, yesNo(q.trw_in_stock) === yesNo(s.trw_stock) ? null : yesNo(q.trw_in_stock),
          collect(row.posm, 'posm_type'), collect(row.posm, 'posm_location_type'), collect(row.posm, 'condition_before'),
          collect(row.posm, 'action'), posmChecklist?.status && conditionAfter === synthesizedCondition ? null : conditionAfter,
          ownerApproval, installPermission === ownerApproval ? null : installPermission,
          posmChecklist?.material, posmChecklist?.quantity, posmChecklist?.position, posmChecklist?.secure, posmChecklist?.visible, posmChecklist?.status,
          collect(row.education, 'education_done', yesNo),
          collect(row.education, 'education_type'), collect(row.education, 'product_knowledge'),
          collect(row.education, 'promotion_explained', yesNo), collect(row.education, 'verified', yesNo),
          s.current_brand, s.current_volume, yesNo(s.trw_stock), numeric(s.trw_price), s.competitor_brand,
          numeric(s.competitor_price), s.competitor_net_program, s.competitor_categories, s.trw_campaign_program,
          s.trw_purchase_source, intentScore(s.purchase_intent), s.barrier_switching, s.barrier_reason === s.barrier_switching ? null : s.barrier_reason,
          s.restock_frequency, s.preferred_sku, s.brand_awareness, d?.trw_brand_impression, s.quality_perception, s.price_perception, s.unmet_demand, s.insight === s.unmet_demand ? null : s.insight,
          ...evidenceCells(row), outletMaps(row.outlet), ...staffEvidenceCells(row),
          row.surroundings,row.businessCard,row.business_card_available,row.notes,d?.qualification_notes,collect(row.posm,'notes'),d?.posm_owner_response === ownerApproval ? null : d?.posm_owner_response,
          collect(row.education,'owner_name'),collect(row.education,'notes'),
          turnover.value,d?.spending_monthly,d?.spending_segment,d?.verified_address,
          ...['spending','competitor','intent','location'].map((key) => d?.criteria ? (d.criteria[key] ? 'Ya' : 'Tidak') : null),
          d?.score,d?.level,coverage.competitorPresence,ratings,d?.trw_variants,d?.trw_aftersales,d?.outlet_stock,d?.workshop_purchase_source,
          d ? (urgent ? 'Ya' : 'Tidak') : null,urgent?.need,urgent?.timing,urgent?.channel,urgent?.quantity,urgent?.notes,
          d?.unknown_numbers?.map((key) => ({spending_monthly:'Spending bulanan',brand_count:'Jumlah merek',
            active_bays:'Jumlah active bay',trw_price:'Harga TRW',competitor_price:'Harga kompetitor'})[key] || key).join(', '), turnover.source,
          coverage.competitorSource, coverage.gaps || null, coverage.status];
      }),
      empty: 'Tidak ada kunjungan FM pada periode ini.'
    });

    const attendanceTime = new Intl.DateTimeFormat('sv-SE', {
      dateStyle: 'short', timeStyle: 'medium', timeZone: data.timezone
    });
    const wib = (timestamp) => Number.isFinite(timestamp) ? attendanceTime.format(timestamp) : null;
    reportSheet(workbook, {
      name: '07 GPS Check In dan Out', title: 'Validasi GPS Check In dan Check Out',
      subtitle: period + ' · Jarak garis lurus. Tinjau > ' + reviewDistance + ' m jika akurasi kedua titik ≤ ' + maxAccuracy + ' m.',
      freeze: 3,
      columns: [['Tanggal kunjungan', 20, dateFormat], ['Nama outlet', 30], ['ID kunjungan', 22], ['ID outlet', 20],
        ['FM / petugas', 27], ['Status kunjungan', 18], ['Status GPS', 29], ['Jarak (m)', 16, '0.0'],
        ['Durasi (menit)', 17, '0.0'], ['Google Maps Outlet', 24],
        ['Check In (WIB)', 23], ['Latitude Check In', 20, gpsFormat], ['Longitude Check In', 21, gpsFormat],
        ['Akurasi Check In (m)', 21, '0.0'], ['Google Maps Check In', 24],
        ['Check Out (WIB)', 23], ['Latitude Check Out', 20, gpsFormat], ['Longitude Check Out', 21, gpsFormat],
        ['Akurasi Check Out (m)', 21, '0.0'], ['Google Maps Check Out', 24]],
      rows: locationRows.map((row) => {
        const { checkin, checkout, checkinAccuracy, checkoutAccuracy, start, end, duration, distance, review } = row.gps;
        return [excelDate(row.visit_date), row.outlet.outlet_name, row.visit_id, row.outlet_id, row.fm_name || row.user_id,
          visitStatus(row), gpsReview[review], distance, duration, outletMaps(row.outlet),
          wib(start), checkin?.[0], checkin?.[1], checkinAccuracy > 0 ? checkinAccuracy : null, mapsLink(checkin?.join(','), 'Buka titik Check In'),
          wib(end), checkout?.[0], checkout?.[1], checkoutAccuracy > 0 ? checkoutAccuracy : null, mapsLink(checkout?.join(','), 'Buka titik Check Out')];
      }),
      empty: 'Tidak ada kunjungan FM pada periode ini.'
    });

    const insights = reportSheet(workbook, {
      name: '08 Insight Client', title: 'Insight Client', subtitle: period + ' · ' + locationNote,
      columns: [['Fokus', 29], ['Temuan', 36], ['Jumlah', 16, integer], ['Basis', 16, integer], ['Rasio', 16, percentage],
        ['Tindak lanjut / cara baca', 56]],
      rows: insightRows(visits, surveys, outlets, priorities, allMarket, locationRows, qualifiedCount), accent: true, filter: false
    });
    const performanceTitle = insights.lastRow.number + 2;
    const performanceColumns = [['FM / petugas', 29], ['ID · Role', 36], ['Kunjungan', 16, integer], ['Outlet unik', 16, integer],
      ['Toko tutup', 16, integer], ['Kunjungan toko buka (basis cakupan survei)', 56, integer],
      ['Kunjungan buka disurvei', 22, integer], ['Cakupan survei', 18, percentage], ['Qualified', 16, integer],
      ['Tidak qualified', 20, integer], ['Tinjau jarak', 18, integer], ['Bukti foto kurang', 21, integer]];
    performanceColumns.forEach((column, index) => { insights.getColumn(index + 1).width = column[1]; });
    insights.mergeCells(performanceTitle, 1, performanceTitle, performanceColumns.length);
    const heading = insights.getCell(performanceTitle, 1);
    heading.value = 'Performa FM per petugas · Kualifikasi dihitung per kunjungan';
    heading.font = { name: 'Calibri', bold: true, color: { argb: colors.ink } };
    heading.fill = tint(colors.accent);
    heading.alignment = { vertical: 'middle', indent: 1 };
    insights.getRow(performanceTitle).height = 24;
    reportTable(insights, { columns: performanceColumns, rows: fieldPerformance(locationRows, surveys) }, performanceTitle + 1);
    appendReportTable(insights, 'Target program per FM · Outlet submitted unik per hari', [
      ['FM / petugas',29], ['ID petugas',23], ['Hari dengan kunjungan tercatat',28,integer],
      ['Target WD',18,integer], ['Target per hari',20,integer], ['Hari mencapai target',24,integer],
      ['Outlet submitted',22,integer], ['Target program per FM',23,integer], ['Pencapaian program',24,percentage]
    ], Array.from(groupBy(submissions,'id'), ([id, days]) => {
      const count = days.reduce((sum, day) => sum + day.submitted, 0);
      return [days[0].fm,id,days.length,fmTarget.workDays,fmTarget.daily,
        days.filter((day) => day.submitted >= fmTarget.daily).length,count,fmTarget.total,count/fmTarget.total];
    }), 'Belum ada kunjungan FM pada periode ini.');
    appendReportTable(insights, 'Realisasi harian per FM · Outlet submitted', [
      ['FM / petugas',29], ['ID petugas',23], ['Tanggal (WIB)',22,dateFormat],
      ['Outlet submitted',22,integer], ['Target harian',21,integer], ['Pencapaian harian',23,percentage]
    ], submissions.map((day) => [day.fm,day.id,excelDate(day.date),day.submitted,fmTarget.daily,day.submitted/fmTarget.daily]),
    'Belum ada kunjungan FM pada periode ini.');
    writeRouteSheet(workbook, data, visits, period);
    writeOpportunitySheet(workbook, outlets, period);
    writeCompetitorRatings(workbook, surveys, period);
    return new Blob([await workbook.xlsx.writeBuffer()], { type: fileType });
  }

  window.TRWClientReport = { build };
})();

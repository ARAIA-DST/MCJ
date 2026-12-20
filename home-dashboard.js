(() => {
  'use strict';
  const SUMMARY_INTERVAL_MS = 30000;
  let activeView;
  let sessionCache;
  window.TRWHome = {
    markup: '<section class="trw-home" aria-label="Beranda TRW">'+String.raw`<div class="home-load" id="trwh-load" role="status">Memuat data Beranda…</div><div id="trwh-content" hidden>
    <form class="filter-strip bento-card" id="trwh-filters" aria-label="Filter dashboard">
      <div class="filter-heading"><div><strong>Filter program</strong><small id="trwh-as-of">Waktu Indonesia Barat</small></div></div>
      <label>Tanggal mulai<input id="trwh-from" name="from" type="date" required></label>
      <label>Tanggal akhir<input id="trwh-to" name="to" type="date" required></label>
      <label>Kota / Wilayah<select id="trwh-city" name="city"></select></label>
      <label>Segmen Outlet<select id="trwh-segment" name="segment"></select></label>
      <div class="filter-actions"><button class="button subtle reset" type="reset">Reset</button><button class="button primary" data-action="sync" type="button">Sync Data</button></div>
    </form>
    <section class="hero" id="trwh-overview" aria-label="Ringkasan program">
      <div class="hero-lead"><div class="eyebrow">TRW DIRECT-TO-RETAILER</div><h1 tabindex="-1">Beranda Program</h1><p id="trwh-hero-summary">Cakupan outlet, kualitas bukti lapangan, dan peluang penjualan.</p><div id="trwh-stages" class="stages"></div></div>
      <div id="trwh-hero-kpis" class="hero-kpis" aria-label="Indikator utama"></div>
    </section>
    <div class="bento-grid">
      <section class="bento-card col-12" aria-label="Prioritas minggu ini">
        <div class="section-head"><h2>Prioritas minggu ini</h2><small id="trwh-momentum-period"></small></div>
        <div class="priority-grid" id="trwh-momentum"></div>
      </section>
      <section class="bento-card col-7" id="trwh-live-map">
        <div class="section-head"><div><div class="eyebrow">FIELD EXECUTION</div><h2>Live FM Map</h2></div><span id="trwh-map-status" class="status neutral">Menyiapkan peta</span></div>
        <div class="map-frame"><div id="trwh-map" aria-label="Peta lokasi outlet dan petugas"></div><div id="trwh-fm-strip" class="fm-strip" aria-label="Posisi petugas lapangan"></div></div>
        <p id="trwh-map-notice" class="map-notice" role="status" hidden></p>
        <label class="map-filter">Tampilkan pin<select id="trwh-map-type"><option value="">Semua</option><option value="qual">Qualified</option><option value="visited">Visited</option><option value="closed">Store Closed</option><option value="planned">Planned</option><option value="fm">FM saja</option></select></label>
        <div class="map-legend" aria-label="Legenda peta"><span><i class="legend qualified"></i>Qualified</span><span><i class="legend visited"></i>Visited</span><span><i class="legend closed"></i>Store Closed</span><span><i class="legend planned"></i>Planned</span><span><i class="legend fm"></i>Petugas FM</span></div>
      </section>
      <section class="bento-card bento-dark col-5" id="trwh-leads">
        <div class="section-head"><div><div class="eyebrow">PRIORITY SALES HANDOFF</div><h2>Hot Leads</h2></div></div>
        <p class="subtle-copy">Urgent Follow-Up dan peluang stok atau restock dari outlet Qualified.</p>
        <div id="trwh-lead-list" class="stack" aria-label="Daftar peluang"></div>
      </section>
      <section class="bento-card col-12" id="trwh-posm">
        <div class="section-head"><div><div class="eyebrow">VISUAL AUDIT</div><h2>POSM Proof</h2></div><span class="status neutral" id="trwh-media-mode">Foto kunjungan</span></div>
        <div class="gallery" id="trwh-gallery"></div>
      </section>
      <section class="bento-card col-4" id="trwh-market">
        <div class="section-head"><div><div class="eyebrow">MARKET INTEL</div><h2>Competitor Benchmark</h2></div></div>
        <div id="trwh-benchmark"></div>
      </section>
      <section class="bento-card col-4">
        <div class="section-head"><div><div class="eyebrow">FUNNEL &amp; UNMET DEMAND</div><h2>Konversi &amp; SKU</h2></div></div>
        <div class="chart-holder"><iframe id="trwh-funnel" class="funnel-frame" title="Grafik funnel konversi" src="./home-chart.html?v=1.6.35" referrerpolicy="no-referrer" sandbox="allow-scripts" tabindex="-1" loading="lazy"></iframe><div id="trwh-funnel-fallback"></div></div>
        <div id="trwh-sku-demand"></div>
      </section>
      <section class="bento-card col-4">
        <div class="section-head"><div><div class="eyebrow">VOICE OF OUTLET</div><h2>Masukan outlet</h2></div></div>
        <div id="trwh-voices" class="stack"></div>
      </section>
      <section class="bento-card col-8">
        <div class="section-head"><div><div class="eyebrow">TERRITORY OPPORTUNITY</div><h2>City × Segment</h2></div></div>
        <div id="trwh-territory"></div>
      </section>
      <section class="bento-card col-4">
        <div class="section-head"><div><div class="eyebrow">FIELD VERIFICATION</div><h2>Integritas data</h2></div></div>
        <div id="trwh-trust"></div>
      </section>
      <section class="bento-card col-6 admin-module" id="trwh-admin" hidden>
        <div class="section-head"><div><div class="eyebrow">ADMIN AUDIT</div><h2>Beat Plan vs. Actual</h2></div></div>
        <div id="trwh-routes"></div>
      </section>
      <section class="bento-card bento-dark col-6 admin-module" hidden>
        <div class="section-head"><div><div class="eyebrow">ATTENDANCE</div><h2>GPS Anomaly Watchlist</h2></div></div>
        <div id="trwh-anomalies" class="stack"></div>
      </section>
      <section class="bento-card col-6 admin-module" hidden>
        <div class="section-head"><div><div class="eyebrow">DATA HYGIENE</div><h2>Missing Media &amp; Data</h2></div></div>
        <div id="trwh-hygiene" class="stack"></div>
      </section>
      <section class="bento-card col-6 admin-module" hidden>
        <div class="section-head"><div><div class="eyebrow">SALES OPERATIONS</div><h2>Lead Assignment &amp; Audit Log</h2></div><button type="button" class="button primary" data-action="choose-lead">Assign lead</button></div>
        <div id="trwh-audit"></div>
      </section>
    </div></div><dialog id="trwh-modal" aria-labelledby="trwh-modal-title"><div class="dialog-handle" aria-hidden="true"></div><div class="section-head"><h2 id="trwh-modal-title"></h2><form method="dialog"><button class="icon-button" aria-label="Tutup detail" id="trwh-modal-close">Tutup</button></form></div><div id="trwh-modal-body"></div></dialog>`+'</section>',
    unmount() { activeView?.stop(); activeView=null; },
    clear() { this.unmount(); sessionCache=null; },
    refresh() { return activeView?.refresh(); },
    mount(root,host) {
      if(!root)return;
      this.unmount();
      if(sessionCache?.token!==host.token || sessionCache.role!==host.role) {
        sessionCache={token:host.token,role:host.role,data:null,selection:null,mapView:null,mapType:'',fetchedAt:0,pending:null,mapPending:null};
      }
      activeView=run(root,host,sessionCache);
    }
  };
  function run(root,host,cache) {
    const SEGMENTS = ['Retail','Semi Grosir','Grosir'];
    const LEAD_STATUS = ['Pending','Contacted','Pricelist Sent','Closed'];
    const PHOTO_TYPES = [['before','POSM Before'],['after','POSM After'],['front','Outlet Front'],['inside','Outlet Inside']];
    const TTL_MS = 90000;
    const now = () => Date.now();
    const fmt = new Intl.NumberFormat('id-ID');
    const fmtMoney = new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0});
    const fmtTime = new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const fmtDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'});
    const day = (time = now()) => fmtDay.format(new Date(time));
    const offsetDay = (value, delta) => day(Date.parse(value + 'T05:00:00Z') + delta * 86400000);
    const e = (val) => String(val ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
    const $ = (id) => root.querySelector('#trwh-' + id);
    const html = (id, value) => { $(id).innerHTML = value; };
    const pill = (label, tone = 'neutral') => '<span class="status ' + tone + '">' + e(label) + '</span>';
    const empty = (label) => '<div class="empty">' + e(label) + '</div>';
    const dateDisplay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value.split('-').reverse().join('/') : '—';
    const timeDisplay = (value) => Number.isFinite(Date.parse(value)) ? fmtTime.format(new Date(value)) + ' WIB' : '—';
    const ratio = (n, total) => total ? Math.round(100 * n / total) : null;
    const pct = (n, total) => total ? ratio(n,total) + '%' : '—';
    const validPos = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 &&
      Math.abs(p[1]) <= 180 && (p[0] !== 0 || p[1] !== 0);
    const mapLink = (position) => validPos(position) ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(position.join(',')) : '';
    const outletMapLink = (outlet) => mapLink(outlet.coords) ||
      'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([outlet.name,outlet.area,outlet.city].filter(Boolean).join(' '));
    const link = (url, text) => url ? '<a class="button subtle" href="' + e(url) + '" target="_blank" rel="noopener noreferrer">' + e(text) + '</a>' : '';
    const contactLinks = (phone) => {
      const digits = String(phone||'').replace(/[^\d]/g,'').replace(/^0/,'62');
      return /^62\d{8,13}$/.test(digits) ? link('https://wa.me/' + digits, 'WhatsApp', 'MessageCircle') + link('tel:+' + digits, 'Telepon', 'Phone') : '';
    };

    const state={role:null,data:null,index:new Map(),selection:cache.selection,busy:false,mapBusy:false,photoRun:0};
    $('map-type').value=cache.mapType;
    const notify=(msg)=>{ if(root.isConnected)host.notify(msg); };
    function fillFilters(reset = false) {
      const {from,to} = state.data.window;
      const previous=state.selection;
      for (const name of ['from','to']) { $(name).min=from; $(name).max=to; }
      const cityValues=[...new Set(state.data.outlets.map(o=>o.city).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'));
      const option=(value,label)=>'<option value="'+e(value)+'">'+e(label)+'</option>';
      html('city',option('','Semua wilayah')+cityValues.map(value=>option(value,value)).join(''));
      html('segment',option('','Semua segmen')+SEGMENTS.map(value=>option(value,value)).join(''));
      const selection=!reset && previous ? previous : {from:offsetDay(state.data.asOf,-29),to:state.data.asOf,city:'',segment:''};
      const clamp=(value)=>[from,value,to].sort()[1];
      $('from').value=clamp(selection.from);
      $('to').value=clamp(selection.to);
      $('city').value=cityValues.includes(selection.city)?selection.city:'';
      $('segment').value=SEGMENTS.includes(selection.segment)?selection.segment:'';
      $('to').setCustomValidity('');
      readFilters();
    }
    function readFilters() {
      state.selection=Object.fromEntries(new FormData($('filters')));
    }
    const newest = (rows) => {
      const index=new Map();
      for (const item of rows) {
        const before=index.get(item.outlet);
        if(!before || (item.day + (item.time || '')) >= (before.day + (before.time || ''))) index.set(item.outlet,item);
      }
      return index;
    };
    const led = (items) => items.reduce((counts,value) => {
      const key=String(value||'').trim();
      if(key) counts.set(key,(counts.get(key)||0)+1);
      return counts;
    },new Map());
    const ranked = (counts) => [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'id'));
    const popular = (items) => ranked(led(items))[0]?.[0] || '—';
    function filterData() {
      const f=state.selection;
      const lastOutlets=new Map();
      for(const v of state.data.visits) {
        const old=lastOutlets.get(v.fmKey);
        if(!old||v.day+v.time>=old.day+old.time)lastOutlets.set(v.fmKey,v);
      }
      const dateOK=(stamp)=>stamp>=f.from && stamp<=f.to;
      const matchingOutlet=(key)=>{
        const outlet=state.index.get(key);
        return outlet && (!f.city||outlet.city===f.city) && (!f.segment||outlet.segment===f.segment);
      };
      const visits=state.data.visits.filter(v=>dateOK(v.day)&&matchingOutlet(v.outlet));
      const plans=state.data.plans.filter(p=>dateOK(p.day)&&matchingOutlet(p.outlet));
      const audit=state.role==='ADMIN'?(state.data.audit||[]).filter(row=>dateOK(row.day)&&(!(f.city||f.segment)||matchingOutlet(row.outlet))):[];
      const latest=newest(visits);
      const assessments=newest(visits.filter(v=>v.assessed && !v.closed));
      const surveys=newest(visits.filter(v=>v.surveyed && !v.closed));
      const qualified=[...assessments.values()].filter(v=>v.qualified);
      const assignments=new Map((state.data.assignments||[]).map(a=>[a.outlet,a]));
      const opportunities=[...surveys.values()].filter(v => v.urgent ||
        (!latest.get(v.outlet)?.closed && assessments.get(v.outlet)?.qualified && v.intent>=4 && (v.stock==='no'||v.restock)))
        .map(v => ({...v, assignment:assignments.get(v.outlet)}))
        .sort((a,b)=>Number(Boolean(b.urgent))-Number(Boolean(a.urgent)) || b.intent-a.intent || b.day.localeCompare(a.day));
      const hot=opportunities.filter(v=>v.assignment?.status!=='Closed');
      const pins=new Set([...latest.keys(),...plans.map(p=>p.outlet)]);
      const fmVisits=led(visits.filter(v=>v.day===day()).map(v=>v.fmKey));
      return {visits,plans,audit,latest,assessments,surveys,qualified,opportunities,hot,pins,fmVisits,lastOutlets};
    }
    function visibleFmPositions(f) {
      const filters=state.selection;
      const today=day();
      if(today<filters.from||today>filters.to)return [];
      const positions=state.data.fms||[];
      if(!filters.city&&!filters.segment)return positions;
      return positions.filter(fm=>{
        const outlet=state.index.get(fm.outlet||f.lastOutlets.get(fm.key)?.outlet);
        return outlet&&(!filters.city||outlet.city===filters.city)&&(!filters.segment||outlet.segment===filters.segment);
      });
    }
    function table(headers, rows, label) {
      if(!rows.length) return empty('Belum ada data untuk filter ini.');
      return '<div class="table-wrap"><table aria-label="'+e(label)+'"><thead><tr>'+headers.map(h=>'<th scope="col">'+e(h)+'</th>').join('')+
        '</tr></thead><tbody>'+rows.map(cells=>'<tr>'+cells.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }
    function renderHero(f) {
      const reached=f.latest.size;
      const stages=[[f.qualified.length,'Qualified','qual'],[f.hot.length,'Pending Follow-up','follow'],
        [new Set(f.plans.filter(p=>!p.checkedIn&&!f.latest.has(p.outlet)).map(p=>p.outlet)).size,'Planned / Open','planned'],
        [[...f.latest.values()].filter(v=>v.closed).length,'Store Closed','']];
      html('stages',stages.map(([count,label,tone])=>'<div class="stage '+tone+'"><span>'+e(label)+'</span><strong>'+fmt.format(count)+'</strong></div>').join(''));
      const values=[[fmt.format(reached),'Outlets Reached'],[pct(f.qualified.length,f.assessments.size),'Qualification Rate'],[fmt.format(f.hot.length),'Hot Leads']];
      html('hero-kpis',values.map(([n,label])=>'<div class="kpi"><strong>'+e(n)+'</strong><span>'+e(label)+'</span></div>').join(''));
      $('hero-summary').textContent=f.visits.length ? fmt.format(f.visits.length)+' kunjungan tercatat dan '+fmt.format(f.surveys.size)+' outlet telah disurvei pada periode ini.' :
        'Cakupan outlet, bukti lapangan, dan peluang penjualan untuk periode yang dipilih.';
    }
    function renderLeads(f) {
      const listing=state.role==='ADMIN'?f.opportunities:f.hot;
      html('lead-list',listing.length?'<div class="stack scroll-stack">'+listing.map(v=>{
        const o=state.index.get(v.outlet);
        const picName=v.contact?.name || o.picName;
        const picPhone=v.contact?.phone || o.picPhone;
        const status=v.assignment?.status||'Pending';
        return '<article class="entry"><div class="entry-head"><div><strong>'+e(o.name)+'</strong><small class="meta">'+e([o.area||o.city,o.segment].filter(Boolean).join(' · '))+'</small></div><span class="intent">'+e(v.intent)+'/5</span></div>'+
          (v.urgent ? pill('Urgent Follow-Up','bad') + '<p class="subtle-copy">'+
            e([v.urgent.need,v.urgent.timing,v.urgent.channel,v.urgent.quantity,v.urgent.notes].filter(Boolean).join(' · '))+'</p>' :
            '<p class="subtle-copy">'+e(v.stock==='no'?'Belum stok TRW':'Butuh restock')+' · '+e(v.sku||'SKU belum tercatat')+'</p>')+
          (picName||picPhone?'<p class="subtle-copy">'+e([picName,picPhone].filter(Boolean).join(' · '))+'</p>':'')+
          (state.role==='ADMIN'&&v.assignment?.deadline&&v.assignment.deadline<day()&&status!=='Closed'?pill('Lewat deadline','bad'):'')+
          (state.role==='ADMIN'&&v.assignment?.owner?'<p class="subtle-copy">'+e(v.assignment.owner)+' · '+e(dateDisplay(v.assignment.deadline))+'</p>':'')+
          '<div class="actions">'+pill(status,status==='Closed'?'good':'warn')+contactLinks(picPhone)+link(outletMapLink(o),'Maps')+
          (state.role==='ADMIN'?'<button class="button subtle" type="button" data-action="assign" data-key="'+e(o.key)+'">Kelola</button>':'')+'</div></article>';
      }).join('')+'</div>':empty('Belum ada outlet prioritas untuk filter ini.'));
    }
    function safeImage(src) {
      return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(src||'')) ? src : '';
    }
    function thumb(ref) {
      return ref && /^[A-Za-z0-9_-]{10,200}$/.test(ref.drive||'') ?
        'https://drive.google.com/thumbnail?id='+encodeURIComponent(ref.drive)+'&sz=w1000' : '';
    }
    function photo(ref,label) {
      const src=thumb(ref);
      return '<figure class="photo'+(src?'':' placeholder')+'">'+(src?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+e(src)+'" alt="'+e(label)+'">':'')+
        '<span class="photo-missing"'+(src?' hidden':'')+'>Foto belum tersedia</span><figcaption>'+e(label)+'</figcaption></figure>';
    }
    function renderGallery(f) {
      const rows=f.visits.filter(v=>v.posm).sort((a,b)=>b.day.localeCompare(a.day));
      html('gallery',rows.length?rows.slice(0,6).map(v=>'<button type="button" class="gallery-item" data-action="proof" data-key="'+e(v.key)+'">'+
        '<div class="split">'+photo(v.photos?.before,'BEFORE')+photo(v.photos?.after,'AFTER')+'</div><div class="gallery-footer"><div><strong>'+
        e(state.index.get(v.outlet).name)+'</strong><small>'+e(dateDisplay(v.day))+'</small></div>'+
        pill(v.photos?.before && v.photos?.after?'Bukti lengkap':'Perlu ditinjau',v.photos?.before && v.photos?.after?'good':'warn')+'</div></button>').join(''):
        empty('Belum ada audit POSM untuk filter ini.'));
    }

    const aliases = new Map([['akebono','Akebono'],['akibono','Akebono'],['akobono','Akebono'],['bendix','Bendix'],['bosch','Bosch'],['advics','Advics'],['trw','TRW'],['nissin','Nissin']]);
    const brandKey=(s)=>String(s||'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
    function brand(s) { return aliases.get(brandKey(s)) || String(s||'').trim().toLowerCase().replace(/\b\p{L}/gu,l=>l.toUpperCase()); }
    function averagePrice(rows,key) {
      const prices=rows.map(x=>x[key]).filter(n=>typeof n==='number'&&n>0);
      return prices.length?fmtMoney.format(Math.round(prices.reduce((a,b)=>a+b,0)/prices.length)):'—';
    }
    function renderMarket(f) {
      const survey=[...f.surveys.values()];
      const brands=new Map();
      for(const row of survey) {
        const name=brand(row.competitor);
        if(name) { if(!brands.has(name)) brands.set(name,[]); brands.get(name).push(row); }
      }
      const top=[...brands].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0],'id'));
      html('benchmark',table(['Merek','Outlet','Harga rival'],top.slice(0,6).map(([name,rows])=>[e(name),e(fmt.format(rows.length)),e(averagePrice(rows,'competitorPrice'))]),'Benchmark harga')+
        '<p class="subtle-copy">Sampel harga TRW '+survey.filter(v=>v.price>0).length+' · Kompetitor '+survey.filter(v=>v.competitorPrice>0).length+'</p>' +
        '<p class="subtle-copy">Rata-rata rak TRW <strong>'+e(averagePrice(survey,'price'))+'</strong> · Kompetitor <strong>'+e(averagePrice(survey,'competitorPrice'))+'</strong><br>Netto TRW <strong>'+e(averagePrice(survey,'ourNet'))+'</strong> · Kompetitor <strong>'+e(averagePrice(survey,'competitorNet'))+'</strong></p>'+
        '<div class="stack">'+top.flatMap(([name,rows])=>[...new Set(rows.flatMap(v=>[v.net,v.promo]).filter(Boolean))].map(text=>'<div class="well"><strong>'+e(name)+
          '</strong><small>'+e(text)+'</small></div>')).slice(0,3).join('')+'</div>');
      const names=['Dikunjungi','Disurvei','Qualified','Hot leads'];
      const counts=[f.latest.size,f.surveys.size,f.qualified.length,f.hot.length];
      renderChart(names,counts);
      html('sku-demand','<h3>Unmet SKU Demand</h3>'+table(['SKU','Outlet'],ranked(led(survey.filter(v=>v.unmet).map(v=>v.sku))).slice(0,5)
        .map(([sku,count])=>[e(sku),e(fmt.format(count))]),'Permintaan SKU'));
      const quotes=survey.filter(v=>v.quote||v.barrier).sort((a,b)=>b.day.localeCompare(a.day));
      html('voices',quotes.length?quotes.slice(0,4).map(v=>'<blockquote class="quote"><p>'+e(v.quote||v.barrier)+'</p><small>'+e(state.index.get(v.outlet).name)+
        ' · '+e(dateDisplay(v.day))+'</small></blockquote>').join(''):empty('Belum ada catatan hambatan pembelian.'));
    }
    let chartMessage;
    function sendChart() {
      const frame=$('funnel');
      if(chartMessage)frame.contentWindow?.postMessage(chartMessage,'*');
    }
    function renderChart(labels,counts) {
      chartMessage={type:'trw-funnel',labels,counts};
      const max=Math.max(...counts,1);
      html('funnel-fallback','<div class="chart-legend">'+labels.map((label,i)=>'<div class="bar-line"><span>'+e(label)+
        '</span><div class="bar-track"><i style="width:'+(100*counts[i]/max)+'%"></i></div><strong>'+e(fmt.format(counts[i]))+'</strong></div>').join('')+'</div>');
      sendChart();
    }
    function renderTerritory(f) {
      const matrix=new Map();
      for(const id of f.latest.keys()) {
        const o=state.index.get(id);
        const key=JSON.stringify([o.city||'Wilayah lain',o.segment||'Belum ditetapkan']);
        if(!matrix.has(key)) matrix.set(key,[]);
        matrix.get(key).push(id);
      }
      const rows=[...matrix].sort(([a],[b])=>a.localeCompare(b,'id')).map(([key,ids])=>{
        const [city,seg]=JSON.parse(key);
        const surveyed=ids.map(id=>f.surveys.get(id)).filter(Boolean);
        const unstocked=surveyed.filter(v=>v.stock==='no');
        return [city,seg,ids.length,surveyed.length,ids.filter(id=>f.assessments.get(id)?.qualified).length,
          unstocked.length,surveyed.filter(v=>v.stock==='yes').length,popular(unstocked.map(v=>v.sku))].map(e);
      });
      html('territory',table(['Kota','Segmen','Visited','Surveyed','Qualified','No Stock Yet','Already Stocked','Top SKU'],rows,'Peluang wilayah'));
      const visits=f.visits, closed=visits.filter(v=>v.closed).length;
      const gps=visits.filter(v=>v.gpsVerified).length, complete=visits.filter(v=>v.photos?.front&&v.photos?.inside).length;
      html('trust',[[gps,visits.length,'GPS Verified'],[complete,visits.length,'Complete Evidence'],[visits.length-closed,visits.length,'Store Open']]
        .map(([count,total,label])=>'<div class="trust-item"><strong>'+e(label)+'</strong><strong>'+e(pct(count,total))+'</strong><div class="bar-track"><i style="width:'+
          (ratio(count,total)||0)+'%"></i></div><small class="muted">'+e(count)+' dari '+e(total)+' kunjungan</small></div>').join('')+
          '<p class="subtle-copy">'+pill('Toko buka '+(visits.length-closed),'good')+' '+pill('Toko tutup '+closed,'bad')+'</p>');
    }

    function routeAnalysis(f) {
      const key=(r)=>JSON.stringify([r.day,r.fmKey,r.outlet]);
      const scheduled=new Map(f.plans.map(p=>[key(p),p]));
      const recorded=new Map();
      for(const visit of f.visits) {
        const id=key(visit);
        if(!recorded.has(id)) recorded.set(id,[]);
        recorded.get(id).push(visit);
      }
      const detail=[];
      for(const plan of scheduled.values()) {
        const hits=recorded.get(key(plan))||[];
        const status=hits.some(v=>!v.closed)?'Terlaksana':hits.length?'Toko tutup':plan.checkedIn?'Check In tanpa laporan':
          plan.day<=state.data.asOf?'Belum dikunjungi':'Terjadwal';
        detail.push({...plan,due:plan.day<=state.data.asOf,status});
      }
      for(const visit of f.visits) {
        if(!scheduled.has(key(visit))) detail.push({...visit,due:false,status:'Di luar rencana'});
      }
      return detail;
    }
    function renderAdmin(f) {
      root.querySelectorAll('.admin-module').forEach(node=>{node.hidden=state.role!=='ADMIN';});
      if(state.role!=='ADMIN') {
        for(const id of ['routes','anomalies','hygiene','audit']) html(id,'');
        return;
      }
      const detail=routeAnalysis(f), groups=new Map();
      detail.forEach(r=>{
        const fm=r.fmKey||r.fmName||'unassigned';
        if(!groups.has(fm))groups.set(fm,[]);
        groups.get(fm).push(r);
      });
      html('routes',table(['FM','Planned Due','Visited','Realisasi','Tutup','Check In saja','Off-plan'],[...groups].map(([key,rows])=>{
        const due=rows.filter(r=>r.due);
        const reached=due.filter(r=>r.status!=='Belum dikunjungi' && r.status!=='Terjadwal').length;
        return ['<button type="button" class="table-action" data-action="route" data-key="'+e(key)+'">'+e(rows[0].fmName||'Petugas belum tercatat')+'</button>',
          e(due.length),e(reached),e(pct(reached,due.length)),e(due.filter(r=>r.status==='Toko tutup').length),
          e(due.filter(r=>r.status==='Check In tanpa laporan').length),e(rows.filter(r=>r.status==='Di luar rencana').length)];
      }),'Realisasi per FM'));
      const flagged=f.visits.filter(v=>v.adminGps?.flagged);
      html('anomalies',flagged.length?'<div class="stack scroll-stack">'+flagged.map(v=>{
        const a=v.adminGps,o=state.index.get(v.outlet);
        return '<article class="entry"><div class="entry-head"><div><strong>'+e(o.name)+'</strong><small class="meta">'+e(v.fmName||'Petugas')+' · '+e(dateDisplay(v.day))+
          '</small></div>'+pill(a.distance>200?'Distance Flag':'Durasi singkat','bad')+'</div><div class="actions">'+
          (a.distance!=null?'<span class="meta">'+e(fmt.format(a.distance))+' m</span>':'')+
          (a.duration!=null?'<span class="meta">'+e(fmt.format(a.duration))+' menit</span>':'')+
          link(mapLink(a.inbound),'Check In','MapPin')+link(mapLink(a.outbound),'Check Out','MapPin')+link(mapLink(a.outlet),'Outlet','MapPin')+'</div></article>';
      }).join('')+'</div>':empty('Tidak ada cek jarak atau durasi yang terpicu pada periode ini.'));
      const issues=f.visits.flatMap(v=>{
        const photoMissing=PHOTO_TYPES.filter(([key])=>(key==='front'||key==='inside'||v.posm)&&!v.photos?.[key]).map(([,label])=>label);
        const canonical=brand(v.competitor);
        const variant=canonical&&String(v.competitor).trim()!==canonical;
        if(!photoMissing.length&&!variant) return [];
        return [{v,notes:[...photoMissing.map(label=>label+' belum tersedia'),...(variant?[v.competitor+' → '+canonical]:[])]}];
      });
      html('hygiene',issues.length?'<div class="stack scroll-stack">'+issues.map(({v,notes})=>'<article class="entry"><strong>'+e(state.index.get(v.outlet).name)+
        '</strong><p class="meta">'+notes.map(e).join(' · ')+'</p><div class="actions"><button class="button subtle" type="button" data-action="proof" data-key="'+e(v.key)+'">'+
        'Cek bukti</button></div></article>').join('')+'</div>':empty('Tidak ada data yang perlu diperiksa untuk filter ini.'));
      html('audit',table(['Waktu WIB','Aktivitas','Petugas','Outlet / Objek'],f.audit.slice(0,25).map(a=>[
        e(dateDisplay(a.day)+' '+timeDisplay(a.time)),e(a.action),e(a.actor||'Sistem'),e(state.index.get(a.outlet)?.name||a.module||'—')
      ]),'Audit Log'));
    }

    let map, pinLayer, fmLayer, mapBoundsSet=false;
    const pins=new Map(), agents=new Map();
    function initMap() {
      if(map || typeof L==='undefined') return;
      map=L.map($('map'),{scrollWheelZoom:false,maxZoom:19})
        .setView(cache.mapView?.center||[-6.22,106.84],cache.mapView?.zoom??11);
      mapBoundsSet=Boolean(cache.mapView);
      let tileFailures=0;
      const notice=$('map-notice');
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',
        attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
      }).on('loading',()=>{tileFailures=0;})
        .on('tileerror',()=>{tileFailures++;})
        .on('load',()=>{
          notice.hidden=tileFailures===0;
          notice.textContent=tileFailures?'Sebagian latar peta belum tersedia. Pin tetap bisa dibuka.':'';
        }).addTo(map);
      pinLayer=L.layerGroup().addTo(map);
      fmLayer=L.layerGroup().addTo(map);
    }
    const activeFM=(fm)=>navigator.onLine && fm.time && now()-Date.parse(fm.time)<=TTL_MS;
    function marker(layer,index,key,coords,kind,popup) {
      const old=index.get(key);
      if(old) {
        const current=old.marker.getLatLng();
        if(current.lat!==coords[0]||current.lng!==coords[1])old.marker.setLatLng(coords);
        if(old.kind!==kind) {
          old.marker.setIcon(L.divIcon({className:'pin-wrap',html:'<span class="pin '+kind+'"></span>',iconSize:[24,24]}));
          old.kind=kind;
        }
        if(old.popup!==popup){old.marker.setPopupContent(popup);old.popup=popup;}
        return;
      }
      const item=L.marker(coords,{icon:L.divIcon({className:'pin-wrap',html:'<span class="pin '+kind+'"></span>',iconSize:[24,24]}),
        zIndexOffset:index===agents?100:0}).addTo(layer).bindPopup(popup,{autoPan:false});
      index.set(key,{marker:item,kind,popup});
    }
    function prune(layer,index,allowed) {
      for(const [id,entry] of index) if(!allowed.has(id)) { layer.removeLayer(entry.marker); index.delete(id); }
    }
    function renderMap(f,{outlets=true}={}) {
      initMap();
      if(!map) return;
      if(outlets) {
        const allowed=new Set(), bounds=[];
        for(const key of f.pins) {
          const o=state.index.get(key);
          if(!validPos(o.coords)) continue;
          const v=f.latest.get(key);
          const kind=v?.closed?'closed':f.assessments.get(key)?.qualified?'qual':v?'visited':'planned';
          const selected=$('map-type').value;
          if(selected&&selected!==kind)continue;
          const label={closed:'Toko tutup',qual:'Qualified',visited:'Visited',planned:'Planned'}[kind];
          marker(pinLayer,pins,key,o.coords,kind,'<strong>'+e(o.name)+'</strong><br>'+e(o.city)+' · '+e(label)+'<br>'+
            link(mapLink(o.coords),'Google Maps','MapPin'));
          bounds.push(o.coords);
          allowed.add(key);
        }
        prune(pinLayer,pins,allowed);
        if(!mapBoundsSet&&bounds.length) {map.fitBounds(bounds,{padding:[18,18],maxZoom:13});mapBoundsSet=true;}
      }
      const fmOutlet=fm=>state.index.get(fm.outlet)?.name || fm.outletName ||
        state.index.get(f.lastOutlets.get(fm.key)?.outlet)?.name || 'Outlet terakhir belum tercatat';
      const current=new Set();
      const positions=visibleFmPositions(f);
      const active=positions.filter(activeFM).length;
      for(const fm of positions) {
        if(!validPos(fm.coords))continue;
        const on=activeFM(fm);
        marker(fmLayer,agents,fm.key,fm.coords,'fm '+(on?'on':'off'),'<strong>'+e(fm.name)+'</strong><br>'+
          e(fmOutlet(fm))+'<br>'+e(timeDisplay(fm.time))+
          '<br>'+link(mapLink(fm.coords),'Google Maps','MapPin'));
        current.add(fm.key);
      }
      prune(fmLayer,agents,current);
      const activeButton=document.activeElement?.closest('[data-action="focus-fm"]');
      const strip=$('fm-strip');
      const scroll=strip.scrollLeft;
      const focusedKey=activeButton?.dataset.key;
      html('fm-strip',positions.length?positions.map(fm=>'<button type="button" class="fm-item" data-action="focus-fm" data-key="'+e(fm.key)+
        '"'+(!current.has(fm.key)?' disabled':'')+'><span class="fm-dot'+(activeFM(fm)?' active':'')+'"></span><span><strong>'+e(fm.name)+
        '</strong><small>'+e(fmOutlet(fm))+'</small><small>'+e(timeDisplay(fm.time))+' · '+e(f.fmVisits.get(fm.key)||0)+' visit hari ini</small></span></button>').join(''):
        '<small class="muted">Posisi FM tampil untuk filter yang mencakup hari ini.</small>');
      strip.scrollLeft=scroll;
      if(focusedKey) [...strip.querySelectorAll('button')].find(item=>item.dataset.key===focusedKey)?.focus({preventScroll:true});
      const status=$('map-status');
      status.className='status '+(active?'good':'neutral');
      status.textContent=active?active+' FM Online':positions.length?'Posisi terakhir':'Belum ada posisi';
    }
    let lastFilter=null;
    function paint() {
      const f=filterData();
      lastFilter=f;
      renderHero(f);renderMomentum();renderLeads(f);renderGallery(f);renderMarket(f);renderTerritory(f);renderAdmin(f);renderMap(f);
      $('as-of').textContent='Data '+timeDisplay(state.data.time);
    }

    function openModal(title,body) {
      if($('modal').open) $('modal').close();
      state.photoRun++;
      $('modal-title').textContent=title;
      html('modal-body',body);
      $('modal').showModal();
    }
    async function openProof(key) {
      const visit=lastFilter?.visits.find(v=>v.key===key);
      if(!visit)return;
      const outlet=state.index.get(visit.outlet);
      openModal(outlet.name,'<p class="subtle-copy">'+e(dateDisplay(visit.day))+(visit.ownerApproval?' · Persetujuan pemilik '+e(visit.ownerApproval):'')+(visit.ownerName?' · '+e(visit.ownerName):'')+
        '</p><div class="detail-grid">'+PHOTO_TYPES.map(([name,label])=>'<div data-image-kind="'+name+'">'+
          (!visit.photos?.[name]?photo(visit.photos?.[name],label):'<div class="skeleton" role="status" aria-label="Memuat foto '+e(label)+'"></div>')+'</div>').join('')+'</div>');
      const version=state.photoRun;
      await Promise.all(PHOTO_TYPES.filter(([name])=>visit.photos?.[name]).map(async ([name,label])=>{
        let src='';
        try {src=safeImage((await host.get('executivePhoto',{key:visit.key,kind:name},{timeout:25000})).data_url);} catch (_) {}
        const area=root.querySelector('[data-image-kind="'+name+'"]');
        if(!root.isConnected||!$('modal').open||state.photoRun!==version||!area)return;
        area.innerHTML=src?'<figure class="photo"><img alt="'+e(label)+'" src="'+e(src)+'"><figcaption>'+e(label)+'</figcaption></figure>':photo(visit.photos[name],label);
      }));
    }
    function openRoute(fm) {
      if(state.role!=='ADMIN')return;
      const rows=routeAnalysis(lastFilter).filter(row=>(row.fmKey||row.fmName||'unassigned')===fm);
      if(!rows.length)return;
      openModal('Detail rute · '+(rows[0].fmName||'Petugas'),table(['Tanggal','Outlet','Realisasi'],rows.map(r=>[
        e(dateDisplay(r.day)),e(state.index.get(r.outlet)?.name||'Outlet'),pill(r.status,r.status==='Toko tutup'?'bad':r.status==='Terlaksana'?'good':r.status==='Check In tanpa laporan'?'warn':'neutral')
      ]),'Detail rute'));
    }
    function openAssignment(key) {
      if(state.role!=='ADMIN') return;
      const listing=lastFilter.opportunities;
      if(!listing.length) {notify('Belum ada peluang penjualan pada filter ini.');return;}
      const owners=state.data.owners||[];
      if(!owners.length){notify('Belum ada PIC Sales yang tersedia.');return;}
      const existing=listing.find(v=>v.outlet===key);
      const picked=existing?.assignment;
      const option=(id,name,selected)=>'<option value="'+e(id)+'"'+(selected?' selected':'')+'>'+e(name)+'</option>';
      openModal('Sales Lead Assignment','<form id="trwh-assign-form" class="modal-form"><label>Outlet<select name="outlet" required>'+
        listing.map(v=>option(v.outlet,state.index.get(v.outlet).name,v.outlet===key)).join('')+'</select></label>'+
        '<label>Sales PIC<select name="ownerKey" required>'+owners.map(o=>option(o.key,o.name,o.key===picked?.ownerKey)).join('')+'</select></label>'+
        '<label>Deadline<input name="deadline" required type="date" value="'+e(picked?.deadline||offsetDay(day(),3))+'"></label><label>Status<select name="status" required>'+
        LEAD_STATUS.map(s=>option(s,s,s===picked?.status)).join('')+'</select></label><div class="actions"><button class="button primary" type="submit">Simpan penugasan</button></div></form>');
    }
    async function saveAssignment(form) {
      if(state.role!=='ADMIN')return;
      const payload=Object.fromEntries(new FormData(form));
      const button=form.querySelector('[type="submit"]');
      if(button.disabled)return;
      button.disabled=true;
      try {
        if(form.dataset.payload !== JSON.stringify(payload)) {
          form.dataset.payload=JSON.stringify(payload);
          form.dataset.requestId='EXE-'+crypto.randomUUID();
        }
        await host.post('executiveAssignLead',{...payload,request_id:form.dataset.requestId},{allowQueue:false});
        if(!root.isConnected)return;
        $('modal').close();
        await syncDashboard({manual:true});
        notify('Penugasan Lead tersimpan.');
      } catch (_) {notify('Penugasan belum tersimpan. Periksa pilihan dan coba lagi.');}
      finally{button.disabled=false;}
    }

    function renderMomentum() {
      const today=state.data.asOf;
      const current=offsetDay(today,-6);
      const past=offsetDay(today,-13);
      const {city,segment}=state.selection;
      const scope=state.data.visits.filter(v=>{
        const o=state.index.get(v.outlet);
        return o && (!city||o.city===city) && (!segment||o.segment===segment);
      });
      const reached=newest(scope.filter(v=>v.day>=current&&v.day<=today)).size;
      const previous=newest(scope.filter(v=>v.day>=past&&v.day<current)).size;
      const covered=state.data.window.from<=past, difference=reached-previous;
      const displayDelta=!covered?'Periode sebelumnya belum tersedia':
        (difference>0?'+':'')+fmt.format(difference)+' outlet vs 7 hari sebelumnya';
      const missed=[...newest(scope.filter(v=>v.day>=current&&v.day<=today)).values()].filter(v=>v.closed).length;
      const overdue=lastFilter.hot.filter(v=>v.assignment?.deadline&&v.assignment.deadline<today).length;
      const open=lastFilter.hot.length;
      const insights=[
        [fmt.format(reached),'Outlet dijangkau · 7 hari',displayDelta],
        [fmt.format(missed),'Toko tutup · 7 hari','Cek jadwal untuk kunjungan ulang'],
        [fmt.format(open),'Peluang aktif · periode filter','Lead Qualified dengan stok kosong atau restock']
      ];
      if(state.role==='ADMIN')insights.push([fmt.format(overdue),'Follow-up lewat deadline','Lead aktif pada periode filter']);
      html('momentum',insights.map(([value,title,desc])=>'<div class="well"><small>'+e(title)+'</small><strong>'+e(value)+
        '</strong><small class="muted">'+e(desc)+'</small></div>').join(''));
      $('momentum-period').textContent=dateDisplay(current)+' – '+dateDisplay(today)+' WIB';
    }

    let stopped=false;
    const controller=new AbortController();
    const alive=()=>!stopped&&root.isConnected;
    function showLoad(text,retry=false) {
      $('load').hidden=!text;
      html('load',e(text)+(retry?' <button class="button subtle" type="button" data-action="sync">Coba lagi</button>':''));
    }
    function applySnapshot(data) {
      state.role=data.role;
      state.data=data;
      state.index=new Map(data.outlets.map(item=>[item.key,item]));
      fillFilters(!state.selection);
      $('content').hidden=false;
      showLoad('');
      paint();
    }
    function requestSnapshot() {
      if(!cache.pending) {
        cache.pending=host.get('executiveDashboard',{from:offsetDay(day(),-89),to:offsetDay(day(),3)},{timeout:30000})
          .then(data=>{
            if(data.role && data.role!==host.role) throw new Error('Sesi berakhir. Silakan login kembali.');
            if(!data.role || !Array.isArray(data.outlets) || !Array.isArray(data.visits) ||
                !Array.isArray(data.plans) || !data.window) throw new Error('Data Beranda belum lengkap.');
            cache.data=data;
            cache.fetchedAt=now();
            return data;
          }).finally(()=>{cache.pending=null;});
      }
      return cache.pending;
    }
    function onSessionError(error) {
      if(!/sesi berakhir|sesi tidak ditemukan|akun tidak aktif/i.test(String(error?.message||'')))return false;
      host.expired();
      return true;
    }
    async function syncDashboard() {
      if(stopped||state.busy||document.hidden||!navigator.onLine)return;
      state.busy=true;
      const button=root.querySelector('#trwh-filters [data-action="sync"]');
      button.disabled=true;
      button.textContent='Memuat…';
      try {
        const data=await requestSnapshot();
        if(alive())applySnapshot(data);
      } catch(error) {
        if(!alive()||onSessionError(error))return;
        if(/akses tidak diizinkan/i.test(String(error?.message||''))) {
          $('content').hidden=true;
          state.data=null;
          cache.data=null;
          showLoad('Akses Beranda tersedia untuk akun Client dan Admin.');
        } else if(!state.data) {
          showLoad(/tidak dikenali/i.test(String(error?.message||''))?
            'Backend Beranda belum dipasang. Menu TRW Field dan Laporan tetap bisa dibuka.':
            'Data Beranda belum dapat dimuat. Periksa koneksi atau coba lagi.',true);
        } else {
          showLoad('Menampilkan data terakhir. Sinkronisasi Beranda tertunda.',true);
        }
      } finally {
        state.busy=false;
        button.disabled=false;
        button.textContent='Sync Data';
      }
    }
    async function updateMap() {
      if(!alive()||!state.data||state.mapBusy||state.busy||document.hidden||!navigator.onLine)return;
      state.mapBusy=true;
      try {
        if(!cache.mapPending) {
          const snapshot=cache.data;
          cache.mapPending=host.get('executiveLiveFm',{}, {timeout:6500}).then(update=>{
            if(cache.data!==snapshot || !Array.isArray(update.items))return false;
            snapshot.fms=update.items;
            return true;
          }).finally(()=>{cache.mapPending=null;});
        }
        const changed=await cache.mapPending;
        if(!alive()||!state.data||!changed)return;
        if(lastFilter)renderMap(lastFilter,{outlets:false});
      } catch(error) {if(alive()&&!onSessionError(error))$('map-status').textContent='Posisi terakhir';}
      finally {state.mapBusy=false;}
    }
    root.addEventListener('click',event=>{
      const action=event.target.closest('[data-action]');
      if(!action)return;
      const key=action.dataset.key;
      const actions={
        'focus-fm':()=>{const item=agents.get(key);if(item&&map){map.setView(item.marker.getLatLng(),Math.max(map.getZoom(),14));item.marker.openPopup();}},
        proof:()=>openProof(key), route:()=>openRoute(key), assign:()=>openAssignment(key), 'choose-lead':()=>openAssignment(''),
        sync:syncDashboard
      };
      actions[action.dataset.action]?.();
    },{signal:controller.signal});
    root.addEventListener('submit',event=>{
      if(event.target===$('filters'))event.preventDefault();
      if(event.target.id==='trwh-assign-form'){event.preventDefault();saveAssignment(event.target);}
    },{signal:controller.signal});
    $('filters').addEventListener('change',()=>{
      if(!state.data)return;
      const previous=state.selection;
      readFilters();
      $('to').setCustomValidity(state.selection.from<=state.selection.to?'':'Tanggal akhir harus sama dengan atau setelah tanggal mulai.');
      if(!$('filters').reportValidity()){state.selection=previous;return;}
      paint();
    },{signal:controller.signal});
    $('filters').addEventListener('reset',event=>{event.preventDefault();if(state.data){fillFilters(true);paint();}},{signal:controller.signal});
    $('map-type').addEventListener('change',()=>{if(lastFilter)renderMap(lastFilter);},{signal:controller.signal});
    $('modal').addEventListener('close',()=>state.photoRun++,{signal:controller.signal});
    root.addEventListener('error',event=>{
      const figure=event.target.closest?.('.photo');
      if(!figure)return;
      figure.classList.add('placeholder');
      const note=figure.querySelector('.photo-missing');
      if(note)note.hidden=false;
    }, {signal:controller.signal,capture:true});
    window.addEventListener('online',()=>syncDashboard(),{signal:controller.signal});
    window.addEventListener('offline',()=>{
      showLoad(state.data?'Offline · Menampilkan data Beranda terakhir.':'Sambungkan internet untuk memuat Beranda.');
      if(state.data&&lastFilter) {
        renderMap(lastFilter,{outlets:false});
        $('map-status').textContent='Offline · posisi terakhir';
      }
    },{signal:controller.signal});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(state.data)updateMap();else syncDashboard();}},{signal:controller.signal});
    if(cache.data) applySnapshot(cache.data);
    if(!navigator.onLine) showLoad(cache.data?'Offline · Menampilkan data Beranda terakhir.':'Sambungkan internet untuk memuat Beranda.');
    else if(!cache.data || now()-cache.fetchedAt>=SUMMARY_INTERVAL_MS) syncDashboard();
    else updateMap();
    $('funnel').addEventListener('load',sendChart,{signal:controller.signal});
    window.addEventListener('message',event=>{
      const frame=$('funnel');
      if(event.source!==frame.contentWindow||event.origin!=='null'||event.data?.type!=='trw-chart-rendered')return;
      frame.classList.add('ready');
      $('funnel-fallback').classList.add('chart-text-summary');
    },{signal:controller.signal});
    const mapTimer=setInterval(updateMap,5000);
    const summaryTimer=setInterval(()=>{if(!$('modal').open)syncDashboard();},SUMMARY_INTERVAL_MS);
    return {
      refresh:syncDashboard,
      stop(){
        stopped=true;
        cache.selection=state.selection;
        cache.mapType=$('map-type').value;
        if(map&&mapBoundsSet)cache.mapView={center:map.getCenter(),zoom:map.getZoom()};
        controller.abort();
        clearInterval(mapTimer);
        clearInterval(summaryTimer);
        map?.remove();
        if($('modal').open)$('modal').close();
      }
    };

  }
})();

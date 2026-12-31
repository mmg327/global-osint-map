/* ==========================================================================
   Global Conflict Map — Clustered Mobile-First MapLibre GL JS Controller
   ========================================================================== */

(function () {
  'use strict';

  const PRESETS = {
    global:   { center: [22.0, 22.0],   zoom: 1.85, mobileZoom: 1.15, pitch: 0, bearing: 0 },
    americas: { center: [-77.5, 21.0],  zoom: 4.9,  mobileZoom: 4.0,  pitch: 0, bearing: 0 },
    ukraine:  { center: [33.5, 48.2],   zoom: 5.5,  mobileZoom: 4.5,  pitch: 0, bearing: 0 },
    mideast:  { center: [44.5, 26.5],   zoom: 4.4,  mobileZoom: 3.5,  pitch: 0, bearing: 0 },
    africa:   { center: [20.0, 8.5],    zoom: 3.6,  mobileZoom: 2.8,  pitch: 0, bearing: 0 },
    asia:     { center: [97.0, 23.5],   zoom: 4.0,  mobileZoom: 3.1,  pitch: 0, bearing: 0 },
  };

  const BASEMAP_LAYERS = {
    dark: ['esri-dark-base', 'esri-dark-ref'],
    satellite: ['esri-imagery', 'esri-ref-labels'],
    light: ['esri-light-base', 'esri-light-ref'],
  };

  const BASEMAP_BG = {
    dark: '#111317',
    satellite: '#0b0e13',
    light: '#e5e7eb',
  };

  function buildUnifiedStyle() {
    return {
      version: 8,
      name: 'Global Conflict Unified Cartography',
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        darkbase: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 16,
          attribution: 'Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap',
        },
        darkref: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 16,
          attribution: 'Reference © Esri',
        },
        esri: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
        },
        satlabels: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 18,
          attribution: 'Reference © Esri',
        },
        lightbase: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 16,
          attribution: 'Tiles © Esri',
        },
        lightref: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 16,
          attribution: 'Reference © Esri',
        },
        'terrain-dem': {
          type: 'raster-dem',
          tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          tileSize: 256,
          maxzoom: 14,
          encoding: 'terrarium',
          attribution: 'Elevation © AWS Open Data / Mapzen',
        },
        openfreemap: {
          type: 'vector',
          url: 'https://tiles.openfreemap.org/planet',
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': BASEMAP_BG.dark } },
        { id: 'esri-dark-base', type: 'raster', source: 'darkbase', layout: { visibility: 'visible' } },
        { id: 'esri-dark-ref', type: 'raster', source: 'darkref', layout: { visibility: 'visible' } },
        { id: 'esri-imagery', type: 'raster', source: 'esri', layout: { visibility: 'none' } },
        { id: 'esri-ref-labels', type: 'raster', source: 'satlabels', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.92 } },
        { id: 'esri-light-base', type: 'raster', source: 'lightbase', layout: { visibility: 'none' } },
        { id: 'esri-light-ref', type: 'raster', source: 'lightref', layout: { visibility: 'none' } },
        {
          id: 'terrain-hillshade',
          type: 'hillshade',
          source: 'terrain-dem',
          layout: { visibility: 'none' },
          paint: {
            'hillshade-exaggeration': 0.45,
            'hillshade-shadow-color': '#05080d',
            'hillshade-highlight-color': '#94a8c2',
            'hillshade-accent-color': '#1e2c3e',
          },
        },
        {
          id: '3d-buildings',
          type: 'fill-extrusion',
          source: 'openfreemap',
          'source-layer': 'building',
          minzoom: 12,
          layout: { visibility: 'none' },
          filter: ['!=', ['get', 'hide_3d'], true],
          paint: {
            'fill-extrusion-color': [
              'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8],
              0, '#243040', 25, '#33465d', 70, '#4d6584',
            ],
            'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 12, 0, 12.8, ['coalesce', ['get', 'render_height'], 8]],
            'fill-extrusion-base': ['interpolate', ['linear'], ['zoom'], 12, 0, 12.8, ['coalesce', ['get', 'render_min_height'], 0]],
            'fill-extrusion-opacity': 0.82,
          },
        },
      ],
    };
  }

  const CATEGORY_COLORS = {
    strike: '#e5484d',
    airspace: '#d97706',
    naval: '#0891b2',
    posture: '#3b82f6',
    diplomatic: '#ca8a04',
  };

  const CATEGORY_LABELS = {
    strike: 'Strike',
    airspace: 'Airspace',
    naval: 'Naval',
    posture: 'Force posture',
    diplomatic: 'Diplomatic',
    aircraft: 'Military aircraft',
    tfr: 'FAA TFR',
    gpsjam: 'GPS interference',
    seismic: 'Seismic',
    infrastructure: 'Strategic site',
  };

  const VERIFICATION_LABELS = {
    geolocated: 'Geolocated',
    osint_tracked: 'OSINT tracked',
    official_claim: 'Official claim',
    advisory: 'Advisory',
    automated_osint: 'Auto OSINT · Unverified',
  };

  const state = {
    basemap: 'dark',
    tilt3D: false,
    eventsData: null,
    airspaceData: null,
    aircraftData: null,
    tfrsData: null,
    iodaData: null,
    iodaSelectedCode: null,
    gpsjamData: null,
    seismicData: null,
    infraData: null,
    feedData: null,
    metaData: null,
    customGeoJSON: null,
    selectedId: null,
    filters: {
      theater: 'all',
      search: '',
      showAuto: true,
    },
    layerVisibility: {
      curated: true,
      automated: true,
      fir: true,
      aircraft: true,
      buildings3d: true,
      gpsjam: false,
      infrastructure: false,
      tfrs: false,
      seismic: false,
    },
    pulseMarkers: [],
    timelineOrder: [],
    timelineIndex: -1,
    tourTimer: null,
    interactionsBound: false,
    styleReady: false,
    mobileSheet: 'peek',
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function isMobileViewport() {
    return window.innerWidth <= 780;
  }

  function setMobileSheet(mode) {
    if (!['peek', 'half', 'full'].includes(mode)) return;
    state.mobileSheet = mode;
    const sb = $('#sidebar');
    if (sb) sb.setAttribute('data-sheet', mode);
    document.body.classList.toggle('sheet-expanded', mode !== 'peek');
    const cta = $('#mobile-sheet-cta');
    if (cta) {
      cta.textContent = mode === 'peek' ? 'Explore' : mode === 'half' ? 'Full' : 'Map';
    }
  }

  function getMapPadding(expectInspectorOpen = null) {
    if (isMobileViewport()) {
      return { top: 0, bottom: 0, left: 0, right: 0 };
    }
    const inspOpen =
      expectInspectorOpen !== null
        ? expectInspectorOpen
        : !$('#inspector')?.classList.contains('hidden');
    const sbOpen = !$('#sidebar')?.classList.contains('collapsed');
    return {
      top: 72,
      bottom: 58,
      left: sbOpen ? 396 : 24,
      right: inspOpen ? 404 : 64,
    };
  }

  function frameCenterForMobile(coords, targetZoom, shiftUpForBottomSheet = false) {
    if (!isMobileViewport() || !shiftUpForBottomSheet || !coords) return coords;
    const [lon, lat] = coords;
    const pxShift = Math.round(window.innerHeight * 0.24);
    const degPerPx = (360 / (512 * Math.pow(2, targetZoom))) * Math.cos((lat * Math.PI) / 180);
    return [lon, Math.max(-80, Math.min(80, lat - pxShift * degPerPx))];
  }

  function configureTouchInteractions() {
    map.touchZoomRotate.enable();
    if (state.tilt3D) {
      map.touchZoomRotate.enableRotation();
      if (map.touchPitch) map.touchPitch.enable();
    } else {
      map.touchZoomRotate.disableRotation();
      if (map.touchPitch) map.touchPitch.disable();
    }
  }

  function registerCustomMapIcons() {
    if (map.hasImage('mil-jet')) return;
    const size = 40;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.translate(size / 2, size / 2);
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(2.8, -5);
    ctx.lineTo(14, 3);
    ctx.lineTo(14, 6.2);
    ctx.lineTo(2.8, 3.2);
    ctx.lineTo(2.2, 10.5);
    ctx.lineTo(6.5, 13.5);
    ctx.lineTo(6.5, 15.5);
    ctx.lineTo(0, 13.6);
    ctx.lineTo(-6.5, 15.5);
    ctx.lineTo(-6.5, 13.5);
    ctx.lineTo(-2.2, 10.5);
    ctx.lineTo(-2.8, 3.2);
    ctx.lineTo(-14, 6.2);
    ctx.lineTo(-14, 3);
    ctx.lineTo(-2.8, -5);
    ctx.closePath();

    ctx.fillStyle = '#38bdf8';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#07131f';
    ctx.lineJoin = 'round';
    ctx.stroke();

    map.addImage('mil-jet', ctx.getImageData(0, 0, size, size), { pixelRatio: 2 });
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatUtcShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${months[d.getUTCMonth()]} ${d.getUTCDate()}, ${hh}:${mm}Z`;
  }

  function formatCoord(lon, lat) {
    const ns = lat >= 0 ? 'N' : 'S';
    const ew = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(4)}°${ns}, ${Math.abs(lon).toFixed(4)}°${ew}`;
  }

  function normalizeProps(rawProps) {
    const p = { ...rawProps };
    for (const key of ['sources', 'actors']) {
      if (typeof p[key] === 'string') {
        try {
          p[key] = JSON.parse(p[key]);
        } catch {
          p[key] = [];
        }
      }
    }
    return p;
  }

  async function fetchJsonSafe(url, fallback) {
    try {
      const res = await fetch(url);
      if (!res.ok) return fallback;
      return await res.json();
    } catch {
      return fallback;
    }
  }

  const map = new maplibregl.Map({
    container: 'map',
    style: buildUnifiedStyle(),
    center: PRESETS.global.center,
    zoom: PRESETS.global.zoom,
    pitch: 0,
    bearing: 0,
    maxPitch: 65,
    attributionControl: false,
  });

  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
  map.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

  map.on('mousemove', (e) => {
    const el = $('#coord-readout');
    if (el) el.textContent = formatCoord(e.lngLat.lng, e.lngLat.lat);
  });

  map.on('zoomend', () => {
    renderStrikePulseMarkers();
  });

  async function loadAllData(showSpin = false) {
    const icon = $('#btn-refresh .refresh-icon');
    if (showSpin && icon) icon.classList.add('spinning');

    const bust = `?t=${Date.now()}`;
    const emptyFC = { type: 'FeatureCollection', features: [] };
    try {
      const [eventsRes, airspaceRes, feedRes, metaRes, aircraft, tfrs, ioda, gpsjam, seismic, infra] = await Promise.all([
        fetch(`./data/events.geojson${bust}`),
        fetch(`./data/airspace.geojson${bust}`),
        fetch(`./data/feed.json${bust}`),
        fetch(`./data/meta.json${bust}`),
        fetchJsonSafe(`./data/aircraft.geojson${bust}`, emptyFC),
        fetchJsonSafe(`./data/tfrs.geojson${bust}`, emptyFC),
        fetchJsonSafe(`./data/ioda.json${bust}`, null),
        fetchJsonSafe(`./data/gpsjam.geojson${bust}`, emptyFC),
        fetchJsonSafe(`./data/seismic.geojson${bust}`, emptyFC),
        fetchJsonSafe(`./data/infrastructure.geojson${bust}`, emptyFC),
      ]);

      state.eventsData = await eventsRes.json();
      state.airspaceData = await airspaceRes.json();
      state.feedData = await feedRes.json();
      state.metaData = await metaRes.json();
      state.aircraftData = aircraft;
      state.tfrsData = tfrs;
      state.iodaData = ioda;
      state.gpsjamData = gpsjam;
      state.seismicData = seismic;
      state.infraData = infra;

      // Default IODA selection: first outage/degraded country, else UA
      if (!state.iodaSelectedCode && ioda?.countries?.length) {
        const flagged = ioda.countries.find((c) => c.status === 'outage' || c.status === 'degraded');
        state.iodaSelectedCode = flagged ? flagged.code : ioda.countries[0].code;
      }

      state.timelineOrder = (state.eventsData.features || [])
        .filter((f) => f.properties && f.properties.is_curated)
        .slice()
        .sort((a, b) => (b.properties.timestamp_utc || '').localeCompare(a.properties.timestamp_utc || ''));

      updateTelemetry();
      renderIodaWidget();
      renderIncidentList();
      renderTimelineList();
      renderLiveWire();
      syncMapSourcesAndLayers(true);
    } catch (err) {
      console.error('Failed to load global OSINT data:', err);
      if ($('#top-updated-meta')) $('#top-updated-meta').textContent = 'Load error';
    } finally {
      if (icon) icon.classList.remove('spinning');
    }
  }

  function updateTelemetry() {
    const m = state.metaData;
    if (!m) return;
    const acCount = state.aircraftData?.features?.length ?? m.counts?.military_aircraft ?? 0;
    const tfrCount = state.tfrsData?.features?.length ?? m.counts?.faa_tfrs ?? 0;
    const gpsCount = state.gpsjamData?.features?.length ?? m.counts?.gpsjam_hexes ?? 0;
    const seisCount = state.seismicData?.features?.length ?? m.counts?.seismic_events ?? 0;
    const infraCount = state.infraData?.features?.length ?? 24;
    const curCount = m.counts?.curated_features ?? 0;
    const wireCount = m.counts?.live_wire_items ?? 0;
    const updatedShort = formatUtcShort(m.last_refresh_utc);

    if ($('#stat-curated')) $('#stat-curated').textContent = curCount;
    if ($('#stat-aircraft')) $('#stat-aircraft').textContent = acCount;
    if ($('#stat-wire')) $('#stat-wire').textContent = wireCount;
    if ($('#stat-updated')) $('#stat-updated').textContent = updatedShort;
    if ($('#top-updated-meta')) $('#top-updated-meta').textContent = updatedShort;

    if ($('#qp-aircraft-count')) $('#qp-aircraft-count').textContent = acCount;
    if ($('#count-aircraft')) $('#count-aircraft').textContent = `${acCount} live`;
    if ($('#count-tfrs')) $('#count-tfrs').textContent = `${tfrCount} active`;
    if ($('#count-seismic')) $('#count-seismic').textContent = `${seisCount} events`;
    if ($('#count-infra')) $('#count-infra').textContent = `${infraCount} sites`;
    if ($('#count-gpsjam')) {
      const d = state.gpsjamData?.date ? ` · ${state.gpsjamData.date}` : '';
      $('#count-gpsjam').textContent = `${gpsCount} cells${d}`;
    }

    const mobileSummary = $('#mobile-sheet-summary');
    if (mobileSummary) {
      const degraded = (state.iodaData?.countries || []).filter((c) => c.status === 'outage' || c.status === 'degraded');
      const netTag = degraded.length
        ? ` · <strong style="color:#e5484d">${degraded.map((c) => c.code).join('/')} net</strong>`
        : '';
      mobileSummary.innerHTML = `<strong>${curCount}</strong> conflicts · <strong>${acCount}</strong> aircraft · <strong>${wireCount}</strong> wire${netTag}`;
    }

    const healthWrap = $('#health-badges');
    if (healthWrap && m.sources) {
      const labels = {
        global_rss: 'World RSS',
        gdelt_doc: 'GDELT Doc',
        adsb_mil: 'ADS-B Mil',
        faa_tfr: 'FAA TFR',
        ioda_global: 'IODA Net',
        gpsjam: 'GPSJam',
        usgs_seismic: 'USGS',
      };
      healthWrap.innerHTML = Object.entries(m.sources)
        .map(([k, v]) => {
          const cls = `health-pill health-pill--${v.status || 'unconfigured'}`;
          const detail = v.status === 'ok' ? `${v.count}` : v.status;
          return `<span class="${cls}" title="${escHtml(v.error || 'Operational')}">${escHtml(labels[k] || k)}: ${escHtml(detail)}</span>`;
        })
        .join('');
    }
  }

  function buildSparklinePath(points, width, height, padY = 6) {
    if (!Array.isArray(points) || points.length < 2) return '';
    const vals = points.map((p) => Number(p.v)).filter((v) => Number.isFinite(v));
    if (vals.length < 2) return '';
    const maxV = Math.max(...vals, 1);
    const span = Math.max(maxV, 1e-6);
    const usableH = height - padY * 2;
    return points
      .map((pt, i) => {
        const x = (i / (points.length - 1)) * width;
        const y = height - padY - (Number(pt.v) / span) * usableH;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }

  function renderIodaWidget() {
    const strip = $('#ioda-country-strip');
    const titleEl = $('#ioda-selected-title');
    const badge = $('#ioda-status-badge');
    const extLink = $('#ioda-ext-link');
    const chartWrap = $('#ioda-sparkline');
    const metrics = $('#ioda-metrics');
    const doc = state.iodaData;
    if (!strip || !badge || !chartWrap || !metrics) return;

    const countries = doc?.countries || [];
    if (!countries.length) {
      badge.className = 'ioda-badge ioda-badge--unknown';
      badge.textContent = 'Unavailable';
      chartWrap.innerHTML = '<span style="font-size:11px;color:var(--text-muted)">No IODA telemetry cached</span>';
      return;
    }

    strip.innerHTML = countries
      .map((c) => {
        const active = c.code === state.iodaSelectedCode ? ' active' : '';
        return `<button type="button" class="ioda-cc-btn${active}" data-cc="${escHtml(c.code)}" title="${escHtml(c.name)} (${escHtml(c.status)})"><i class="cc-dot cc-dot--${escHtml(c.status)}"></i>${escHtml(c.code)}</button>`;
      })
      .join('');

    strip.querySelectorAll('.ioda-cc-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.iodaSelectedCode = btn.getAttribute('data-cc');
        renderIodaWidget();
      });
    });

    const cur = countries.find((c) => c.code === state.iodaSelectedCode) || countries[0];
    if (titleEl) titleEl.textContent = `${cur.name} internet (48h)`;
    if (extLink && cur.dashboard_url) extLink.href = cur.dashboard_url;

    const st = cur.status || 'unknown';
    badge.className = `ioda-badge ioda-badge--${st}`;
    badge.textContent =
      st === 'nominal' ? 'Nominal' : st === 'degraded' ? 'Degraded' : st === 'outage' ? 'Outage' : 'Unavailable';

    const bgp = cur.signals?.bgp || {};
    const ping = cur.signals?.ping_slash24 || {};
    const W = 280;
    const H = 48;
    const bgpPath = buildSparklinePath(bgp.points || [], W, H, 6);
    const pingPath = buildSparklinePath(ping.points || [], W, H, 6);

    chartWrap.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="48-hour ${escHtml(cur.name)} connectivity sparkline">
        <line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="rgba(128,138,152,0.18)" stroke-dasharray="3,3" stroke-width="1" />
        ${bgpPath ? `<path d="${bgpPath}" fill="none" stroke="#10b981" stroke-width="1.9" stroke-linecap="round" />` : ''}
        ${pingPath ? `<path d="${pingPath}" fill="none" stroke="#38bdf8" stroke-width="1.7" stroke-linecap="round" stroke-opacity="0.9" />` : ''}
      </svg>
    `;

    const fmtDelta = (d) => (typeof d === 'number' ? `${d >= 0 ? '+' : ''}${d.toFixed(0)}%` : '');
    const bgpVal = bgp.latest != null ? `${Math.round(bgp.latest)} (${fmtDelta(bgp.delta_pct)})` : '—';
    const pingVal = ping.latest != null ? `${Math.round(ping.latest)} (${fmtDelta(ping.delta_pct)})` : '—';

    metrics.innerHTML = `
      <span><i class="ioda-dot" style="background:#10b981"></i>BGP <strong>${escHtml(bgpVal)}</strong></span>
      <span><i class="ioda-dot" style="background:#38bdf8"></i>Ping <strong>${escHtml(pingVal)}</strong></span>
      <span>Alerts <strong>${escHtml(cur.alerts_count ?? 0)}</strong></span>
    `;
  }

  function getFilteredEvents() {
    const all = state.eventsData?.features || [];
    const q = state.filters.search.trim().toLowerCase();
    const filtered = all.filter((f) => {
      const p = f.properties || {};
      if (!state.layerVisibility.curated && p.is_curated) return false;
      if ((!state.filters.showAuto || !state.layerVisibility.automated) && !p.is_curated) return false;
      if (state.filters.theater !== 'all' && p.theater !== state.filters.theater) return false;
      if (q) {
        const hay = [
          p.title,
          p.location_name,
          p.theater,
          p.summary,
          p.counter_claim,
          ...(Array.isArray(p.actors) ? p.actors : []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return filtered.sort((a, b) => {
      const ca = a.properties?.is_curated ? 1 : 0;
      const cb = b.properties?.is_curated ? 1 : 0;
      if (ca !== cb) return cb - ca;
      return (b.properties?.timestamp_utc || '').localeCompare(a.properties?.timestamp_utc || '');
    });
  }

  function renderIncidentList() {
    const container = $('#incident-list');
    if (!container) return;
    const items = getFilteredEvents();
    if (!items.length) {
      container.innerHTML = `<div class="empty-state">No incidents match your current filter.</div>`;
      return;
    }

    container.innerHTML = items
      .map((f) => {
        const p = f.properties;
        const selectedCls = p.id === state.selectedId ? ' selected' : '';
        const catLabel = CATEGORY_LABELS[p.category] || p.category;
        const verLabel = VERIFICATION_LABELS[p.verification] || p.verification;
        return `
          <button type="button" class="event-card${selectedCls}" data-event-id="${escHtml(p.id)}">
            <div class="card-meta">
              <span class="card-kicker">
                <i class="kicker-dot kicker-dot--${escHtml(p.category)}"></i>
                <span>${escHtml(catLabel)} · ${escHtml(verLabel)}</span>
              </span>
              <span class="card-time">${escHtml(formatUtcShort(p.timestamp_utc))}</span>
            </div>
            <h3 class="card-title">${escHtml(p.title)}</h3>
            <div class="card-loc">${escHtml(p.location_name)}</div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('.event-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-event-id');
        const feat = (state.eventsData?.features || []).find((x) => x.properties.id === id);
        if (feat) {
          if (isMobileViewport()) setMobileSheet('peek');
          selectFeature(feat, { fly: true });
        }
      });
    });
  }

  function renderTimelineList() {
    const container = $('#timeline-list');
    const counter = $('#timeline-counter');
    if (!container) return;
    const items = state.timelineOrder;
    if (counter) counter.textContent = `${Math.max(0, state.timelineIndex + 1)} / ${items.length}`;

    container.innerHTML = items
      .map((f, idx) => {
        const p = f.properties;
        const selectedCls = idx === state.timelineIndex ? ' selected' : '';
        const catLabel = CATEGORY_LABELS[p.category] || p.category;
        return `
          <button type="button" class="event-card${selectedCls}" data-tl-index="${idx}">
            <div class="card-meta">
              <span class="card-kicker">
                <i class="kicker-dot kicker-dot--${escHtml(p.category)}"></i>
                <span>#${idx + 1} · ${escHtml(catLabel)}</span>
              </span>
              <span class="card-time">${escHtml(formatUtcShort(p.timestamp_utc))}</span>
            </div>
            <h3 class="card-title">${escHtml(p.title)}</h3>
            <div class="card-loc">${escHtml(p.location_name)}</div>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('.event-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        stopTour();
        const idx = Number(btn.getAttribute('data-tl-index'));
        if (isMobileViewport()) setMobileSheet('peek');
        jumpToTimeline(idx);
      });
    });
  }

  function jumpToTimeline(idx) {
    if (!state.timelineOrder.length) return;
    const bounded = (idx + state.timelineOrder.length) % state.timelineOrder.length;
    state.timelineIndex = bounded;
    const feat = state.timelineOrder[bounded];
    selectFeature(feat, { fly: true });
    renderTimelineList();
  }

  function stopTour() {
    if (state.tourTimer) {
      clearInterval(state.tourTimer);
      state.tourTimer = null;
    }
    const playBtn = $('#tl-play');
    if (playBtn) playBtn.textContent = 'Play tour';
  }

  function toggleTour() {
    if (state.tourTimer) {
      stopTour();
      return;
    }
    const playBtn = $('#tl-play');
    if (playBtn) playBtn.textContent = 'Pause tour';
    if (isMobileViewport()) setMobileSheet('peek');
    jumpToTimeline(state.timelineIndex < 0 ? 0 : state.timelineIndex + 1);
    state.tourTimer = setInterval(() => {
      if (state.timelineIndex >= state.timelineOrder.length - 1) {
        stopTour();
        return;
      }
      jumpToTimeline(state.timelineIndex + 1);
    }, 5500);
  }

  function renderLiveWire() {
    const container = $('#wire-list');
    if (!container) return;
    const items = state.feedData?.items || [];
    if (!items.length) {
      container.innerHTML = `<div class="empty-state">No global wire dispatches cached yet. Feeds refresh every 30 minutes.</div>`;
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const hasGeo = Array.isArray(item.coordinates) && item.coordinates.length === 2;
        const cat = item.category || 'posture';
        const catLabel = CATEGORY_LABELS[cat] || cat;
        return `
          <article class="wire-card">
            <div class="card-meta">
              <span class="card-kicker">
                <i class="kicker-dot kicker-dot--${escHtml(cat)}"></i>
                <span>${escHtml(catLabel)}</span>
              </span>
              <span class="card-time">${escHtml(formatUtcShort(item.timestamp_utc))}</span>
            </div>
            <a href="${escHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escHtml(item.title)}</a>
            <div class="wire-footer">
              <span>${escHtml(item.source || item.feed || 'Open source')}</span>
              ${
                hasGeo
                  ? `<button type="button" class="fly-mini" data-lon="${item.coordinates[0]}" data-lat="${item.coordinates[1]}">Locate · ${escHtml(item.location_name || 'Map')}</button>`
                  : `<span>Global</span>`
              }
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('.fly-mini').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lon = Number(btn.getAttribute('data-lon'));
        const lat = Number(btn.getAttribute('data-lat'));
        if (isMobileViewport()) setMobileSheet('peek');
        map.flyTo({ center: [lon, lat], zoom: 7.2, padding: getMapPadding(false), duration: 1100 });
      });
    });
  }

  function selectFeature(feature, { fly = true } = {}) {
    const p = normalizeProps(feature.properties || {});
    state.selectedId = p.id || null;
    renderIncidentList();

    const coords = feature.geometry?.type === 'Point' ? feature.geometry.coordinates : null;
    showInspector(p, coords);

    if (fly && coords) {
      const targetZoom = Math.max(map.getZoom(), p.is_curated ? 6.8 : 7.5);
      map.flyTo({
        center: frameCenterForMobile(coords, targetZoom, true),
        zoom: targetZoom,
        pitch: state.tilt3D ? 54 : 0,
        padding: getMapPadding(true),
        duration: 1150,
      });
    }
  }

  function showInspector(p, coords) {
    const inspector = $('#inspector');
    const badges = $('#inspector-badges');
    const body = $('#inspector-body');
    if (!inspector || !badges || !body) return;

    const cat = p.category || 'airspace';
    const catLabel = CATEGORY_LABELS[cat] || cat;
    const verLabel = VERIFICATION_LABELS[p.verification] || p.status || 'Report';
    badges.innerHTML = `
      <span class="pill-tag"><i class="kicker-dot kicker-dot--${escHtml(cat)}"></i>${escHtml(catLabel)}</span>
      <span class="pill-tag">${escHtml(verLabel)}</span>
    `;

    const coordStr = coords ? formatCoord(coords[0], coords[1]) : 'Polygon / Regional area';
    const rawCoords = coords ? `${coords[1].toFixed(5)}, ${coords[0].toFixed(5)}` : '';

    const sourcesHtml = Array.isArray(p.sources) && p.sources.length
      ? `<div class="insp-section">
           <h3>Sources &amp; references</h3>
           <ul class="source-list">
             ${p.sources
               .map(
                 (s) =>
                   `<li><a href="${escHtml(s.url)}" target="_blank" rel="noopener noreferrer"><span>${escHtml(s.name)}</span><span>↗</span></a></li>`
               )
               .join('')}
           </ul>
         </div>`
      : '';

    body.innerHTML = `
      <h2 class="insp-title">${escHtml(p.title || p.name)}</h2>
      <div class="insp-grid">
        <div class="insp-kv">
          <span class="insp-k">Time (UTC)</span>
          <span class="insp-v">${escHtml(p.timestamp_utc ? formatUtcShort(p.timestamp_utc) : p.effective_window || 'Active')}</span>
        </div>
        <div class="insp-kv">
          <span class="insp-k">Coordinates</span>
          <span class="insp-v${coords ? ' insp-v--mono' : ''}">${escHtml(coordStr)}</span>
        </div>
        <div class="insp-kv insp-kv--full">
          <span class="insp-k">Location / Sector</span>
          <span class="insp-v">${escHtml(p.location_name || p.notam || 'Global theater')}</span>
        </div>
        ${p.local_time_note ? `<div class="insp-kv insp-kv--full"><span class="insp-k">Details</span><span class="insp-v">${escHtml(p.local_time_note)}</span></div>` : ''}
        ${p.altitude ? `<div class="insp-kv insp-kv--full"><span class="insp-k">Telemetry / Scope</span><span class="insp-v">${escHtml(p.altitude)}</span></div>` : ''}
      </div>
      ${
        coords
          ? `<div class="insp-actions">
               <button type="button" class="btn-soft" id="insp-zoom-btn">Zoom in</button>
               <button type="button" class="btn-soft" id="insp-copy-btn">Copy coords</button>
             </div>`
          : ''
      }
      <div class="insp-section">
        <h3>Summary</h3>
        <p>${escHtml(p.summary || '')}</p>
      </div>
      ${p.counter_claim ? `<div class="insp-section insp-callout"><h3>Official responses &amp; verification context</h3><p>${escHtml(p.counter_claim)}</p></div>` : ''}
      ${p.casualties ? `<div class="insp-section"><h3>Reported impact</h3><p>${escHtml(p.casualties)}</p></div>` : ''}
      ${sourcesHtml}
    `;

    inspector.classList.remove('hidden');
    document.body.classList.add('inspector-open');

    if (coords) {
      $('#insp-zoom-btn')?.addEventListener('click', () => {
        const z = 11.5;
        map.flyTo({
          center: frameCenterForMobile(coords, z, true),
          zoom: z,
          pitch: state.tilt3D ? 56 : 0,
          padding: getMapPadding(true),
          duration: 950,
        });
      });
      const copyBtn = $('#insp-copy-btn');
      copyBtn?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(rawCoords);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => (copyBtn.textContent = 'Copy coords'), 1400);
        } catch {
          copyBtn.textContent = rawCoords;
        }
      });
    }
  }

  function clearPulseMarkers() {
    state.pulseMarkers.forEach((m) => m.remove());
    state.pulseMarkers = [];
  }

  function renderStrikePulseMarkers() {
    clearPulseMarkers();
    // Only show pulsing strike markers once zoomed past global cluster level so overview stays ultra-clean
    if (!state.layerVisibility.curated || !state.eventsData || map.getZoom() < 5.6) return;

    const curatedStrikes = getFilteredEvents().filter(
      (f) => f.properties.is_curated && f.properties.category === 'strike'
    );

    for (const feat of curatedStrikes) {
      const el = document.createElement('div');
      el.className = 'strike-pulse';
      el.title = feat.properties.title;
      el.innerHTML = '<span class="strike-pulse-core"></span>';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        selectFeature(feat, { fly: true });
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(feat.geometry.coordinates)
        .addTo(map);
      state.pulseMarkers.push(marker);
    }
  }

  function syncMapSourcesAndLayers(force = false) {
    if ((!force && !state.styleReady && !map.isStyleLoaded()) || !state.eventsData || !state.airspaceData) {
      return;
    }

    registerCustomMapIcons();

    const emptyFC = { type: 'FeatureCollection', features: [] };
    const filteredGeoJSON = { type: 'FeatureCollection', features: getFilteredEvents() };

    // 0. Global GPSJam H3 Interference Hexes (Off by default)
    const gpsjamFC = state.gpsjamData || emptyFC;
    if (!map.getSource('gpsjam')) {
      map.addSource('gpsjam', { type: 'geojson', data: gpsjamFC });
      map.addLayer({
        id: 'gpsjam-fill',
        type: 'fill',
        source: 'gpsjam',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': ['match', ['get', 'severity'], 'high', '#dc2626', '#f59e0b'],
          'fill-opacity': ['match', ['get', 'severity'], 'high', 0.36, 0.24],
        },
      });
      map.addLayer({
        id: 'gpsjam-outline',
        type: 'line',
        source: 'gpsjam',
        layout: { visibility: 'none' },
        paint: {
          'line-color': ['match', ['get', 'severity'], 'high', '#f87171', '#fbbf24'],
          'line-width': 0.8,
          'line-opacity': 0.5,
        },
      });
    } else {
      map.getSource('gpsjam').setData(gpsjamFC);
    }

    // 1. Global Conflict Airspace Advisories (EASA CZIB / FAA FIRs)
    if (!map.getSource('airspace')) {
      map.addSource('airspace', { type: 'geojson', data: state.airspaceData });
      map.addLayer({
        id: 'fir-fill',
        type: 'fill',
        source: 'airspace',
        paint: { 'fill-color': '#d97706', 'fill-opacity': 0.08 },
      });
      map.addLayer({
        id: 'fir-outline',
        type: 'line',
        source: 'airspace',
        paint: { 'line-color': '#f59e0b', 'line-width': 1.6, 'line-dasharray': [5, 4], 'line-opacity': 0.78 },
      });
    } else {
      map.getSource('airspace').setData(state.airspaceData);
    }

    // 1b. U.S. FAA TFR Polygons (Off by default globally)
    const tfrsFC = state.tfrsData || emptyFC;
    if (!map.getSource('tfrs')) {
      map.addSource('tfrs', { type: 'geojson', data: tfrsFC });
      map.addLayer({
        id: 'tfr-fill',
        type: 'fill',
        source: 'tfrs',
        layout: { visibility: 'none' },
        paint: { 'fill-color': '#ea580c', 'fill-opacity': 0.14 },
      });
      map.addLayer({
        id: 'tfr-outline',
        type: 'line',
        source: 'tfrs',
        layout: { visibility: 'none' },
        paint: { 'line-color': '#fb923c', 'line-width': 1.6, 'line-dasharray': [3, 2], 'line-opacity': 0.88 },
      });
    } else {
      map.getSource('tfrs').setData(tfrsFC);
    }

    // 1c. Global Strategic Chokepoints & Bases (Off by default)
    const infraFC = state.infraData || emptyFC;
    if (!map.getSource('infrastructure')) {
      map.addSource('infrastructure', { type: 'geojson', data: infraFC });
      map.addLayer({
        id: 'infra-points',
        type: 'circle',
        source: 'infrastructure',
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 4, 8, 6.5],
          'circle-color': [
            'match', ['get', 'facility_type'],
            'chokepoint', '#f59e0b',
            'naval', '#14b8a6',
            'energy', '#eab308',
            'us_base', '#60a5fa',
            '#94a3b8',
          ],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#111317',
        },
      });
      map.addLayer({
        id: 'infra-labels',
        type: 'symbol',
        source: 'infrastructure',
        minzoom: 4.5,
        layout: {
          visibility: 'none',
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-max-width': 12,
        },
        paint: {
          'text-color': '#e2e8f0',
          'text-halo-color': 'rgba(14, 17, 22, 0.9)',
          'text-halo-width': 1.3,
        },
      });
    } else {
      map.getSource('infrastructure').setData(infraFC);
    }

    // 1d. Global USGS M4.8+ Seismic Feed (Off by default)
    const seismicFC = state.seismicData || emptyFC;
    if (!map.getSource('seismic')) {
      map.addSource('seismic', { type: 'geojson', data: seismicFC });
      map.addLayer({
        id: 'seismic-ring',
        type: 'circle',
        source: 'seismic',
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['coalesce', ['get', 'mag'], 4.8], 4.8, 9, 6.0, 16, 7.5, 24],
          'circle-color': 'rgba(20, 184, 166, 0.14)',
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#2dd4bf',
        },
      });
      map.addLayer({
        id: 'seismic-core',
        type: 'circle',
        source: 'seismic',
        layout: { visibility: 'none' },
        paint: { 'circle-radius': 4, 'circle-color': '#2dd4bf', 'circle-stroke-width': 1.4, 'circle-stroke-color': '#111317' },
      });
    } else {
      map.getSource('seismic').setData(seismicFC);
    }

    // 2. Global Clustered OSINT Events Source
    if (!map.getSource('events')) {
      map.addSource('events', {
        type: 'geojson',
        data: filteredGeoJSON,
        cluster: true,
        clusterMaxZoom: 5,
        clusterRadius: 42,
      });

      // Cluster bubbles
      map.addLayer({
        id: 'events-clusters',
        type: 'circle',
        source: 'events',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': ['step', ['get', 'point_count'], '#e5484d', 6, '#dc2626', 14, '#b91c1c'],
          'circle-radius': ['step', ['get', 'point_count'], 15, 6, 19, 14, 23],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': 'rgba(255, 255, 255, 0.9)',
          'circle-opacity': 0.92,
        },
      });

      map.addLayer({
        id: 'events-cluster-count',
        type: 'symbol',
        source: 'events',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
        },
        paint: { 'text-color': '#ffffff' },
      });

      // Unclustered Auto OSINT pins
      map.addLayer({
        id: 'events-auto-ring',
        type: 'circle',
        source: 'events',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'is_curated'], false]],
        paint: {
          'circle-radius': 6.5,
          'circle-color': 'rgba(249, 115, 22, 0.24)',
          'circle-stroke-width': 1.7,
          'circle-stroke-color': '#fb923c',
        },
      });

      // Unclustered Curated pins
      map.addLayer({
        id: 'events-curated-glow',
        type: 'circle',
        source: 'events',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'is_curated'], true]],
        paint: {
          'circle-radius': 12,
          'circle-color': [
            'match', ['get', 'category'],
            'strike', CATEGORY_COLORS.strike,
            'airspace', CATEGORY_COLORS.airspace,
            'naval', CATEGORY_COLORS.naval,
            'posture', CATEGORY_COLORS.posture,
            'diplomatic', CATEGORY_COLORS.diplomatic,
            '#94a3b8',
          ],
          'circle-opacity': 0.24,
        },
      });

      map.addLayer({
        id: 'events-curated-core',
        type: 'circle',
        source: 'events',
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'is_curated'], true]],
        paint: {
          'circle-radius': 6.5,
          'circle-color': [
            'match', ['get', 'category'],
            'strike', CATEGORY_COLORS.strike,
            'airspace', CATEGORY_COLORS.airspace,
            'naval', CATEGORY_COLORS.naval,
            'posture', CATEGORY_COLORS.posture,
            'diplomatic', CATEGORY_COLORS.diplomatic,
            '#94a3b8',
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
        },
      });
    } else {
      map.getSource('events').setData(filteredGeoJSON);
    }

    // 3. Global Live Military Aviation (ADS-B via adsb.fi)
    const aircraftFC = state.aircraftData || emptyFC;
    if (!map.getSource('aircraft')) {
      map.addSource('aircraft', { type: 'geojson', data: aircraftFC });
      map.addLayer({
        id: 'aircraft-icons',
        type: 'symbol',
        source: 'aircraft',
        layout: {
          'icon-image': 'mil-jet',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 1.5, 0.48, 6, 0.72, 9, 0.9],
          'icon-rotate': ['coalesce', ['get', 'track'], 0],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
      map.addLayer({
        id: 'aircraft-labels',
        type: 'symbol',
        source: 'aircraft',
        minzoom: 7.0,
        layout: {
          'text-field': ['concat', ['get', 'callsign'], ' · ', ['get', 'aircraft_type']],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10.5,
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#bae6fd',
          'text-halo-color': 'rgba(7, 14, 24, 0.92)',
          'text-halo-width': 1.4,
        },
      });
    } else {
      map.getSource('aircraft').setData(aircraftFC);
    }

    bindLayerInteractions();
    if (state.customGeoJSON) addOrUpdateCustomOverlay(state.customGeoJSON);
    applyLayerVisibility();
    renderStrikePulseMarkers();
  }

  function inspectAircraft(feat) {
    const p = feat.properties || {};
    const coords = feat.geometry?.coordinates || null;
    const speedStr = p.groundspeed_kt != null ? `${p.groundspeed_kt} kt` : 'Unknown';
    const trackStr = p.track != null ? `${Math.round(Number(p.track))}°` : '—';
    showInspector(
      {
        title: `${p.callsign || 'Military Aircraft'} (${p.aircraft_type || 'MIL'})`,
        category: 'aircraft',
        verification: 'osint_tracked',
        timestamp_utc: p.timestamp_utc,
        location_name: `${p.description || 'Military / State Aircraft'}${p.registration ? ` · Reg ${p.registration}` : ''}`,
        altitude: `${p.altitude_display || 'Unknown'} · GS ${speedStr} · HDG ${trackStr}`,
        local_time_note: `ICAO Hex: ${(p.hex || '').toUpperCase()}${p.squawk ? ` · Squawk ${p.squawk}` : ''}`,
        summary: 'Live open-source global military/state Mode-S & ADS-B transponder broadcast ingested from adsb.fi. Transponder presence alone does not confirm mission.',
        sources: p.tracking_url ? [{ name: 'Track Live on globe.adsb.fi', url: p.tracking_url }] : [],
      },
      coords
    );
  }

  function inspectTfr(feat) {
    const p = feat.properties || {};
    showInspector(
      {
        title: p.title || `FAA TFR ${p.notam_id || ''}`,
        category: 'tfr',
        verification: 'advisory',
        location_name: `${p.facility || 'FAA'}${p.state ? ` · ${p.state}` : ''} (${p.tfr_type || 'SECURITY'})`,
        effective_window: p.creation_date ? `Issued ${p.creation_date}` : 'Active FAA TFR',
        summary: p.description || 'Active U.S. FAA Temporary Flight Restriction polygon.',
        sources: p.faa_url ? [{ name: `FAA TFR Detail (${p.notam_id || 'NOTAM'})`, url: p.faa_url }] : [],
      },
      null
    );
  }

  function inspectGpsJam(feat) {
    const p = feat.properties || {};
    const coords = p.center_lon != null && p.center_lat != null ? [Number(p.center_lon), Number(p.center_lat)] : null;
    showInspector(
      {
        title: `GPS / GNSS Jamming Cell (${p.pct_bad ?? 0}% degraded)`,
        category: 'gpsjam',
        verification: 'osint_tracked',
        effective_window: p.date ? `Daily UTC Grid · ${p.date}` : 'Daily UTC Grid',
        location_name: `H3 Res-4 Hex ${p.hex || ''}`,
        local_time_note: `${p.bad_aircraft ?? 0} degraded of ${p.total_aircraft ?? 0} aircraft (${p.good_aircraft ?? 0} nominal)`,
        summary: 'Derived from commercial aircraft ADS-B Navigation Integrity Category (NIC) reports via GPSJam.org. Elevated percentages indicate electronic warfare / GPS jamming or RF interference.',
        sources: p.source_url ? [{ name: 'View Cell on GPSJam.org', url: p.source_url }] : [],
      },
      coords
    );
  }

  function inspectInfrastructure(feat) {
    const p = feat.properties || {};
    const coords = feat.geometry?.coordinates || null;
    showInspector(
      {
        title: p.name || 'Strategic Site',
        category: 'infrastructure',
        verification: 'geolocated',
        effective_window: p.facility_type || 'Strategic',
        location_name: p.location_name || 'Global',
        local_time_note: p.country ? `Region: ${p.country}` : '',
        summary: p.summary || '',
        sources: [],
      },
      coords
    );
  }

  function inspectSeismic(feat) {
    const p = feat.properties || {};
    const coords = feat.geometry?.coordinates || null;
    showInspector(
      {
        title: p.title || `M${p.mag ?? '?'} Seismic Event`,
        category: 'seismic',
        verification: 'automated_osint',
        timestamp_utc: p.timestamp_utc,
        location_name: p.place || 'Global',
        altitude: p.depth_km != null ? `Depth: ${p.depth_km} km · Type: ${p.event_type || 'earthquake'}` : `Type: ${p.event_type || 'earthquake'}`,
        summary: 'Automated M4.8+ seismic event ingested from the USGS Earthquake Hazards feed (7-day global window).',
        sources: p.source_url ? [{ name: 'USGS Event Page', url: p.source_url }] : [],
      },
      coords
    );
  }

  function bindLayerInteractions() {
    if (state.interactionsBound) return;
    state.interactionsBound = true;

    const allInteractivePoints = [
      'events-clusters',
      'events-curated-core',
      'aircraft-icons',
      'seismic-core',
      'infra-points',
      'events-auto-ring',
    ];

    allInteractivePoints.forEach((layerId) => {
      map.on('mouseenter', layerId, () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', layerId, () => { map.getCanvas().style.cursor = ''; });
    });

    // Click cluster -> smoothly zoom to expand
    map.on('click', 'events-clusters', async (e) => {
      if (!e.features || !e.features.length) return;
      const feat = e.features[0];
      const clusterId = feat.properties.cluster_id;
      try {
        const zoom = await map.getSource('events').getClusterExpansionZoom(clusterId);
        map.easeTo({
          center: feat.geometry.coordinates,
          zoom: Math.min(zoom + 0.6, 10),
          padding: getMapPadding(false),
          duration: 750,
        });
      } catch {
        map.easeTo({ center: feat.geometry.coordinates, zoom: map.getZoom() + 2, duration: 700 });
      }
    });

    ['events-curated-core', 'events-auto-ring'].forEach((layerId) => {
      map.on('click', layerId, (e) => {
        if (!e.features || !e.features.length) return;
        const clicked = e.features[0];
        const id = clicked.properties?.id;
        const fullFeat = (state.eventsData?.features || []).find((f) => f.properties.id === id) || clicked;
        selectFeature(fullFeat, { fly: true });
      });
    });

    map.on('click', 'aircraft-icons', (e) => {
      if (!e.features || !e.features.length) return;
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: ['events-clusters', 'events-curated-core'].filter((id) => map.getLayer(id)),
      });
      if (topHits.length) return;
      inspectAircraft(e.features[0]);
    });

    map.on('click', 'infra-points', (e) => {
      if (!e.features || !e.features.length) return;
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: ['events-clusters', 'events-curated-core', 'aircraft-icons', 'events-auto-ring'].filter((id) => map.getLayer(id)),
      });
      if (topHits.length) return;
      inspectInfrastructure(e.features[0]);
    });

    map.on('click', 'seismic-core', (e) => {
      if (!e.features || !e.features.length) return;
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: ['events-clusters', 'events-curated-core', 'aircraft-icons'].filter((id) => map.getLayer(id)),
      });
      if (topHits.length) return;
      inspectSeismic(e.features[0]);
    });

    const clickablePolyLayers = ['tfr-fill', 'gpsjam-fill', 'fir-fill'];
    clickablePolyLayers.forEach((layerId) => {
      map.on('click', layerId, (e) => {
        const pointHits = map.queryRenderedFeatures(e.point, {
          layers: allInteractivePoints.filter((id) => map.getLayer(id)),
        });
        if (pointHits.length) return;
        const priorityIdx = clickablePolyLayers.indexOf(layerId);
        const higherPolys = clickablePolyLayers.slice(0, priorityIdx).filter((id) => map.getLayer(id));
        if (higherPolys.length && map.queryRenderedFeatures(e.point, { layers: higherPolys }).length) return;
        if (!e.features || !e.features.length) return;
        const feat = e.features[0];
        if (layerId === 'tfr-fill') inspectTfr(feat);
        else if (layerId === 'gpsjam-fill') inspectGpsJam(feat);
        else showInspector(normalizeProps(feat.properties), null);
      });
    });
  }

  function syncQuickLayerButtons() {
    const syncPair = (btnSel, key) => {
      const btn = $(btnSel);
      if (btn) {
        btn.classList.toggle('active', state.layerVisibility[key]);
        btn.setAttribute('aria-pressed', String(state.layerVisibility[key]));
      }
      const cb = document.querySelector(`[data-layer="${key}"]`);
      if (cb) cb.checked = state.layerVisibility[key];
    };
    syncPair('#btn-quick-fir', 'fir');
    syncPair('#btn-quick-aircraft', 'aircraft');
    syncPair('#btn-quick-gpsjam', 'gpsjam');
  }

  function applyLayerVisibility() {
    const setVis = (ids, visible) => {
      ids.forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
      });
    };

    const show3D = state.tilt3D && state.layerVisibility.buildings3d;
    const anyEvents = state.layerVisibility.curated || (state.layerVisibility.automated && state.filters.showAuto);
    setVis(['events-clusters', 'events-cluster-count'], anyEvents);
    setVis(['events-curated-glow', 'events-curated-core'], state.layerVisibility.curated);
    setVis(['events-auto-ring'], state.layerVisibility.automated && state.filters.showAuto);
    setVis(['aircraft-icons', 'aircraft-labels'], state.layerVisibility.aircraft);
    setVis(['tfr-fill', 'tfr-outline'], state.layerVisibility.tfrs);
    setVis(['seismic-ring', 'seismic-core'], state.layerVisibility.seismic);
    setVis(['infra-points', 'infra-labels'], state.layerVisibility.infrastructure);
    setVis(['gpsjam-fill', 'gpsjam-outline'], state.layerVisibility.gpsjam);
    setVis(['fir-fill', 'fir-outline'], state.layerVisibility.fir);
    setVis(['terrain-hillshade', '3d-buildings'], show3D);
    syncQuickLayerButtons();

    try {
      map.setTerrain(show3D ? { source: 'terrain-dem', exaggeration: 1.8 } : null);
    } catch (err) {
      console.warn('Terrain toggle warning:', err);
    }
  }

  function update3DBuildingPalette(mode) {
    if (!map.getLayer('3d-buildings')) return;
    const ramp = mode === 'light'
      ? ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#cbd5e1', 25, '#94a3b8', 70, '#64748b']
      : ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8], 0, '#243040', 25, '#33465d', 70, '#4d6584'];
    map.setPaintProperty('3d-buildings', 'fill-extrusion-color', ramp);
  }

  function set3DView(enabled) {
    state.tilt3D = enabled;
    $('#btn-tilt')?.setAttribute('aria-pressed', String(enabled));
    applyLayerVisibility();
    configureTouchInteractions();
    try {
      if (typeof map.setSky === 'function') {
        map.setSky(
          enabled
            ? {
                'sky-color': state.basemap === 'light' ? '#a6c8eb' : '#0b1422',
                'horizon-color': state.basemap === 'light' ? '#dbe7f3' : '#1b293d',
                'sky-horizon-blend': 0.55,
              }
            : undefined
        );
      }
    } catch {}
    map.easeTo({ pitch: enabled ? 56 : 0, bearing: enabled ? -16 : 0, duration: 850 });
  }

  function addOrUpdateCustomOverlay(geojson) {
    if (!state.styleReady && !map.isStyleLoaded()) return;
    if (!map.getSource('custom-overlay')) {
      map.addSource('custom-overlay', { type: 'geojson', data: geojson });
      map.addLayer({ id: 'custom-overlay-fill', type: 'fill', source: 'custom-overlay', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#34d399', 'fill-opacity': 0.18 } });
      map.addLayer({ id: 'custom-overlay-line', type: 'line', source: 'custom-overlay', paint: { 'line-color': '#34d399', 'line-width': 2 } });
      map.addLayer({ id: 'custom-overlay-point', type: 'circle', source: 'custom-overlay', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#34d399', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#111317' } });
    } else {
      map.getSource('custom-overlay').setData(geojson);
    }
  }

  function removeCustomOverlay() {
    state.customGeoJSON = null;
    ['custom-overlay-point', 'custom-overlay-line', 'custom-overlay-fill'].forEach((id) => {
      if (map.getLayer(id)) map.removeLayer(id);
    });
    if (map.getSource('custom-overlay')) map.removeSource('custom-overlay');
  }

  function bindUI() {
    $('#btn-toggle-sidebar')?.addEventListener('click', () => {
      const sb = $('#sidebar');
      const collapsed = sb.classList.toggle('collapsed');
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      $('#btn-toggle-sidebar').setAttribute('aria-expanded', String(!collapsed));
    });

    $('#btn-quick-fir')?.addEventListener('click', () => {
      state.layerVisibility.fir = !state.layerVisibility.fir;
      applyLayerVisibility();
    });

    $('#btn-quick-aircraft')?.addEventListener('click', () => {
      state.layerVisibility.aircraft = !state.layerVisibility.aircraft;
      applyLayerVisibility();
    });

    $('#btn-quick-gpsjam')?.addEventListener('click', () => {
      state.layerVisibility.gpsjam = !state.layerVisibility.gpsjam;
      applyLayerVisibility();
    });

    // Global Theater Camera Presets
    $$('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-preset');
        const p = PRESETS[key];
        if (!p) return;
        $$('.preset-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-preset') === key));
        if (isMobileViewport()) {
          setMobileSheet('peek');
          $('#inspector')?.classList.add('hidden');
          document.body.classList.remove('inspector-open');
        }
        map.flyTo({
          center: p.center,
          zoom: isMobileViewport() ? p.mobileZoom : p.zoom,
          pitch: state.tilt3D ? Math.max(p.pitch, 50) : 0,
          bearing: state.tilt3D ? p.bearing : 0,
          padding: getMapPadding(false),
          duration: 1150,
        });
      });
    });

    // Mobile 3-State Bottom Sheet Tap & Swipe
    const handleBar = $('#sheet-handle-bar');
    if (handleBar) {
      let touchStartY = null;
      let swiped = false;
      const cycleSheet = () => {
        setMobileSheet(state.mobileSheet === 'peek' ? 'half' : state.mobileSheet === 'half' ? 'full' : 'peek');
      };
      handleBar.addEventListener('click', () => {
        if (swiped) { swiped = false; return; }
        cycleSheet();
      });
      handleBar.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleSheet(); }
      });
      handleBar.addEventListener('touchstart', (e) => { touchStartY = e.touches[0].clientY; swiped = false; }, { passive: true });
      handleBar.addEventListener('touchend', (e) => {
        if (touchStartY === null) return;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartY = null;
        if (Math.abs(dy) < 28) return;
        swiped = true;
        setMobileSheet(dy < 0 ? (state.mobileSheet === 'peek' ? 'half' : 'full') : (state.mobileSheet === 'full' ? 'half' : 'peek'));
      }, { passive: true });
    }

    // Swipe down on mobile detail sheet header to dismiss
    const inspEl = $('#inspector');
    [inspEl?.querySelector('.inspector-header'), inspEl?.querySelector('.inspector-grab')].forEach((el) => {
      if (!el) return;
      let startY = null;
      el.addEventListener('touchstart', (e) => { startY = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', (e) => {
        if (startY === null) return;
        const dy = e.changedTouches[0].clientY - startY;
        startY = null;
        if (dy > 40 && isMobileViewport()) closeInspector();
      }, { passive: true });
    });

    // Basemap Switcher + Adaptive UI Theme
    $$('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-basemap');
        if (mode === state.basemap || !BASEMAP_LAYERS[mode]) return;
        state.basemap = mode;
        $$('.seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        Object.entries(BASEMAP_LAYERS).forEach(([key, layerIds]) => {
          const vis = key === mode ? 'visible' : 'none';
          layerIds.forEach((id) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis); });
        });
        if (map.getLayer('bg')) map.setPaintProperty('bg', 'background-color', BASEMAP_BG[mode]);
        const uiTheme = mode === 'light' ? 'light' : 'dark';
        document.body.setAttribute('data-theme', uiTheme);
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', uiTheme === 'light' ? '#ffffff' : '#141619');
        update3DBuildingPalette(mode);
      });
    });

    $('#btn-tilt')?.addEventListener('click', () => set3DView(!state.tilt3D));
    $('#btn-refresh')?.addEventListener('click', () => loadAllData(true));

    $$('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab');
        $$('.tab-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        $$('.tab-pane').forEach((pane) => pane.classList.toggle('active', pane.id === `pane-${tab}`));
      });
    });

    $('#search-input')?.addEventListener('input', (e) => {
      state.filters.search = e.target.value;
      renderIncidentList();
      syncMapSourcesAndLayers(true);
    });

    $$('#theater-chips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filters.theater = chip.getAttribute('data-theater');
        $$('#theater-chips .chip').forEach((c) => c.classList.toggle('active', c === chip));
        renderIncidentList();
        syncMapSourcesAndLayers(true);
      });
    });

    $('#toggle-show-auto')?.addEventListener('change', (e) => {
      state.filters.showAuto = e.target.checked;
      renderIncidentList();
      syncMapSourcesAndLayers(true);
    });

    $('#tl-prev')?.addEventListener('click', () => {
      stopTour();
      jumpToTimeline(state.timelineIndex <= 0 ? state.timelineOrder.length - 1 : state.timelineIndex - 1);
    });
    $('#tl-next')?.addEventListener('click', () => {
      stopTour();
      jumpToTimeline(state.timelineIndex + 1);
    });
    $('#tl-play')?.addEventListener('click', toggleTour);

    $$('[data-layer]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        const key = cb.getAttribute('data-layer');
        state.layerVisibility[key] = e.target.checked;
        if (key === 'curated' || key === 'automated') {
          renderIncidentList();
          syncMapSourcesAndLayers(true);
        } else {
          applyLayerVisibility();
          renderStrikePulseMarkers();
        }
      });
    });

    $('#geojson-upload')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const statusEl = $('#upload-status');
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || (parsed.type !== 'FeatureCollection' && parsed.type !== 'Feature')) {
          throw new Error('File must be a valid GeoJSON Feature or FeatureCollection.');
        }
        const fc = parsed.type === 'Feature' ? { type: 'FeatureCollection', features: [parsed] } : parsed;
        state.customGeoJSON = fc;
        addOrUpdateCustomOverlay(fc);
        $('#btn-clear-custom').disabled = false;
        statusEl.textContent = `Loaded ${fc.features.length} feature(s) from ${file.name}`;
      } catch (err) {
        statusEl.textContent = `Error: ${err.message}`;
      }
      e.target.value = '';
    });

    $('#btn-clear-custom')?.addEventListener('click', () => {
      removeCustomOverlay();
      $('#btn-clear-custom').disabled = true;
      $('#upload-status').textContent = 'Overlay removed.';
    });

    function closeInspector() {
      $('#inspector').classList.add('hidden');
      document.body.classList.remove('inspector-open');
      state.selectedId = null;
      renderIncidentList();
    }

    $('#btn-close-inspector')?.addEventListener('click', closeInspector);
  }

  bindUI();
  setMobileSheet('peek');
  map.on('load', () => {
    state.styleReady = true;
    configureTouchInteractions();
    const mobile = isMobileViewport();
    if (mobile) {
      document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
    }
    map.jumpTo({
      center: PRESETS.global.center,
      zoom: mobile ? PRESETS.global.mobileZoom : PRESETS.global.zoom,
      padding: getMapPadding(false),
    });
    loadAllData(false);
  });

  setInterval(() => { loadAllData(false); }, 15 * 60 * 1000);
})();

/* ============================================================
   map.js — Leaflet 기반 오시는 길
   ------------------------------------------------------------
   좌표는 공개 지도 기준의 근사값이며, 경로 폴리라인은 실제
   내비게이션 경로가 아닌 '개략 경로'입니다. 개업 확정 후
   CAFE 좌표와 각 ROUTE의 waypoints를 실측값으로 교체하세요.
   ============================================================ */
(function () {
  'use strict';

  /*
   * 한수풀로 180 = 대림리 765-1 (대림리사무소·경로당), 33.42234 / 126.28123.
   * 카페는 그 맞은편이므로 도로 건너 약 20m 지점으로 잡았습니다.
   * 개업 후 실제 지번이 확정되면 이 좌표를 교체하세요.
   */
  var CAFE = {
    name: '한수풀작지왓',
    address: '제주 한수풀로 180 (대림리사무소 맞은편)',
    lat: 33.42215,
    lng: 126.28106
  };

  /* 항상 표시되는 주변 명소 */
  var NEARBY = [
    { name: '곽지과물해변', lat: 33.4508, lng: 126.3049 },
    { name: '한림항 · 비양도 배편', lat: 33.4103, lng: 126.2657 },
    { name: '협재해수욕장', lat: 33.3940, lng: 126.2396 },
    { name: '한림공원', lat: 33.3893, lng: 126.2405 }
  ];

  /*
   * 출발지 + 개략 경로.
   * path는 실제 내비게이션 경로가 아니라 주요 경유지를 이은 안내용 선입니다.
   * 소요 시간은 평시 승용차 기준의 대략값입니다.
   */
  var ROUTES = [
    {
      id: 'airport',
      name: '제주국제공항',
      lat: 33.5070, lng: 126.4930,
      dist: '약 28km', car: '약 35분', bus: '약 1시간 10분',
      route: '공항 → 일주서로(1132) 서쪽 → 하귀 → 애월 → 곽지 → 대림리',
      busText: '급행 102번 또는 간선 202번 승차 → 대림리 하차, 도보 3분',
      path: [
        [33.5070, 126.4930], [33.5063, 126.4757], [33.4975, 126.4530],
        [33.4855, 126.4180], [33.4700, 126.3620], [33.4640, 126.3300],
        [33.4508, 126.3049], [33.4350, 126.2870], [33.42215, 126.28106]
      ]
    },
    {
      id: 'aewol',
      name: '애월',
      lat: 33.4634, lng: 126.3170,
      dist: '약 8km', car: '약 13분', bus: '약 30분',
      route: '애월 한담해안산책로 → 일주서로 서쪽 → 곽지과물해변 → 귀덕 → 대림리',
      busText: '간선 202번 한 번으로 옵니다. 대림리 하차, 도보 3분',
      path: [
        [33.4634, 126.3170], [33.4560, 126.3080], [33.4508, 126.3049],
        [33.4400, 126.2930], [33.4310, 126.2850], [33.42215, 126.28106]
      ]
    },
    {
      id: 'daejeong',
      name: '대정 (모슬포)',
      lat: 33.2166, lng: 126.2510,
      dist: '약 29km', car: '약 40분', bus: '약 1시간 10분',
      route: '모슬포항 → 서쪽 해안 일주서로 → 고산 → 신창 → 협재 → 한림 → 대림리',
      busText: '급행 102번(모슬포~제주공항) 한 번으로 대림리까지 옵니다',
      path: [
        [33.2166, 126.2510], [33.2450, 126.2200], [33.2750, 126.1830],
        [33.2960, 126.1690], [33.3280, 126.1650], [33.3600, 126.1780],
        [33.3830, 126.2130], [33.3940, 126.2396], [33.4100, 126.2660],
        [33.42215, 126.28106]
      ]
    },
    {
      id: 'seogwipo',
      name: '서귀포',
      lat: 33.2496, lng: 126.5620,
      dist: '약 45km', car: '약 55분', bus: '약 1시간 40분',
      route: '서귀포 시내 → 중문 → 창천 → 동광육거리 → 금악 → 대림리',
      busText: '간선 282번 → 동광환승정류장 → 서부지역 노선 환승',
      path: [
        [33.2496, 126.5620], [33.2520, 126.4830], [33.2760, 126.4180],
        [33.2950, 126.3620], [33.3060, 126.3320], [33.3400, 126.3020],
        [33.3750, 126.2900], [33.42215, 126.28106]
      ]
    },
    {
      id: 'pyoseon',
      name: '표선',
      lat: 33.3260, lng: 126.8370,
      dist: '약 70km', car: '약 1시간 20분', bus: '약 2시간',
      route: '표선해수욕장 → 번영로(97) → 제주 시내 → 일주서로 서쪽 → 애월 → 대림리',
      busText: '급행 131번 → 제주버스터미널 → 급행 102번 환승',
      path: [
        [33.3260, 126.8370], [33.3880, 126.7960], [33.4400, 126.7000],
        [33.4850, 126.6100], [33.5080, 126.5350], [33.5000, 126.4700],
        [33.4780, 126.4000], [33.4640, 126.3300], [33.4400, 126.2900],
        [33.42215, 126.28106]
      ]
    },
    {
      id: 'seongsan',
      name: '성산',
      lat: 33.4580, lng: 126.9425,
      dist: '약 80km', car: '약 1시간 30분', bus: '약 2시간 20분',
      route: '성산일출봉 → 일주동로 북쪽 해안 → 함덕 → 제주 시내 → 애월 → 대림리',
      busText: '급행 111번 → 제주버스터미널 → 급행 102번 환승',
      path: [
        [33.4580, 126.9425], [33.4980, 126.9080], [33.5240, 126.8560],
        [33.5570, 126.7550], [33.5430, 126.6690], [33.5390, 126.6350],
        [33.5150, 126.5270], [33.5070, 126.4930], [33.4975, 126.4530],
        [33.4780, 126.4000], [33.4640, 126.3300], [33.4400, 126.2900],
        [33.42215, 126.28106]
      ]
    }
  ];

  /* ---------- DOM ---------- */
  var mapEl = document.getElementById('map');
  var picker = document.getElementById('originPicker');
  if (!mapEl) return;

  /* Leaflet 로드 실패(오프라인 등) 시 대체 안내 */
  if (typeof window.L === 'undefined') {
    mapEl.innerHTML =
      '<div style="padding:36px; text-align:center; line-height:1.9">' +
      '<b>지도를 불러오지 못했습니다.</b><br>' +
      '인터넷 연결을 확인해 주세요.<br>' +
      CAFE.address + '</div>';
    return;
  }

  /* ---------- 지도 ---------- */
  var map = L.map('map', {
    center: [CAFE.lat, CAFE.lng],
    zoom: 13,
    scrollWheelZoom: false,   // 페이지 스크롤 방해 방지 (클릭하면 활성화)
    zoomControl: true
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 기여자'
  }).addTo(map);

  map.on('click', function () { map.scrollWheelZoom.enable(); });
  map.on('mouseout', function () { map.scrollWheelZoom.disable(); });

  function pin(label, kind) {
    return L.divIcon({
      className: '',
      html: '<div class="pin ' + kind + '"><div class="pin-body">' + label + '</div><div class="pin-tip"></div></div>',
      iconSize: null,
      iconAnchor: [0, 0]
    });
  }

  /* 카페 마커 */
  L.marker([CAFE.lat, CAFE.lng], { icon: pin('☕ ' + CAFE.name, 'pin-cafe'), zIndexOffset: 1000 })
    .addTo(map)
    .bindPopup('<b>' + CAFE.name + '</b>한수풀로 180 <b style="display:inline;font-family:inherit;font-size:inherit">대림리사무소</b> 바로 맞은편<br>10:00–18:00 · 화요일 휴무');

  /* 주변 명소 마커 — 멀리 축소했을 때는 라벨이 겹치므로 숨긴다 */
  var NEARBY_MIN_ZOOM = 12;
  var nearbyLayer = L.layerGroup();

  NEARBY.forEach(function (p) {
    L.marker([p.lat, p.lng], { icon: pin(p.name, 'pin-near'), opacity: 0.95 })
      .bindPopup('<b>' + p.name + '</b>한수풀작지왓에서 가까운 곳입니다.')
      .addTo(nearbyLayer);
  });

  function syncNearby() {
    var show = map.getZoom() >= NEARBY_MIN_ZOOM;
    if (show && !map.hasLayer(nearbyLayer)) map.addLayer(nearbyLayer);
    if (!show && map.hasLayer(nearbyLayer)) map.removeLayer(nearbyLayer);
  }
  map.on('zoomend', syncNearby);
  syncNearby();

  /* ---------- 출발지 선택 ---------- */
  var originLayer = L.layerGroup().addTo(map);
  var current = null;   // 현재 선택된 출발지 (리사이즈 시 재정렬용)

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function fitToRoute() {
    if (!current) return;
    map.fitBounds(L.latLngBounds(current.path), {
      paddingTopLeft: [80, 54], paddingBottomRight: [80, 40], maxZoom: 14
    });
  }

  function showRoute(r) {
    current = r;
    originLayer.clearLayers();

    // 개략 경로 — 점선 + 아래쪽 두꺼운 반투명 선
    L.polyline(r.path, { color: '#1d1c1a', weight: 7, opacity: 0.14, lineJoin: 'round' }).addTo(originLayer);
    L.polyline(r.path, {
      color: '#d9822b', weight: 3.5, opacity: 0.95,
      dashArray: '9 8', lineCap: 'round', lineJoin: 'round'
    }).addTo(originLayer);

    L.marker([r.lat, r.lng], { icon: pin('출발 · ' + r.name, 'pin-origin') })
      .addTo(originLayer)
      .bindPopup('<b>' + r.name + '</b>' + r.dist + ' · 차량 ' + r.car);

    fitToRoute();

    setText('miTitle', r.name + '에서 출발');
    setText('miRoute', r.route);
    setText('miDist', r.dist);
    setText('miCar', r.car);
    setText('miBus', r.bus);

    var busEl = document.getElementById('miBus');
    if (busEl) busEl.title = r.busText;

    var routeEl = document.getElementById('miRoute');
    if (routeEl) routeEl.innerHTML = r.route + '<br><span style="color:var(--ink-3)">대중교통: ' + r.busText + '</span>';

    picker.querySelectorAll('.op').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-id') === r.id);
      b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === r.id));
    });
  }

  if (picker) {
    picker.innerHTML = ROUTES.map(function (r) {
      return '<button type="button" class="op" data-id="' + r.id + '" aria-pressed="false">' + r.name + '</button>';
    }).join('');

    picker.addEventListener('click', function (e) {
      var btn = e.target.closest('.op');
      if (!btn) return;
      var r = ROUTES.filter(function (x) { return x.id === btn.getAttribute('data-id'); })[0];
      if (r) showRoute(r);
    });
  }

  /* 기본: 공항 출발 */
  showRoute(ROUTES[0]);

  /* 지도 컨테이너 크기가 나중에 확정되는 경우 대비 */
  var refit = null;
  function onResize() {
    map.invalidateSize();
    clearTimeout(refit);
    refit = setTimeout(fitToRoute, 120);   // 크기 변화가 멎은 뒤 한 번만
  }
  window.addEventListener('load', onResize);
  window.addEventListener('resize', onResize);
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(mapEl);
})();

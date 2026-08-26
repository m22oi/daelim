/* ============================================================
   map.js — Leaflet 기반 오시는 길
   ------------------------------------------------------------
   좌표는 공개 지도 기준의 근사값이며, 경로 폴리라인은 실제
   내비게이션 경로가 아닌 '개략 경로'입니다. 개업 확정 후
   CAFE 좌표와 각 ROUTE의 waypoints를 실측값으로 교체하세요.
   ============================================================ */
(function () {
  'use strict';

  var CAFE = {
    name: '한수풀작지왓',
    address: '제주 한수풀로 180',
    lat: 33.3928,
    lng: 126.2523
  };

  /* 항상 표시되는 주변 명소 */
  var NEARBY = [
    { name: '협재해수욕장', lat: 33.3940, lng: 126.2396 },
    { name: '금릉해수욕장', lat: 33.3946, lng: 126.2296 },
    { name: '한림공원', lat: 33.3893, lng: 126.2405 },
    { name: '한림항 · 비양도 배편', lat: 33.4103, lng: 126.2657 }
  ];

  /* 출발지 + 개략 경로 */
  var ROUTES = [
    {
      id: 'airport',
      name: '제주국제공항',
      lat: 33.5070, lng: 126.4930,
      dist: '약 33km', car: '약 40분', bus: '약 1시간 30분',
      route: '공항 → 일주서로(1132) 서쪽 → 애월 → 곽지 → 한림항 → 대림리',
      busText: '급행 102번 → 한림환승정류장 → 지선 784-1번 → 대림리 하차, 도보 4분',
      path: [
        [33.5070, 126.4930], [33.5063, 126.4757], [33.4975, 126.4530],
        [33.4855, 126.4180], [33.4700, 126.3620], [33.4640, 126.3300],
        [33.4508, 126.3049], [33.4310, 126.2830], [33.4103, 126.2657],
        [33.3985, 126.2570], [33.3928, 126.2523]
      ]
    },
    {
      id: 'hyeopjae',
      name: '협재해수욕장',
      lat: 33.3940, lng: 126.2396,
      dist: '약 2.2km', car: '약 6분', bus: '도보 25분',
      route: '협재해변 주차장 → 한림로 → 한수풀로 → 대림리',
      busText: '한림읍내 순환 지선버스 이용 또는 도보 25분',
      path: [[33.3940, 126.2396], [33.3915, 126.2450], [33.3902, 126.2496], [33.3928, 126.2523]]
    },
    {
      id: 'hallimpark',
      name: '한림공원',
      lat: 33.3893, lng: 126.2405,
      dist: '약 1.5km', car: '약 4분', bus: '도보 18분',
      route: '한림공원 정문 → 한림로 → 한수풀로 → 대림리',
      busText: '도보 18분 거리로, 걸어서 오시는 분이 많습니다',
      path: [[33.3893, 126.2405], [33.3886, 126.2468], [33.3905, 126.2510], [33.3928, 126.2523]]
    },
    {
      id: 'aewol',
      name: '애월 한담해안산책로',
      lat: 33.4634, lng: 126.3170,
      dist: '약 12km', car: '약 18분', bus: '약 45분',
      route: '한담 → 일주서로 서쪽 → 곽지 → 귀덕 → 한림 → 대림리',
      busText: '간선 202번 → 한림환승정류장 → 지선 784-1번 환승',
      path: [
        [33.4634, 126.3170], [33.4508, 126.3049], [33.4310, 126.2830],
        [33.4103, 126.2657], [33.3985, 126.2570], [33.3928, 126.2523]
      ]
    },
    {
      id: 'saebyeol',
      name: '새별오름',
      lat: 33.3663, lng: 126.3570,
      dist: '약 13km', car: '약 18분', bus: '약 50분',
      route: '새별오름 → 평화로 → 금악리 → 한림읍 방면 → 대림리',
      busText: '간선 251~253번 → 동광환승정류장 또는 한림환승정류장 경유',
      path: [
        [33.3663, 126.3570], [33.3742, 126.3300], [33.3830, 126.2980],
        [33.3880, 126.2720], [33.3910, 126.2580], [33.3928, 126.2523]
      ]
    },
    {
      id: 'isidore',
      name: '성이시돌목장',
      lat: 33.3336, lng: 126.3204,
      dist: '약 11km', car: '약 17분', bus: '약 55분',
      route: '성이시돌목장 → 금악리 → 한림읍 방면 → 대림리',
      busText: '지선 783-1번 → 한림환승정류장 → 784-1번 환승',
      path: [
        [33.3336, 126.3204], [33.3480, 126.3020], [33.3650, 126.2790],
        [33.3800, 126.2620], [33.3928, 126.2523]
      ]
    },
    {
      id: 'osulloc',
      name: '오설록 티뮤지엄',
      lat: 33.3057, lng: 126.2895,
      dist: '약 17km', car: '약 25분', bus: '약 1시간 10분',
      route: '오설록 → 무릉·저지 방면 → 한림읍 → 대림리',
      busText: '간선 251번 → 동광환승정류장 → 서부지역 노선 환승',
      path: [
        [33.3057, 126.2895], [33.3230, 126.2830], [33.3450, 126.2740],
        [33.3680, 126.2640], [33.3850, 126.2560], [33.3928, 126.2523]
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
    .bindPopup('<b>' + CAFE.name + '</b>' + CAFE.address + '<br>10:00–19:00 · 화요일 휴무');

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
    map.fitBounds(L.latLngBounds(current.path), { padding: [46, 46], maxZoom: 14 });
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

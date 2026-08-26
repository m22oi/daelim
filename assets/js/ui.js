/* ============================================================
   ui.js — 내비게이션, 메뉴 탭, 스크롤 리빌 등 공통 UI
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 모바일 내비게이션 ---------- */
  var nav = document.getElementById('nav');
  var navToggle = document.getElementById('navToggle');

  if (nav && navToggle) {
    navToggle.addEventListener('click', function () {
      var open = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!open));
      navToggle.setAttribute('aria-label', open ? '메뉴 열기' : '메뉴 닫기');
      nav.classList.toggle('is-open', !open);
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        nav.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
        navToggle.focus();
      }
    });
  }

  /* ---------- 헤더 그림자 ---------- */
  var header = document.getElementById('siteHeader');
  if (header) {
    var onScroll = function () {
      header.classList.toggle('is-stuck', window.scrollY > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 메뉴 탭 ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.menu-tabs [role="tab"]'));

  function activateTab(tab) {
    tabs.forEach(function (t) {
      var selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.classList.toggle('is-active', selected);
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { activateTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      var next = tabs[(i + dir + tabs.length) % tabs.length];
      activateTab(next);
      next.focus();
    });
  });

  /* ---------- 스크롤 리빌 ---------- */
  var targets = document.querySelectorAll(
    '.sec-head, .story-lead, .story-cards li, .menu-item, .class-card, .class-notice, ' +
    '.booking-form, .booking-summary, .map-shell, .access-card, .origin-picker'
  );

  if (!('IntersectionObserver' in window)) {
    targets.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px' });

    targets.forEach(function (el) {
      el.classList.add('reveal');
      io.observe(el);
    });

    /* 안전장치: 관찰 콜백이 끝내 오지 않아도 콘텐츠가 숨겨진 채 남지 않도록.
       백그라운드 탭에서는 타이머가 throttle 되므로, 탭이 다시 보일 때도 한 번 더 확인한다. */
    var revealAll = function () {
      targets.forEach(function (el) { el.classList.add('is-in'); });
    };
    setTimeout(revealAll, 2500);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) setTimeout(revealAll, 2500);
    });
  }

  /* 탭 전환 시 새로 보이는 메뉴 항목도 리빌 처리 */
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.menu-tabs')) return;
    requestAnimationFrame(function () {
      document.querySelectorAll('.menu-panel:not([hidden]) .menu-item').forEach(function (el) {
        el.classList.add('is-in');
      });
    });
  });

  /* ---------- 주소 복사 ---------- */
  var copyBtn = document.getElementById('copyAddr');
  if (copyBtn) {
    var ADDRESS = '제주특별자치도 제주시 한림읍 한수풀로 180 (대림리사무소 맞은편)';
    copyBtn.addEventListener('click', function () {
      var done = function () {
        var prev = copyBtn.textContent;
        copyBtn.textContent = '복사 완료';
        setTimeout(function () { copyBtn.textContent = prev; }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(ADDRESS).then(done).catch(fallback);
      } else {
        fallback();
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = ADDRESS;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (err) { window.prompt('주소를 복사하세요', ADDRESS); }
        document.body.removeChild(ta);
      }
    });
  }
})();

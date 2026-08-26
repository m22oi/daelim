/* ============================================================
   config.js — 사이트 설정
   ------------------------------------------------------------
   여기 한 곳만 고치면 예약 폼이 구글 시트에 연결됩니다.
   설치 방법: google-apps-script/설치방법.md
   ============================================================ */
window.HANSUPUL_CONFIG = {

  /**
   * Apps Script 웹앱 배포 URL.
   *
   *   구글 시트 → 확장 프로그램 → Apps Script → 배포 → 새 배포
   *   → 유형: 웹 앱 / 실행: 나 / 액세스: 모든 사용자
   *   → 배포 후 나오는 https://script.google.com/macros/s/....../exec 주소
   *
   * 비워두면 예약 내역이 이 브라우저에만 저장되는 오프라인 모드로 동작합니다.
   */
  bookingEndpoint: 'https://script.google.com/macros/s/AKfycbyx7MfcpZJXnkovHKI8uKI0qmKDngYNtzkkEQThnEC7_IUB97L3TvpnAUoFXnCZ-L-dYw/exec',

  /** 예약 서버 연결에 실패했을 때 안내할 전화번호 */
  phone: '064-000-0000'
};

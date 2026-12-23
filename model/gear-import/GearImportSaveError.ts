/** 저장 실패 구분(GE-10). */
enum GearImportSaveError {
  Offline = 'offline',
  // 장비 저장 실패 — 일부만 저장됐을 수 있고, 다시 누르면 저장된 장비는 `이미 있음`으로 처리된다.
  Gear = 'gear',
  // 장비는 저장했고 여행 생성만 실패했다.
  Trip = 'trip',
}

export default GearImportSaveError;

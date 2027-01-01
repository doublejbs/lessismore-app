import * as Clipboard from 'expo-clipboard';
import app from '@/model/app/App';
import GearPasteReadResult from './GearPasteReadResult';

export interface GearPasteSaveLog {
  readonly count: number;
  readonly linkedCount: number;
  // 사용자가 직접 제품을 고른 수.
  readonly pickedCount: number;
  readonly withTrip: boolean;
}

/** 클립보드와 측정(GE-12). 창고·검색·저장은 `GearImportDispatcher`를 함께 쓴다. */
class GearPasteDispatcher {
  public static new() {
    return new GearPasteDispatcher();
  }

  private constructor() {}

  public async readClipboard(): Promise<string> {
    return Clipboard.getStringAsync();
  }

  public getDefaultTripName(): string {
    return app.getL10n().t('gearPaste.defaultTripName');
  }

  // 붙여 넣은 글과 장비 이름은 보내지 않는다.
  public logRead(result: GearPasteReadResult, count: number): void {
    app.getAnalyticsManager()?.logClick('gear_paste_read', { result, count });
  }

  public logSave(log: GearPasteSaveLog): void {
    app.getAnalyticsManager()?.logClick('gear_paste_save', {
      count: log.count,
      linked_count: log.linkedCount,
      picked_count: log.pickedCount,
      with_trip: log.withTrip,
    });
  }
}

export default GearPasteDispatcher;

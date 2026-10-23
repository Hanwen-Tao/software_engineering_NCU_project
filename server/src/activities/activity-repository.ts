import type { Activity } from '@buzzer/shared';

/** 讀回的活動與無法讀取而略過的檔案。 */
export interface LoadedActivities {
  activities: Activity[];
  /** 略過的檔名（不含內容），啟動時在終端機提示（002 T076）。 */
  skippedFiles: string[];
}

/** 活動的保存方式（002 data-model「Activity」）。003～006 透過 `ActivityService` 修改活動，不直接使用。 */
export interface ActivityRepository {
  /** 讀回全部活動；格式錯誤的檔案略過並記錄 log。 */
  loadAll(): Promise<LoadedActivities>;
  /** 保存整個活動（覆蓋舊版本）；寫入完成後才回傳。 */
  save(activity: Activity): Promise<void>;
  /** 保存題目集原始 .xlsx 的副本，回傳檔名（記在 `Activity.sourceFile`）。 */
  saveSourceFile(activityId: string, data: Buffer): Promise<string>;
}

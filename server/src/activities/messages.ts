import { GROUP_COUNT_MAX, GROUP_COUNT_MIN, GROUP_NAME_MAX_LENGTH, type Phase } from '@buzzer/shared';

/**
 * 活動相關的訊息（002 contracts/http-api.md、憲章原則八）：`message` 說明發生什麼事，`hint` 說明下一步。
 * 組別以「第 n 組」指出位置（從 1 開始），和畫面上的順序一致。
 */
export const ACTIVITY_MESSAGES = {
  groupCount: (actual: number) => ({
    message: `組數要在 ${GROUP_COUNT_MIN}～${GROUP_COUNT_MAX} 組之間，目前是 ${actual} 組。`,
    hint: `請新增或刪除組別，讓組數在 ${GROUP_COUNT_MIN}～${GROUP_COUNT_MAX} 組之間。`,
  }),
  groupNameEmpty: (index: number) => ({
    message: `第 ${index + 1} 組的名稱是空白的。`,
    hint: `請輸入組名，例如「第 ${index + 1} 組」。`,
  }),
  groupNameTooLong: (index: number) => ({
    message: `第 ${index + 1} 組的名稱超過 ${GROUP_NAME_MAX_LENGTH} 字。`,
    hint: `請把組名縮短到 ${GROUP_NAME_MAX_LENGTH} 字以內。`,
  }),
  groupNameDuplicate: (index: number, duplicateOfIndex: number) => ({
    message: `第 ${index + 1} 組的名稱和第 ${duplicateOfIndex + 1} 組重複。`,
    hint: '請把每一組的名稱改成不同的文字。',
  }),
  activityNameEmpty: {
    message: '活動名稱是空白的。',
    hint: '請輸入活動名稱，或保留題目集的名稱。',
  },
  activityNameTooLong: {
    message: '活動名稱超過 100 字。',
    hint: '請把活動名稱縮短到 100 字以內。',
  },
  activityNotFound: {
    message: '找不到這個活動。',
    hint: '它可能已被刪除，請回到活動清單重新選擇。',
  },
  activityCodeNotFound: {
    message: '找不到這個活動代碼。',
    hint: '請向老師確認代碼後重新輸入。',
  },
  groupNotFound: {
    message: '這個活動沒有這一組。',
    hint: '請重新選擇組別；如果一直發生，請重新輸入活動代碼。',
  },
  phaseAlreadyCurrent: (phase: Phase) => ({
    message: phase === 'running' ? '活動已經在搶答中。' : phase === 'ended' ? '活動已經結束。' : '活動已經在準備中。',
    hint: '畫面會自動更新成目前的階段，不需要再按一次。',
  }),
  phaseSkipped: {
    message: '要先開始搶答，才能結束。',
    hint: '請先按「開始搶答」。',
  },
  phaseBackward: (from: Phase) => ({
    message: from === 'ended' ? '活動已結束，不能重新開始。' : '活動已經開始，不能回到準備中。',
    hint: from === 'ended' ? '要再進行一次，請建立新的活動。' : '要重新進行，請建立新的活動。',
  }),
};

# Realtime Contract: 判錯遞補與倒數計時

> 沿用 002 contracts/realtime.md 的回覆格式（`{ ok: true, ... }` 或 `{ ok: false, error: { code, message, hint?, details? } }`）。
> 三個事件都只限老師：以學生或大螢幕身分加入的連線回 `NOT_TEACHER`，沒有老師憑證回 `TEACHER_AUTH_REQUIRED`。
> 成功時伺服器先廣播給所有人，再以老師版快照回覆。

## `teacher:change-phase`（002，新增選填欄位）

```ts
{ activityId: string; to: 'running' | 'ended'; timeLimitSeconds?: number }
```

- `timeLimitSeconds` 只能在 `to: 'running'` 時帶；不帶就是不限時。
- 不是 30～3600、30 的倍數 → `TIME_LIMIT_INVALID`（details：`{ min: 30, max: 3600, step: 30 }`）。
- `to: 'ended'` 帶了時限 → `VALIDATION_ERROR`。

## `teacher:extend-timer`（新增）

```ts
{ activityId: string; addSeconds: number }
```

| 情況 | 錯誤代碼 |
|---|---|
| 活動不在「搶答中」 | `TIMER_NOT_RUNNING` |
| 活動不限時 | `TIMER_NOT_SET` |
| 已到達結束時間點 | `TIME_UP` |
| 不是 30 的倍數或小於 30 | `TIME_LIMIT_INVALID` |
| 延長後總時限超過 60 分鐘 | `TIMER_EXTEND_TOO_LONG`（details：`{ remainingSeconds }`，訊息寫出最多還能延長多少） |

成功：`endsAt` 往後移、活動 `revision` 加 1、廣播給所有人，回覆 `{ snapshot }`。

## `teacher:judge`（新增）

```ts
{ activityId: string; questionNumber: number; groupId: string; action: 'mark-wrong' | 'undo' }
```

| 情況 | 錯誤代碼 |
|---|---|
| 活動還沒「已結束」 | `JUDGE_NOT_ENDED` |
| 題號不在本回合 | `QUESTION_NOT_IN_ROUND` |
| `mark-wrong`：該組不是該題目前的成功組（包含已被判錯） | `JUDGE_NOT_WINNER` |
| `undo`：該組在該題沒有被判錯 | `JUDGE_NOT_JUDGED` |

成功：附加一筆 `JudgmentEvent`、廣播給所有人（結果改變），回覆 `{ snapshot }`。

## `student:submit`（003，新增拒收原因）

`TIME_UP`：「時間到，搶答已結束」。和其他拒收一樣寫進事件紀錄，`details` 為空。

## 快照

三種快照多了選填的 `timer: { endsAt: string; totalSeconds: number }`；學生與大螢幕的 `results[].ranking[]` 多了選填的 `judgedWrong: true`；
老師矩陣的 `entries[]` 多了選填的 `judgedWrong: true`。

import { randomBytes, randomInt } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ClientToServerEvents, Phase, RankingRuleId, ServerToClientEvents } from '@buzzer/shared';
import { type Socket, io as connectClient } from 'socket.io-client';
import { createLogger } from '../../src/logger';
import type { RealtimeServer } from '../../src/realtime/socket';
import { type BuiltServer, buildServer } from '../../src/server';
import { TeacherAuth } from '../../src/teacher-auth/teacher-auth';
import type { TimerScheduler } from '../../src/timer/timer-service';
import { FakeQuestionSetRepository, T2_QUESTION_SET_ID } from './fake-question-set-repository';

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** 某條連線收到的一個伺服器事件。 */
export interface ReceivedEvent {
  event: string;
  payload: unknown;
}

/** 測試用的連線：記錄收到的全部事件與回覆。 */
export interface RecordedClient {
  socket: ClientSocket;
  /** 依收到的順序記錄伺服器送來的全部事件。 */
  events: ReceivedEvent[];
  /** 依送出的順序記錄全部回覆。 */
  acks: unknown[];
  /** 送出事件並等待回覆（逾時 2 秒）。 */
  emit(event: string, payload: unknown): Promise<unknown>;
  /** 收到的某一種事件的內容。 */
  received(event: string): unknown[];
  close(): void;
}

/** `createActivity` 的選項（003 tasks T021）。 */
export interface CreateActivityOptions {
  /** 組別名稱，預設 4 組（「第 1 組」～「第 4 組」）。 */
  groups?: string[];
  /** 建立後直接透過服務切換到這個階段，預設「準備中」。 */
  phase?: Phase;
  /** 建立時選的排名規則，預設純速度（005 tasks T016、T032）。 */
  rankingRule?: RankingRuleId;
}

/** 測試直接透過服務切換階段時使用的老師登入編號。 */
const HARNESS_TEACHER = { sessionId: '0f1e2d3c-4b5a-4968-8776-655443322110' };

let participantSequence = 0;

export interface HarnessOptions {
  /** 假時鐘的起點，預設 2026-11-03 14:00（台北時間）。 */
  start?: string;
}

const ACK_TIMEOUT_MS = 2_000;

/**
 * 即時通道的整合測試工具（002 research R-11）：在連接埠 0 啟動完整伺服器
 * （暫存資料目錄、記憶體題目集、假時鐘、依序產生的編號），建立 socket.io-client 連線並記錄收到的全部內容。
 * `restart()` 以同一個資料目錄與連接埠重新啟動，模擬伺服器重新啟動（老師憑證全部失效）。
 */
export async function startRealtimeHarness(options: HarnessOptions = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'buzzer-realtime-'));
  const logger = createLogger('silent');
  const questionSets = new FakeQuestionSetRepository();
  const teacherPin = String(randomInt(10_000_000, 100_000_000));
  let now = new Date(options.start ?? '2026-11-03T06:00:00.000Z').getTime();
  const clock = () => new Date(now);
  // 006：自動結束的計時器跟著假時鐘走，`advance()` 時觸發已到時間的計時器。
  interface ScheduledTask {
    due: number;
    order: number;
    callback: () => void;
  }
  const pending: ScheduledTask[] = [];
  let taskOrder = 0;
  const timerScheduler: TimerScheduler = {
    schedule: (callback, delayMs) => {
      const task: ScheduledTask = { due: now + delayMs, order: ++taskOrder, callback };
      pending.push(task);
      return task;
    },
    cancel: (handle) => {
      const index = pending.indexOf(handle as ScheduledTask);
      if (index !== -1) pending.splice(index, 1);
    },
  };
  function fireDueTimers(): void {
    const due = pending.filter((task) => task.due <= now).sort((a, b) => a.due - b.due || a.order - b.order);
    for (const task of due) {
      pending.splice(pending.indexOf(task), 1);
      task.callback();
    }
  }
  let sequence = 0;
  const newId = () => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;

  const clients: RecordedClient[] = [];
  let teacherAuth = new TeacherAuth(teacherPin);
  let server: BuiltServer = await build();
  let port = await listen(server, 0);

  async function build(): Promise<BuiltServer> {
    return buildServer({
      dataDir,
      webDistDir: null,
      logger,
      google: { status: { enabled: false, reason: 'NO_CREDENTIALS' }, source: () => { throw new Error('測試不使用 Google'); } },
      parseOptions: {},
      teacherAuth,
      clock,
      newId,
      randomInt,
      questionSets,
      timerScheduler,
    });
  }

  async function stopServer(): Promise<void> {
    server.timers.close();
    await closeServer(server.io);
  }

  /** 以正確 PIN 取得目前這個伺服器實例的老師憑證。 */
  function teacherToken(): string {
    const session = teacherAuth.login(teacherPin);
    if (session === null) throw new Error('測試用 PIN 應該正確');
    return session.token;
  }

  function connect(auth?: { teacherToken: string }): RecordedClient {
    const socket: ClientSocket = connectClient(`http://127.0.0.1:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      reconnectionDelay: 50,
      reconnectionDelayMax: 100,
      ...(auth === undefined ? {} : { auth }),
    });
    const events: ReceivedEvent[] = [];
    const acks: unknown[] = [];
    socket.onAny((event: string, payload: unknown) => {
      events.push({ event, payload });
    });
    const client: RecordedClient = {
      socket,
      events,
      acks,
      async emit(event, payload) {
        const untyped = socket as unknown as Socket;
        const ack: unknown = await untyped.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload);
        acks.push(ack);
        return ack;
      },
      received: (event) => events.filter((item) => item.event === event).map((item) => item.payload),
      close: () => socket.disconnect(),
    };
    clients.push(client);
    return client;
  }

  /** 以 T2 建立活動，需要時直接透過服務切換階段（003 tasks T021）。 */
  async function createActivity(options: CreateActivityOptions = {}): Promise<{ id: string; code: string }> {
    const groups = options.groups ?? ['第 1 組', '第 2 組', '第 3 組', '第 4 組'];
    const created = await server.activities.create({ questionSetId: T2_QUESTION_SET_ID, groups, rankingRule: options.rankingRule ?? 'speed' });
    const phase = options.phase ?? 'preparing';
    if (phase !== 'preparing') await server.activities.changePhase(created.id, 'running', HARNESS_TEACHER);
    if (phase === 'ended') await server.activities.changePhase(created.id, 'ended', HARNESS_TEACHER);
    return { id: created.id, code: created.code };
  }

  /** 以學生身分加入某一組；每次使用新的分頁代碼。加入失敗時丟出錯誤。 */
  async function joinStudent(code: string, groupId: string): Promise<RecordedClient> {
    const client = connect();
    await waitFor(() => client.socket.connected);
    const participantId = (++participantSequence).toString(16).padStart(32, '0');
    const ack = (await client.emit('student:join', { code, groupId, participantId })) as { ok: boolean };
    if (!ack.ok) throw new Error(`加入失敗：${JSON.stringify(ack)}`);
    return client;
  }

  return {
    dataDir,
    questionSets,
    createActivity,
    joinStudent,
    /** 送出答案並等待回覆；沒有給提交編號時產生新的 32 個十六進位字元。 */
    submit(client: RecordedClient, questionNumber: number, answers: string[], submissionId = randomBytes(16).toString('hex')): Promise<unknown> {
      return client.emit('student:submit', { questionNumber, answers, submissionId });
    },
    /** 老師連線送出 `teacher:change-phase` 並等待回覆；`timeLimitSeconds` 是 006 的時限。 */
    changePhase(client: RecordedClient, activityId: string, to: 'running' | 'ended', timeLimitSeconds?: number): Promise<unknown> {
      return client.emit('teacher:change-phase', { activityId, to, ...(timeLimitSeconds === undefined ? {} : { timeLimitSeconds }) });
    },
    /** 老師連線送出 `teacher:set-ranking-rule` 並等待回覆（005 tasks T013）。 */
    setRankingRule(client: RecordedClient, activityId: string, rule: string): Promise<unknown> {
      return client.emit('teacher:set-ranking-rule', { activityId, rule });
    },
    /** 事件紀錄檔的每一行（已解析）；檔案不存在時為空陣列。 */
    async eventLines(activityId: string): Promise<unknown[]> {
      const text = await readFile(join(dataDir, 'activities', `${activityId}.events.jsonl`), 'utf8').catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return '';
        throw error;
      });
      return text
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line) as unknown);
    },
    teacherPin,
    get port() {
      return port;
    },
    get io(): RealtimeServer {
      return server.io;
    },
    /** 目前這個伺服器實例的活動服務（重新啟動後是新的實例）。 */
    get activities() {
      return server.activities;
    },
    /** 目前這個伺服器實例啟動時讀回活動的結果。 */
    get loadReport() {
      return server.loadReport;
    },
    /**
     * 假時鐘往後移，並觸發已到時間的 006 自動結束計時器。
     * `fireTimers: false` 模擬計時器比時鐘晚觸發（006 晚到的提交以 TIME_UP 拒收的情境）。
     */
    advance(ms: number, options: { fireTimers?: boolean } = {}) {
      now += ms;
      if (options.fireTimers ?? true) fireDueTimers();
    },
    /** 還在排程中的自動結束計時器數量（006）。 */
    get pendingTimers() {
      return pending.length;
    },
    teacherToken,
    /** 以老師憑證連線。 */
    connectTeacher: (): RecordedClient => connect({ teacherToken: teacherToken() }),
    /** 學生或大螢幕：不帶憑證。 */
    connect,
    /** 等到已連線。 */
    async connected(client: RecordedClient): Promise<void> {
      await waitFor(() => client.socket.connected);
    },
    waitFor,
    /**
     * 以同一個資料目錄與連接埠重新啟動（記憶體中的狀態與老師憑證都消失）。
     * `downtimeMs`：停機期間經過的時間（006 重新啟動時已過結束時間點的情境），不觸發計時器。
     */
    async restart(options: { downtimeMs?: number } = {}): Promise<void> {
      await stopServer();
      now += options.downtimeMs ?? 0;
      teacherAuth = new TeacherAuth(teacherPin);
      server = await build();
      port = await listen(server, port);
    },
    async stop(): Promise<void> {
      for (const client of clients) client.close();
      await stopServer();
      await rm(dataDir, { recursive: true, force: true });
    },
  };
}

export type RealtimeHarness = Awaited<ReturnType<typeof startRealtimeHarness>>;

/** 每 10 毫秒檢查一次，直到條件成立；超過逾時就失敗。 */
export async function waitFor(condition: () => boolean, timeoutMs = 2_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) {
      throw new Error(`等待逾時（${timeoutMs} 毫秒）`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function listen(server: BuiltServer, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    server.httpServer.once('error', reject);
    server.httpServer.listen(port, '127.0.0.1', () => {
      server.httpServer.off('error', reject);
      resolve((server.httpServer.address() as AddressInfo).port);
    });
  });
}

/** 關閉 Socket.IO 時會一併斷開全部連線並關閉 HTTP 伺服器。 */
function closeServer(io: RealtimeServer): Promise<void> {
  return new Promise((resolve, reject) => {
    io.close((error) => (error === undefined ? resolve() : reject(error)));
  });
}

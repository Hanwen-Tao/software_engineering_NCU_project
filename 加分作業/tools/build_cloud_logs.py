"""把 Claude Code 雲端工作階段的官方累計用量與已知時間戳，轉成 session_stats.py 可讀的 JSONL。"""
import json, re, glob, os, sys
from datetime import datetime, timedelta, timezone

REPO = sys.argv[1]          # 專題 repo（讀 docs/ai-logs）
THREAD_DIR = sys.argv[2]    # 討論串時間戳（每行 {"t": ISO}）
OUT = sys.argv[3]           # 輸出資料夾

SESSIONS = {
    "session_0184oR6sznGuYidFaG2DvXZe": {
        "label": "主線程：調研、constitution、001～005 SpecKit 全流程（10/21～10/27）",
        "thread": "main.jsonl", "md_dates": ("2026-10-21", "2026-10-27"),
        "extra": ["2026-10-27T14:06:46.550Z"],
        "result": {"timestamp": "2026-10-27T14:08:31.782Z", "total_cost_usd": 215.29591849999986,
                    "duration_api_ms": 24694311, "modelUsage": {
            "claude-haiku-5-5": {"inputTokens": 232484, "outputTokens": 51643, "cacheReadInputTokens": 0,
                                  "cacheCreationInputTokens": 0, "costUSD": 0.04906990000000002},
            "claude-opus-5-5": {"inputTokens": 7033, "outputTokens": 173749, "cacheReadInputTokens": 43739267,
                                 "cacheCreationInputTokens": 908016, "cacheCreationEphemeral1hInputTokens": 906524,
                                 "cacheCreationEphemeral5mInputTokens": 1492, "costUSD": 19.51061739999999},
            "claude-opus-5-5[1m]": {"inputTokens": 78219, "outputTokens": 2547363, "cacheReadInputTokens": 448739916,
                                     "cacheCreationInputTokens": 6857883, "costUSD": 195.7362311999998}}}},
    "session_01JG6DsSgwjXtKKiwE1AER6q": {
        "label": "平行準備：測試表、共同需求基準、提示詞、Demo 規劃（10/21～10/27）",
        "thread": "parallel.jsonl", "md_dates": None, "extra": [],
        "result": {"timestamp": "2026-10-27T13:36:13.579Z", "total_cost_usd": 51.31769980000001,
                    "duration_api_ms": 4532947, "modelUsage": {
            "claude-haiku-5-5": {"inputTokens": 1675, "outputTokens": 247, "cacheReadInputTokens": 0,
                                  "cacheCreationInputTokens": 0, "costUSD": 0.000291},
            "claude-opus-5-5": {"inputTokens": 74, "outputTokens": 32303, "cacheReadInputTokens": 11608037,
                                 "cacheCreationInputTokens": 314215, "cacheCreationEphemeral1hInputTokens": 314215,
                                 "cacheCreationEphemeral5mInputTokens": 0, "costUSD": 5.4816834000000005},
            "claude-opus-5-5[1m]": {"inputTokens": 5745, "outputTokens": 387551, "cacheReadInputTokens": 84959612,
                                     "cacheCreationInputTokens": 2635921, "costUSD": 45.8357254}}}},
    "session_01Getq8fsB1Q8DQ9baJC2FAt": {
        "label": "v0.7 對齊、004 plan→implement→converge、人工測試、006（11/29）",
        "thread": "pandian.jsonl", "md_dates": ("2026-11-29", "2026-11-29"), "extra": [],
        "result": {"timestamp": "2026-11-29T12:35:59.109Z", "total_cost_usd": 60.42469340000002,
                    "duration_api_ms": 6370275, "modelUsage": {
            "claude-haiku-5-5": {"inputTokens": 1655, "outputTokens": 367, "cacheReadInputTokens": 0,
                                  "cacheCreationInputTokens": 0, "costUSD": 0.000349},
            "claude-opus-5-5": {"inputTokens": 19466, "outputTokens": 678675, "cacheReadInputTokens": 157163182,
                                 "cacheCreationInputTokens": 1985439, "cacheCreationEphemeral1hInputTokens": 1804383,
                                 "cacheCreationEphemeral5mInputTokens": 181056, "costUSD": 60.42434440000002}}}},
    "session_01Getq8eV8RkFYvpmjihqiu5": {
        "label": "審查與合併 PR #6～#14（11/29）",
        "thread": "hebing.jsonl", "md_dates": None, "extra": [],
        "result": {"timestamp": "2026-11-29T12:34:44.460Z", "total_cost_usd": 5.220916599999999,
                    "duration_api_ms": 508559, "modelUsage": {
            "claude-haiku-5-5": {"inputTokens": 1757, "outputTokens": 277, "cacheReadInputTokens": 0,
                                  "cacheCreationInputTokens": 0, "costUSD": 0.00031420000000000005},
            "claude-opus-5-5": {"inputTokens": 175, "outputTokens": 38128, "cacheReadInputTokens": 10423232,
                                 "cacheCreationInputTokens": 297853, "cacheCreationEphemeral1hInputTokens": 294477,
                                 "cacheCreationEphemeral5mInputTokens": 3376, "costUSD": 5.220602399999999}}}},
}

TS = re.compile(r'^#{2,3} .*?　(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\s*$')

def md_times():
    """匯出對話紀錄每則回覆／工具呼叫的時間。10 月的紀錄是 UTC，11/29 的紀錄是台北時間（UTC+8）。"""
    out = []
    for f in sorted(glob.glob(os.path.join(REPO, "docs/ai-logs/*/*claude*.md"))):
        for line in open(f, encoding="utf-8"):
            m = TS.match(line.rstrip("\n"))
            if not m:
                continue
            t = datetime.strptime(m.group(1) + " " + m.group(2), "%Y-%m-%d %H:%M:%S")
            if m.group(1) >= "2026-11-01":
                t -= timedelta(hours=8)
            out.append((m.group(1), t.replace(tzinfo=timezone.utc), os.path.relpath(f, REPO)))
    return out

def iso(dt):
    return dt.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"

mds = md_times()
os.makedirs(OUT, exist_ok=True)
for sid, s in SESSIONS.items():
    rows = []
    for line in open(os.path.join(THREAD_DIR, s["thread"]), encoding="utf-8"):
        t = json.loads(line)["t"]
        rows.append({"type": "activity", "sessionId": sid, "timestamp": t, "source": "thread_message"})
    if s["md_dates"]:
        lo, hi = s["md_dates"]
        for d, t, f in mds:
            if lo <= d <= hi:
                rows.append({"type": "activity", "sessionId": sid, "timestamp": iso(t),
                             "source": "exported_transcript:" + f})
    for t in s["extra"]:
        rows.append({"type": "activity", "sessionId": sid, "timestamp": t, "source": "session_event_result"})
    r = s["result"]
    rows.append({"type": "session_summary", "sessionId": sid, "timestamp": r["timestamp"],
                 "totalCostUSD": r["total_cost_usd"], "totalAPIDuration": r["duration_api_ms"],
                 "modelUsage": r["modelUsage"], "source": "session_event_result(final)", "label": s["label"]})
    rows.sort(key=lambda x: x["timestamp"])
    with open(os.path.join(OUT, sid + ".jsonl"), "w", encoding="utf-8") as fh:
        for row in rows:
            fh.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(sid, len(rows))

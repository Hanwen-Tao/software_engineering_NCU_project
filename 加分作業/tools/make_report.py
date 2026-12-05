"""產生加分作業報告（HTML）。PDF 用 tools/to_pdf.mjs 轉，或用瀏覽器開 HTML 後列印成 PDF。

用法（在「加分作業」資料夾執行）：
    python tools/make_report.py

讀取：
    claude-cloud-usage.csv   SpecKit／Hanwen-Tao 的 Claude Code 雲端工作階段（session_stats.py 輸出）
    codex-usage.csv          SpecKit／illdoitok 的 Codex（session_stats.py 輸出）
    openspec/*.csv           OpenSpec／LaiTzuYung（session_stats.py 輸出，Codex 或 Claude 皆可）
    problems.csv             問題發現階段比較表
輸出：
    report_group26.html
"""
import csv
import glob
import html
import math
import os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GROUP = "26"

SOURCES = [
    {"flow": "SpecKit", "who": "Hanwen-Tao", "agent": "Claude Code（雲端工作階段，從 Claude 桌面版操作）",
     "files": ["claude-cloud-usage.csv"], "tool_known": False},
    {"flow": "SpecKit", "who": "illdoitok", "agent": "Codex（本機）",
     "files": ["codex-usage.csv"], "tool_known": True},
    {"flow": "OpenSpec", "who": "LaiTzuYung", "agent": None,
     "files": sorted(os.path.relpath(p, HERE) for p in glob.glob(os.path.join(HERE, "openspec", "*.csv"))),
     "tool_known": True},
]
FLOWS = ["SpecKit", "OpenSpec"]

# Sonnet 5.5 公開單價（每百萬 token，美元），與範例圖 9 相同；cache 寫入以 input 的 1.25 倍計
SONNET = {"input": 2.0, "output": 10.0, "cache_read": 0.10, "cache_creation": 2.50}

C = {"blue": "#257de0", "orange": "#f47230", "aqua": "#00b894", "yellow": "#f2a600",
     "gray": "#b9b9b9", "text": "#191919", "text2": "#666666", "grid": "#e6e6e6"}
TOKEN_KEYS = ["input_tokens", "output_tokens", "cache_read_tokens", "cache_creation_tokens"]
COST_KEYS = ["input_cost_usd", "output_cost_usd", "cache_read_cost_usd", "cache_creation_cost_usd"]


def fnum(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def load_source(src):
    rows = []
    for rel in src["files"]:
        path = os.path.join(HERE, rel)
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8-sig") as fh:
            rows += [r for r in csv.DictReader(fh) if r.get("session_id")]
    if not rows:
        return None
    agg = {"sessions": len(rows), "agents": sorted({r["agent"] for r in rows}),
           "status": sorted({r.get("cost_estimate_status") or "unavailable" for r in rows}),
           "files": src["files"]}
    for key in ["active_min", "api_min", "tool_min", "wall_clock_min"] + TOKEN_KEYS + COST_KEYS + ["total_cost_usd"]:
        vals = [fnum(r.get(key)) for r in rows]
        known = [v for v in vals if v is not None]
        agg[key] = sum(known) if known else None
        agg[key + "_complete"] = len(known) == len(vals)
    if not src["tool_known"]:
        agg["tool_min"] = None
    else:
        # Codex 的 api＋tool 是整個回合的時間；超過 --idle 的長工具執行不算 active，
        # 所以逐筆把 tool 限制在 active − api 之內，超出的部分另外記錄。
        cap = over = 0.0
        for r in rows:
            act, api, tool = fnum(r.get("active_min")) or 0, fnum(r.get("api_min")) or 0, fnum(r.get("tool_min")) or 0
            room = max(0.0, act - api)
            cap += min(tool, room)
            over += max(0.0, tool - room)
        agg["tool_in_active"] = cap
        agg["tool_over"] = over
    agg["total_tokens"] = sum(agg[k] or 0 for k in TOKEN_KEYS)
    agg["sonnet_cost"] = {k.replace("_tokens", ""): (agg[k] or 0) * SONNET[k.replace("_tokens", "")] / 1e6
                          for k in TOKEN_KEYS}
    agg["sonnet_total"] = sum(agg["sonnet_cost"].values())
    return agg


def time_parts(a, tool_known):
    api = a["api_min"] or 0
    if tool_known and a["tool_min"] is not None:
        tool = a.get("tool_in_active", a["tool_min"])
        return {"api": api, "tool": tool, "nonai": max(0.0, a["active_min"] - api - tool), "mixed": 0.0}
    return {"api": api, "tool": 0.0, "nonai": 0.0, "mixed": max(0.0, a["active_min"] - api)}


def combine(aggs):
    out = {"active_min": 0.0, "api": 0.0, "tool": 0.0, "nonai": 0.0, "mixed": 0.0, "total_tokens": 0,
           "sonnet_total": 0.0, "total_cost_usd": 0.0, "sessions": 0}
    for k in TOKEN_KEYS + COST_KEYS:
        out[k] = 0.0
    out["sonnet_cost"] = {k: 0.0 for k in SONNET}
    for a, tool_known in aggs:
        parts = time_parts(a, tool_known)
        for k, v in parts.items():
            out[k] += v
        out["active_min"] += a["active_min"] or 0
        out["sessions"] += a["sessions"]
        for k in TOKEN_KEYS + COST_KEYS:
            out[k] += a[k] or 0
        out["total_tokens"] += a["total_tokens"]
        out["total_cost_usd"] += a["total_cost_usd"] or 0
        out["sonnet_total"] += a["sonnet_total"]
        for k in SONNET:
            out["sonnet_cost"][k] += a["sonnet_cost"][k]
    return out


# ---------- SVG ----------

def esc(s):
    return html.escape(str(s), quote=True)


def nice_max(v):
    """回傳 (軸的最大值, 刻度間距)，刻度最多 8 格。"""
    if v <= 0:
        return 1, 0.2
    mag = 10 ** math.floor(math.log10(v))
    for mult in [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10]:
        s = mult * mag
        top = s * math.ceil(v / s)
        if top / s <= 8:
            return top, s
    return v, v / 5


def hbar(rows, segs, unit_fmt, axis_label, width=700, legend=True, note=None):
    """rows: [(label, {seg_key: value} or None, end_label)]；segs: [(key, name, color, hatch)]"""
    left, right = 120, 110
    # 圖例自動換行
    leg = []
    if legend:
        x, line = left, 0
        for key, name, color, hatch in segs:
            w = 19 + 12.5 * len(name) + 22
            if x + w > width - 10 and x > left:
                x, line = left, line + 1
            leg.append((x, 12 + 20 * line, name, "url(#hatch)" if hatch else color))
            x += w
    top = (32 + 20 * (max(l[1] for l in leg) - 12) // 20 + 12) if leg else 16
    bar_h, gap = 28, 26
    plot_w = width - left - right
    vmax = max([sum(v.values()) for _, v, _ in rows if v] + [0])
    axis_max, step = nice_max(vmax * 1.02)
    height = top + len(rows) * (bar_h + gap) + 46
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" '
         'font-family="WenQuanYi Zen Hei, Noto Sans CJK TC, Microsoft JhengHei, sans-serif" font-size="12">'
         % (width, height, width, height)]
    o.append('<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
             '<rect width="6" height="6" fill="#d9d9d9"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9a9a9a" stroke-width="2"/></pattern></defs>')
    for x, ly, name, fill in leg:
        o.append('<rect x="%d" y="%d" width="14" height="10" rx="2" fill="%s"/>' % (x, ly, fill))
        o.append('<text x="%d" y="%d" fill="%s">%s</text>' % (x + 19, ly + 9, C["text"], esc(name)))
    base_y = top + len(rows) * (bar_h + gap)
    t = 0.0
    while t <= axis_max + 1e-9:
        x = left + plot_w * t / axis_max
        o.append('<line x1="%.1f" y1="%d" x2="%.1f" y2="%d" stroke="%s"/>' % (x, top - 6, x, base_y, C["grid"]))
        o.append('<text x="%.1f" y="%d" text-anchor="middle" fill="%s">%s</text>' % (x, base_y + 16, C["text2"], esc(unit_fmt(t, True))))
        t += step
    o.append('<line x1="%d" y1="%d" x2="%d" y2="%d" stroke="#999"/>' % (left, top - 6, left, base_y))
    o.append('<text x="%.1f" y="%d" text-anchor="middle" fill="%s">%s</text>' % (left + plot_w / 2, base_y + 36, C["text2"], esc(axis_label)))
    for i, (label, vals, end_label) in enumerate(rows):
        y = top + i * (bar_h + gap)
        o.append('<text x="%d" y="%.1f" text-anchor="end" fill="%s" font-size="13">%s</text>' % (left - 10, y + bar_h / 2 + 4, C["text"], esc(label)))
        if not vals:
            o.append('<text x="%d" y="%.1f" fill="%s">資料待補（尚未取得 session log 統計）</text>' % (left + 8, y + bar_h / 2 + 4, C["text2"]))
            continue
        total = sum(vals.values())
        w_total = plot_w * total / axis_max
        cid = "clip%d_%d" % (id(rows) % 100000, i)
        r = min(4, w_total / 2)
        o.append('<clipPath id="%s"><path d="M%.1f,%.1f h%.1f a%.1f,%.1f 0 0 1 %.1f,%.1f v%.1f a%.1f,%.1f 0 0 1 -%.1f,%.1f h-%.1f z"/></clipPath>'
                 % (cid, left, y, w_total - r, r, r, r, r, bar_h - 2 * r, r, r, r, r, w_total - r))
        o.append('<g clip-path="url(#%s)">' % cid)
        x = left
        labels = []
        for key, name, color, hatch in segs:
            v = vals.get(key, 0)
            if v <= 0:
                continue
            w = plot_w * v / axis_max
            fill = "url(#hatch)" if hatch else color
            o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%d" fill="%s" stroke="#fff" stroke-width="2"/>' % (x, y, w, bar_h, fill))
            pct = 100.0 * v / total if total else 0
            labels.append((x, w, pct, color, hatch))
            x += w
        o.append('</g>')
        for x0, w, pct, color, hatch in labels:
            if w >= 38 and len(segs) > 1:
                ink = "#ffffff" if color in (C["blue"],) and not hatch else C["text"]
                txt = ("%.0f%%" % pct) if pct >= 10 else ("%.1f%%" % pct)
                o.append('<text x="%.1f" y="%.1f" text-anchor="middle" fill="%s">%s</text>' % (x0 + w / 2, y + bar_h / 2 + 4, ink, txt))
        o.append('<text x="%.1f" y="%.1f" fill="%s" font-size="13">%s</text>' % (left + w_total + 8, y + bar_h / 2 + 4, C["text"], esc(end_label)))
        small = [(seg[1], 100.0 * vals.get(seg[0], 0) / total) for seg in segs if 0 < vals.get(seg[0], 0) and plot_w * vals.get(seg[0], 0) / axis_max < 38]
        if small:
            o.append('<text x="%d" y="%.1f" fill="%s" font-size="11">其他：%s</text>' % (left, y + bar_h + 14, C["text2"], esc("｜".join("%s %.1f%%" % s for s in small))))
    o.append('</svg>')
    svg = "".join(o)
    if note:
        svg += '<p class="note">%s</p>' % note
    return svg


# ---------- 數字格式 ----------

def m(v):
    return "–" if v is None else "{:,.1f}".format(v)


def tok(v):
    return "–" if v is None else "{:,.0f}".format(v)


def usd(v, d=2):
    return "–" if v is None else ("$" + "{:,.%df}" % d).format(v)


def mtok(v):
    return "{:,.1f}M".format(v / 1e6) if v >= 1e5 else "{:,.0f}".format(v)


def main():
    src_aggs = []
    for s in SOURCES:
        a = load_source(s)
        if a and s["agent"] is None:
            s["agent"] = "、".join({"codex": "Codex", "claude": "Claude Code"}.get(x, x) for x in a["agents"])
        src_aggs.append((s, a))
    flows = {}
    for f in FLOWS:
        parts = [(a, s["tool_known"]) for s, a in src_aggs if s["flow"] == f and a]
        flows[f] = combine(parts) if parts else None
    have_open = flows["OpenSpec"] is not None

    # 圖 1 時間
    segs_t = [("api", "等 API 回應（api_min）", C["blue"], False),
              ("tool", "工具執行（tool_min）", C["orange"], False),
              ("nonai", "非 AI 時間（active − api − tool）", C["aqua"], False),
              ("mixed", "工具＋非 AI（雲端紀錄無法拆分）", C["gray"], True)]
    rows_t = []
    for f in FLOWS:
        a = flows[f]
        rows_t.append((f, {k: a[k] for k in ("api", "tool", "nonai", "mixed")} if a else None,
                       ("%s 分鐘" % m(a["active_min"])) if a else ""))
    fig1 = hbar(rows_t, segs_t, lambda v, ax: "%g" % v, "active 時間（分鐘）")

    # 圖 2 token
    segs_k = [("cache_read_tokens", "cache read", C["blue"], False),
              ("cache_creation_tokens", "cache creation", C["orange"], False),
              ("output_tokens", "output", C["aqua"], False),
              ("input_tokens", "input", C["yellow"], False)]
    rows_k = [(f, {k: flows[f][k] for k, *_ in segs_k} if flows[f] else None,
               mtok(flows[f]["total_tokens"]) if flows[f] else "") for f in FLOWS]
    fig2a = hbar(rows_k, segs_k, lambda v, ax: "%g" % (v / 1e6), "token（百萬）")
    segs_k2 = [("output_tokens", "output", C["aqua"], False), ("input_tokens", "input", C["yellow"], False)]
    rows_k2 = [(f, {k: flows[f][k] for k, *_ in segs_k2} if flows[f] else None,
                mtok(flows[f]["output_tokens"] + flows[f]["input_tokens"]) if flows[f] else "") for f in FLOWS]
    fig2b = hbar(rows_k2, segs_k2, lambda v, ax: "%g" % (v / 1e6), "token（百萬）")

    # 圖 3 費用
    segs_c = [("cache_read_cost_usd", "cache read", C["blue"], False),
              ("cache_creation_cost_usd", "cache 寫入", C["orange"], False),
              ("output_cost_usd", "output", C["aqua"], False),
              ("input_cost_usd", "input", C["yellow"], False)]
    rows_c = [(f, {k: flows[f][k] for k, *_ in segs_c} if flows[f] else None,
               usd(flows[f]["total_cost_usd"]) if flows[f] else "") for f in FLOWS]
    fig3a = hbar(rows_c, segs_c, lambda v, ax: "%g" % v, "美元（session_stats.py 估值）")
    segs_s = [("cache_read", "cache read（$0.10）", C["blue"], False),
              ("cache_creation", "cache 寫入（$2.50）", C["orange"], False),
              ("output", "output（$10）", C["aqua"], False),
              ("input", "input（$2）", C["yellow"], False)]
    rows_s = [(f, dict(flows[f]["sonnet_cost"]) if flows[f] else None,
               usd(flows[f]["sonnet_total"]) if flows[f] else "") for f in FLOWS]
    fig3b = hbar(rows_s, segs_s, lambda v, ax: "%g" % v, "美元（統一以 Sonnet 5.5 單價換算，每百萬 token）")
    rows_h = []
    for f in FLOWS:
        a = flows[f]
        if a and a["active_min"]:
            ph = a["total_cost_usd"] / (a["active_min"] / 60)
            rows_h.append((f, {"ph": ph}, "$%.2f／小時" % ph))
        else:
            rows_h.append((f, None, ""))
    fig3c = hbar(rows_h, [("ph", "每 active 小時費用", "#505050", False)], lambda v, ax: "%g" % v,
                 "美元／active 小時（session_stats.py 估值）", legend=False)
    rows_h2 = []
    for f in FLOWS:
        a = flows[f]
        if a and a["active_min"]:
            ph = a["sonnet_total"] / (a["active_min"] / 60)
            rows_h2.append((f, {"ph": ph}, "$%.2f／小時" % ph))
        else:
            rows_h2.append((f, None, ""))
    fig3d = hbar(rows_h2, [("ph", "每 active 小時費用", "#505050", False)], lambda v, ax: "%g" % v,
                 "美元／active 小時（Sonnet 5.5 單價換算）", legend=False)

    # 表格
    def src_table_time():
        h = ['<table><tr><th>流程</th><th>成員／工具</th><th>工作階段</th><th>active_min</th><th>api_min</th><th>tool_min</th><th>非 AI</th><th>工具＋非 AI（無法拆分）</th></tr>']
        for s, a in src_aggs:
            if not a:
                h.append('<tr><td>%s</td><td>%s</td><td colspan="6" class="todo">資料待補</td></tr>' % (s["flow"], esc(s["who"])))
                continue
            p = time_parts(a, s["tool_known"])
            h.append('<tr><td>%s</td><td>%s<br><span class="sub">%s</span></td><td>%d</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
                s["flow"], esc(s["who"]), esc(s["agent"]), a["sessions"], m(a["active_min"]), m(a["api_min"]),
                (m(a["tool_min"]) + ('<br><span class="sub">active 內 %s</span>' % m(p["tool"]) if a.get("tool_over") else "")) if s["tool_known"] else "無法取得", m(p["nonai"]) if s["tool_known"] else "–",
                m(p["mixed"]) if not s["tool_known"] else "–"))
        for f in FLOWS:
            a = flows[f]
            if a:
                h.append('<tr class="total"><td colspan="3">%s 合計</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
                    f, m(a["active_min"]), m(a["api"]), m(a["tool"]), m(a["nonai"]), m(a["mixed"])))
        h.append('</table>')
        return "".join(h)

    def src_table_tokens():
        h = ['<table><tr><th>流程</th><th>成員／工具</th><th>input</th><th>output</th><th>cache read</th><th>cache creation</th><th>合計</th><th>cache read 占比</th></tr>']
        for s, a in src_aggs:
            if not a:
                h.append('<tr><td>%s</td><td>%s</td><td colspan="6" class="todo">資料待補</td></tr>' % (s["flow"], esc(s["who"])))
                continue
            h.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%.1f%%</td></tr>' % (
                s["flow"], esc(s["who"]), tok(a["input_tokens"]), tok(a["output_tokens"]), tok(a["cache_read_tokens"]),
                tok(a["cache_creation_tokens"]), tok(a["total_tokens"]), 100.0 * (a["cache_read_tokens"] or 0) / a["total_tokens"]))
        for f in FLOWS:
            a = flows[f]
            if a:
                h.append('<tr class="total"><td colspan="2">%s 合計</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%.1f%%</td></tr>' % (
                    f, tok(a["input_tokens"]), tok(a["output_tokens"]), tok(a["cache_read_tokens"]), tok(a["cache_creation_tokens"]),
                    tok(a["total_tokens"]), 100.0 * a["cache_read_tokens"] / a["total_tokens"]))
        h.append('</table>')
        return "".join(h)

    def src_table_cost():
        h = ['<table><tr><th>流程</th><th>成員／工具</th><th>input</th><th>output</th><th>cache read</th><th>cache creation</th><th>總費用</th><th>每 active 小時</th><th>估值狀態</th><th>Sonnet 5.5 換算</th><th>換算後每小時</th></tr>']
        for s, a in src_aggs:
            if not a:
                h.append('<tr><td>%s</td><td>%s</td><td colspan="9" class="todo">資料待補</td></tr>' % (s["flow"], esc(s["who"])))
                continue
            hr = a["active_min"] / 60 if a["active_min"] else None
            h.append('<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
                s["flow"], esc(s["who"]), usd(a["input_cost_usd"]), usd(a["output_cost_usd"]), usd(a["cache_read_cost_usd"]),
                usd(a["cache_creation_cost_usd"]), usd(a["total_cost_usd"]), usd(a["total_cost_usd"] / hr) if hr else "–",
                esc("、".join(a["status"])), usd(a["sonnet_total"]), usd(a["sonnet_total"] / hr) if hr else "–"))
        for f in FLOWS:
            a = flows[f]
            if a:
                hr = a["active_min"] / 60
                h.append('<tr class="total"><td colspan="2">%s 合計</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td></td><td>%s</td><td>%s</td></tr>' % (
                    f, usd(a["input_cost_usd"]), usd(a["output_cost_usd"]), usd(a["cache_read_cost_usd"]), usd(a["cache_creation_cost_usd"]),
                    usd(a["total_cost_usd"]), usd(a["total_cost_usd"] / hr), usd(a["sonnet_total"]), usd(a["sonnet_total"] / hr)))
        h.append('</table>')
        return "".join(h)

    def problems_table():
        path = os.path.join(HERE, "problems.csv")
        with open(path, encoding="utf-8-sig") as fh:
            rows = list(csv.reader(fh))
        h = ['<table class="prob"><tr>%s</tr>' % "".join("<th>%s</th>" % esc(c) for c in rows[0])]
        for r in rows[1:]:
            if not any(c.strip() for c in r):
                continue
            h.append("<tr>%s</tr>" % "".join('<td%s>%s</td>' % (' class="todo"' if "待" in c else "", esc(c)) for c in r))
        h.append("</table>")
        return "".join(h)

    sp = flows["SpecKit"]
    cl = dict(src_aggs[0][1] or {})
    cx = dict(src_aggs[1][1] or {})
    op = flows["OpenSpec"]
    cl_parts = time_parts(src_aggs[0][1], False) if src_aggs[0][1] else None
    cx_parts = time_parts(src_aggs[1][1], True) if src_aggs[1][1] else None

    disc = []
    disc.append(
        "<p><b>Token 量與 cache read：</b>SpecKit 一共用了 %s token，其中 cache read 占 %.1f%%。主因是我們的 SpecKit 主要在 Claude Code 的雲端長時間工作階段裡完成（從 Claude 桌面版操作）：主線程一個工作階段從 10/21 開到 10/27，經過調研、constitution 與 001～005 的 specify、clarify、plan、tasks、analyze、implement、converge，上下文常維持在 20 萬～40 萬 token（1M context），每一次 API 呼叫都要重讀這段上下文，所以 cache read 遠多於其他三類。SpecKit 每個子功能還要產出 research、data-model、contracts、quickstart、checklist、三張 PlantUML 圖與圖表驗證，讀寫的文件量本來就比較大。</p>"
        % (mtok(sp["total_tokens"]), 100.0 * sp["cache_read_tokens"] / sp["total_tokens"]))
    disc.append(
        "<p><b>費用差異主要來自模型單價：</b>Claude Code 部分用的是 Opus 5.5，總費用 %s 是 Claude Code 依公開定價自己累計的估值；Codex 部分用的是低價模型，%s token 只估出 %s（狀態 partial）。兩者每百萬 token 的單價相差數十倍，所以直接比美元會誇大差距。圖 3(b) 改用同一套 Sonnet 5.5 單價換算後，SpecKit 是 %s，差異才反映真正的使用量。另外 Claude Code 雲端是訂閱方案，表中金額不是實際帳單。</p>"
        % (usd(cl.get("total_cost_usd")), mtok(cx.get("total_tokens", 0)), usd(cx.get("total_cost_usd")), usd(sp["sonnet_total"])))
    disc.append(
        "<p><b>時間組成：</b>Claude Code 雲端工作階段是交代任務後讓它自己跑完整段流程，人不在旁邊等，所以 %s 分鐘的活動時間裡有 %.0f%% 在等 API 回應，其餘 %s 分鐘是工具執行（跑測試、build、e2e、git）與少量人回覆的時間，雲端紀錄沒辦法再拆開。Codex 部分是組員在本機一步一步操作，非 AI 時間占 %.0f%%，比例明顯較高，反映了人審查、輸入指令、手動測試的時間。</p>"
        % (m(cl.get("active_min")), 100.0 * cl_parts["api"] / cl["active_min"] if cl_parts else 0, m(cl_parts["mixed"]) if cl_parts else "–",
           100.0 * cx_parts["nonai"] / cx["active_min"] if cx_parts else 0))
    if have_open:
        oa = src_aggs[2][1]
        op_parts = time_parts(oa, True)
        unpriced = sum(1 for st in [oa["status"]] for x in st if x == "unavailable")
        disc.append(
            "<p><b>兩套流程比較：</b>OpenSpec 合計 %s 分鐘、%s token、%s（Sonnet 5.5 換算 %s）；SpecKit 合計 %s 分鐘、%s token、%s（換算 %s）。"
            "SpecKit 的 active 時間約是 OpenSpec 的 %.1f 倍，token 與換算後費用約 %.1f 倍；換算成每 active 小時，SpecKit 是 %s、OpenSpec 是 %s，代表 SpecKit 不只做得久，單位時間讀寫的內容也比較多。"
            "差距主要來自：(1) SpecKit 每個子功能都走完整的 specify→clarify→plan→tasks→analyze→implement→converge，並且要先畫圖（Diagram First），文件產物比 OpenSpec 的 proposal／design／tasks 多；"
            "(2) SpecKit 這邊還做了兩組共用的工作（共同需求基準 v0.1～v0.7、T1～T6 測試表、會議決策單、OpenSpec 起步指南），這些用量也記在 SpecKit 的工作階段裡；"
            "(3) SpecKit 多做了 006（判錯遞補、倒數計時，未合入 main）。"
            "若只比同一個工具（Codex），LaiTzuYung 一人用 %s 分鐘完成 OpenSpec 全部 10 個 change，和 SpecKit 全流程相比明顯精簡，符合 OpenSpec 「輕量、以變更為單位」的定位。</p>"
            % (m(op["active_min"]), mtok(op["total_tokens"]), usd(op["total_cost_usd"]), usd(op["sonnet_total"]),
               m(sp["active_min"]), mtok(sp["total_tokens"]), usd(sp["total_cost_usd"]), usd(sp["sonnet_total"]),
               sp["active_min"] / op["active_min"], sp["sonnet_total"] / op["sonnet_total"],
               usd(sp["sonnet_total"] / (sp["active_min"] / 60)), usd(op["sonnet_total"] / (op["active_min"] / 60)),
               m(oa["active_min"])))
        disc.append(
            "<p><b>OpenSpec 的時間組成：</b>OpenSpec 有 %.0f%% 在等 API、%.0f%% 在執行工具、非 AI 時間只占 %.0f%%，比 illdoitok 的 Codex 紀錄（%.0f%%）低，因為 OpenSpec 是一人連續操作、多數時間交給 AI 跑。"
            "另外 Codex 的 tool_min 是以整個回合計算，超過閒置門檻的長時間工具執行（例如跑整套測試、等待伺服器）不算在 active 裡，OpenSpec 有 %s 分鐘屬於這種情況，圖 1 只畫 active 內的 %s 分鐘，原始值列在表中。</p>"
            % (100.0 * op_parts["api"] / oa["active_min"], 100.0 * op_parts["tool"] / oa["active_min"], 100.0 * op_parts["nonai"] / oa["active_min"],
               100.0 * cx_parts["nonai"] / cx["active_min"] if cx_parts else 0, m(oa["tool_over"]), m(op_parts["tool"])))
    else:
        disc.append('<p class="todo"><b>兩套流程比較：</b>OpenSpec 的 session log 統計尚未取得（待 LaiTzuYung 執行 session_stats.py 並放進 openspec/），取得後重新產生本報告即可補上比較。</p>')
    disc.append(
        "<p><b>問題發現階段：</b>SpecKit 自己的問題多半在 specify 與 plan 前後就被發現（寫 spec 時舉例驗算、plan 之後的技術驗證），因為 clarify、checklist、analyze 這幾關會逼著把規則講清楚；"
        "OpenSpec 自己的三個問題（還原空白格沒清空、改版時 Socket 連線被移除、匯入錯誤沒顯示）則都是程式寫完後的人工測試或錄 Demo 時才發現，屬於實作細節與畫面串接，規格階段比較難預先寫到。"
        "兩組共同的三個問題，SpecKit 都是在程式寫完之後、跨組對照與助教公告時才發現，需要回頭修改；OpenSpec 則在 explore／propose 寫規格時就預先避開了。"
        "這不全是流程本身的差異：OpenSpec 組 11/17 才開始，當時助教已公告必須直接讀寫線上試算表，共同需求基準也已經寫好 Q12，還能直接參考 SpecKit 005 的程式。"
        "可見「需求在兩組之間沒有對齊」這類問題，靠任何一套流程內部的檢查都很難抓到，需要共同需求基準與跨組審查；而後開始的一方能直接受益於先行者踩過的坑。</p>")

    session_rows = []
    for s, a in src_aggs:
        for rel in s["files"]:
            path = os.path.join(HERE, rel)
            if not os.path.exists(path):
                continue
            with open(path, encoding="utf-8-sig") as fh:
                for r in csv.DictReader(fh):
                    if not r.get("session_id"):
                        continue
                    session_rows.append('<tr><td>%s</td><td>%s</td><td class="mono">%s</td><td>%s～%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (
                        s["flow"], esc(s["who"]), esc(r["session_id"]), esc(r["first_activity_utc"][:10]), esc(r["last_activity_utc"][:10]),
                        m(fnum(r["active_min"])), m(fnum(r["api_min"])), m(fnum(r["tool_min"])), tok(fnum(r["total_tokens"])), usd(fnum(r["total_cost_usd"]))))

    sens = ""
    sens_path = os.path.join(HERE, "data", "claude-cloud-idle-sensitivity.csv")
    if os.path.exists(sens_path):
        with open(sens_path, encoding="utf-8") as fh:
            sr = list(csv.DictReader(fh))
        sens = '<table><tr><th>--idle 門檻</th><th>active_min 合計</th><th>api_min 合計</th><th>active − api</th></tr>' + "".join(
            '<tr><td>%s 秒</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (r["idle"], m(fnum(r["active_min"])), m(fnum(r["api_min"])),
                                                                         m(fnum(r["active_min"]) - fnum(r["api_min"]))) for r in sr) + "</table>"

    open_src = "、".join(src_aggs[2][0]["files"]) or "（尚未提供）"
    page = TEMPLATE.format(
        group=GROUP, fig1=fig1, fig2a=fig2a, fig2b=fig2b, fig3a=fig3a, fig3b=fig3b, fig3c=fig3c, fig3d=fig3d,
        t_time=src_table_time(), t_tok=src_table_tokens(), t_cost=src_table_cost(), t_prob=problems_table(),
        disc="".join(disc), sessions="".join(session_rows), sens=sens, open_src=esc(open_src),
        draft='<div class="draft">草稿：OpenSpec 的資料與問題表尚待補齊</div>' if (not have_open or "待" in open(os.path.join(HERE, "problems.csv"), encoding="utf-8").read()) else "")
    out = os.path.join(HERE, "report_group%s.html" % GROUP)
    with open(out, "w", encoding="utf-8") as fh:
        fh.write(page)
    print("wrote", out, "| OpenSpec data:", "yes" if have_open else "missing")


TEMPLATE = """<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>第 {group} 組 期末專題加分作業</title>
<style>
@page {{ size: A4; margin: 16mm 15mm 16mm 15mm; }}
body {{ font-family: "WenQuanYi Zen Hei", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif; color: #191919; font-size: 10.5pt; line-height: 1.6; }}
h1 {{ font-size: 19pt; margin: 0 0 4px; text-align: center; }}
.subtitle {{ text-align: center; color: #666; margin-bottom: 14px; }}
h2, .figtitle {{ break-after: avoid; }}
h2 {{ font-size: 13.5pt; border-bottom: 2px solid #257de0; padding-bottom: 3px; margin: 20px 0 8px; }}
h3 {{ font-size: 11pt; margin: 12px 0 4px; }}
table {{ border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 9pt; }}
th, td {{ border: 1px solid #d0d0d0; padding: 3px 5px; text-align: right; vertical-align: top; }}
th {{ background: #f2f2f2; text-align: center; }}
td:first-child, td:nth-child(2) {{ text-align: left; }}
table.prob td {{ text-align: left; }}
tr.total td {{ font-weight: bold; background: #fafafa; }}
.sub {{ color: #666; font-size: 8pt; }}
.todo {{ color: #b45309; }}
.note {{ color: #666; font-size: 8.5pt; margin: 2px 0 8px; }}
.mono {{ font-family: monospace; font-size: 8pt; }}
.fig {{ break-inside: avoid; margin: 6px 0; }}
.figtitle {{ font-weight: bold; margin: 8px 0 2px; }}
.box {{ background: #f6f8fb; border-left: 3px solid #257de0; padding: 6px 10px; font-size: 9.5pt; }}
.draft {{ border: 1px solid #b45309; color: #b45309; padding: 4px 8px; text-align: center; margin-bottom: 10px; }}
.pb {{ break-before: page; }}
ul {{ margin: 4px 0; padding-left: 20px; }}
</style></head><body>
{draft}
<h1>軟體工程期末專題　加分作業</h1>
<div class="subtitle">第 {group} 組｜SpecKit 與 OpenSpec 兩套流程的 AI 使用比較｜資料來源：session_stats.py</div>

<div class="box">
<b>比較對象</b>
<ul>
<li><b>SpecKit 流程</b>：Hanwen-Tao 以 Claude 桌面版操作 Claude Code 雲端工作階段（Opus 5.5）完成 constitution、001～005（另做 006 未合入），illdoitok 以 Codex 完成 v0.7 對齊、審查與人工測試。</li>
<li><b>OpenSpec 流程</b>：LaiTzuYung 一人完成 10 個 change。資料檔：{open_src}。</li>
</ul>
資料來源與計算方式的細節見最後的「附錄」。
</div>

<h2>1. 流程時間比較</h2>
<div class="fig"><div class="figtitle">圖 1　總使用時間與組成（% 為占各自 active 的比例）</div>{fig1}</div>
<p class="note">Claude Code 雲端工作階段的 summary 只有 API 時間，沒有工具時間，所以 active − api 以斜線灰色表示「工具執行＋非 AI（無法拆分）」；Codex 與 OpenSpec 的本機 log 可以拆成三段。Codex 的 tool_min 以整個回合計算，可能包含超過閒置門檻、未計入 active 的長時間工具執行，圖中每個工作階段的工具時間都以 active − api 為上限，原始 tool_min 列在下表。</p>
{t_time}

<h2 class="pb">2. Token 使用量比較</h2>
<div class="fig"><div class="figtitle">圖 2(a)　全部 token 與組成</div>{fig2a}</div>
<div class="fig"><div class="figtitle">圖 2(b)　排除 cache，只看 output＋input</div>{fig2b}</div>
{t_tok}

<h2 class="pb">3. 費用比較</h2>
<div class="fig"><div class="figtitle">圖 3(a)　總費用與組成（session_stats.py 估值：Claude 以 Claude Code 的 totalCostUSD 為總額，Codex 以公開 API 單價估算）</div>{fig3a}</div>
<div class="fig"><div class="figtitle">圖 3(b)　統一以 Sonnet 5.5 單價換算（input $2、output $10、cache read $0.10、cache 寫入 $2.50，每百萬 token）</div>{fig3b}</div>
<div class="fig"><div class="figtitle">圖 3(c)　每 active 小時的費用（session_stats.py 估值）</div>{fig3c}</div>
<div class="fig"><div class="figtitle">圖 3(d)　每 active 小時的費用（Sonnet 5.5 單價換算）</div>{fig3d}</div>
<p class="note">兩組用的模型單價差很多（Opus 5.5 與低價 Codex 模型），所以另外用同一套單價換算，比較的是「用量」而不是「選了哪個模型」。Sonnet 5.5 換算時 thinking 視為已含在 output 內。</p>
{t_cost}

<h2 class="pb">4. 問題發現階段比較</h2>
<p>前三列是兩套流程都會碰到的問題（OpenSpec 欄位說明它在哪個階段處理或預先避開）；其餘是各自遇到的問題，「—」表示另一組沒有遇到。</p>
{t_prob}

<h2>5. 討論</h2>
{disc}

<h2 class="pb">附錄　資料來源與計算方式</h2>
<h3>A. SpecKit／Hanwen-Tao：Claude Code 雲端工作階段（從 Claude 桌面版操作）</h3>
<ul>
<li>SpecKit 的開發是從 Claude 桌面版下指令，但 Claude Code 實際在 Anthropic 的雲端容器裡執行（不是在本機電腦上），雲端容器結束後不會在本機留下 <code>~/.claude/projects/*.jsonl</code>，所以沒辦法直接把 session_stats.py 指向本機資料夾。</li>
<li>我們從 Claude Code 平台保存的工作階段事件紀錄，取出 4 個專題工作階段<b>最後一筆 result 紀錄</b>：Claude Code 自己累計的 totalCostUSD、API 時間（duration_api_ms）、各模型的 input／output／cache read／cache creation token，轉成 session_stats.py 認得的 summary 紀錄（totalCostUSD、totalAPIDuration、modelUsage）。</li>
<li>活動時間用兩種真實時間戳當作活動紀錄：討論串的每一則訊息與進度更新，以及 docs/ai-logs 匯出對話紀錄裡每次回覆、工具呼叫的時間。轉換程式：<code>tools/build_cloud_logs.py</code>，轉好的檔案在 <code>data/claude-cloud-logs/</code>。</li>
<li>再執行 <code>python session_stats.py -a claude --dir data/claude-cloud-logs --all --idle 600 --format csv &gt; claude-cloud-usage.csv</code>。這些時間戳比原始 log 稀疏（活動期間平均 17～98 秒一筆），所以閒置門檻從預設 300 秒放寬到 600 秒，下表列出不同門檻的結果。驗證：主線程 10/27 最後一回合，平台紀錄歷時 41.0 分鐘（13:25:44～14:06:46 UTC），時間軸在這段期間的最大間隔是 220 秒，整段都有計入。</li>
<li>tool_min：summary 沒有工具時間，也沒有逐筆 tool_use／tool_result，因此無法取得。費用分類由 session_stats.py 依 modelUsage 比例分攤；modelUsage 的 1 小時 cache 寫入欄位名稱與程式預期不同，cache 寫入一律以 5 分鐘費率分攤，總額不受影響。</li>
<li>沒有計入：專案協調用的工作階段、統計組員貢獻比例的工作階段、10/19 的 lab 練習。</li>
</ul>
{sens}
<h3>B. SpecKit／illdoitok：Codex（本機）</h3>
<ul><li>illdoitok 在本機執行 <code>python session_stats.py -a codex --all --format csv &gt; codex-usage.csv</code>。估值狀態為 partial（逐 response 的 token 合計與累計紀錄不一致，程式不把缺口當成零成本）。</li></ul>
<h3>C. OpenSpec／LaiTzuYung</h3>
<ul><li>LaiTzuYung 在本機執行 session_stats.py（Codex，18 個工作階段），資料檔：{open_src}。其中 4 個是 codex-auto-review 模型的自動審查工作階段，session_stats.py 沒有它的單價，費用標為 unavailable 不計入總額（token 與時間仍計入）；其餘多數為 partial。</li></ul>
<h3>D. 各工作階段明細</h3>
<table><tr><th>流程</th><th>成員</th><th>session_id</th><th>日期（UTC）</th><th>active_min</th><th>api_min</th><th>tool_min</th><th>total_tokens</th><th>總費用</th></tr>{sessions}</table>
</body></html>
"""

if __name__ == "__main__":
    main()

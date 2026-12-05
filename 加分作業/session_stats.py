#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Summarize local Codex and Claude Code session usage."""

import argparse
import csv
import json
import os
import re
import sys
from datetime import datetime, timezone
from itertools import chain, islice
from pathlib import Path

CLAUDE_USAGE_FIELDS = (
    "input_tokens",
    "output_tokens",
    "cache_creation_input_tokens",
    "cache_read_input_tokens",
)
CLAUDE_SUMMARY_FIELDS = (
    "totalAPIDuration",
    "totalAPIDurationWithoutRetries",
    "totalToolDuration",
    "totalCostUSD",
)
# Public Standard API rates per million tokens as of 2026-11-20.
# https://developers.openai.com/api/docs/pricing.md
# Cache creation uses 30-minute retention. GPT-5.6 Sol uses the
# promotional rate published through November 30, 2026.
CODEX_RATES_USD_PER_MTOK = {
    "gpt-5.6-sol": {
        "input": 4.00, "cache_read": 0.40, "cache_creation": 5.00, "output": 20.00,
    },
    "gpt-5.6-terra": {
        "input": 2.00, "cache_read": 0.20, "cache_creation": 2.50, "output": 12.00,
    },
    "gpt-5.6-luna": {
        "input": 0.20, "cache_read": 0.02, "cache_creation": 0.25, "output": 1.20,
    },
    "gpt-6-astra": {
        "input": 10.00, "cache_read": 1.00, "cache_creation": 12.50, "output": 50.00,
    },
    "gpt-6-sol": {
        "input": 2.00, "cache_read": 0.20, "cache_creation": 2.50, "output": 10.00,
    },
    "gpt-6-luna": {
        "input": 0.10, "cache_read": 0.01, "cache_creation": 0.125, "output": 0.50,
    },
    "gpt-6.1-sol": {
        "input": 2.00, "cache_read": 0.10, "cache_creation": 2.50, "output": 10.00,
    },
    "gpt-6.1-terra": {
        "input": 1.00, "cache_read": 0.05, "cache_creation": 1.25, "output": 5.00,
    },
    "gpt-6.2-astra": {
        "input": 8.00, "cache_read": 0.40, "cache_creation": 10.00, "output": 40.00,
    },
    "gpt-6.2-sol": {
        "input": 2.00, "cache_read": 0.10, "cache_creation": 2.50, "output": 10.00,
    },
    "gpt-5.6-cyber": {
        "input": 12.50, "cache_read": 1.25, "cache_creation": 15.625, "output": 75.00,
    },
    "gpt-6-cyber": {
        "input": 20.00, "cache_read": 2.00, "cache_creation": 25.00, "output": 100.00,
        "long_context_cache_creation_available": False,
    },
    "gpt-6-rosalind": {
        "input": 10.00, "cache_read": 1.00, "cache_creation": 12.50, "output": 50.00,
    },
    "gpt-6-astra-law": {
        "input": 10.00, "cache_read": 1.00, "cache_creation": None, "output": 50.00,
    },
    "gpt-6.2-astra-law": {
        "input": 8.00, "cache_read": 0.40, "cache_creation": 10.00, "output": 40.00,
    },
}
CODEX_RATES_USD_PER_MTOK["gpt-5.6"] = CODEX_RATES_USD_PER_MTOK["gpt-5.6-sol"]
CODEX_LONG_CONTEXT_THRESHOLD = 272000
CODEX_USAGE_FIELDS = (
    "input_tokens", "cached_input_tokens", "cache_write_input_tokens",
    "output_tokens", "total_tokens",
)
TOOL_ITEM_TYPES = frozenset((
    "CommandExecution",
    "FileChange",
    "McpToolCall",
    "CollabToolCall",
    "WebSearch",
    "Extension",
    "ImageView",
))
TS_RE = re.compile(
    r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?$"
)


def parse_ts(value):
    """Parse an ISO-8601 timestamp and return an aware datetime, or None."""
    if not isinstance(value, str):
        return None
    match = TS_RE.match(value.strip())
    if not match:
        return None
    base, fraction, tz = match.groups()
    fraction = (fraction or "0")[:6].ljust(6, "0")
    tz = tz or "Z"
    if tz == "Z":
        tz = "+00:00"
    elif ":" not in tz:
        tz = tz[:3] + ":" + tz[3:]
    try:
        return datetime.fromisoformat("%s.%s%s" % (base, fraction, tz))
    except ValueError:
        return None


def fmt_utc(value):
    return value.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def num(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0
    return int(value)


def number_or_none(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def minutes(value, divisor):
    return None if value is None else round(value / divisor, 2)


def union_interval_ms(intervals, bounds=None):
    """Return the union length of millisecond intervals, optionally clipped."""
    valid = []
    for start, end in intervals:
        if bounds is not None:
            start = max(start, bounds[0])
            end = min(end, bounds[1])
        if end > start:
            valid.append((start, end))
    if not valid:
        return 0.0
    valid.sort()
    total = 0.0
    start, end = valid[0]
    for next_start, next_end in valid[1:]:
        if next_start <= end:
            end = max(end, next_end)
        else:
            total += end - start
            start, end = next_start, next_end
    return total + end - start


def session_root(agent, override):
    if override:
        return Path(override).expanduser()
    if agent == "claude":
        base = Path(os.environ.get("CLAUDE_CONFIG_DIR", "~/.claude")).expanduser()
        return base / "projects"
    base = Path(os.environ.get("CODEX_HOME", "~/.codex")).expanduser()
    return base / "sessions"


def iter_records(path, stats):
    try:
        with open(str(path), "r", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except ValueError:
                    stats["bad_lines"] += 1
                    continue
                if isinstance(record, dict):
                    yield record
                else:
                    stats["bad_lines"] += 1
    except OSError:
        stats["unreadable_files"] += 1


def pick(values, mode):
    if not values:
        return None
    if mode == "last":
        return values[-1]
    if mode == "first":
        return values[0]
    if mode == "max":
        return max(values)
    return sum(values)


def combine_claude_summaries(summaries, mode="last"):
    result = {}
    for field in CLAUDE_SUMMARY_FIELDS:
        values = [
            float(item[field])
            for item in summaries
            if number_or_none(item.get(field)) is not None
        ]
        result[field] = pick(values, mode)
    return result


def claude_cost_from_summaries(summaries):
    """Read the stored session estimate, with per-model cost as a fallback."""
    combined = combine_claude_summaries(summaries)
    if combined["totalCostUSD"] is not None:
        return combined["totalCostUSD"]

    for summary in reversed(summaries):
        model_usage = summary.get("modelUsage")
        if not isinstance(model_usage, dict):
            continue
        costs = [
            number_or_none(values.get("costUSD"))
            for values in model_usage.values()
            if isinstance(values, dict)
        ]
        costs = [value for value in costs if value is not None]
        if costs:
            return sum(costs)
    return None


def claude_model_rates(model, prompt_tokens=0):
    """Return approximate Standard API rates per MTok for known Claude models."""
    name = (model or "").lower().replace("_", "-")
    if "fable-5-2" in name or "mythos-5-2" in name:
        input_rate, output_rate, cache_read_multiplier = 8.0, 40.0, 0.025
    elif "fable-5-1" in name or "mythos-5-1" in name:
        input_rate, output_rate, cache_read_multiplier = 10.0, 50.0, 0.025
    elif "fable-5" in name or "mythos-5" in name:
        input_rate, output_rate, cache_read_multiplier = 10.0, 50.0, 0.1
    elif "opus-5-5" in name:
        input_rate, output_rate, cache_read_multiplier = 4.0, 20.0, 0.05
    elif "sonnet-5-5" in name:
        input_rate, output_rate, cache_read_multiplier = 2.0, 10.0, 0.05
    elif "haiku-5-5" in name:
        if prompt_tokens > 100000:
            input_rate, output_rate = 0.50, 2.50
        else:
            input_rate, output_rate = 0.10, 0.50
        cache_read_multiplier = 0.1
    elif "opus-4-6" in name or "opus-4-7" in name or "opus-4-8" in name:
        input_rate, output_rate, cache_read_multiplier = 5.0, 25.0, 0.1
    elif "opus-4-5" in name:
        input_rate, output_rate, cache_read_multiplier = 5.0, 25.0, 0.1
    elif "opus-5" in name:
        input_rate, output_rate, cache_read_multiplier = 5.0, 25.0, 0.1
    elif "opus-4-1" in name or "opus-4-" in name:
        input_rate, output_rate, cache_read_multiplier = 15.0, 75.0, 0.1
    elif "opus-3" in name or "3-opus" in name:
        input_rate, output_rate, cache_read_multiplier = 15.0, 75.0, 0.1
    elif "sonnet-5" in name:
        input_rate, output_rate, cache_read_multiplier = 2.0, 10.0, 0.1
    elif "sonnet-4" in name:
        input_rate, output_rate, cache_read_multiplier = 3.0, 15.0, 0.1
    elif (
        "sonnet-3" in name
        or "3-7-sonnet" in name
        or "3-5-sonnet" in name
        or "3-sonnet" in name
    ):
        input_rate, output_rate, cache_read_multiplier = 3.0, 15.0, 0.1
    elif "haiku-4-5" in name:
        input_rate, output_rate, cache_read_multiplier = 1.0, 5.0, 0.1
    elif "haiku-3-5" in name or "3-5-haiku" in name:
        input_rate, output_rate, cache_read_multiplier = 0.80, 4.0, 0.1
    elif "haiku-3" in name or "3-haiku" in name:
        input_rate, output_rate, cache_read_multiplier = 0.25, 1.25, 0.1
    else:
        return None
    return {
        "input": input_rate,
        "output": output_rate,
        "cache_read": input_rate * cache_read_multiplier,
        "cache_creation": input_rate * 1.25,
    }


def claude_usage_counts(usage):
    """Normalize Claude transcript or modelUsage token fields."""
    aliases = {
        "input_tokens": ("input_tokens", "inputTokens"),
        "output_tokens": ("output_tokens", "outputTokens"),
        "cache_read_tokens": ("cache_read_input_tokens", "cacheReadInputTokens"),
        "cache_creation_tokens": (
            "cache_creation_input_tokens", "cacheCreationInputTokens",
        ),
    }
    counts = {}
    found = False
    for field, candidates in aliases.items():
        value = None
        for candidate in candidates:
            value = number_or_none(usage.get(candidate))
            if value is not None:
                break
        if value is None and field == "cache_creation_tokens":
            cache = usage.get("cache_creation")
            if isinstance(cache, dict):
                parts = [
                    number_or_none(cache.get(key))
                    for key in ("ephemeral_5m_input_tokens", "ephemeral_1h_input_tokens")
                ]
                if any(part is not None for part in parts):
                    value = sum(max(0, part or 0) for part in parts)
        found |= value is not None
        counts[field] = max(0, int(value)) if value is not None else 0
    return counts, found


def claude_usage_costs(usage, rates):
    counts, _ = claude_usage_counts(usage)
    cache = usage.get("cache_creation")
    one_hour = 0
    if isinstance(cache, dict):
        one_hour = min(
            counts["cache_creation_tokens"],
            max(0, num(cache.get("ephemeral_1h_input_tokens"))),
        )
    short_write = counts["cache_creation_tokens"] - one_hour
    return {
        "input_cost_usd": counts["input_tokens"] * rates["input"] / 1000000.0,
        "output_cost_usd": counts["output_tokens"] * rates["output"] / 1000000.0,
        "cache_read_cost_usd": (
            counts["cache_read_tokens"] * rates["cache_read"] / 1000000.0
        ),
        "cache_creation_cost_usd": (
            (short_write * rates["cache_creation"] + one_hour * rates["input"] * 2.0)
            / 1000000.0
        ),
    }


def sum_cost_breakdowns(breakdowns):
    fields = (
        "input_cost_usd",
        "output_cost_usd",
        "cache_read_cost_usd",
        "cache_creation_cost_usd",
    )
    result = {field: 0.0 for field in fields}
    for breakdown in breakdowns:
        for field in fields:
            result[field] += breakdown.get(field, 0.0)
    return result


def scale_cost_breakdown(breakdown, target_total):
    """Scale category weights to a known total and reconcile rounding."""
    source_total = sum(breakdown.values())
    if source_total <= 0:
        return None
    target_total = round(target_total, 8)
    result = {
        field: round(value * target_total / source_total, 8)
        for field, value in breakdown.items()
    }
    remainder = round(target_total - sum(result.values()), 8)
    if remainder:
        largest = max(result, key=result.get)
        result[largest] = round(result[largest] + remainder, 8)
    return result


def claude_transcript_usage_groups(message_records):
    groups = []
    for message_record in message_records:
        usage = message_record.get("usage", {})
        counts, found = claude_usage_counts(usage)
        if not found:
            continue
        model = message_record.get("model")
        prompt_tokens = (
            counts["input_tokens"]
            + counts["cache_read_tokens"]
            + counts["cache_creation_tokens"]
        )
        rates = claude_model_rates(model, prompt_tokens)
        rates = rates or {
            "input": 1.0, "output": 5.0,
            "cache_read": 0.1, "cache_creation": 1.25,
        }
        groups.append((usage, rates))
    return groups


def claude_usage_group_token_total(groups):
    total = 0
    for usage, _ in groups:
        counts, _ = claude_usage_counts(usage)
        total += sum(counts.values())
    return total


def claude_summary_usage(summaries):
    """Return the newest summary snapshot that contains usable token counts."""
    for summary in reversed(summaries):
        model_usage = summary.get("modelUsage")
        if not isinstance(model_usage, dict):
            continue
        usable = {
            model: usage for model, usage in model_usage.items()
            if isinstance(usage, dict) and claude_usage_counts(usage)[1]
        }
        if usable:
            return usable
    return {}


def claude_cost_estimate(summaries, message_records, model_usage):
    """Use the Claude summary total as an anchor and estimate category shares."""
    summary_cost = claude_cost_from_summaries(summaries)
    summary_usage = [
        (usage, claude_model_rates(model) or {
            "input": 1.0, "output": 5.0,
            "cache_read": 0.1, "cache_creation": 1.25,
        })
        for model, usage in model_usage.items()
    ]

    if summary_cost is not None:
        transcript_usage = claude_transcript_usage_groups(message_records)
        if summary_usage and (
            not transcript_usage
            or claude_usage_group_token_total(summary_usage)
            > claude_usage_group_token_total(transcript_usage)
        ):
            usage_groups = summary_usage
            method = "claude_summary_cost_weighted_allocation"
        else:
            usage_groups = transcript_usage
            method = "claude_summary_cost_transcript_allocation"
        raw_breakdown = sum_cost_breakdowns([
            claude_usage_costs(usage, rates)
            for usage, rates in usage_groups
        ])
        if sum(raw_breakdown.values()) > 0:
            breakdown = scale_cost_breakdown(raw_breakdown, summary_cost)
            return round(summary_cost, 8), "complete", method, "", breakdown
        if summary_cost == 0:
            zero_breakdown = {field: 0.0 for field in raw_breakdown}
            return 0.0, "complete", method, "", zero_breakdown
        return (
            round(summary_cost, 8), "partial", method,
            "", {},
        )

    direct_breakdowns = []
    unpriced_models = set()
    summary_only = not any(
        claude_usage_counts(item["usage"])[1] for item in message_records
    ) and bool(model_usage)
    records = (
        [{"model": model, "usage": usage} for model, usage in model_usage.items()]
        if summary_only else message_records
    )
    for message_record in records:
        usage = message_record.get("usage", {})
        counts, found = claude_usage_counts(usage)
        if not found:
            continue
        model = message_record.get("model")
        prompt_tokens = (
            counts["input_tokens"]
            + counts["cache_read_tokens"]
            + counts["cache_creation_tokens"]
        )
        rates = claude_model_rates(model, 0 if summary_only else prompt_tokens)
        if rates is None:
            unpriced_models.add(model or "unknown")
            continue
        direct_breakdowns.append(claude_usage_costs(usage, rates))

    if not direct_breakdowns:
        return None, "unavailable", "unavailable", ";".join(sorted(unpriced_models)), {}
    breakdown = {
        field: round(value, 8)
        for field, value in sum_cost_breakdowns(direct_breakdowns).items()
    }
    total = round(sum(breakdown.values()), 8)
    status = "partial" if unpriced_models or summary_only else "complete"
    method = (
        "claude_summary_token_rate_estimate" if summary_only
        else "claude_model_api_rate_estimate"
    )
    return (
        total, status, method,
        ";".join(sorted(unpriced_models)), breakdown,
    )


def codex_cumulative_usage(usage):
    counts = {field: num(usage.get(field)) for field in CODEX_USAGE_FIELDS}
    if usage.get("total_tokens") is None:
        counts["total_tokens"] = None
    return counts


def subtract_codex_usage(usage, baseline):
    difference = {}
    for field in CODEX_USAGE_FIELDS:
        current, inherited = usage[field], baseline[field]
        if current is None or inherited is None:
            difference[field] = None
        elif current < inherited:
            return None
        else:
            difference[field] = current - inherited
    return difference


class Session:
    def __init__(self, sid, agent):
        self.sid = sid
        self.agent = agent
        self.times = []
        self.messages = {}
        self.summaries = []
        self.claude_usage_records = []
        self.claude_has_inherited_messages = False
        self.claude_user_times = {}
        self.claude_response_times = {}
        self.claude_tool_starts = {}
        self.claude_tool_ends = {}
        self.codex_usage_records = []
        self.codex_latest = None
        self.codex_fork = None
        self.codex_fork_baseline = None
        self.codex_turn_models = {}
        self.codex_response_usages = {}
        self.codex_turn_durations = {}
        self.codex_tool_intervals = {}
        self.codex_pending_calls = {}
        self.anonymous_message = 0

    def add_common_time(self, record):
        timestamp = parse_ts(record.get("timestamp"))
        if timestamp is not None:
            self.times.append(timestamp)
        return timestamp

    def add_claude_record(self, record):
        origin = record.get("forkedFrom")
        source_sid = origin.get("sessionId") if isinstance(origin, dict) else None
        source_uuid = origin.get("messageUuid") if isinstance(origin, dict) else None
        inherited = (
            isinstance(source_sid, str) and bool(source_sid) and source_sid != self.sid
            and isinstance(source_uuid, str) and bool(source_uuid)
        )
        if inherited:
            self.claude_has_inherited_messages = True
            timestamp = parse_ts(record.get("timestamp"))
        else:
            timestamp = self.add_common_time(record)

        if any(record.get(field) is not None for field in CLAUDE_SUMMARY_FIELDS) or (
            isinstance(record.get("modelUsage"), dict)
        ):
            if not inherited:
                self.summaries.append(record)
            self.claude_usage_records.append({
                "type": "session_summary",
                "record": record,
            })
            return

        message = record.get("message")
        if not isinstance(message, dict) or message.get("model") == "<synthetic>":
            return
        if timestamp is not None and not inherited:
            self.add_claude_timing_event(record, message, timestamp.timestamp() * 1000.0)
        if record.get("type") != "assistant":
            return
        usage = message.get("usage")
        if not isinstance(usage, dict) or not claude_usage_counts(usage)[1]:
            return
        entry = {
            "type": "assistant_usage",
            "timestamp": fmt_utc(timestamp) if timestamp is not None else None,
            "message_id": message.get("id") or record.get("uuid"),
            "model": message.get("model"),
            "usage": usage,
        }
        if inherited:
            entry["forked_from"] = origin
        self.claude_usage_records.append(entry)
        if inherited:
            return

        key = message.get("id") or record.get("uuid")
        if not key:
            self.anonymous_message += 1
            key = "anonymous-%d" % self.anonymous_message
        previous = self.messages.get(key)
        if previous is None or claude_usage_counts(usage)[0]["output_tokens"] >= (
            claude_usage_counts(previous["usage"])[0]["output_tokens"]
        ):
            self.messages[key] = {
                "usage": usage,
                "model": message.get("model"),
            }

    def add_claude_timing_event(self, record, message, time_ms):
        kind = record.get("type")
        content = message.get("content")
        blocks = content if isinstance(content, list) else []
        if kind == "user":
            tool_results = [
                block["tool_use_id"] for block in blocks
                if isinstance(block, dict) and block.get("type") == "tool_result"
                and isinstance(block.get("tool_use_id"), str)
            ]
            for tool_id in tool_results:
                self.claude_tool_ends[tool_id] = min(
                    time_ms, self.claude_tool_ends.get(tool_id, time_ms)
                )
            uuid = record.get("uuid")
            if isinstance(uuid, str) and (tool_results or not record.get("isMeta")):
                self.claude_user_times[uuid] = time_ms
        elif kind == "assistant":
            key = message.get("id") or record.get("uuid")
            parent = record.get("parentUuid")
            if isinstance(key, str) and isinstance(parent, str):
                previous = self.claude_response_times.get(key)
                if previous is None or time_ms < previous[0]:
                    self.claude_response_times[key] = (time_ms, parent)
            for block in blocks:
                if not isinstance(block, dict) or block.get("type") != "tool_use":
                    continue
                tool_id = block.get("id")
                if isinstance(tool_id, str):
                    self.claude_tool_starts[tool_id] = min(
                        time_ms, self.claude_tool_starts.get(tool_id, time_ms)
                    )

    def claude_timing_estimates(self):
        # Parent links avoid treating idle time before a user message as API time.
        api_intervals = []
        for end, parent in self.claude_response_times.values():
            start = self.claude_user_times.get(parent)
            if start is not None and start <= end:
                api_intervals.append((start, end))

        tool_intervals = []
        for tool_id, start in self.claude_tool_starts.items():
            end = self.claude_tool_ends.get(tool_id)
            if end is not None and start <= end:
                tool_intervals.append((start, end))

        api_ms = union_interval_ms(api_intervals) if api_intervals else None
        tool_ms = union_interval_ms(tool_intervals) if tool_intervals else None
        if api_intervals and not (self.claude_tool_starts or self.claude_tool_ends):
            tool_ms = 0.0
        return api_ms, tool_ms

    def add_codex_record(self, record):
        timestamp = self.add_common_time(record)
        record_type = record.get("type")
        payload = record.get("payload")
        if not isinstance(payload, dict):
            return

        if record_type == "session_meta":
            parent = payload.get("forked_from_id")
            if isinstance(parent, str) and parent:
                self.codex_fork = (parent, payload.get("forked_from_ordinal_exclusive"))
            return

        if record_type == "turn_context":
            turn_id = payload.get("turn_id")
            model = payload.get("model")
            if isinstance(turn_id, str) and isinstance(model, str):
                self.codex_turn_models[turn_id] = model
            return

        if record_type == "token_usage_record":
            usage = payload.get("usage")
            turn_id = payload.get("turn_id")
            if not isinstance(usage, dict):
                return
            response_id = payload.get("response_id")
            key = response_id or "record-%d" % len(self.codex_response_usages)
            self.codex_response_usages[key] = {
                "turn_id": turn_id if isinstance(turn_id, str) else None,
                "usage": {
                    "input_tokens": num(usage.get("input_tokens")),
                    "cached_input_tokens": num(usage.get("cached_input_tokens")),
                    "cache_write_input_tokens": num(usage.get("cache_write_input_tokens")),
                    "output_tokens": num(usage.get("output_tokens")),
                    "total_tokens": num(usage.get("total_tokens")),
                },
            }
            self.codex_usage_records.append({
                "type": "token_usage_record",
                "timestamp": fmt_utc(timestamp) if timestamp is not None else None,
                "response_id": response_id,
                "turn_id": turn_id,
                "usage": self.codex_response_usages[key]["usage"],
            })
            return

        if record_type == "response_item":
            item_type = payload.get("type")
            call_id = payload.get("call_id")
            if not isinstance(call_id, str) or timestamp is None:
                return
            metadata = payload.get("internal_chat_message_metadata_passthrough")
            turn_id = metadata.get("turn_id") if isinstance(metadata, dict) else None
            if item_type in ("function_call", "custom_tool_call"):
                self.codex_pending_calls[call_id] = (
                    timestamp.timestamp() * 1000.0,
                    turn_id if isinstance(turn_id, str) else None,
                )
            elif item_type in ("function_call_output", "custom_tool_call_output"):
                start = self.codex_pending_calls.pop(call_id, None)
                if start is not None:
                    start_ms, call_turn = start
                    end_ms = timestamp.timestamp() * 1000.0
                    self.add_codex_tool_interval(
                        call_turn or (turn_id if isinstance(turn_id, str) else None),
                        start_ms,
                        end_ms,
                    )
            return

        if record_type != "event_msg":
            return

        event_type = payload.get("type")
        if event_type == "task_complete":
            turn_id = payload.get("turn_id")
            duration_ms = number_or_none(payload.get("duration_ms"))
            if isinstance(turn_id, str) and duration_ms is not None:
                start_seconds = number_or_none(payload.get("started_at"))
                ttft_ms = number_or_none(payload.get("time_to_first_token_ms"))
                self.codex_turn_durations[turn_id] = {
                    "duration_ms": duration_ms,
                    "start_ms": start_seconds * 1000.0 if start_seconds is not None else None,
                    "time_to_first_token_ms": ttft_ms,
                }
            return

        if event_type == "item_completed":
            item = payload.get("item")
            if not isinstance(item, dict) or item.get("type") not in TOOL_ITEM_TYPES:
                return
            turn_id = payload.get("turn_id")
            turn_id = turn_id if isinstance(turn_id, str) else None
            start_ms = number_or_none(payload.get("started_at_ms"))
            end_ms = number_or_none(payload.get("completed_at_ms"))
            if start_ms is None or end_ms is None:
                duration = item.get("duration")
                if isinstance(duration, dict) and timestamp is not None:
                    seconds = number_or_none(duration.get("secs"))
                    nanos = number_or_none(duration.get("nanos"))
                    if seconds is not None and nanos is not None:
                        duration_ms = seconds * 1000.0 + nanos / 1000000.0
                        end_ms = timestamp.timestamp() * 1000.0
                        start_ms = end_ms - duration_ms
            self.add_codex_tool_interval(turn_id, start_ms, end_ms)
            return

        if event_type != "token_count":
            return
        info = payload.get("info")
        if not isinstance(info, dict):
            return
        total = info.get("total_token_usage")
        if not isinstance(total, dict):
            return
        usage = codex_cumulative_usage(total)
        entry = {
            "type": "token_count",
            "timestamp": fmt_utc(timestamp) if timestamp is not None else None,
            "total_token_usage": usage,
            "last_token_usage": info.get("last_token_usage"),
        }
        self.codex_usage_records.append(entry)
        if self.codex_latest is None:
            self.codex_latest = (timestamp, usage)
        elif timestamp is not None and (
            self.codex_latest[0] is None or timestamp >= self.codex_latest[0]
        ):
            self.codex_latest = (timestamp, usage)
        elif timestamp is None and self.codex_latest[0] is None:
            self.codex_latest = (timestamp, usage)

    def add_codex_tool_interval(self, turn_id, start_ms, end_ms):
        if start_ms is None or end_ms is None or end_ms < start_ms:
            return
        self.codex_tool_intervals.setdefault(turn_id, []).append(
            (float(start_ms), float(end_ms))
        )

    def codex_timing_estimates(self):
        if not self.codex_turn_durations:
            tool_ms = sum(
                union_interval_ms(intervals)
                for intervals in self.codex_tool_intervals.values()
            )
            return None, (tool_ms if self.codex_tool_intervals else None)

        api_ms = 0.0
        tool_ms = 0.0
        for turn_id, timing in self.codex_turn_durations.items():
            duration_ms = timing["duration_ms"]
            start_ms = timing["start_ms"]
            bounds = (
                (start_ms, start_ms + duration_ms)
                if start_ms is not None else None
            )
            intervals = self.codex_tool_intervals.get(turn_id, [])
            turn_tool_ms = union_interval_ms(intervals, bounds)
            tool_ms += turn_tool_ms
            residual_ms = max(0.0, duration_ms - turn_tool_ms)
            ttft_ms = timing["time_to_first_token_ms"]
            if ttft_ms is not None:
                residual_ms = max(residual_ms, min(duration_ms, ttft_ms))
            api_ms += residual_ms

        for turn_id, intervals in self.codex_tool_intervals.items():
            if turn_id not in self.codex_turn_durations:
                tool_ms += union_interval_ms(intervals)

        return api_ms, tool_ms

    def codex_local_usage(self):
        if self.codex_latest is None:
            return None
        usage = self.codex_latest[1]
        if self.codex_fork is None:
            return usage
        if self.codex_fork_baseline is None:
            return None
        return subtract_codex_usage(usage, self.codex_fork_baseline)

    def codex_cost_estimate(self, local_usage):
        if not self.codex_response_usages:
            models = set(self.codex_turn_models.values())
            if local_usage is not None and len(models) == 1:
                model = next(iter(models))
                rate = CODEX_RATES_USD_PER_MTOK.get(model)
                if rate is not None:
                    long_context = local_usage["input_tokens"] > CODEX_LONG_CONTEXT_THRESHOLD
                    breakdown = {
                        field: round(value, 8)
                        for field, value in self.price_codex_usage(
                            local_usage, rate, long_context
                        ).items()
                    }
                    return (
                        round(sum(breakdown.values()), 8),
                        "partial",
                        model if "cache_creation_cost_usd" not in breakdown else "",
                        breakdown,
                    )
            return None, "unavailable", "", {}

        cost_breakdown = {
            "input_cost_usd": 0.0,
            "output_cost_usd": 0.0,
            "cache_read_cost_usd": 0.0,
            "cache_creation_cost_usd": 0.0,
        }
        priced_responses = 0
        unpriced_cache_creation = False
        unpriced_models = set()
        summed_usage = {
            field: 0
            for field in (
                "input_tokens",
                "cached_input_tokens",
                "cache_write_input_tokens",
                "output_tokens",
                "total_tokens",
            )
        }
        for response in self.codex_response_usages.values():
            turn_id = response["turn_id"]
            usage = response["usage"]
            for field in summed_usage:
                summed_usage[field] += usage[field]
            model = self.codex_turn_models.get(turn_id)
            rate = CODEX_RATES_USD_PER_MTOK.get(model)
            if rate is None:
                unpriced_models.add(model or "unknown")
                continue
            long_context = usage["input_tokens"] > CODEX_LONG_CONTEXT_THRESHOLD
            response_costs = self.price_codex_usage(usage, rate, long_context)
            if "cache_creation_cost_usd" not in response_costs:
                unpriced_models.add(model)
                unpriced_cache_creation = True
            for field, amount in response_costs.items():
                cost_breakdown[field] += amount
            priced_responses += 1

        totals_match = local_usage is not None and all(
            count is None or count == summed_usage[field]
            for field, count in local_usage.items()
        )

        if priced_responses == 0:
            status = "unavailable"
            amount = None
            cost_breakdown = {}
        else:
            status = "complete" if not unpriced_models and totals_match else "partial"
            cost_breakdown = {
                field: round(value, 8)
                for field, value in cost_breakdown.items()
            }
            amount = round(sum(cost_breakdown.values()), 8)
            if unpriced_cache_creation:
                cost_breakdown["cache_creation_cost_usd"] = None
        return amount, status, ";".join(sorted(unpriced_models)), cost_breakdown

    @staticmethod
    def price_codex_usage(usage, rate, long_context):
        input_total = usage["input_tokens"]
        cache_read = usage["cached_input_tokens"]
        cache_creation = usage["cache_write_input_tokens"]
        input_tokens = max(0, input_total - cache_read - cache_creation)
        input_multiplier = 2.0 if long_context else 1.0
        output_multiplier = 1.5 if long_context else 1.0
        breakdown = {
            "input_cost_usd": (
                input_tokens * rate["input"] * input_multiplier / 1000000.0
            ),
            "output_cost_usd": (
                usage["output_tokens"] * rate["output"] * output_multiplier / 1000000.0
            ),
            "cache_read_cost_usd": (
                cache_read * rate["cache_read"] * input_multiplier / 1000000.0
            ),
        }
        cache_creation_rate = rate["cache_creation"]
        if long_context and not rate.get("long_context_cache_creation_available", True):
            cache_creation_rate = None
        if not cache_creation:
            breakdown["cache_creation_cost_usd"] = 0.0
        elif cache_creation_rate is not None:
            breakdown["cache_creation_cost_usd"] = (
                cache_creation * cache_creation_rate * input_multiplier / 1000000.0
            )
        return breakdown

    def result(self, idle_seconds, raw):
        timestamps = sorted(self.times)
        if timestamps:
            wall = (timestamps[-1] - timestamps[0]).total_seconds() / 60.0
            gaps = [
                (right - left).total_seconds()
                for left, right in zip(timestamps, timestamps[1:])
            ]
            active = sum(gap for gap in gaps if gap <= idle_seconds) / 60.0
            first, last = fmt_utc(timestamps[0]), fmt_utc(timestamps[-1])
        else:
            wall = active = 0.0
            first = last = None

        row = {
            "agent": self.agent,
            "session_id": self.sid,
            "first_activity_utc": first,
            "last_activity_utc": last,
            "wall_clock_min": round(wall, 2),
            "active_min": round(active, 2),
            "input_tokens": None,
            "output_tokens": None,
            "cache_read_tokens": None,
            "cache_creation_tokens": None,
            "total_tokens": None,
            "api_min": None,
            "tool_min": None,
            "api_min_method": "unavailable",
            "tool_min_method": "unavailable",
            "input_cost_usd": None,
            "output_cost_usd": None,
            "cache_read_cost_usd": None,
            "cache_creation_cost_usd": None,
            "total_cost_usd": None,
            "cost_method": "unavailable",
            "cost_per_active_min_usd": None,
            "cost_estimate_status": "unavailable",
            "cost_unpriced_models": "",
        }

        if self.agent == "claude":
            message_records = list(self.messages.values())
            # Summary aggregates have no per-message provenance for forks.
            summaries = [] if self.claude_has_inherited_messages else self.summaries
            model_usage = claude_summary_usage(summaries)
            usages = [item["usage"] for item in message_records] or model_usage.values()
            counts = [claude_usage_counts(usage)[0] for usage in usages]
            if counts:
                totals = {field: sum(usage[field] for usage in counts) for field in counts[0]}
                row.update(totals, total_tokens=sum(totals.values()))

            durations = combine_claude_summaries(summaries)
            api_ms = durations["totalAPIDuration"]
            tool_ms = durations["totalToolDuration"]
            if api_ms is not None:
                row["api_min_method"] = "claude_session_summary"
            if tool_ms is not None:
                row["tool_min_method"] = "claude_session_summary"
            if api_ms is None or tool_ms is None:
                estimated_api_ms, estimated_tool_ms = self.claude_timing_estimates()
                if api_ms is None and estimated_api_ms is not None:
                    api_ms = estimated_api_ms
                    row["api_min_method"] = "claude_linked_message_intervals_estimate"
                if tool_ms is None and estimated_tool_ms is not None:
                    tool_ms = estimated_tool_ms
                    row["tool_min_method"] = "claude_tool_call_intervals_estimate"
            row["api_min"] = minutes(api_ms, 60000.0)
            row["tool_min"] = minutes(tool_ms, 60000.0)
            cost, cost_status, cost_method, unpriced_models, cost_breakdown = (
                claude_cost_estimate(summaries, message_records, model_usage)
            )
            if cost_status == "complete" and self.claude_has_inherited_messages and self.summaries:
                cost_status = "partial"
            if cost is not None:
                row["total_cost_usd"] = round(cost, 8)
                row.update(cost_breakdown)
                row["cost_method"] = cost_method
            row["cost_estimate_status"] = cost_status
            row["cost_unpriced_models"] = unpriced_models
        else:
            usage = self.codex_local_usage()
            if usage is not None:
                # Codex input_tokens includes the cached read and cache-write portions.
                cache_read = usage["cached_input_tokens"]
                cache_creation = usage["cache_write_input_tokens"]
                input_tokens = max(
                    0,
                    usage["input_tokens"] - cache_read - cache_creation,
                )
                output_tokens = usage["output_tokens"]
                row.update({
                    "input_tokens": input_tokens,
                    "output_tokens": output_tokens,
                    "cache_read_tokens": cache_read,
                    "cache_creation_tokens": cache_creation,
                    "total_tokens": input_tokens + output_tokens + cache_read + cache_creation,
                })
            api_ms, tool_ms = self.codex_timing_estimates()
            row["api_min"] = minutes(api_ms, 60000.0)
            row["tool_min"] = minutes(tool_ms, 60000.0)
            if api_ms is not None:
                row["api_min_method"] = "turn_duration_minus_tool_intervals_estimate"
            if tool_ms is not None:
                row["tool_min_method"] = "item_and_call_intervals_estimate"
            cost, status, unpriced_models, cost_breakdown = self.codex_cost_estimate(usage)
            if cost is not None:
                row["total_cost_usd"] = cost
                row.update(cost_breakdown)
                row["cost_method"] = "codex_api_equivalent_rate_estimate"
            row["cost_estimate_status"] = status
            row["cost_unpriced_models"] = unpriced_models

        if row["total_cost_usd"] is not None and active > 0:
            row["cost_per_active_min_usd"] = round(
                row["total_cost_usd"] / active, 8
            )
        if raw:
            row["raw_usage_records"] = (
                self.claude_usage_records
                if self.agent == "claude" else self.codex_usage_records
            )
        return row


def claude_fallback_key(path, root):
    try:
        parts = path.relative_to(root).parts
    except ValueError:
        return path.stem
    if "subagents" in parts:
        index = parts.index("subagents")
        if index > 0:
            return parts[index - 1]
    return path.stem


def load_claude(paths, root, only=None):
    sessions = {}
    stats = {"bad_lines": 0, "unreadable_files": 0}
    for path in paths:
        fallback = claude_fallback_key(path, root)
        for record in iter_records(path, stats):
            sid = record.get("sessionId")
            if not isinstance(sid, str) or not sid:
                sid = fallback
            if only is not None and sid != only:
                continue
            session = sessions.setdefault(sid, Session(sid, "claude"))
            session.add_claude_record(record)
    return sessions, stats


def codex_record_session_id(record):
    if record.get("type") != "session_meta":
        return None
    payload = record.get("payload")
    sid = payload.get("id") if isinstance(payload, dict) else None
    return sid if isinstance(sid, str) and sid else None


def codex_log_session_id(path):
    stats = {"bad_lines": 0, "unreadable_files": 0}
    records = iter_records(path, stats)
    try:
        return next((
            sid for record in records
            if (sid := codex_record_session_id(record)) is not None
        ), path.stem)
    finally:
        records.close()


def codex_parent_usage_at_fork(path, ordinal):
    stats = {"bad_lines": 0, "unreadable_files": 0}
    records = iter_records(path, stats)
    count = 0
    usage = dict.fromkeys(CODEX_USAGE_FIELDS, 0)
    try:
        for record in islice(records, ordinal):
            count += 1
            if record.get("type") != "event_msg":
                continue
            payload = record.get("payload")
            if not isinstance(payload, dict) or payload.get("type") != "token_count":
                continue
            info = payload.get("info")
            total = info.get("total_token_usage") if isinstance(info, dict) else None
            if isinstance(total, dict):
                usage = codex_cumulative_usage(total)
    finally:
        records.close()
    if count != ordinal or any(stats.values()):
        return None
    return usage


def resolve_codex_fork_baseline(session, paths_by_id):
    parent, ordinal = session.codex_fork
    if type(ordinal) is not int or not 0 <= ordinal <= sys.maxsize or parent == session.sid:
        return None
    first = next((
        entry for entry in session.codex_usage_records if entry["type"] == "token_count"
    ), None)
    last = first.get("last_token_usage") if first else None
    if not isinstance(last, dict) or any(
        type(last.get(field)) is not int or last[field] < 0
        for field in ("input_tokens", "output_tokens")
    ):
        return None
    inherited = subtract_codex_usage(
        first["total_token_usage"], codex_cumulative_usage(last)
    )
    if inherited is None:
        return None

    # The ordinal is exclusive. Confirm the parent snapshot against the
    # opening child counter before using it, since exports can omit records.
    for path in paths_by_id.get(parent, ()):
        baseline = codex_parent_usage_at_fork(path, ordinal)
        if baseline is not None and all(
            baseline[field] == value
            for field, value in inherited.items() if value is not None
        ):
            return baseline
    return None


def load_codex(paths, only=None, parent_paths=()):
    sessions = {}
    paths_by_id = {}
    stats = {"bad_lines": 0, "unreadable_files": 0}
    for path in paths:
        records = iter_records(path, stats)
        first = next(records, None)
        if first is None:
            continue
        # Some exports place metadata after records that still need parsing.
        sid = codex_record_session_id(first) or codex_log_session_id(path)
        paths_by_id.setdefault(sid, []).append(path)
        if only is not None and only not in (sid, path.stem):
            records.close()
            continue
        session = sessions.get(sid)
        if session is None:
            session = sessions[sid] = Session(sid, "codex")
        for record in chain((first,), records):
            session.add_codex_record(record)

    forks = [session for session in sessions.values() if session.codex_fork]
    if forks and parent_paths:
        parents = {session.codex_fork[0] for session in forks}
        for path in parent_paths:
            sid = codex_log_session_id(path)
            if sid in parents:
                paths_by_id.setdefault(sid, []).append(path)
    for session in forks:
        session.codex_fork_baseline = resolve_codex_fork_baseline(session, paths_by_id)
    return sessions, stats


def paths_for_claude_session(root, sid):
    main_paths = sorted(root.rglob("%s.jsonl" % sid))
    paths = list(main_paths)
    project_dirs = {path.parent for path in main_paths}
    project_dirs.update(
        directory.parent
        for directory in root.rglob(sid)
        if directory.is_dir()
    )
    for project_dir in sorted(project_dirs):
        for agent_path in sorted(project_dir.glob("agent-*.jsonl")):
            try:
                with open(str(agent_path), "r", encoding="utf-8", errors="replace") as handle:
                    if sid in handle.read():
                        paths.append(agent_path)
            except OSError:
                pass
        subdirectory = project_dir / sid
        if subdirectory.is_dir():
            paths.extend(sorted(subdirectory.rglob("*.jsonl")))
    seen = set()
    return [path for path in paths if not (path in seen or seen.add(path))]


def latest_claude_session(root):
    candidates = [path for path in root.rglob("*.jsonl") if not path.name.startswith("agent-")]
    if not candidates:
        return None
    return max(candidates, key=lambda path: path.stat().st_mtime).stem


def latest_file(paths):
    if not paths:
        return None
    return max(paths, key=lambda path: path.stat().st_mtime)


TABLE_COLUMNS = [
    ("agent", "agent"),
    ("session_id", "session_id"),
    ("first_activity_utc", "first_activity_utc"),
    ("last_activity_utc", "last_activity_utc"),
    ("wall_clock_min", "wall_clock_min"),
    ("active_min", "active_min"),
    ("input_tokens", "input_tokens"),
    ("output_tokens", "output_tokens"),
    ("cache_read_tokens", "cache_read"),
    ("cache_creation_tokens", "cache_creation"),
    ("total_tokens", "total_tokens"),
    ("input_cost_usd", "input_cost"),
    ("output_cost_usd", "output_cost"),
    ("cache_read_cost_usd", "cache_read_cost"),
    ("cache_creation_cost_usd", "cache_creation_cost"),
    ("api_min", "api_min"),
    ("tool_min", "tool_min"),
    ("total_cost_usd", "cost_usd"),
    ("cost_method", "cost_method"),
    ("cost_per_active_min_usd", "cost_per_active_min"),
    ("cost_estimate_status", "cost_status"),
    ("cost_unpriced_models", "unpriced_models"),
]


def print_table(rows):
    table = [[heading for _, heading in TABLE_COLUMNS]]
    for row in rows:
        table.append([
            "-" if row.get(key) is None else str(row.get(key))
            for key, _ in TABLE_COLUMNS
        ])
    widths = [max(len(line[index]) for line in table) for index in range(len(TABLE_COLUMNS))]
    for line_number, line in enumerate(table):
        cells = [
            value.ljust(width) if index < 4 else value.rjust(width)
            for index, (value, width) in enumerate(zip(line, widths))
        ]
        print("  ".join(cells))
        if line_number == 0:
            print("  ".join("-" * width for width in widths))


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Summarize token usage and activity time for local Codex and Claude Code sessions."
    )
    required = parser.add_argument_group("Required")
    required.add_argument(
        "-a", "--agent", choices=("codex", "claude"), required=True,
        help="log source to analyze: codex or claude",
    )
    selection = parser.add_mutually_exclusive_group()
    selection.add_argument("--session", help="analyze this session ID; default: latest session")
    selection.add_argument("--all", action="store_true", help="analyze all sessions")
    common = parser.add_argument_group("Common options")
    common.add_argument("--format", choices=("table", "json", "csv"), default="table",
                        help="output format (default: table)")
    common.add_argument("--idle", type=int, default=300,
                        help="maximum event gap counted as active time, in seconds (default: 300)")
    advanced = parser.add_argument_group("Advanced options")
    advanced.add_argument("--dir", help="session log directory; overrides the default location")
    advanced.add_argument("--raw", action="store_true",
                          help="include raw usage records and use JSON output")
    args = parser.parse_args(argv)

    if args.idle < 0:
        parser.error("--idle must be zero or greater")
    if args.raw:
        args.format = "json"

    root = session_root(args.agent, args.dir)
    if not root.is_dir():
        parser.exit(2, "No %s session logs found at %s\n" % (args.agent, root))

    if args.agent == "claude":
        if args.all:
            paths = sorted(root.rglob("*.jsonl"))
            sessions, stats = load_claude(paths, root)
        else:
            sid = args.session or latest_claude_session(root)
            if not sid:
                parser.exit(1, "No Claude Code sessions found under %s\n" % root)
            paths = paths_for_claude_session(root, sid)
            if not paths:
                paths = sorted(root.rglob("*.jsonl"))
            sessions, stats = load_claude(paths, root, only=sid)
            if sid not in sessions:
                parser.exit(1, "Session %s not found under %s\n" % (sid, root))
    else:
        all_paths = sorted(root.rglob("*.jsonl"))
        if args.all:
            paths = all_paths
            sessions, stats = load_codex(paths)
        elif args.session:
            paths = all_paths
            sessions, stats = load_codex(paths, only=args.session)
            if not sessions:
                parser.exit(1, "Session %s not found under %s\n" % (args.session, root))
        else:
            path = latest_file(all_paths)
            if path is None:
                parser.exit(1, "No Codex sessions found under %s\n" % root)
            sessions, stats = load_codex(
                [path], parent_paths=[other for other in all_paths if other != path],
            )

    if not sessions:
        parser.exit(1, "No matching session data found.\n")

    rows = [session.result(args.idle, args.raw) for session in sessions.values()]
    rows.sort(key=lambda row: (row["first_activity_utc"] or "", row["session_id"]))

    notes = []
    if stats["bad_lines"] or stats["unreadable_files"]:
        notes.append(
            "warning: skipped %d malformed line(s) and %d unreadable file(s)"
            % (stats["bad_lines"], stats["unreadable_files"])
        )
    if args.agent == "claude":
        multi = [session for session in sessions.values() if len(session.summaries) > 1]
        if multi:
            notes.append(
                "%d session(s) contain multiple summary records; the last record was used. "
                "Use --raw to inspect them." % len(multi)
            )
        missing = [session for session in sessions.values() if not session.summaries]
        if missing:
            notes.append(
                "%d session(s) have no Claude summary records. Timing and cost use "
                "transcript estimates when enough records are available." % len(missing)
            )
        fork_summaries = sum(
            bool(session.claude_has_inherited_messages and session.summaries)
            for session in sessions.values()
        )
        if fork_summaries:
            notes.append(
                "Summary aggregates were omitted for %d Claude fork session(s) because "
                "they cannot be attributed to branch-local messages."
                % fork_summaries
            )
        if any(row["cost_estimate_status"] == "partial" for row in rows):
            notes.append(
                "Claude cost estimates are partial for some sessions because the applicable "
                "summary, usage, or model pricing data is incomplete."
            )
    else:
        notes.append(
            "Codex api_min is estimated from completed turn duration minus the union of "
            "recorded tool intervals; tool_min uses item and call/output timestamps. "
            "Codex cost uses per-response token usage and public Standard API-equivalent rates."
        )
        partial_costs = [
            row for row in rows if row["cost_estimate_status"] == "partial"
        ]
        if partial_costs:
            unpriced = sorted({
                model
                for row in partial_costs
                for model in row["cost_unpriced_models"].split(";")
                if model
            })
            note = (
                "Cost estimate is partial for %d session(s); usage or model pricing is "
                "missing, or per-response totals do not reconcile with cumulative token records."
                % len(partial_costs)
            )
            if unpriced:
                note += " Unpriced model(s): %s." % ", ".join(unpriced)
            notes.append(note)
        unresolved_forks = sum(
            session.codex_fork is not None and session.codex_local_usage() is None
            for session in sessions.values()
        )
        if unresolved_forks:
            notes.append(
                "Branch-local cumulative token usage is unavailable for %d Codex session(s). "
                "The inherited usage could not be verified against the parent log."
                % unresolved_forks
            )
        if not any(session.codex_latest is not None for session in sessions.values()):
            notes.append("No Codex token_count records were found in the selected session(s).")
    for note in notes:
        sys.stderr.write(note + "\n")

    if args.format == "json":
        json.dump(rows if args.all else rows[0], sys.stdout, indent=2, ensure_ascii=False)
        sys.stdout.write("\n")
    elif args.format == "csv":
        writer = csv.DictWriter(sys.stdout, fieldnames=list(rows[0].keys()), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    else:
        print_table(rows)
    return 0


if __name__ == "__main__":
    sys.exit(main())

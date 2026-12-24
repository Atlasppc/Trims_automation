"""Read-only PPC business rules. All data returned as JSON-safe dictionaries."""

import datetime as dt, json, hashlib, re, io, math
from collections import defaultdict, Counter
from pathlib import Path
from .achievement import assess, summarize, rank
from pyxlsb import open_workbook
from openpyxl import load_workbook


def norm(x):
    return (
        " ".join(
            str(int(x) if isinstance(x, float) and x.is_integer() else x)
            .upper()
            .split()
        )
        if x is not None
        else ""
    )


def iso(x):
    if isinstance(x, (int, float)) and 30000 < x < 70000:
        x = dt.datetime(1899, 12, 30) + dt.timedelta(days=x)
    if isinstance(x, dt.datetime):
        return x.date().isoformat()
    if isinstance(x, dt.date):
        return x.isoformat()
    try:
        return dt.date.fromisoformat(str(x)).isoformat()
    except ValueError:
        return None


def days(a, b):
    return (
        (dt.date.fromisoformat(a) - dt.date.fromisoformat(b)).days if a and b else None
    )


def unique(values):
    return sorted({v for v in values if v not in ("", None)})


def one(values):
    v = unique(values)
    return v[0] if len(v) == 1 else None


def read(source):
    return io.BytesIO(source) if isinstance(source, bytes) else source


def binary(file, names=None):
    sheets = {}
    with open_workbook(read(file)) as book:
        for j, n in enumerate(book.sheets, 1):
            if names and n.strip() not in names:
                continue
            with book.get_sheet(j) as sh:
                sheets[n.strip()] = [
                    (row[0].r + 1, {c.c: c.v for c in row if c.v is not None})
                    for row in sh.rows(sparse=True)
                    if row
                ]
    return sheets


def ingest(meeting, bom, master, plan):
    book = load_workbook(read(meeting), read_only=True, data_only=True)
    try:
        rows = book["Sheet1"].iter_rows(values_only=True, max_col=141)
        next(rows)
        head = next(rows)
        for i, v in [
            (1, "CURRENT STATUS"),
            (11, "ORDER NO"),
            (17, "PO QTY"),
            (71, "WH QTY"),
        ]:
            if norm(head[i]) != v:
                raise ValueError("Meeting header changed: " + v)
        meeting_rows = [
            (i, dict(enumerate(r)))
            for i, r in enumerate(rows, 3)
            if norm(r[1]) == "RUNNING" and r[11]
        ]
    finally:
        book.close()
    b = binary(bom, ["BOM"])["BOM"]
    t = binary(master, ["Master", "completed2"])
    if "COMMIT" not in norm(b[1][1].get(15)) or "COMMIT" not in norm(
        t["Master"][0][1].get(11)
    ):
        raise ValueError("Check BOM and Master layout")
    return meeting_rows, b, t, binary(plan)


def plans(sheets, start, end, known=None):
    for n, x in sheets.items():
        if len(x) < 3:
            continue
        top, h = x[0][1], x[1][1]
        special = n in ("OTHER PROCESS NON WD", "OTHER PROCESS WD")
        if special:
            h = x[2][1]
        for row, r in x[2:]:

            def block(
                line, di, bi, oi, pi, qi, ci, kind="target", design=None, qty=None
            ):
                day = iso(r.get(di))
                # Certain Kiabi blocks have one cell inserted or omitted. Only realign
                # if a unique neighbouring key is independently present in the meeting.
                shifted = 0
                if (
                    n == "Kiabi"
                    and known
                    and (norm(r.get(bi)), norm(r.get(oi))) not in known
                    and (norm(r.get(bi)) in CODES or norm(r.get(ci)) not in CODES)
                ):
                    candidates = [
                        d
                        for d in (-1, 1)
                        if norm(r.get(ci + d)) in CODES
                        and (norm(r.get(bi + d)), norm(r.get(oi + d))) in known
                        and isinstance(r.get(bi + d + 3), (int, float))
                    ]
                    if len(candidates) == 1:
                        shifted = candidates[0]
                        bi, oi, pi, ci, qty, design = [
                            v + shifted for v in (bi, oi, pi, ci, qty, design)
                        ]
                        qi = None  # target can fall outside the line block
                order = norm(r.get(oi))
                if (
                    not day
                    or not start <= day <= end
                    or not order
                    or not norm(r.get(bi))
                    or "CAPACITY FREE" in order
                ):
                    return
                yield dict(
                    sheet=n,
                    aligned_offset=shifted,
                    line=norm(line),
                    source_row=row,
                    date=day,
                    buyer=norm(r[bi]),
                    order=order,
                    product=norm(r.get(pi)),
                    design=norm(r.get(design)),
                    code=norm(r.get(ci)),
                    plan_qty=r.get(qi) if kind == "plan" else None,
                    target=r.get(qi) if kind == "target" else None,
                    source_qty=r.get(qty),
                )

            if n in ("A5", "A5 -NEW"):
                new = n == "A5 -NEW"
                for off, label in [(0, "Length hem"), (10, "Stitching")]:
                    yield from block(
                        label,
                        11 if off else 0,
                        3 + off,
                        4 + off,
                        (7 if new else 5) + off,
                        8 + off,
                        12 if off else None,
                        "plan" if new else "target",
                        (5 if new else 7) + off,
                        6 + off,
                    )
            elif n == "KPY Unit & Alpha Filling plan":
                for i in (1, 22):
                    yield from block(
                        "KPY" if i == 1 else "Alpha",
                        i,
                        i + 5,
                        i + 6,
                        i + 8,
                        i + 17,
                        i + 2,
                        "plan",
                        i + 7,
                        i + 9,
                    )
            elif n == "A5-FILLING":
                yield from block("Tucking", 0, 3, 4, 6, 16, 2, "plan", 5, 7)
                yield from block("Filling", 21, 26, 27, 29, 38, 23, "plan", 28, 30)
            elif special or n in ("QUILT", "PS"):
                for i, v in h.items():
                    if norm(v) == "BUYER":
                        yield from block(
                            top.get(i) or "Block column " + str(i + 1),
                            0,
                            i,
                            i + 1,
                            i + 3,
                            i + (9 if special else 7),
                            None,
                            "target",
                            i + 2,
                            i + 4,
                        )
            elif n != "wh to cutting sts" and norm(h.get(0)) == "DATE":
                for i, v in h.items():
                    if "BUYER" in norm(v) and "ORDER" in norm(h.get(i + 1)):
                        line = (
                            top.get(i - 3)
                            or top.get(i - 4)
                            or top.get(i + 3)
                            or norm(v).replace("BUYER", "")
                        )
                        target = next(
                            (
                                k
                                for k in range(i + 4, i + 9)
                                if "TARGET" in norm(h.get(k))
                            ),
                            None,
                        )
                        yield from block(
                            line,
                            0,
                            i,
                            i + 1,
                            i + 2,
                            target,
                            i - 1,
                            "target",
                            i + 4,
                            i + 3,
                        )


CODES = {
    "R": ("received", "received"),
    "SWR": ("received", "missing"),
    "NR": ("missing", "missing"),
    "NA": ("na", "na"),
}


def master_state(x):
    text = norm(x).strip(".")
    return {
        "RECEIVED": "received",
        "ALL RECEIVED": "received",
        "COMPLETED": "received",
        "PENDING": "missing",
        "NOT RECEIVED": "missing",
        "NA": "na",
    }.get(text, "unknown")


def evidence(item, today):
    required, issued, reserved, received = [
        item.get(i) for i in ("required", "issued", "reserved", "received")
    ]
    if (
        not all(
            type(x) in (int, float) and math.isfinite(x) and x >= 0
            for x in [required, issued, reserved, received]
        )
        or required <= 0
        or received > issued
    ):
        raise ValueError("Check quantities. Line receipt must be included in issued.")
    if not all(
        item.get(k) for k in ["unit", "reference", "confirmed_by", "trim", "article"]
    ) or item.get("stage") not in ("cutting", "sewing", "packing"):
        raise ValueError("Missing trim evidence fields")
    confirmed = iso(item.get("confirmed_on"))
    if not confirmed or confirmed > today:
        raise ValueError("Invalid confirmation date")
    gap = max(0, required - issued - reserved)
    due = iso(item.get("due"))
    return dict(
        item,
        shortage=gap,
        line_balance=max(0, required - received),
        status="at_line" if received >= required else "short" if gap else "covered",
        line_days_late=(
            max(0, days(confirmed if received >= required else today, due))
            if due
            else None
        ),
    )


def report(
    snapshot,
    as_of=None,
    forecast_weeks=1,
    checks=None,
    stores=None,
    active=None,
    stage_map=None,
):
    """Compute the dashboard from a workbook snapshot. No operator inputs needed."""
    today = iso(
        as_of
        if as_of is not None
        else dt.datetime.now(dt.timezone(dt.timedelta(hours=5, minutes=30)))
    )
    if (
        not today
        or not isinstance(forecast_weeks, int)
        or not 0 <= forecast_weeks <= 52
    ):
        raise ValueError("Check date or forecast")
    start = dt.date.fromisoformat(today)
    start -= dt.timedelta(days=start.weekday())
    end = start + dt.timedelta(days=5 + 7 * forecast_weeks)
    meeting, bom, masters, sheets = snapshot
    checks, stores, active, stage_map = (
        checks or {},
        stores or {},
        active or {},
        stage_map or {},
    )
    M, B, T = defaultdict(list), defaultdict(list), defaultdict(list)
    for i, r in meeting:
        M[norm(r[10]), norm(r[11])].append((i, r))
    for i, r in bom[2:]:
        B[norm(r.get(4)), norm(r.get(6))].append((i, r))
    for sheet, rs in masters.items():
        for i, r in rs[1:]:
            T[norm(r.get(6)), norm(r.get(7))].append((sheet, i, r))
    groups = {"A4": ["A4", "A4 NEW"], "A5": ["A5", "A5 -NEW"]}
    for k, v in active.items():
        if v not in groups[k] or v not in sheets:
            raise ValueError("Unknown active sheet")
    rows = []
    seen = set()
    dated = list(plans(sheets, start.isoformat(), end.isoformat(), set(M)))
    populated = {(p["sheet"], p["date"]) for p in dated}
    alternatives = []
    for p in dated:
        offset = days(p["date"], start.isoformat())
        if offset % 7 == 6:
            continue
        p["week"] = offset // 7
        p["location"] = loc = next(
            (k for k, v in groups.items() if p["sheet"] in v), p["sheet"]
        )
        if loc in groups:
            old, new = groups[loc]
            preferred = active.get(loc, new if (new, p["date"]) in populated else old)
            if preferred != p["sheet"]:
                alternatives.append(dict(p, preferred_sheet=preferred))
                continue
        p["warnings"] = w = []
        if (
            loc in groups
            and loc not in active
            and (old, p["date"]) in populated
            and (new, p["date"]) in populated
        ):
            w.append("auto_new_version")
        if loc in groups and loc not in active and p["sheet"] == old and new in sheets:
            w.append("older_version_only")
        if p["aligned_offset"]:
            w.append("auto_realigned_by_meeting")
        if p["plan_qty"] is None:
            w.append("no_explicit_plan_qty")
        k = p["buyer"], p["order"]
        m, b, ts = M[k], B[k], T[k]
        t = ts[0][2] if len(ts) == 1 else {}
        if p["code"] and p["code"] not in CODES:
            w.append("unknown_code_or_shifted_plan")
        if not m:
            w.append("no_running_match")
        if not b:
            w.append("no_bom_match")
        if len(ts) != 1:
            w.append("check_master_match")
        if "/" in k[1] or "+" in k[1]:
            w.append("confirm_order_split")

        def signature(r, idx):
            return tuple(norm(r.get(i)) for i in idx)

        mi = [12, 13, 14, 15, 16, 17]
        bi = [7, 8, 9, 10, 11, 12]
        counts = Counter(signature(r, mi) for _, r in m)
        if any(v > 1 for v in counts.values()):
            w.append("duplicate_meeting_article")

        def total(i):
            vals = [r.get(i) for _, r in m]
            return (
                sum(vals)
                if vals
                and all(type(v) in (float, int) for v in vals)
                and max(counts.values()) == 1
                else None
            )

        p["po_qty"] = total(17)
        p["wh_qty"] = total(71)
        if p["wh_qty"] is None:
            w.append("check_warehouse_qty")
        p["articles"] = []
        p["quantity_scope"] = "running buyer/order, non-additive across plans"
        product_rows = [r for _, r in m if norm(r.get(14)) == p["product"]]
        for i, label in [(17, "product_po_qty"), (71, "product_wh_qty")]:
            values = [r.get(i) for r in product_rows]
            p[label] = (
                sum(values)
                if values
                and all(type(v) in (int, float) for v in values)
                and max(counts.values()) == 1
                else None
            )
        for idx, r in m:
            matches = [(j, z) for j, z in b if signature(z, bi) == signature(r, mi)]
            art = {
                field: r.get(i)
                for field, i in zip(
                    "design_no design product size colour po_qty wh_qty cutting_location cut_qty sewing_location packing_location type month".split(),
                    mi + [71, 68, 69, 91, 117, 2, 3],
                )
            }
            for field in ("cut_qty", "po_qty", "wh_qty"):
                if art[field] is not None and type(art[field]) not in (float, int):
                    w.append("invalid_" + field)
                    art[field] = None
            art.update(
                row=idx,
                pp=iso(r.get(0)),
                commit=iso(r.get(79)),
                bom_rows=[j for j, z in matches],
            )
            if len(matches) != 1:
                w.append("article_bom_review")
            p["articles"].append(art)
        p["matrix"] = matrix = {}
        for j, z in b:
            for i in range(22, 323, 6):
                if norm(z.get(i)) != "YES":
                    continue
                name = str(bom[0][1][i]).strip()
                matrix.setdefault(name, []).append(
                    dict(
                        bom_row=j,
                        design_no=norm(z.get(7)),
                        product=norm(z.get(9)),
                        size=norm(z.get(10)),
                        colour=norm(z.get(11)),
                        stage=stage_map.get(name),
                        allot=iso(z.get(i + 1)) or norm(z.get(i + 1)),
                        ordered=iso(z.get(i + 2)) or norm(z.get(i + 2)),
                        delivery=iso(z.get(i + 3)),
                        receipt=iso(z.get(i + 4)),
                        status=norm(z.get(i + 5)),
                    )
                )
        pp = (
            unique(iso(r.get(0)) for _, r in m)
            or unique(iso(z.get(1)) for _, z in b)
            or unique([iso(t.get(3))])
        )
        commits = unique(
            [iso(t.get(11))]
            + [iso(z.get(15)) for _, z in b]
            + [iso(r.get(79)) for _, r in m]
        )
        if len(commits) != 1:
            w.append("check_commit_date")
        if len(pp) != 1:
            w.append("check_pp_date")
        due = one(commits)
        delta = days(today, due)
        if due and one(pp) and due < one(pp):
            w.append("invalid_commit_sequence")
        p.update(
            pp_dates=pp,
            commit_dates=commits,
            pp_age=days(today, one(pp)),
            commit_lead=days(due, one(pp)),
            days_since_commit=delta,
        )
        p["master_refs"] = [(n, j) for n, j, _ in ts]
        p["review"] = norm(t.get(14))
        p["held_by"] = norm(t.get(21))
        p["history"] = [
            dict(column=i + 1, comment=str(t[i])) for i in sorted(t) if i >= 27 and t[i]
        ]
        p["people"] = people = dict(
            purchase=t.get(5) or one(norm(z.get(5)) for _, z in b),
            merchandising=t.get(1) or one(norm(r.get(9)) for _, r in m),
            stores=stores.get(loc + "|" + p["line"]) or stores.get(loc),
        )
        p["id"] = pid = hashlib.sha256(
            json.dumps(
                [
                    p[f]
                    for f in [
                        "sheet",
                        "line",
                        "date",
                        "buyer",
                        "order",
                        "product",
                        "design",
                        "plan_qty",
                        "target",
                        "source_qty",
                    ]
                ],
                ensure_ascii=False,
            ).encode()
        ).hexdigest()[:24]
        p["revision"] = hashlib.sha256(
            json.dumps([p["articles"], matrix], default=str, sort_keys=True).encode()
        ).hexdigest()
        check = checks.get(pid, {})
        if check and check.get("revision") != p["revision"]:
            w.append("reconfirm_changed_bom")
            check = {}
        items = [evidence(item, today) for item in check.get("items", [])]
        for item in items:
            token = item["reference"], item["stage"], item["trim"], item["article"]
            if token in seen:
                raise ValueError(
                    "Repeated allocation reference. Use a unique slip line per allocation."
                )
            seen.add(token)
        p["items"] = items
        p["stages"] = {}
        sc, pc = CODES.get(p["code"], ("unknown", "unknown"))
        for stage, source, col in [
            ("cutting", "unknown", None),
            ("sewing", sc, 15),
            ("packing", pc, 16),
        ]:
            info = master_state(t.get(col))
            subset = [i for i in items if i["stage"] == stage]
            states = {i["status"] for i in subset}
            complete = stage in check.get("complete", []) and bool(subset)
            verified = (
                "short"
                if "short" in states
                else (
                    "unverified"
                    if not complete
                    else "at_line" if states == {"at_line"} else "covered"
                )
            )
            if source != "unknown" and info != "unknown" and source != info:
                w.append(stage + "_source_conflict")
            if (
                verified == "short"
                and "received" in (info, source)
                or verified == "at_line"
                and "missing" in (info, source)
                or subset
                and source == "na"
            ):
                w.append(stage + "_line_conflict")
            p["stages"][stage] = dict(
                factory=source, master=info, line=verified, master_text=t.get(col)
            )
        if (
            re.search("CARTON|PALLET|STIFFENER", p["review"])
            and "ONLY PEN" in p["review"]
            and "received" in (pc, master_state(t.get(16)))
        ):
            w.append("packing_review_conflict")
        missing = [
            s
            for s, v in p["stages"].items()
            if v["line"] != "at_line"
            and ("missing" in (v["factory"], v["master"]) or v["line"] == "short")
        ]
        if (
            "packing" not in missing
            and "ONLY PEN" in p["review"]
            and p["stages"]["packing"]["line"] != "at_line"
            and re.search("CARTON|PALLET|STIFFENER", p["review"])
        ):
            missing.append("packing")
        p["pending"] = dict(
            stages=missing,
            short_items=[i for i in items if i["status"] == "short"],
            awaiting_line=[i for i in items if i["line_balance"] > 0],
        )
        p["overdue_days"] = (
            max(0, delta)
            if delta is not None and missing and "invalid_commit_sequence" not in w
            else None
        )
        if p["review"] == "COMPLETED" and missing:
            w.append("completed_vs_pending")
        p["warnings"] = sorted(set(w))
        assess(p, t, today)
        rows.append(p)
    ids = Counter(r["id"] for r in rows)
    for r in rows:
        if ids[r["id"]] > 1:
            if r["id"] in checks:
                raise ValueError("Ambiguous plan identity. Split in source.")
            r["warnings"].append("duplicate_plan_review")
    rows.sort(key=lambda r: (r["location"], r["line"], r["date"], r["order"]))
    return dict(
        as_of=today,
        start=start.isoformat(),
        end=end.isoformat(),
        locations=unique(p["location"] for p in rows),
        weeks=[
            dict(
                week=i,
                monday=(start + dt.timedelta(days=i * 7)).isoformat(),
                entries=sum(r["week"] == i for r in rows),
            )
            for i in range(forecast_weeks + 1)
        ],
        rows=rows,
        alternate_plans=alternatives,
        summary=[
            summarize([r for r in rows if r["week"] == i], i)
            for i in range(forecast_weeks + 1)
        ],
        unmatched_checks=sorted(set(checks) - set(ids)),
    )


def view(result, mode="departments", week=0, location=None, line=None):
    """Lightweight rows for tabs, dropdown and grouped tables."""
    if mode not in ("departments", "matrix", "pending", "exceptions", "follow_up"):
        raise ValueError("Unknown view")
    for r in (
        sorted(result["rows"], key=rank)
        if mode in ("pending", "follow_up")
        else result["rows"]
    ):
        if week is not None and r["week"] != week:
            continue
        if location and r["location"] != location or line and r["line"] != line:
            continue
        if mode == "pending" and not (
            r["pending"]["stages"]
            or r["pending"]["awaiting_line"]
            or r["order_pending"]
        ):
            continue
        if mode == "exceptions" and not r["exceptions"]:
            continue
        if mode == "follow_up" and not r["follow_up"]["department"]:
            continue
        item = {
            k: v
            for k, v in r.items()
            if k not in ("matrix", "stages", "pending", "history", "articles", "items")
        }
        if mode == "matrix":
            item["matrix"] = r["matrix"]
        elif mode == "departments":
            item["departments"] = r["stages"]
        else:
            item["pending"] = r["pending"]
        yield item

"""엑셀 운동기록 → 앱에서 가져올 수 있는 JSON.

사용: python tools/convert_excel.py "<엑셀 경로>" private/seed.json [private/profile.json]
필요: pip install openpyxl

원본은 수정하지 않는다. 원본의 오류는 아래 규칙으로만 고치고, 고친 내용은 전부 보고서로 출력한다.
"""
import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict

import openpyxl

sys.stdout.reconfigure(encoding="utf-8")
DOW = "월화수목금토일"
TYPE = {"근력": "strength", "유산소": "cardio", "복합": "hybrid", "Hybrid": "hybrid"}
# 표기만 다른 같은 프로그램
ALIAS = {
    "t-10": "T10", "t10": "T10", "doubledown": "Double Down", "double down": "Double Down",
    "fifty fifty": "Fifty Fifty", "fwd": "FWD", "goat": "GOAT", "mvp": "MVP", "noho": "NOHO",
    "apex": "APEX", "mkatz": "Mkatz", "socal": "SoCal", "loyals": "Royals", "angrybird": "Angry Birds",
}
# 유형이 비어 있을 때의 추정 규칙. f45.md 4.2의 분류를 우선하고, 없으면 요일 편성을 따른다.
MD_TYPE = {
    "Mkatz": "strength", "Phoenix": "strength", "Wyvern": "strength", "Romans": "strength",
    "Titans": "strength", "Hammer": "strength",
}
DOW_TYPE = {"월": "cardio", "화": "strength", "수": "cardio", "목": "strength", "금": "hybrid", "토": "hybrid", "일": "strength"}


def program_name(raw):
    if raw is None:
        return "", False
    s = str(raw).strip()
    unsure = s.endswith("?")
    s = s.rstrip("?").strip()
    key = s.lower()
    if key in ALIAS:
        return ALIAS[key], unsure
    if s.isupper() or s.islower() or s != s.title():
        s = " ".join(w[:1].upper() + w[1:].lower() for w in s.split())
    return s, unsure


def parse_date(v):
    if isinstance(v, dt.datetime):
        return v.date()
    if isinstance(v, str):
        m = re.fullmatch(r"\s*(\d{4})\.(\d{1,2})\.(\d{1,2})\.?\s*", v)
        if m:
            return dt.date(*map(int, m.groups()))
    return None


def main(src, dst, extra=None):
    ws = openpyxl.load_workbook(src, data_only=True).worksheets[0]
    rows, notes, blanks = [], defaultdict(list), []
    phase = ""
    merged = {}
    for rng in ws.merged_cells.ranges:
        if rng.min_col == 6:
            for r in range(rng.min_row, rng.max_row + 1):
                merged[r] = ws.cell(rng.min_row, 6).value
    for r in range(3, ws.max_row + 1):
        no, date, day, time, prog, _, typ, memo = (ws.cell(r, c).value for c in range(1, 9))
        if date is None and day is None and prog is None:
            blanks.append(no)
            continue
        day = "화" if day not in DOW else day  # 원본에서 '화'가 'ȭ'로 깨진 셀이 있다
        rows.append({"no": no, "date": parse_date(date), "day": day, "time": time, "prog": prog,
                     "typ": typ, "memo": memo, "phase": merged.get(r)})

    # 1) 연도 오타: 요일이 안 맞고 1년 전이면 맞는 경우만 고친다
    for x in rows:
        d = x["date"]
        if d and DOW[d.weekday()] != x["day"]:
            prev = d.replace(year=d.year - 1)
            if DOW[prev.weekday()] == x["day"]:
                x["date"] = prev
                notes["연도 2026→2025 교정"].append(x["no"])
            else:
                notes["요일 불일치(날짜 유지, 확인 필요)"].append(x["no"])

    # 2) 날짜가 빈 행: 앞 행 이후 처음 오는 그 요일로 추정
    for i, x in enumerate(rows):
        x["est"] = False
        if x["date"] is None:
            nxt = next(y["date"] for y in rows[i + 1:] if y["date"])
            j = i
            while rows[j]["date"] is None or rows[j]["date"] >= nxt - dt.timedelta(days=1):
                j -= 1
            base = rows[j]["date"]
            for y in rows[j + 1:i]:
                if y["est"]:
                    base = y["date"]
            d = base
            while DOW[d.weekday()] != x["day"]:
                d += dt.timedelta(days=1)
            x["date"], x["est"] = d, True
            notes["날짜 추정"].append(f'{x["no"]}→{d}')

    for a, b in zip(rows, rows[1:]):
        if b["date"] < a["date"]:
            notes["순서 역전(확인 필요)"].append(f'{a["no"]}:{a["date"]} > {b["no"]}:{b["date"]}')

    # 3) 유형 추정용 다수결
    known = defaultdict(Counter)
    for x in rows:
        x["name"], x["unsure"] = program_name(x["prog"])
        if x["typ"]:
            known[x["name"]][TYPE[x["typ"]]] += 1

    out, stamp = [], "2026-02-24T00:00:00.000Z"
    # 나중에 별칭을 고친 이름. 이미 가져간 기기에서도 새 이름이 이기도록 수정 시각을 올린다.
    renamed, restamp = {"loyals", "angrybird"}, "2026-12-29T00:00:00.000Z"
    for x in rows:
        if x["typ"]:
            t, src_t = TYPE[x["typ"]], "record"
        elif known[x["name"]]:
            t, src_t = known[x["name"]].most_common(1)[0][0], "program"
        elif x["name"] in MD_TYPE:
            t, src_t = MD_TYPE[x["name"]], "program"
        else:
            t, src_t = DOW_TYPE[x["day"]], "weekday"
        if not x["name"]:
            notes["프로그램 빈칸"].append(x["no"])
        if x["time"] is None:
            notes["시간 빈칸"].append(x["no"])
        notes[f"유형 출처:{src_t}"].append(x["no"])
        out.append({
            "id": f'xlsx-{x["no"]}', "date": x["date"].isoformat(),
            "time": x["time"].strftime("%H:%M") if x["time"] else "",
            "program": x["name"], "type": t, "typeSource": src_t,
            "programUnsure": x["unsure"], "dateEstimated": x["est"],
            "phase": " · ".join(x["phase"].split("\n")) if x["phase"] else "",
            "note": x["memo"] or "", "source": "excel", "updatedAt": restamp if str(x["prog"] or "").strip().lower() in renamed else stamp,
        })
    data = {"app": "f45log", "version": 1, "sessions": out}
    if extra:  # 프로필·근력·PEAK 등 f45.md에서 옮긴 값. 측정일을 모르는 기록은 '날짜 미상'으로 표시한다.
        with open(extra, encoding="utf-8") as f:
            more = json.load(f)
        data["profile"] = more["profile"]
        base = {"date": more["profile"]["baseline"]["date"], "dateUnknown": True, "updatedAt": more["profile"]["updatedAt"]}
        for k in ("strength", "peak"):
            data[k] = [{**base, **r} for r in more.get(k, [])]
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)

    print(f"세션 {len(out)}건  {out[0]['date']} ~ {out[-1]['date']}")
    print("번호만 있고 내용 없는 행:", blanks)
    for k, v in notes.items():
        print(f"- {k}: {len(v)}건", v if len(v) <= 14 else f"{v[:4]} … {v[-3:]}")
    print("프로그램", len({s['program'] for s in out}), "종:", sorted({s["program"] for s in out}))


if __name__ == "__main__":
    main(*sys.argv[1:4])

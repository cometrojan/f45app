"""F45 앱 '이전 예약' 화면 캡처(또는 화면 녹화)를 출석 목록으로 바꾼다. 윈도우 내장 문자 인식을 써서 사진이 PC 밖으로 나가지 않는다.
사용법: python tools/read_captures.py <캡처 폴더|녹화.mp4> <출력.json> [파일 이름 패턴]   (녹화는 opencv-python-headless 필요)"""
import difflib, json, re, subprocess, sys, tempfile
from pathlib import Path

NAMES = {"t10": "T10", "zeus": "Zeus", "vegas": "Vegas", "crossfire": "Crossfire", "devilspeak": "Devil's Peak", "major6": "Major6", "yoga": "YOGA", "mvp": "MVP", "noho": "NOHO", "apex": "APEX", "goat": "GOAT", "fwd": "FWD", "socal": "SoCal"}
key = lambda s: re.sub(r"[^a-z0-9가-힣]", "", s.lower().replace("i", "l").replace("|", "l"))  # 인식기가 자주 헷갈리는 I와 l을 같게 본다
def known(path):
    names = set(NAMES.values()) | {"Loyals", "Angry Birds", "Mont Blanc", "F45 Games Day", "After Glow", "PEAK500", "Special Ops Hollywood"}
    if path.exists(): names |= {s["program"] for s in json.loads(path.read_text(encoding="utf-8"))["sessions"] if s["program"]}
    return {key(n): n for n in names} | {key("Special Ops"): "Special Ops Hollywood"}  # 앱에는 줄여서 나온다

def coach(text):
    """'Ann ., AIan .' → 'Ann, Alan'. 인식기는 I와 l을 헷갈리므로 이름의 첫 글자는 I, 나머지는 l로 본다."""
    text = re.sub(r"\s+\.\s*,?\s*(?=[A-Z])", ", ", text)  # 성이 비면 'Ann ., Bob .'처럼 나온다
    names = [re.sub(r"(?<=[a-z]{2})\.$", "", n) for n in (re.sub(r"(?<=[a-z])I", "l", re.sub(r"^l(?=[a-z])", "I", n.strip().removesuffix(" .").strip(" ,"))) for n in text.split(","))]
    return ", ".join(n for n in names if n and not n.startswith("Default"))

def frames(video, out):
    import cv2
    cap, last, n, i = cv2.VideoCapture(str(video)), None, 0, 0
    step = max(1, round((cap.get(cv2.CAP_PROP_FPS) or 30) / 4))  # 초당 4장, 직전과 거의 같으면 버린다
    while cap.grab():
        i += 1
        if i % step: continue
        img = cap.retrieve()[1]; small = cv2.resize(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), (90, 200))
        if last is None or cv2.absdiff(small, last).mean() > 2: cv2.imwrite(str(out / f"f{n:05d}.png"), img if img.shape[1] == 1080 else cv2.resize(img, (1080, round(img.shape[0] * 1080 / img.shape[1])))); last = small; n += 1
    return n

def parse(lines, names):
    rows, loose, skipped = {}, [], []
    for f in sorted({x["f"] for x in lines}):
        date, ls = None, sorted((x for x in lines if x["f"] == f), key=lambda x: (x["y"], x["x"]))
        # 아래 메뉴가 날짜 줄을 가릴 수 있어 메뉴부터 아래는 읽지 않는다. 가려진 수업은 다음 장면에 다시 나온다.
        menu = min((x["y"] for x in ls if x["t"] in ("시간표", "멤버십") and x["y"] > 1500), default=2270) - 145; ls = [x for x in ls if x["y"] < menu]
        for i, x in enumerate(ls):
            if x["x"] < 120 and "월" in x["t"]:  # 못 읽은 날짜 줄이면 앞 날짜를 물려받지 않고 비워 둔다
                m = re.match(r"^(\d{1,2})월(\d{1,2})[a-z01]{2}$", re.sub(r"[\s.]", "", re.sub("[lI|]", "1", x["t"].replace("O", "0"))))
                date = (int(m[1]), int(m[2])) if m and 1 <= int(m[1]) <= 12 and 1 <= int(m[2]) <= 31 else None
                if not date: skipped.append((f, x["t"]))
                continue
            head = x["t"].split(" ")[0]; m = re.match(r"^(\d{1,2})(\d{2})([ap])m$", re.sub(r"[^0-9apm]", "", re.sub("[oO]", "0", head)))
            if not m or x["x"] > 150: continue
            near = [y for y in ls if 250 < y["x"] < 660 and -20 < y["y"] - x["y"] < 240]; title = " ".join([x["t"][len(head):].strip()] + [y["t"] for y in near if y["y"] - x["y"] < 30]).strip()
            if not title: skipped.append((f, x["t"])); continue
            hour = int(m[1]) % 12 + (12 if m[3] == "p" else 0); base = title.split("(")[0].strip(); k = key(base); k = k if k in names else next(iter(difflib.get_close_matches(k, names, 1, 0.8)), k); dur = next((y["t"] for y in ls if y["x"] < 120 and 40 < y["y"] - x["y"] < 75), "")
            # 제목 줄(괄호가 닫힐 때까지) 다음의 영문 줄이 코치다
            body = [y["t"] for y in near if y["y"] - x["y"] >= 30]; paren = title[title.index("("):] if "(" in title else ""
            while body and ((paren and ")" not in paren) or (not paren and body[0].startswith("("))): paren += (" " if paren else "") + body.pop(0)
            who = next((b for b in body if re.match(r"^[A-Za-z][A-Za-z.]* ?[A-Za-z]*\s*[.,]", b)), "")
            memo = re.sub(r"포토\s*클래스", "포토클래스", paren.strip("()@ ")) if "포토" in paren else ""
            row = {"coach": coach(who), "memo": memo, "date": date, "time": f"{hour:02d}:{m[2]}", "program": names.get(k, base), "known": k in names, "duration": dur, "file": f}
            if date: rows.setdefault((*date, row["time"]), row)
            else: loose.append(row)
    return [rows[k] for k in sorted(rows)], loose, skipped

if __name__ == "__main__":
    src, out, pat = Path(sys.argv[1]), Path(sys.argv[2]), (sys.argv[3] if len(sys.argv) > 3 else "*.jpg"); sys.stdout.reconfigure(encoding="utf-8"); root = Path(__file__).resolve().parent.parent
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        if src.is_file(): print("장면", frames(src, tmp)); src, pat = tmp, "*.png"
        subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(root / "tools/ocr.ps1"), "-Dir", str(src.resolve()), "-Filter", pat, "-Out", str(tmp / "ocr.json")], check=True)
        rows, loose, skipped = parse(json.loads((tmp / "ocr.json").read_text(encoding="utf-8")), known(root / "private/seed.json"))
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    for r in rows: print(f"{r['date'][0]:02d}-{r['date'][1]:02d} {r['time']} {r['program']}{' | ' + r['coach'] if r['coach'] else ''}{' | ' + r['memo'] if r['memo'] else ''}{'' if r['known'] else ' ★처음 보는 이름'}")
    print(len(rows), "건 / 날짜를 못 읽음", [(r["time"], r["program"]) for r in loose if not any(r["time"] == q["time"] and r["program"] == q["program"] for q in rows)], "/ 이름을 못 읽음", len(skipped))

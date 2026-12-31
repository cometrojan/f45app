"""F45 앱 '이전 예약' 화면을 직접 캡처한 사진(또는 화면 녹화)에서 프로그램 로고를 잘라 앱이 읽는 파일로 만든다.
로고는 F45의 상표라 이 저장소에는 넣지 않는다. 결과는 private/에 두고, 다른 기기에는 비공개 기록 저장소로만 옮긴다.
사용법: python tools/logos.py <캡처 폴더|녹화.mp4> private/logos.json [파일 이름 패턴]   (이미 있는 로고는 그대로 두고 새 것만 더한다)"""
import base64, difflib, io, json, re, subprocess, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image
from read_captures import frames, key, known

X0, X1, W, H = 695, 1007, 312, 234  # 폭 1080 화면에서 로고 칸의 자리
CW, CH = 207, 148                   # 오른쪽 아래 '지난 일정' 딱지를 피한 위쪽 가운데. 앱의 로고 칸 비율(1.4:1)
slug = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())

def tiles(img):
    """온전히 보이는 로고 칸의 위쪽 y. 위아래가 잘렸거나 메뉴에 가린 칸은 높이가 달라 빠진다."""
    a = np.asarray(img.convert("L")).astype(int); inside = (a[:, [720, 851, 985]] < 250).all(axis=1); y, out = 290, []
    while y < len(inside):
        if not inside[y]: y += 1; continue
        e = y
        while e < len(inside) and inside[e]: e += 1
        if abs(e - y - H) <= 5 and a[y + 5:e - 5, X0 - 12].min() > 235: out.append(y)
        y = e
    return out

def collect(src, pat, names, tmp):
    ocr = json.loads((tmp / "ocr.json").read_text(encoding="utf-8")); found = {}
    for f in sorted(src.glob(pat)):
        img = Image.open(f).convert("RGB")
        if img.width != 1080: continue
        for top in tiles(img):
            title = " ".join(x["t"] for x in sorted((x for x in ocr if x["f"] == f.name and 250 < x["x"] < 660 and -15 < x["y"] - top < 40), key=lambda x: x["x"]))
            if not title: title = " ".join(re.sub(r"^\S+\s*", "", x["t"]) for x in ocr if x["f"] == f.name and x["x"] <= 150 and -15 < x["y"] - top < 40)
            k = key(title.split("(")[0]); k = k if k in names else next(iter(difflib.get_close_matches(k, names, 1, 0.8)), None)
            if k: found.setdefault(names[k], []).append(np.asarray(img.crop((X0, top, X1, top + H))).astype(float))
    return found

def clean(found):
    """같은 로고끼리 평균 내 압축 얼룩을 줄이고, 지난 수업에 덮이는 회색 막을 걷어 낸다. 흰 바탕 로고가 섞여 있으면 행마다 가장 밝은 값이 막의 진하기다."""
    avg = {n: np.mean(v, axis=0) for n, v in found.items()}
    if '-v' in sys.argv: print({n: round(float(a[:140, :].std())) for n, a in avg.items()})
    real = {n: a for n, a in avg.items() if a[:140, :].std() > 9}  # 로고가 없는 기본 그림은 거의 단색이다
    shade = np.array([np.percentile([a[y, 8:120].mean(axis=1).max() for a in real.values()], 90) for y in range(H)]); line = np.polyval(np.polyfit(range(20, 145), shade[20:145], 1), range(H))
    return {n: np.clip(a * (255 / line)[:, None, None], 0, 255) for n, a in real.items()}, sorted(set(avg) - set(real)), line

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); src, out, pat = Path(sys.argv[1]), Path(sys.argv[2]), (sys.argv[3] if len(sys.argv) > 3 else "*.jpg"); root = Path(__file__).resolve().parent.parent
    old = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        if src.is_file(): print("장면", frames(src, tmp)); src, pat = tmp, "*.png"
        subprocess.run(["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(root / "tools/ocr.ps1"), "-Dir", str(src.resolve()), "-Filter", pat, "-Out", str(tmp / "ocr.json")], check=True)
        found = collect(src, pat, known(root / "private/seed.json"), tmp)
    logos, blank, line = clean(found); x = (W - CW) // 2
    for n, a in sorted(logos.items()):
        if slug(n) in old: continue
        buf = io.BytesIO(); Image.fromarray(a.astype("uint8")).crop((x, 0, x + CW, CH)).resize((168, 120), Image.LANCZOS).save(buf, "WEBP", quality=82); old[slug(n)] = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode()
    out.write_text(json.dumps(dict(sorted(old.items())), indent=0), encoding="utf-8", newline="\n")
    print(f"로고 {len(old)}개, {out.stat().st_size // 1024}KB · 로고가 없는 수업 {blank} · 막 {line[0]:.0f}→{line[-1]:.0f}"); print(" ".join(old))

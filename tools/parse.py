"""Google Таблица (CSV) -> program.js для мини-приложения тренировок.

python3 parse.py <клиент> <таблица.csv> <program.js> [links.json]
<клиент> — имя файла настроек в tools/clients/ (egor, ilya, ...).
links.json — список [строка, колонка, текст, [ссылки]] из Google Sheets (гиперссылки на технику).
"""
import csv, importlib.util, json, os, re, sys

cid, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
spec = importlib.util.spec_from_file_location(cid, os.path.join(os.path.dirname(os.path.abspath(__file__)), "clients", cid + ".py"))
CFG = importlib.util.module_from_spec(spec); spec.loader.exec_module(CFG)
LINKS = {}
if len(sys.argv) > 4:
    for row, col, _txt, urls in json.load(open(sys.argv[4], encoding="utf-8")):
        if col == "D" and urls:
            LINKS[row] = urls[0]

rows = list(csv.reader(open(src, encoding="utf-8")))


def yo(s):
    return s.replace("ё", "е").replace("Ё", "Е")


def fix(s):
    s = yo(s.strip())
    s = s.replace("минту", "минут").replace("2-оймтакже", "2-ой также").replace("  ", " ")
    return s.replace("--", "—")


def isb(v):
    return v.strip().upper() in ("TRUE", "FALSE")


weeks, week, day = [], None, None
pending = None  # строка-заголовок «Неделя N» без дня: неделя начнется с первого дня под ней
for idx, r in enumerate(rows):
    if idx < 2:
        continue
    rown = idx + 1
    r = (r + [""] * 14)[:14]
    A, B, C, D = (x.strip() for x in r[:4])
    if A.startswith("Неделя") and not B:
        pending = A
        continue
    if not A and B.startswith("День") and pending:
        A = pending  # у первого дня недели в колонке A пусто — берем номер из заголовка
    if A.startswith("Неделя"):
        pending = None
        # RENUMBER: номер недели по порядку, если в таблице опечатка в подписи
        n = len(weeks) + 1 if getattr(CFG, "RENUMBER", False) else int(A.split()[1])
        week = {"n": n, "days": []}
        weeks.append(week)
    if B.startswith("День"):
        day = {"n": int(B.split()[1]), "title": fix(C).rstrip("!"), "items": []}
        week["days"].append(day)
        low = C.lower()
        if low.startswith("бег"):
            day["kind"] = "run"; day["text"] = fix(D); continue
        if low.startswith("отдых"):
            day["kind"] = "rest"; day["text"] = fix(D); continue
        day["kind"] = "gym"
    if not D:
        continue
    sets, extra, superset = [], [], False
    for i, v in enumerate(r[4:9]):
        if isb(v):
            sets.append({"warm": i == 0, "done": v.strip().upper() == "TRUE"})
        elif v.strip():
            if "суперсет" in v.lower():
                superset = True
                if "(" in v:
                    extra.append(fix(v.split("(", 1)[1].rstrip(")")))
            else:
                extra.append(fix(v))
    name = fix(D)
    item = {"name": name, "note": fix(r[9])}
    low = name.lower()
    if name.startswith("Эллипс") or name.startswith("Лестница") or low.startswith(("разминка", "заминка", "дорожка")):
        item = {"name": re.sub(r"\s*\(.*\)", "", name), "cardio": True,
                "done": bool(sets and sets[0]["done"])}
        if low.startswith("разминка"):
            item["name"] = "Разминка"
        if low.startswith(("разминка", "заминка", "дорожка")) and r[9].strip():
            mm = re.fullmatch(r"(\d+)\s*мин\w*", r[9].strip())
            if mm: item["min"] = int(mm.group(1))
            else: item["note"] = fix(r[9])
        m = re.search(r"\((\d+)", name)
        item["min"] = int(m.group(1)) if m else item.get("min")
    else:
        # единственная отметка в колонке «разминочный» — это рабочий подход (например, кор)
        if len(sets) == 1 and sets[0]["warm"]:
            sets[0]["warm"] = False
        item["sets"] = sets
        if extra: item["tip"] = "; ".join(extra)
        if superset: item["superset"] = True
        fb = []
        if r[10].strip() and r[10].strip() != "-": fb.append("рабочий вес: " + fix(r[10]))
        if r[11].strip() and r[11].strip() != "-": fb.append("максимальный: " + fix(r[11]))
        if fb: item["fact"] = ", ".join(fb)
        if r[12].strip(): item["comment"] = fix(r[12])
        if rown in LINKS: item["video"] = LINKS[rown]
    day["items"].append(item)

# DONE_WEEKS / DONE_DAYS: что сделано по плану, хотя в таблице не отмечено
DW, DD = set(getattr(CFG, "DONE_WEEKS", [])), set(getattr(CFG, "DONE_DAYS", []))
for w in weeks:
    for d in w["days"]:
        if w["n"] in DW or (w["n"], d["n"]) in DD:
            for it in d.get("items", []):
                if it.get("cardio"): it["done"] = True
                else:
                    for st in it["sets"]: st["done"] = True

for w in weeks:
    for d in w["days"]:
        its = d.get("items", [])
        g = 0
        for i, it in enumerate(its):
            if it.get("superset") is True and i + 1 < len(its):
                g += 1
                it["superset"] = g; its[i + 1]["superset"] = g

P = dict(CFG.PLANS)
for w in weeks:
    for d in w["days"]:
        for it in d.get("items", []):
            p = P.get((w["n"], d["n"], it["name"]))
            if p is None:
                continue
            if len(p) != len(it["sets"]):
                print("PLAN MISMATCH", w["n"], d["n"], it["name"], len(p), len(it["sets"]), file=sys.stderr)
                continue
            for s, t in zip(it["sets"], p):
                s["plan"] = t
            P.pop((w["n"], d["n"], it["name"]))
for k in P:
    print("PLAN UNUSED", k, file=sys.stderr)

weights = CFG.WEIGHTS

plank = {}
for w in weeks:
    for d in w["days"]:
        for it in d.get("items", []):
            m = re.search(r"планка\s*(\d+)", it.get("note", ""))
            if m:
                plank[w["n"]] = max(plank.get(w["n"], 0), int(m.group(1)))

prog = {
  "client": CFG.CLIENT,
  "coach": {"name": "энди", "brand": "энди в городе", "note": CFG.COACH_NOTE},
  "weeks": weeks,
  "weights": weights,
  "plank": CFG.PLANK if CFG.PLANK is not None else [[k, v] for k, v in sorted(plank.items())],
}
if CFG.DELOAD: prog["deload"] = CFG.DELOAD
if getattr(CFG, "SKIP_DAYS", None): prog["skip"] = [list(x) for x in CFG.SKIP_DAYS]
if CFG.CHART_NOTE: prog["chartNote"] = CFG.CHART_NOTE
txt = yo(json.dumps(prog, ensure_ascii=False, separators=(",", ":")))
# у подопечных в lbs единица везде lbs: цифры не переводим, меняем только подпись
if CFG.CLIENT.get("unit") == "lbs":
    txt = txt.replace("кг", "lbs")
open(out, "w", encoding="utf-8").write("window.PROGRAM = " + txt + ";\n")
print(len(weeks), "weeks;", sum(1 for w in weeks for d in w["days"] for it in d.get("items", []) if it.get("video")), "video links; plank", plank)

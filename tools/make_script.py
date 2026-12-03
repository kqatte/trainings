"""Собирает tools/apps-script/Code.gs из настроек всех подопечных (tools/clients/*.py).

python3 tools/make_script.py
После добавления нового подопечного: пересобрать, вставить Code.gs в проект Apps Script
и сделать «Развертывание → Управление развертываниями → Изменить → Новая версия».
"""
import glob, importlib.util, json, os

here = os.path.dirname(os.path.abspath(__file__))
clients = {}
for path in sorted(glob.glob(os.path.join(here, "clients", "*.py"))):
    cid = os.path.splitext(os.path.basename(path))[0]
    spec = importlib.util.spec_from_file_location(cid, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    if not getattr(m, "SHEET_ID", None) or "token" not in m.CLIENT:
        continue
    clients[m.CLIENT["id"]] = {"name": m.CLIENT["name"], "sheet": m.SHEET_ID, "token": m.CLIENT["token"]}

tpl = open(os.path.join(here, "apps-script", "Code.template.gs"), encoding="utf-8").read()
# короткие строки: при копировании с телефона длинные строки иногда переносятся и ломают код
lines = ["{"]
ids = list(clients)
for n, cid in enumerate(ids):
    c = clients[cid]
    lines.append(f"  {cid}: {{")
    lines.append(f"    name: {json.dumps(c['name'], ensure_ascii=False)},")
    lines.append(f"    sheet: '{c['sheet']}',")
    lines.append(f"    token: '{c['token']}'")
    lines.append("  }" + ("," if n < len(ids) - 1 else ""))
lines.append("}")
code = tpl.replace("__CLIENTS__", "\n".join(lines))
open(os.path.join(here, "apps-script", "Code.gs"), "w", encoding="utf-8").write(code)
print("Code.gs:", ", ".join(c["name"] for c in clients.values()))

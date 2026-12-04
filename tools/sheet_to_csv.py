"""Превращает ответ Google Sheets коннектора в live.csv и links.json для parse.py.

Один вызов коннектора дает и значения, и ссылки на технику:
  get_spreadsheet(spreadsheetId=<SHEET_ID>, includeGridData=true,
                  ranges=["Лист1!A1:N1000"],
                  fields=["sheets.data.startRow",
                          "sheets.data.rowData.values.formattedValue",
                          "sheets.data.rowData.values.hyperlink",
                          "sheets.data.rowData.values.textFormatRuns.format.link"])
Ответ сохраняется в файл (большой ответ коннектор сохраняет сам). Его можно передать как есть:
и чистый JSON, и сохраненный результат инструмента ([{"type":"text","text":"{...}"}]).

Использование:
  python3 tools/sheet_to_csv.py <ответ.json> <out_dir>
"""
import csv, json, os, sys


def load(path):
    data = json.load(open(path, encoding="utf-8"))
    if isinstance(data, list) and data and isinstance(data[0], dict) and "text" in data[0]:
        data = json.loads(data[0]["text"])
    if isinstance(data, dict) and isinstance(data.get("content"), dict):
        data = data["content"]
    return data


def main(resp_path, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    grid = load(resp_path)["sheets"][0]["data"][0]
    start = grid.get("startRow", 0)
    rows, links = [], []
    for i, r in enumerate(grid.get("rowData", [])):
        vals = r.get("values") or []
        row = [v.get("formattedValue", "") for v in vals]
        while row and row[-1] == "":
            row.pop()
        rows.append(row)
        if len(vals) > 3:
            v = vals[3]
            urls = [v["hyperlink"]] if v.get("hyperlink") else []
            for run in v.get("textFormatRuns") or []:
                u = run.get("format", {}).get("link", {}).get("uri")
                if u and u not in urls:
                    urls.append(u)
            if urls:
                links.append([start + i + 1, "D", v.get("formattedValue", ""), urls])
    while rows and not rows[-1]:
        rows.pop()
    with open(os.path.join(out_dir, "live.csv"), "w", encoding="utf-8", newline="") as f:
        csv.writer(f).writerows(rows)
    json.dump(links, open(os.path.join(out_dir, "links.json"), "w", encoding="utf-8"), ensure_ascii=False)
    print(f"{len(rows)} rows, {len(links)} links -> {out_dir}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

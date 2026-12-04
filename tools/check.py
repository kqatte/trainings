import json
from playwright.sync_api import sync_playwright
URL="https://script.google.com/macros/s/TEST/exec"; import os, sys
base="file://"+os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))+"/"
with sync_playwright() as p:
    b=p.chromium.launch(**({"executable_path": "/usr/bin/google-chrome"} if os.path.exists("/usr/bin/google-chrome") else {}))
    for c in (sys.argv[1:] or [d for d in sorted(os.listdir(base[7:])) if os.path.exists(base[7:]+d+"/program.js")]):
        posts=[]
        def h(route,req):
            if req.method=="POST": posts.append(json.loads(req.post_data))
            route.fulfill(status=200, content_type="application/json", body='{"ok":true,"log":null}', headers={"Access-Control-Allow-Origin":"*"})
        ctx=b.new_context(viewport={"width":390,"height":844}); errs=[]
        ctx.route("**/sync.js", lambda r: r.fulfill(body=f"window.SYNC_URL='{URL}';", content_type="application/javascript"))
        ctx.route(URL+"*", h); ctx.route("https://t.me/**", lambda r: r.fulfill(body="tg"))
        pg=ctx.new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
        pg.goto(base+c+"/index.html#program"); pg.wait_for_timeout(500)
        chips=pg.eval_on_selector_all('#wstrip .chip b','e=>e.map(x=>+x.textContent.split(" ")[1])')
        center=pg.evaluate("()=>{const s=document.querySelector('#wstrip'),m=s.getBoundingClientRect().left+s.clientWidth/2;let best=null,bd=1e9;s.querySelectorAll('.chip').forEach(c=>{const r=c.getBoundingClientRect(),d=Math.abs(r.left+r.width/2-m);if(d<bd){bd=d;best=c.querySelector('b').textContent}});return best}")
        pg.evaluate("k=>{const l=JSON.parse(localStorage.getItem(k)||'{}');l.wt=[{d:'2026-11-01',kg:80},{d:'2026-11-20',kg:79}];localStorage.setItem(k,JSON.stringify(l))}","andy-log:"+c)
        pg.goto(base+c+"/index.html#progress"); pg.reload(); pg.wait_for_timeout(500)
        chart=pg.locator('#bwchart svg circle').count()
        pg.goto(base+c+"/index.html#today"); pg.wait_for_timeout(300)
        href=pg.locator('a[href^="#t-w"]').first.get_attribute('href')
        pg.goto(base+c+"/index.html"+href); pg.wait_for_timeout(300)
        pg.locator('[data-set],[data-car]').first.click(); pg.click('[data-finish]'); pg.wait_for_timeout(700)
        fin=[r[9] for r in posts[-1]["rows"] if r[3]=='Тренировка завершена'] if posts else None
        with ctx.expect_page(): pg.click('[data-sent]')
        pg.wait_for_timeout(3800)
        fin2=[r[9] for r in posts[-1]["rows"] if r[3]=='Тренировка завершена'] if posts else ['отправлен (приложение без связи с таблицей)']
        print(c, "| недели по порядку:", chips==sorted(chips), "| в центре:", center, "из", max(chips), "| точек веса:", chart, "| завершить→таблица:", bool(fin), "| отчет отмечен:", 'отправлен' in fin2[0] and 'не' not in fin2[0], "| ошибки:", errs)
        ctx.close()

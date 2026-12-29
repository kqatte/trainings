// Private pairing is optional. No spreadsheet address or credential ships with Pages.
function diaryBridge(kind, snapshot, apply, empty) {
  const config='andy-pair:pasha', key='andy-pending:pasha:'+kind, revision='andy-revision:pasha:'+kind;
  const read=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
  const local=kind==='food'?'Для автоматической отправки подключи дневник в профиле. Данные сохраняются на устройстве.':'Записи хранятся на этом устройстве. Отправляй отчеты тренеру вручную.';
  let busy=false, timer, status=read(config)?'Проверяю связь…':local;
  function show(msg){status=msg;const t=document.getElementById('syncst');if(t)t.textContent=msg}
  async function send(code,op,payload={}){
    const [id,token]=code.split('.');
    if(!/^[A-Za-z0-9_-]{20,180}$/.test(id)||!/^[a-f0-9]{64}$/.test(token))throw Error('code');
    const res=await fetch('https://script.google.com/macros/s/'+id+'/exec',{method:'POST',signal:globalThis.AbortSignal?.timeout?.(20000),
      headers:{'Content-Type':'text/plain;charset=UTF-8'},referrerPolicy:'no-referrer',credentials:'omit',
      body:JSON.stringify({id:'pasha',kind,token,op,...payload})});
    const result=await res.json();
    if(!res.ok||!result.ok)throw Error(result.error||'network');
    return result;
  }
  async function flush(){
    clearTimeout(timer);
    const code=read(config);if(!code||busy)return;
    const pending=read(key),rev=read(revision);
    busy=true;show('Проверяю связь…');
    try{
      if(pending){
        const result=await send(code,'save',{base:rev,change:pending,...snapshot()});
        if(kind==='food'&&result.revision==null)throw Error('revision');
        localStorage.setItem(revision,result.revision);
        if(read(key)===pending){
          localStorage.removeItem(key);
          if(kind==='food')document.dispatchEvent(new Event('food-saved'));
        }
      }else{
        const result=await send(code,'load');
        if(result.revision!==rev&&!read(key)){
          if(result.data&& (empty()||rev))apply(result.data);
          else if(result.data)throw Error('conflict');
          localStorage.setItem(revision,result.revision);
        }
      }
      show(read(key)?'Сохраняю…':'Связь с таблицей подтверждена');
      if(read(key))timer=setTimeout(flush,1500);
    }catch(e){if(kind==='food')document.dispatchEvent(new Event('food-error'));show(e.message==='conflict'?'В таблице другая версия. Отправь отчет вручную, чтобы сохранить оба варианта.':'Связь не подтверждена. Записи остались на устройстве.')}
    finally{busy=false}
  }
  function change(){
    try{localStorage.setItem(key,crypto.randomUUID())}catch{show('Проверь доступ к памяти устройства');return false}
    if(!read(config))return true;
    show('Сохраняю…');clearTimeout(timer);timer=setTimeout(flush,1800);return true;
  }
  async function pair(code){
    if(busy||read(config))return;
    try{
      await send(code.trim(),'ping');localStorage.setItem(config,code.trim());
      await flush();return true;
    } catch {show('Не удалось подключиться. Проверь код и доступ к сети.');return false}
  }
  addEventListener('online',flush);
  addEventListener('pageshow',()=>{if(read(config))flush()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&read(key))flush()});
  return {change,flush,pair,connected:()=>!!read(config),status:()=>status};
}

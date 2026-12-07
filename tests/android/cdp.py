"""Ejecuta una acción de prueba dentro del WebView de PICTOMARU (APK de depuración) vía DevTools.
Uso: python3 cdp.py <puerto> <seed|check|verify>  → imprime JSON."""
import json, sys, urllib.request, websocket, time
port, action = int(sys.argv[1]), sys.argv[2]
for _ in range(20):
    try:
        page = next(t for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')) if t.get('type') == 'page'); break
    except Exception: time.sleep(2)
ws = websocket.create_connection(page['webSocketDebuggerUrl'], timeout=60, suppress_origin=True)   # Android 16 rechaza la cabecera Origin
def ev(expr):
    ws.send(json.dumps({'id': 1, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}}))
    while True:
        r = json.loads(ws.recv())
        if r.get('id') == 1:
            res = r.get('result', {})
            return {'error': res['exceptionDetails'].get('exception', {}).get('description', '')[:300]} if 'exceptionDetails' in res else res.get('result', {}).get('value')
EXPR = {
  'seed': """(async()=>{const {store,APP_VERSION}=await import('./js/core/store.js'); store.meta.onboarded=true; delete store.meta.firstRun; await store.saveMeta();
     store.data.favorites.unshift({id:'upd1',text:'Dato antes de actualizar'}); store.data.moods.unshift({at:new Date().toISOString(),emotion:'contento',level:1,need:'',note:'prueba'});
     store.save(); await store.flush(); return {version:APP_VERSION, perfiles:store.meta.profiles.length}})()""",
  'check': """(async()=>{try{const m=await import('./js/core/updates.js'); return await m.checkUpdate()}catch(e){return {status:'sin-comprobador', detalle:String(e)}}})()""",
  'verify': """(async()=>{const {store,APP_VERSION}=await import('./js/core/store.js'); return {version:APP_VERSION, favorita:store.data.favorites.some(f=>f.text==='Dato antes de actualizar'), emociones:store.data.moods.length, nucleo:store.data.board.some(c=>c.core), situaciones:store.data.board.some(c=>c.id==='sit-medico')}})()"""
}
print(json.dumps(ev(EXPR[action]), ensure_ascii=False))

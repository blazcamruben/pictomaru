"""Comprobaciones dentro del WebView de la APK (solo compilación de depuración) mediante Chrome DevTools Protocol.
Ejecuta JavaScript real en el dispositivo/emulador: navegación, comunicador, voz nativa, archivos, notificaciones y persistencia."""
import json, sys, time, urllib.request, websocket
port = int(sys.argv[1]) if len(sys.argv) > 1 else 9222
# La página del WebView puede tardar en aparecer: se espera hasta 60 s.
page = None
for _ in range(60):
    try: page = next((t for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json')) if t.get('type') == 'page'), None)
    except Exception: page = None
    if page: break
    time.sleep(1)
if not page: print('FALLO: el WebView de PICTOMARU no aparece en DevTools'); sys.exit(1)
# Sin cabecera Origin: el WebView de Android 16 rechaza las conexiones de DevTools que la llevan.
ws = websocket.create_connection(page['webSocketDebuggerUrl'], timeout=240, suppress_origin=True)
mid = 0
def ev(expr):
    global mid; mid += 1
    ws.send(json.dumps({'id': mid, 'method': 'Runtime.evaluate', 'params': {'expression': expr, 'awaitPromise': True, 'returnByValue': True}}))
    while True:
        r = json.loads(ws.recv())
        if r.get('id') == mid:
            res = r.get('result', {})
            if 'exceptionDetails' in res: return 'EXCEPCIÓN: ' + json.dumps(res['exceptionDetails'].get('exception', {}).get('description', ''))[:300]
            return res.get('result', {}).get('value')
ok_all = True
def check(name, expr, pred=lambda v: v is True):
    global ok_all
    v = ev(expr); ok = pred(v); ok_all &= ok
    print(('OK: ' if ok else 'FALLO: ') + name + ' → ' + json.dumps(v, ensure_ascii=False)[:300])
sleep = lambda ms: f'new Promise(r=>setTimeout(r,{ms}))'
check('Plataforma nativa Capacitor', 'window.Capacitor?.isNativePlatform?.() === true')
check('Motor de voz de la app', "import('./js/core/speech.js').then(m=>m.speech.engine)", lambda v: v == 'native')
check('Idiomas del motor de voz incluyen español', "Capacitor.Plugins.TextToSpeech.getSupportedLanguages().then(r=>r.languages.filter(l=>/^es/i.test(l)).slice(0,5))", lambda v: isinstance(v, list) and len(v) > 0)
check('Decir una frase con la voz nativa', "Capacitor.Plugins.TextToSpeech.speak({text:'Hola, soy PICTOMARU',lang:'es-ES',rate:1}).then(()=>true)")
check('Voz de la app: diagnóstico elige idioma español', "import('./js/core/speech.js').then(m=>m.speech.diagnose({lang:'es'})).then(r=>r.using)", lambda v: isinstance(v, str) and v.lower().startswith('es'))
check('Voz predeterminada elegida automáticamente (español)', "import('./js/core/speech.js').then(m=>m.speech.diagnose({lang:'es'})).then(r=>r.voice)", lambda v: isinstance(v, str) and '(es' in v.lower())
check('Voz de la app: speech.speak devuelve éxito', "import('./js/core/speech.js').then(m=>m.speech.speak('Probando la voz de la aplicación',{})).then(r=>r===true)")
check('Comunicador: tocar «Sí» y «No» añade 2 pictogramas a la frase',
      f"(async()=>{{location.hash='#/communicate'; await {sleep(1500)}; const b=[...document.querySelectorAll('#board .picto')]; b.find(x=>x.textContent.trim()==='Sí').click(); await {sleep(400)}; b.find(x=>x.textContent.trim()==='No').click(); await {sleep(400)}; return document.querySelectorAll('.sentence .sword').length}})()", lambda v: v == 2)
check('Imágenes ARASAAC cargadas en el tablero', "(()=>{const i=[...document.querySelectorAll('#board .picto img')];return i.length>0&&i.every(x=>x.complete&&x.naturalWidth>0)?i.length:0})()", lambda v: isinstance(v, int) and v > 0)
check('Escribir archivo en caché (exportar copias/informes)', "Capacitor.Plugins.Filesystem.writeFile({path:'prueba.txt',data:'ok',directory:'CACHE',encoding:'utf8'}).then(r=>r.uri)", lambda v: isinstance(v, str) and v.startswith('file://'))
check('Plugin de notificaciones responde', "Capacitor.Plugins.LocalNotifications.checkPermissions().then(r=>r.display)", lambda v: v in ('granted', 'prompt', 'prompt-with-rationale', 'denied'))
check('Programar un recordatorio de prueba', "Capacitor.Plugins.LocalNotifications.schedule({notifications:[{id:9999,title:'PICTOMARU',body:'Prueba',schedule:{at:new Date(Date.now()+3600e3)}}]}).then(()=>Capacitor.Plugins.LocalNotifications.getPending()).then(r=>r.notifications.some(n=>n.id==9999))")
check('Guardar en IndexedDB y leerlo de nuevo',
      f"(async()=>{{const {{store}}=await import('./js/core/store.js'); store.data.favorites.unshift({{id:'t1',text:'Prueba en Android'}}); store.save(); await store.flush(); const {{db}}=await import('./js/core/db.js'); const d=await db.get('p:'+store.meta.active); return d.favorites[0].text}})()", lambda v: v == 'Prueba en Android')
check('Navegar por todas las pantallas sin errores',
      f"(async()=>{{const errs=[]; window.addEventListener('error',e=>errs.push(e.message)); for (const s of ['agenda','routines','timer','games','games/memory','emotions','stories','practice','help','choices','profiles','home']) {{ location.hash='#/'+s; await {sleep(700)}; if(!document.querySelector('main').children.length) errs.push('vacía '+s) }} return errs}})()", lambda v: v == [])
check('Copia cifrada (WebCrypto AES-GCM) en el WebView', "import('./js/core/crypto.js').then(async m=>{const e=await m.encryptText('{\"x\":1}','clave-de-prueba');return (await m.decryptText(JSON.parse(e),'clave-de-prueba'))==='{\"x\":1}'})")
check('Asistente de primer uso se muestra', f"(async()=>{{location.hash='#/welcome'; await {sleep(1000)}; return document.querySelector('main h1')?.textContent}})()", lambda v: v == 'Bienvenido a PICTOMARU')
check('Comunicador: teclado y predicción', f"(async()=>{{location.hash='#/communicate'; await {sleep(1200)}; document.querySelector('.quickbar .btn').click(); const t=document.querySelector('textarea'); t.value='quie'; t.dispatchEvent(new Event('input')); await {sleep(300)}; return [...document.querySelectorAll('[aria-label=\"Palabras sugeridas\"] .chip')].map(c=>c.textContent)}})()", lambda v: isinstance(v, list) and 'quiero' in v)
check('Voz incluida (eSpeak) genera audio en el WebView de Android', "import('./js/core/espeak.js').then(m=>m.espeakSpeak('Hola, soy PICTOMARU',{play:false}))", lambda v: isinstance(v, (int, float)) and v > 10000)
check('Voz natural: no va dentro de la APK (se descarga aparte)', "import('./js/core/piper.js').then(async m=>[await m.piperWhere(), await m.piperDownloadable()])", lambda v: v == ['', True])
check('Voz natural: se descarga desde Hugging Face en el WebView de Android y se guarda', "import('./js/core/piper.js').then(m=>m.piperDownload()).then(n=>n>30e6)")
check('Voz natural con IA (Piper) genera audio en el WebView de Android con la voz descargada', "import('./js/core/piper.js').then(m=>m.piperWhere().then(w=>w==='descargada'?m.piperSpeak('Hola, soy PICTOMARU',{play:false}):-1))", lambda v: isinstance(v, (int, float)) and v > 11025)
check('Ajustes: estado de la voz de Google (instalada y con castellano en el emulador)', "import('./js/core/speech.js').then(m=>m.speech.googleStatus()).then(g=>g.installed+'|'+g.castellano+'|'+g.name+'|'+JSON.stringify(g.all))", lambda v: isinstance(v, str) and v.startswith('true|'))
check('Complemento de actualización: permiso para instalar', "Capacitor.Plugins.ApkInstaller.canInstall().then(r=>r.allowed)")
check('Complemento de actualización: rechaza direcciones que no son de PICTOMARU', "Capacitor.Plugins.ApkInstaller.downloadAndInstall({url:'https://example.com/x.apk'}).then(()=>'aceptada',e=>'rechazada')", lambda v: v == 'rechazada')
check('Pantalla: el contenido no queda debajo de las barras de estado y de navegación (Android 15 y 16 dibujan de borde a borde)',
      "({android:(navigator.userAgent.match(/Android [0-9.]+/)||[''])[0], pantalla:screen.height, visible:innerHeight, cabecera:Math.round(document.querySelector('header')?.getBoundingClientRect().top ?? -1)})",
      lambda v: isinstance(v, dict) and v['pantalla'] - v['visible'] >= 40 and v['cabecera'] == 0)
check('Widget: con la agenda real del perfil (se actualiza sin errores)', "import('./js/core/widget.js').then(m=>m.update()).then(r=>r&&typeof r.widgets==='number')")
check('Widget: se dibuja con la agenda de hoy, lo que toca ahora y los botones',
      """(async()=>{const d=new Date(), k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
        await Capacitor.Plugins.PictoWidget.update({name:'Lucas', days:{[k]:[{time:'00:00',emoji:'🏫',title:'Cole'},{time:'23:59',emoji:'🛁',title:'Baño'}]}});
        const r=await Capacitor.Plugins.PictoWidget.preview(); await import('./js/core/widget.js').then(m=>m.update()); return r;})()""",
      lambda v: isinstance(v, dict) and v.get('title') == 'PICTOMARU · Hoy · Lucas' and v.get('items', '').startswith('▶ 00:00  🏫 Cole') and 'Baño' in v.get('items', '') and v.get('help') == '🆘 Pedir ayuda')
check('Avisos del vínculo: el complemento nativo está en la APK', "import('./js/core/linknotify.js').then(m=>m.available())")
# El mensaje de la «otra tablet» lo publica este script: desde el 16/12/2026 ntfy.sh no admite envíos desde páginas web.
sent = ev(f"""(async()=>{{const s=await import('./js/core/sync.js'), {{store}}=await import('./js/core/store.js'), ln=await import('./js/core/linknotify.js');
        const code=s.newCode(); await s.joinLink(store.meta.active, code, {{name:'Tablet de prueba', role:'familia'}});
        store.meta.linkNotify={{on:true,text:true}}; await store.saveMeta(); const r=await ln.configure(); await {sleep(1500)};
        const {{channel,key}}=await s.deriveLink(code), out=[];
        for (const [id,type,data] of [['t','msg',{{text:'Hola desde el cole'}}],['u','read',{{}}]]) out.push('PM1 otra-tablet '+await s.seal(key,{{id:id+Date.now(),type,at:new Date().toISOString(),from:'Tutora',device:'otra-tablet',data}}));
        return {{topic:s.ntfy.topic(channel), out, enabled:r.enabled}};}})()""")
if isinstance(sent, dict):
    for line in sent['out']:
        try: urllib.request.urlopen(urllib.request.Request(f"https://ntfy.sh/{sent['topic']}?firebase=no", data=line.encode(), method='POST', headers={'User-Agent': 'PICTOMARU-pruebas'}), timeout=30).read()
        except Exception as e: print('Aviso: no se pudo publicar en ntfy.sh:', e)
else: print('Aviso: no se pudo preparar el vínculo de prueba:', sent)
check('Avisos del vínculo: con la app cerrada, Android lee un mensaje cifrado de otra tablet (ntfy.sh real) y enseña el aviso',
      f"""(async()=>{{const s=await import('./js/core/sync.js'), {{store}}=await import('./js/core/store.js'), ln=await import('./js/core/linknotify.js');
        await {sleep(4000)};
        const c=await ln.checkNow(), again=await ln.checkNow(), st=await ln.status();
        await ln.setOn(false); const off=await ln.status(); await s.leaveLink(store.meta.active);
        return {{texts:c.texts, posted:c.posted, errors:c.errors, repeated:again.found, scheduled:st.scheduled, allowed:st.notificationsAllowed, afterOff:off.scheduled}};}})()""",
      lambda v: isinstance(sent, dict) and sent.get('enabled') and isinstance(v, dict) and v.get('texts') == ['💬 Tutora: Hola desde el cole'] and v.get('posted') and v.get('repeated') == 0 and v.get('scheduled') and v.get('afterOff') is False)
# Servidor propio: aquí no hay un Supabase real; se comprueba que los avisos se activan, que Android consulta ese servidor
# (y cuenta el fallo sin cerrarse ni avisar de nada) y que se apagan. La lectura se prueba en tests/java.
check('Avisos del vínculo con servidor propio (Supabase): se programan y un servidor que no responde no da avisos falsos',
      f"""(async()=>{{const s=await import('./js/core/sync.js'), {{store}}=await import('./js/core/store.js'), ln=await import('./js/core/linknotify.js');
        await s.setServer('https://pictomaru-no-existe-prueba.supabase.co','sb_publishable_prueba_0123456789abcdef'); await s.joinLink(store.meta.active, s.newCode(), {{name:'Tablet de prueba', role:'familia'}});
        await ln.setOn(true); const st=await ln.status(), c=await ln.checkNow(); await ln.setOn(false); const off=await ln.status();
        await s.leaveLink(store.meta.active); await s.setServer('','');
        return {{on:st.enabled&&st.scheduled, found:c.found, errors:c.errors.length, off:off.scheduled}};}})()""",
      lambda v: v == {'on': True, 'found': 0, 'errors': 1, 'off': False})
check('Complemento de actualización: descarga la versión publicada y abre el instalador', "fetch('https://api.github.com/repos/blazcamruben/pictomaru/releases/latest').then(r=>r.json()).then(j=>j.assets.find(a=>/instalable\\.apk$/.test(a.name)).browser_download_url).then(u=>Capacitor.Plugins.ApkInstaller.downloadAndInstall({url:u})).then(r=>r.bytes>1000000)")
ws.close()
sys.exit(0 if ok_all else 1)

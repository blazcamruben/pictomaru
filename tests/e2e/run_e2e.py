"""Pruebas de extremo a extremo de PICTOMARU en Chrome sin interfaz (Playwright).

Uso:  npm run android:prepare  (genera www/)
      python3 tests/e2e/run_e2e.py [--chrome /ruta/chrome] [--out tests/e2e/resultados]
Sirve www/ en localhost, ejecuta los flujos principales y escribe resultados.json y capturas.
"""
import json
import asyncio, json, os, sys, threading, functools, http.server, socketserver, time, argparse, traceback
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--chrome', default=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'))
ap.add_argument('--out', default=os.path.join(ROOT, 'tests', 'e2e', 'resultados'))
ap.add_argument('--dir', default=os.path.join(ROOT, 'www'))
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=args.dir))
PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://localhost:{PORT}/index.html'

results = []
CURRENT = {}
def record(name, ok, detail=''):
    results.append({'prueba': name, 'ok': bool(ok), 'detalle': detail})
    print(('✔ ' if ok else '✘ ') + name + (' — ' + detail if detail else ''))

async def new_page(browser, viewport=(1100, 820), init_script=None, skip_welcome=True, tour=False):
    ctx = await browser.new_context(viewport={'width': viewport[0], 'height': viewport[1]}, accept_downloads=True, locale='es-ES')
    if init_script: await ctx.add_init_script(init_script)
    # La visita guiada solo se prueba en su propia prueba; en las demás se da por vista para que no tape botones.
    if not tour: await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}")
    # Sin red real en las pruebas: GitHub responde como un repositorio privado (404 con CORS, igual que la API real).
    await ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}'))
    page = await ctx.new_page()
    page.errors = []
    page.on('pageerror', lambda e: page.errors.append(str(e)))
    page.on('console', lambda m: page.errors.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    # Sin voz en el entorno de pruebas: se registra lo que se habría dicho.
    # Se registra lo que la app manda decir (evento de la app), sea cual sea el motor de voz (navegador o voz incluida).
    await ctx.add_init_script("window.__spoken=[];window.__spokenLang=[];document.addEventListener('pictomaru:spoken',e=>{const t=e.detail&&e.detail.text;if(t&&!t.startsWith('🎙️')){__spoken.push(t);__spokenLang.push(e.detail.lang||'')}});window.speechSynthesis&&(speechSynthesis.speak=()=>{});window.__pictomaruNoIncludedVoice=true;")
    await page.goto(BASE)
    await page.wait_for_selector('#main[data-screen]', timeout=10000)
    await page.wait_for_timeout(300)
    if skip_welcome and await page.get_by_role('button', name='Saltar asistente').count():
        await page.get_by_role('button', name='Saltar asistente').click()
        # Tras el asistente se pregunta quién usa la app: las pruebas empiezan en el espacio del alumno.
        await page.wait_for_selector('.spaces', timeout=10000)
        await page.locator('.space-card.space-alumno').click()
        await page.wait_for_selector('.tiles, .sentence-bar', timeout=10000)
    return ctx, page

async def go(page, route):
    await page.evaluate(f"location.hash='#/{route}'")
    await page.wait_for_timeout(350)

async def unlock_family_no_pin(page):
    btn = page.get_by_role('button', name='Entrar como familia')
    if await btn.count(): await btn.click(); await page.wait_for_timeout(200)

async def set_level(page, n):
    # Selector de nivel (1-200): se escribe el número y se vuelve a empezar el juego en ese nivel.
    await page.evaluate("n=>{const i=document.querySelector('.lvl-input'); i.value=String(n); i.dispatchEvent(new Event('change'))}", n)

async def close_qr(page):
    # Al crear un vínculo se enseña el QR para unir otras tablets: se cierra para seguir.
    try:
        await page.wait_for_selector('canvas.qr-big', timeout=5000)
        await page.locator('dialog').get_by_role('button', name='Cerrar').click(); await page.wait_for_timeout(200)
    except Exception: pass

async def shot(page, name):
    await page.screenshot(path=os.path.join(args.out, name + '.png'))

def pdf_text(data):
    """Texto de los PDF que genera la app (flujos sin comprimir, cadenas con escapes octales en WinAnsi)."""
    import re
    out = []
    for m in re.finditer(rb'\(((?:\\.|[^\\)])*)\)\s*Tj', data):
        raw = re.sub(rb'\\([0-7]{3})', lambda x: bytes([int(x.group(1), 8)]), m.group(1))
        raw = raw.replace(b'\\(', b'(').replace(b'\\)', b')').replace(b'\\\\', b'\\')
        out.append(raw.decode('cp1252', 'replace'))
    return '\n'.join(out)

async def step(name, coro):
    if os.environ.get('E2E_ONLY') and os.environ['E2E_ONLY'] not in name:
        coro.close(); return
    try:
        r = await coro
        if r is None or r is True: record(name, True)
        elif isinstance(r, tuple): record(name, r[0], r[1])
        else: record(name, bool(r))
    except Exception as e:
        try: await CURRENT['page'].screenshot(path=os.path.join(args.out, 'fallo-' + str(len(results)) + '.png'))
        except Exception: pass
        record(name, False, (str(e).splitlines() or ['error'])[0][:300])
        traceback.print_exc()

async def main():
    async with async_playwright() as p:
        # Micrófono simulado (tono de prueba) y permiso concedido sin preguntar, para las pruebas de grabación y dictado.
        browser = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        ctx, page = await new_page(browser)
        CURRENT['page'] = page

        async def t_boot():
            await shot(page, '01-inicio')
            n = await page.locator('.tiles a.tile').count()
            prof = await page.locator('#profile-chip').inner_text()
            return n >= 12 and 'Principal' in prof, f'{n} accesos, perfil {prof.strip()}'
        await step('Arranque: crea perfil inicial y muestra el inicio', t_boot())

        async def t_comm():
            await go(page, 'communicate')
            await page.get_by_role('tab', name='Básico').click()
            await page.locator('#board .picto', has_text='Quiero').first.click()
            await page.get_by_role('tab', name='Comida').click()
            await page.locator('#board .picto', has_text='Agua').first.click()
            words = await page.locator('.sentence .sword').count()
            await page.get_by_role('button', name='Decir la frase').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '02-comunicar-frase')
            return words == 2 and spoken == 'Quiero Agua', f'palabras={words}, voz="{spoken}"'
        await step('Comunicador: formar frase con pictogramas y decirla', t_comm())

        async def t_fav():
            await page.get_by_role('button', name='Guardar la frase como favorita').click()
            await page.wait_for_timeout(200)
            fav = await page.locator('.fav-row .btn').count()
            await page.get_by_role('button', name='Borrar la última palabra').click()
            words = await page.locator('.sentence .sword').count()
            return fav == 1 and words == 1, f'favoritas={fav}, palabras tras borrar={words}'
        await step('Comunicador: frase favorita y borrar última palabra', t_fav())

        async def t_suggest():
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.get_by_role('tab', name='Básico').click()
            await page.locator('#board .picto', has_text='Quiero').first.click()
            chips = await page.locator('.suggest .chip').all_inner_texts()
            return any('Agua' in c for c in chips), 'sugerencias: ' + ', '.join(c.strip() for c in chips[:5])
        await step('Sugerencias inteligentes: predice la siguiente palabra usada antes', t_suggest())

        async def t_search():
            await page.get_by_label('Buscar pictograma en todas las categorías').fill('agua')
            await page.wait_for_timeout(200)
            res = await page.locator('#board .picto').all_inner_texts()
            await page.get_by_label('Buscar pictograma en todas las categorías').fill('')
            await page.get_by_role('tab', name='Básico').click()
            return any('Agua' in r for r in res) and len(res) <= 4, 'resultados: ' + ', '.join(r.strip() for r in res)
        await step('Comunicador: buscar pictogramas en todas las categorías', t_search())

        async def t_keyboard():
            hidden_before = not await page.get_by_label('Escribe lo que quieres decir').is_visible()
            await page.get_by_role('button', name='⌨️ Escribir').click()
            await page.get_by_label('Escribe lo que quieres decir').fill('Hoy quie')
            await page.wait_for_timeout(200)
            chips = await page.locator('[aria-label="Palabras sugeridas"] .chip').all_inner_texts()
            await page.locator('[aria-label="Palabras sugeridas"] .chip', has_text='quiero').first.click()
            await page.get_by_role('button', name='🔊 Decir lo escrito').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await page.get_by_role('button', name='⌨️ Escribir').click()
            hidden_after = not await page.get_by_label('Escribe lo que quieres decir').is_visible()
            return hidden_before and hidden_after and 'quiero' in chips and spoken == 'Hoy quiero', f'oculto al inicio={hidden_before}, predicción={chips[:4]}, voz="{spoken}", se cierra={hidden_after}'
        await step('Comunicador: escribir con teclado y predicción de palabras', t_keyboard())

        async def t_yesno():
            await page.get_by_role('button', name='👍 Sí / 👎 No').click()
            await page.locator('dialog .picto', has_text='Sí').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await page.locator('dialog').get_by_role('button', name='Cerrar').click()
            return spoken == 'Sí', f'voz="{spoken}"'
        await step('Comunicador: respuesta rápida Sí / No', t_yesno())

        async def t_core():
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.get_by_role('tab', name='Núcleo').click()
            first = await page.locator('#board .picto').first.inner_text()
            fz = await page.locator('#board .picto', has_text='Querer').first.get_attribute('class')
            await page.locator('#board .picto', has_text='Yo').first.click()
            await page.locator('#board .picto', has_text='Querer').first.click()
            await page.get_by_role('tab', name='Comida').click()
            bar = await page.locator('.corebar .picto').all_inner_texts()
            await page.locator('#board .picto', has_text='Galleta').first.click()
            shown = await page.locator('.sentence .sword').all_inner_texts()
            await page.get_by_role('button', name='Decir la frase').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            # yo + no + gustar desde la barra y el núcleo
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.locator('.corebar .picto', has_text='Yo').click(); await page.locator('.corebar .picto', has_text='No').click()
            await page.get_by_role('tab', name='Núcleo').click(); await page.locator('#board .picto', has_text='Gustar').first.click()
            await page.get_by_role('button', name='Decir la frase').click()
            spoken2 = await page.evaluate('__spoken.slice(-1)[0]')
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await shot(page, '13-nucleo-fitzgerald')
            ok = first.strip().endswith('Yo') and 'pos-verbo' in fz and len(bar) == 6 and 'quiero' in ' '.join(shown) and spoken == 'yo quiero Galleta' and spoken2 == 'no me gusta'
            return ok, f'1ª palabra={first.strip().split()[-1]}, color verbo={"pos-verbo" in fz}, barra núcleo={bar}, frase="{spoken}", gustar="{spoken2}"'
        await step('Vocabulario núcleo: posiciones fijas, colores Fitzgerald, barra núcleo y conjugación', t_core())

        async def t_langs():
            cl, L = await new_page(browser)
            CURRENT['page'] = L
            await go(L, 'settings'); await unlock_family_no_pin(L)
            await L.get_by_role('tab', name='🔊 Voz y tablero').click()
            await L.get_by_label('Idioma de comunicación').select_option('ca')
            await L.get_by_role('button', name='Traducir núcleo').click(); await L.wait_for_timeout(500)
            t = await L.locator('.toast').last.inner_text()
            await L.get_by_role('button', name='🔊 Probar voz').click(); await L.wait_for_timeout(100)
            test_voice = await L.evaluate('__spoken.slice(-1)[0]')
            await go(L, 'communicate'); await L.get_by_role('tab', name='Núcleo').click()
            await L.locator('#board .picto', has_text='Jo').first.click(); await L.locator('#board .picto', has_text='Voler').first.click()
            await L.get_by_role('button', name='Dir la frase').click(); await L.wait_for_timeout(100)
            said = await L.evaluate('__spoken.slice(-1)[0]')
            st = await L.evaluate("import('./js/core/store.js').then(({store})=>store.settings.lang+'|'+store.data.board.find(c=>c.core).items.find(i=>i.id==='nucleo-querer').kw)")
            await go(L, 'settings'); await L.get_by_role('tab', name='🔊 Voz y tablero').click()
            await L.get_by_label('Idioma de comunicación').select_option('es'); await L.get_by_role('button', name='Traducir núcleo').click(); await L.wait_for_timeout(400)
            back = await L.evaluate("import('./js/core/store.js').then(({store})=>store.data.board.find(c=>c.core).items.find(i=>i.id==='nucleo-querer').label)")
            errsl = [e for e in L.errors if 'ServiceWorker' not in e]
            await cl.close(); CURRENT['page'] = page
            ok = 'Català' in t and 'veu' in test_voice and said == 'jo voler' and st == 'ca|querer' and back == 'Querer' and not errsl
            return ok, f'"{t}", prueba de voz="{test_voice}", frase="{said}" (sin conjugar), ajuste={st}, vuelta al español={back}, errores={errsl[:2]}'
        await step('Idiomas: catalán en voz y núcleo (pictogramas iguales) y vuelta al español', t_langs())

        async def t_espeak():
            have = await page.evaluate("fetch('./vendor/espeak/espeakng.worker.data',{method:'HEAD'}).then(r=>r.ok).catch(()=>false)")
            if not have:
                return (not os.environ.get('CI')), 'voz incluida no compilada en este equipo (se compila y prueba en GitHub Actions)'
            n = await page.evaluate("import('./js/core/espeak.js').then(m=>m.espeakSpeak('Hola, quiero agua, por favor',{play:false}))")
            n_ca = await page.evaluate("import('./js/core/espeak.js').then(m=>m.espeakSpeak('Bon dia',{lang:'ca',play:false}))")
            spoke = await page.evaluate("import('./js/core/speech.js').then(m=>m.speech.speak('Probando la voz incluida',{voice:'espeak'}))")
            diag = await page.evaluate("import('./js/core/speech.js').then(m=>m.speech.diagnose({voice:'espeak'})).then(r=>r.engine)")
            ok = n > 20000 and n_ca > 5000 and spoke is True and 'incluida' in diag
            return ok, f'muestras español={n} (~{n/22050:.1f} s), catalán={n_ca}, speak con voz incluida={spoke}, diagnóstico="{diag}"'

        async def t_audio_unlock():
            before = await page.evaluate("import('./js/core/audio.js').then(m=>m.audioState())")
            await page.mouse.click(5, 5); await page.wait_for_timeout(300)
            after = await page.evaluate("import('./js/core/audio.js').then(m=>m.audioState())")
            # WAV de 0,3 s generado en la página, reproducido como un mensaje grabado (tras leer «la base de datos»).
            played = await page.evaluate("""(async()=>{const sr=8000,n=2400,b=new ArrayBuffer(44+n*2),v=new DataView(b);const w=(o,s)=>[...s].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
              w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
              for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.sin(i/5)*8000,true);
              const u='data:audio/wav;base64,'+btoa(String.fromCharCode(...new Uint8Array(b)));
              await new Promise(r=>setTimeout(r,200));
              const {speech}=await import('./js/core/speech.js');const ok=await speech.play(u);const {audioState}=await import('./js/core/audio.js');return ok+'|'+audioState()})()""")
            ok = after == 'running' and played == 'true|running'
            return ok, f'antes del toque={before}, tras el toque={after}, mensaje grabado={played}'
        await step('Audio: se desbloquea con el primer toque y los mensajes grabados suenan por el contexto compartido', t_audio_unlock())
        await step('Voz incluida (eSpeak NG): genera audio en español y catalán sin voces del sistema', t_espeak())

        async def t_piper():
            have = await page.evaluate("fetch('./vendor/piper/voz.onnx.json',{method:'HEAD'}).then(r=>r.ok).catch(()=>false)")
            if not have:
                return (not os.environ.get('CI')), 'voz natural no descargada en este equipo (se prepara y prueba en GitHub Actions)'
            logs = []
            page.on('console', lambda m: logs.append(m.text) if ('natural' in m.text.lower() or 'worker' in m.text.lower() or 'ort' in m.text.lower()) else None)
            try:
                await page.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeak('Hola',{play:false}))")
            except Exception as ex:
                dbg = await page.evaluate("""new Promise(res=>{const w=new Worker('./js/core/piper-worker.js');const out=[];
                  w.onerror=e=>{out.push('onerror:'+[e.message,e.filename,e.lineno,e.colno,String(e.error)].join('|'));e.preventDefault&&e.preventDefault();};
                  w.onmessage=e=>{out.push('msg:'+JSON.stringify(e.data).slice(0,300));};
                  w.postMessage({id:1,type:'piper-init',ortUrl:new URL('./vendor/ort/',location.href).href,modelUrl:new URL('./vendor/piper/voz.onnx',location.href).href});
                  setTimeout(()=>res(out),20000);})""")
                return False, f'error={str(ex)[:200]} consola={logs[:6]} trabajador={dbg}'
            ipa = await page.evaluate("import('./js/core/espeak.js').then(m=>m.phonemize('Quiero agua','es'))")
            t0 = time.time()
            n = await page.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeak('Hola, quiero agua, por favor.',{play:false}))")
            t1 = time.time()
            n2 = await page.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeak('¿Vamos al parque?',{play:false,speaker:'M'}))")
            t2 = time.time()
            await page.mouse.click(5, 5)
            played = await page.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeak('Reproducción real',{})).then(n=>import('./js/core/audio.js').then(a=>n+'|'+a.audioState()))")
            spoke = await page.evaluate("import('./js/core/speech.js').then(m=>m.speech.speak('Probando la voz natural',{voice:'piper:F'}))")
            diag = await page.evaluate("import('./js/core/speech.js').then(m=>m.speech.diagnose({voice:'piper:F'})).then(r=>r.engine)")
            spk = await page.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeakers()).then(a=>a.map(x=>x.key).join(','))")
            ok = 'ˈ' in ipa and n > 22050 and n2 > 11025 and spoke is True and 'natural' in diag and played.endswith('|running')
            return ok, f'fonemas="{ipa}", audio={n/22050:.1f} s (primera vez con carga del modelo {t1-t0:.1f} s), segunda frase {n2/22050:.1f} s en {t2-t1:.1f} s, voces={spk}, reproducción real={played}, speak={spoke}, diagnóstico="{diag}"'
        await step('Voz natural con IA (Piper): fonemas, síntesis de dos voces y uso desde la app', t_piper())

        async def t_piper_download():
            # Como en la APK: la voz no va incluida y se descarga desde Hugging Face (aquí se sirve el mismo archivo en local).
            vdir = os.path.join(args.dir, 'vendor', 'piper'); real = os.path.exists(os.path.join(vdir, 'voz.onnx'))
            if not real and os.environ.get('CI'): return False, 'falta la voz en la integración continua'
            model = open(os.path.join(vdir, 'voz.onnx'), 'rb').read() if real else os.urandom(2_500_000)
            conf = open(os.path.join(vdir, 'voz.onnx.json')).read() if real else json.dumps({'audio': {'sample_rate': 22050}, 'phoneme_id_map': {'a': [1]}, 'num_speakers': 1})
            c, P = await new_page(browser); hits = []
            try:
                await c.route('**/vendor/piper/**', lambda r: r.fulfill(status=404, body=''))
                if not real: await c.route('**/vendor/ort/ort.wasm.min.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body='// motor'))
                async def hf(route):
                    u = route.request.url; hits.append(u.rsplit('/', 1)[-1])
                    cors = {'Access-Control-Allow-Origin': '*'}
                    if u.endswith('.onnx.json'): return await route.fulfill(status=200, headers=cors, content_type='application/json', body=conf)
                    if u.endswith('.onnx'): return await route.fulfill(status=200, headers={**cors, 'Content-Length': str(len(model))}, content_type='application/octet-stream', body=model)
                    return await route.fulfill(status=404, headers=cors, body='')
                await c.route('https://huggingface.co/rhasspy/**', hf)
                await P.evaluate("Promise.all([caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))), navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister())))])")
                await P.reload(); await P.wait_for_timeout(1200)
                before = await P.evaluate("import('./js/core/piper.js').then(m=>m.piperWhere())")
                await go(P, 'settings'); await unlock_family_no_pin(P); await P.wait_for_timeout(300)
                await P.get_by_role('tab', name='🔊 Voz y tablero').click(); await P.wait_for_timeout(500)
                btn = P.get_by_role('button', name='⬇️ Descargar la voz natural con IA (63 MB)')
                await btn.wait_for(timeout=15000)
                offered = await btn.count()
                await btn.click()
                await P.wait_for_selector('.nat-voice:has-text("descargada en esta tablet")', timeout=60000)
                await shot(P, '100-voz-descargada')
                opts = await P.locator('select option[value^=piper]').count()
                after = await P.evaluate("import('./js/core/piper.js').then(m=>m.piperWhere())")
                n = -1
                if real:   # sin internet: la voz sale de lo guardado en la tablet
                    await c.unroute('https://huggingface.co/rhasspy/**'); await c.route('https://huggingface.co/**', lambda r: r.abort())
                    n = await P.evaluate("import('./js/core/piper.js').then(m=>m.piperSpeak('Hola, la voz se ha descargado.',{play:false}))")
            finally:
                await c.close()
            ok = before == '' and offered == 1 and after == 'descargada' and opts >= 1 and 'es_ES-davefx-medium.onnx' in hits and (not real or n > 11025)
            return ok, f'antes={before!r}; botón={offered}; descargas={hits}; después={after!r}; opciones de voz natural={opts}; muestras de audio sin internet={n if real else "(sin modelo real en este equipo)"}'
        await step('Voz natural descargable: no va en la APK, se descarga una vez desde Ajustes y funciona sin internet', t_piper_download())

        async def t_modeling():
            await page.get_by_role('button', name='🧑‍🏫 Modelar').click()
            await page.locator('#board .picto', has_text='Más').first.click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            words = await page.locator('.sentence .sword').count()
            hl = await page.locator('#board .picto.modeled').count()
            await page.get_by_role('button', name='Salir del modo modelado').click()
            return spoken == 'más' and words == 0 and hl == 1, f'voz="{spoken}", palabras añadidas={words}, resaltado={hl}'
        await step('Modo modelado: el adulto señala sin cambiar la frase', t_modeling())

        async def t_scenes():
            await page.get_by_role('button', name='🖼️ Escenas').click(); await page.wait_for_timeout(1500)
            zones = await page.locator('.scene .spot').count()
            bar = await page.locator('.corebar .picto').count()
            await page.locator('.corebar .picto', has_text='Yo').click()
            await page.locator('.corebar .picto', has_text='Querer').click()
            await page.locator('.scene .spot', has_text='Leche').click()
            await page.get_by_role('button', name='Decir la frase').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '14-escena-visual')
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.get_by_role('button', name='🖼️ Escenas').click()
            nscenes = await page.locator('.cats [role=tab]', has_text='ejemplo').count()
            return zones == 6 and bar == 6 and spoken == 'yo quiero Leche' and nscenes == 3, f'zonas={zones}, barra núcleo en escena={bar}, frase="{spoken}", escenas de ejemplo={nscenes}'
        await step('Escenas visuales: zonas táctiles combinadas con la barra núcleo', t_scenes())

        async def t_drill():
            await go(page, 'practice')
            n = await page.locator('a', has_text='▶ Practicar').count()
            await page.locator('li', has_text='Yo quiero más').get_by_role('link', name='▶ Practicar').click(); await page.wait_for_timeout(500)
            await page.get_by_role('tab', name='Núcleo').click()
            await page.locator('#board .picto', has_text='Querer').first.click(); await page.wait_for_timeout(200)   # error: se esperaba «Yo»
            hint = await page.evaluate('__spoken.slice(-1)[0]'); marked = await page.locator('.picto.expected').count()
            for w in ['Yo', 'Querer', 'Más']:
                await page.locator('#board .picto', has_text=w).first.click(); await page.wait_for_timeout(150)
            banner = await page.locator('.drill-banner').inner_text()
            await shot(page, '15-practica-frase')
            await page.locator('.drill-banner').get_by_role('button', name='Salir').click(); await page.wait_for_timeout(300)
            return n >= 5 and hint == 'Busca: yo' and marked == 1 and 'conseguida' in banner, f'frases={n}, pista="{hint}", resaltado esperado={marked}, resultado="{banner.splitlines()[0]}"'
        await step('Práctica de frases con el tablero real (pista y resaltado del siguiente)', t_drill())

        async def t_edit_board():
            await page.get_by_role('tab', name='Básico').click()
            await page.get_by_role('button', name='✏️ Editar tablero').click()
            await unlock_family_no_pin(page)
            await page.locator('#board .picto.add').click()
            await page.locator('dialog input[name=label]').fill('Pizza')
            await page.locator('dialog input[name=text]').fill('Quiero pizza')
            await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(200)
            await page.get_by_role('button', name='✓ Terminar edición').click()
            await page.locator('#board .picto', has_text='Pizza').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            return spoken == 'Quiero pizza', f'voz="{spoken}"'
        await step('Editor de tablero: añadir pictograma personalizado (modo familia)', t_edit_board())

        async def t_motivation():
            await go(page, 'motivation')
            await page.get_by_role('tab', name='🪙 Economía de fichas').click()
            await page.locator('details select').select_option('3')
            await page.get_by_role('button', name='🎁 Elegir recompensa').click()
            await page.locator('dialog input[type=search]').fill('galle')
            await page.locator('dialog .picker button', has_text='Galleta').click()
            await page.wait_for_timeout(300)
            for i in range(3):
                await page.get_by_role('button', name='⭐ Dar una ficha').click(); await page.wait_for_timeout(150)
            fb = await page.locator('.feedback').inner_text()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await page.get_by_role('tab', name='1️⃣ Primero / Después').click()
            await page.get_by_role('button', name='Elegir').first.click()
            await page.locator('dialog input[type=search]').fill('lavar')
            await page.locator('dialog .picker button', has_text='Lavar manos').click(); await page.wait_for_timeout(200)
            await page.get_by_role('button', name='Elegir').first.click()
            await page.locator('dialog input[type=search]').fill('jugar')
            await page.locator('dialog .picker button', has_text='Jugar').first.click(); await page.wait_for_timeout(200)
            await page.get_by_role('button', name='🔊 Decir').click()
            spoken2 = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '11-primero-despues')
            return 'Conseguido' in fb and 'Galleta' in spoken and spoken2 == 'Primero Lavar manos. Después Jugar', f'fichas="{fb}", voz="{spoken}", primero/después="{spoken2}"'
        await step('Motivación: economía de fichas con recompensa y tablero Primero/Después', t_motivation())

        async def t_levels():
            await go(page, 'settings'); await page.get_by_role('tab', name='🔊 Voz y tablero').click()
            await page.get_by_label('Nivel de lenguaje').select_option('1')
            await go(page, 'communicate'); await page.get_by_role('tab', name='Núcleo').click()
            pos_before = await page.evaluate("[...document.querySelectorAll('#board .picto')].findIndex(e=>e.textContent.trim().endsWith('Sí'))")
            vis = await page.locator('#board .picto:not(.ghost)').count(); ghosts = await page.locator('#board .picto.ghost').count()
            await go(page, 'settings'); await page.get_by_role('tab', name='🔊 Voz y tablero').click()
            await page.get_by_label('Nivel de lenguaje').select_option('5')
            await go(page, 'communicate'); await page.get_by_role('tab', name='Núcleo').click()
            pos_after = await page.evaluate("[...document.querySelectorAll('#board .picto')].findIndex(e=>e.textContent.trim().endsWith('Sí'))")
            return vis == 7 and ghosts > 20 and pos_before >= 0 and pos_before == pos_after, f'nivel 1: {vis} visibles y {ghosts} huecos; posición de «Sí» {pos_before} → {pos_after} tras subir a nivel 5'
        await step('Lenguaje progresivo: niveles sin mover posiciones', t_levels())

        async def t_level0():
            await go(page, 'settings'); await page.get_by_role('tab', name='🔊 Voz y tablero').click()
            await page.get_by_label('Nivel de lenguaje').select_option('0')
            await go(page, 'communicate'); await page.get_by_role('tab', name='Núcleo').click()
            words = [w.split('\n')[-1] for w in await page.locator('#board .picto:not(.ghost)').all_inner_texts()]
            await go(page, 'settings'); await page.get_by_role('tab', name='🔊 Voz y tablero').click()
            await page.get_by_label('Nivel de lenguaje').select_option('5')
            await go(page, 'communicate')
            return sorted(words) == sorted(['Yo', 'Querer', 'Más', 'No', 'Sí']), f'nivel 0 muestra: {words}'
        await step('Nivel 0: cinco palabras para empezar', t_level0())

        async def t_persist():
            await page.wait_for_timeout(400)
            await page.reload(); await page.wait_for_selector('#main[data-screen]')
            await go(page, 'communicate')
            await page.get_by_role('tab', name='Básico').click()
            has = await page.locator('#board .picto', has_text='Pizza').count()
            fav = await page.locator('.fav-row .btn').count()
            return has == 1 and fav == 1, f'pizza={has}, favoritas={fav}'
        await step('Persistencia tras recargar (IndexedDB)', t_persist())

        async def t_profiles():
            await go(page, 'profiles')
            await page.get_by_role('button', name='➕ Nuevo perfil').click()
            await unlock_family_no_pin(page)
            await page.locator('dialog input[name=n]').fill('Ana')
            await page.locator('dialog select').select_option('infantil')
            await page.locator('dialog button[type=submit]').click()
            await page.get_by_role('button', name='Usar ahora').click()
            await page.wait_for_timeout(400)
            chip = await page.locator('#profile-chip').inner_text()
            cols = await page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--cols').trim()")
            await go(page, 'communicate')
            fav = await page.locator('.fav-row .btn').count()
            await page.get_by_role('tab', name='Básico').click()
            pizza = await page.locator('#board .picto', has_text='Pizza').count()
            return 'Ana' in chip and cols == '3' and fav == 0 and pizza == 0, f'perfil={chip.strip()}, columnas={cols}, favoritas={fav}, pizza={pizza}'
        await step('Perfiles: crear perfil infantil y separación real de datos', t_profiles())

        async def t_age():
            # Perfil «Ana» (infantil, recién creado y activo): «Trabajo» oculto, «Colegio» visible.
            await go(page, 'communicate'); await page.get_by_role('tab', name='Lugares').click()
            names = [w.split('\n')[-1] for w in await page.locator('#board .picto').all_inner_texts()]
            return 'Colegio' in names and 'Trabajo' not in names, f'lugares en perfil infantil: {names}'
        await step('Plantillas por edad: contenido adaptado al crear el perfil', t_age())

        async def t_switch_back():
            await page.locator('#profile-chip').click()
            await page.locator('dialog .profile-card', has_text='Principal').click()
            await page.wait_for_timeout(400)
            await go(page, 'communicate')
            fav = await page.locator('.fav-row .btn').count()
            return fav == 1, f'favoritas de Principal={fav}'
        await step('Perfiles: volver al perfil principal conserva sus datos', t_switch_back())

        async def t_pin():
            await go(page, 'settings')
            await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='🔐 Roles y PIN').click()
            await page.locator('.list-item', has_text='PIN de Familia').get_by_role('button', name='Crear').click()
            pins = page.locator('dialog input[type=password]')
            await pins.nth(0).fill('2468'); await pins.nth(1).fill('2468')
            await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(500)
            stored = await page.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('meta');t.onsuccess=()=>r(JSON.stringify(t.result.pins))}})")
            await page.locator('#role-btn').click()  # salir a modo usuario
            await go(page, 'panel')
            await page.locator('dialog input.pin-input').fill('1111'); await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(600)
            err = await page.locator('dialog .error').inner_text()
            await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(800)
            on_panel = await page.locator('main[data-screen=panel]').count()
            return '2468' not in stored and 'hash' in stored and 'incorrecto' in err and on_panel == 1, f'PIN guardado como hash={"hash" in stored and "2468" not in stored}, error="{err}", panel={on_panel}'
        await step('Roles: PIN de familia (hash PBKDF2), rechazo de PIN incorrecto y acceso', t_pin())

        async def t_goals():
            await page.get_by_role('button', name='➕ Nuevo objetivo').click()
            await page.locator('dialog input[name=t]').fill('Pedir ayuda con pictograma')
            await page.locator('dialog input[name=c]').fill('4 de 5 ocasiones')
            await page.locator('dialog button[type=submit]').click()
            await page.get_by_role('button', name='Con apoyo').click()
            await page.locator('dialog input[name=n]').fill('En el patio')
            await page.locator('dialog button[type=submit]').click()
            await page.get_by_role('button', name='Conseguido', exact=True).click()
            await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(200)
            txt = await page.locator('main article.card').first.inner_text()
            await page.get_by_role('tab', name='📝 Observaciones').click()
            await page.get_by_label('Nueva observación').fill('Ha usado el comunicador en el comedor.')
            await page.get_by_role('button', name='Guardar observación').click()
            await page.get_by_role('tab', name='🖨️ Informe').click()
            rep = await page.locator('#report-preview').inner_text()
            await shot(page, '03-panel-informe')
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='📊 Registros (CSV)').click()
            d = await dl.value; path = await d.path(); csv = open(path, encoding='utf-8-sig').read()
            ok = '2 registros' in txt and 'Pedir ayuda con pictograma' in rep and 'comedor' in rep and 'Con apoyo' in csv
            return ok, f'objetivo con 2 registros, informe y CSV ({len(csv.splitlines())} líneas)'
        await step('Panel profesional: objetivos, registros, observaciones, informe y CSV', t_goals())

        async def t_vocab():
            await page.get_by_role('tab', name='📊 Actividad').click()
            txt = await page.locator('main .card', has_text='expresiones distintas').inner_text()
            met = await page.locator('main .card', has_text='Métricas de comunicación').inner_text()
            return 'expresiones distintas' in txt and 'Quiero' in txt and 'Palabras por frase' in met, txt.splitlines()[1][:100] + ' | ' + ' '.join(met.splitlines()[1:4])[:160]
        await step('Panel: estadísticas de vocabulario y métricas de comunicación', t_vocab())

        async def t_card():
            await go(page, 'settings')
            await page.get_by_role('tab', name='🪪 Ficha de ayuda').click()
            await page.locator('label.switch', has_text='Mostrar la ficha').click()
            await page.get_by_label('Me llamo').fill('Rubén'); await page.get_by_label('Me llamo').press('Tab')
            await page.get_by_label('Teléfono de contacto').fill('600 123 456'); await page.get_by_label('Teléfono de contacto').press('Tab')
            await page.wait_for_timeout(300)
            await go(page, 'help')
            card = await page.locator('section[aria-label="Ficha de ayuda"]').inner_text()
            href = await page.locator('section[aria-label="Ficha de ayuda"] a').first.get_attribute('href')
            return 'Rubén' in card and href == 'tel:600123456', f'ficha visible, enlace={href}'
        await step('Pedir ayuda: ficha con datos de contacto y llamada', t_card())

        async def t_captions():
            await go(page, 'settings'); await page.get_by_role('tab', name='♿ Accesibilidad').click()
            await page.locator('label.switch', has_text='Subtítulos').click()
            await go(page, 'help')
            await page.wait_for_timeout(600)
            cap = await page.locator('#caption').inner_text(); vis = await page.locator('#caption').is_visible()
            await go(page, 'settings'); await page.get_by_role('tab', name='♿ Accesibilidad').click()
            await page.locator('label.switch', has_text='Subtítulos').click()
            return vis and 'ayuda' in cap.lower(), f'subtítulo visible={vis}: "{cap}"'
        await step('Accesibilidad auditiva: subtítulos de la voz', t_captions())

        async def t_updates():
            # Respuesta de GitHub simulada en la red de la prueba (la lógica de la app es la real).
            await page.route('https://api.github.com/repos/blazcamruben/pictomaru/releases/latest', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'},
                body=json.dumps({'tag_name': 'v9.9.9', 'html_url': 'https://github.com/blazcamruben/pictomaru/releases/tag/v9.9.9', 'body': 'x',
                                 'assets': [{'name': 'PICTOMARU-9.9.9-instalable.apk', 'browser_download_url': 'https://github.com/blazcamruben/pictomaru/releases/download/v9.9.9/PICTOMARU-9.9.9-instalable.apk'}]})))
            await go(page, 'settings'); await page.get_by_role('tab', name='ℹ️ Acerca de').click()
            await page.get_by_role('button', name='🔄 Buscar actualizaciones').click(); await page.wait_for_timeout(500)
            msg = await page.locator('[role=status]', has_text='versión').first.inner_text()
            await page.unroute('https://api.github.com/repos/blazcamruben/pictomaru/releases/latest')
            await page.route('https://api.github.com/repos/blazcamruben/pictomaru/releases/latest', lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}'))
            await page.get_by_role('button', name='🔄 Buscar actualizaciones').click(); await page.wait_for_timeout(500)
            priv = await page.locator('[role=status]', has_text='públicas').count()
            await page.unroute('https://api.github.com/repos/blazcamruben/pictomaru/releases/latest')
            await go(page, 'home'); banner = await page.locator('.lock-banner', has_text='versión nueva').count()
            return '9.9.9' in msg and priv == 1, f'aviso="{msg[:60]}", repositorio privado detectado={priv == 1}'
        await step('Actualizaciones: detecta versión nueva en GitHub Releases', t_updates())

        async def t_lock():
            await go(page, 'settings')
            await page.get_by_role('tab', name='🧩 Secciones y bloqueo').click()
            await page.locator('label.switch', has_text='Activar modo bloqueado').click()
            await page.locator('#role-btn').click(); await page.wait_for_timeout(500)   # salir a usuario
            s1 = await page.evaluate("document.querySelector('main').dataset.screen")
            await go(page, 'agenda'); await page.wait_for_timeout(300)
            s2 = await page.evaluate("document.querySelector('main').dataset.screen")
            home_disabled = await page.locator('#home-btn').is_disabled()
            await page.locator('#role-btn').click()
            await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(700)
            await go(page, 'settings'); await page.get_by_role('tab', name='🧩 Secciones y bloqueo').click()
            await page.locator('label.switch', has_text='Activar modo bloqueado').click()
            await page.locator('label.switch', has_text='🛒 Practicar').click()   # ocultar un módulo
            await page.locator('#role-btn').click(); await page.wait_for_timeout(400)
            await go(page, 'home')
            practicar = await page.locator('a.tile[href="#/practice"]').count()
            await go(page, 'panel')
            await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(700)
            await go(page, 'settings'); await page.get_by_role('tab', name='🧩 Secciones y bloqueo').click()
            await page.locator('label.switch', has_text='🛒 Practicar').click()
            return s1 == 'communicate' and s2 == 'communicate' and home_disabled and practicar == 0, f'bloqueado→{s1}, intento agenda→{s2}, inicio deshabilitado={home_disabled}, módulo oculto visible={practicar}'
        await step('Modo bloqueado con PIN y secciones ocultas por perfil', t_lock())

        async def t_lockout():
            await page.locator('#role-btn').click()
            await go(page, 'settings')
            for i in range(5):
                await page.locator('dialog input.pin-input').fill('0000'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(450)
            await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(300)
            err = await page.locator('dialog .error').inner_text()
            await page.locator('dialog').get_by_role('button', name='Cancelar').click()
            return 'Demasiados intentos' in err, err
        await step('Seguridad: bloqueo temporal tras 5 PIN incorrectos', t_lockout())

        async def t_agenda():
            await go(page, 'agenda')
            await page.locator('.agenda-item').first.get_by_role('button', name='✓ Hecho').click()
            await page.wait_for_timeout(300)
            label = await page.locator('p.muted', has_text=' hechas').first.inner_text()
            await page.get_by_role('tab', name='🗓️ Semana').click()
            days = await page.locator('.week-day').count()
            await shot(page, '04-agenda-semana')
            return '1 de' in label and days == 7, f'{label}; días en vista semanal={days}'
        await step('Agenda visual: marcar actividad hecha y vista semanal', t_agenda())

        async def t_routine():
            await go(page, 'routines/play/r-manos')
            for i in range(7):
                await page.locator('.player .btn.primary').click(); await page.wait_for_timeout(120)
            done = await page.locator('.player', has_text='Rutina terminada').count()
            await shot(page, '05-rutina-terminada')
            logged = await page.evaluate("1")
            return done == 1, 'rutina de 7 pasos completada'
        await step('Rutinas: reproducir rutina paso a paso hasta el final', t_routine())

        async def t_timer():
            await go(page, 'timer')
            await page.get_by_role('button', name='1 min').click()
            t = await page.locator('.timer-ring .t').inner_text()
            await page.get_by_role('button', name='▶ Empezar').click(); await page.wait_for_timeout(1300)
            t2 = await page.locator('.timer-ring .t').inner_text()
            return t == '1:00' and t2 in ('0:59', '0:58'), f'{t} → {t2}'
        await step('Temporizador visual: cuenta atrás', t_timer())

        async def t_games():
            await go(page, 'games/match')
            target = (await page.locator('.player .btn.big').inner_text()).replace('🔊', '').strip()
            await page.locator('.choice-grid .picto', has_text=target).first.click()
            fb = await page.locator('.feedback').inner_text()
            await go(page, 'games/memory')
            cards = await page.locator('.mcard').count()
            await shot(page, '06-juego-memoria')
            stars = await page.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const s=q.result.transaction('kv').objectStore('kv');const m=s.get('meta');m.onsuccess=()=>{const g=s.get('p:'+m.result.active);g.onsuccess=()=>r(g.result.games.stars)}}})")
            return 'Correcto' in fb and cards == 6 and stars >= 2, f'asociación="{fb}", cartas memoria nivel 1={cards}, estrellas={stars}'
        await step('Juegos: asociación con refuerzo y memoria por niveles', t_games())

        async def t_seq():
            await go(page, 'games/sequence')
            await page.wait_for_timeout(200)
            slots = await page.locator('.seq-slot').all_inner_texts()
            for s in slots:
                name = s.split('. ', 1)[1].strip() if '. ' in s else s
                await page.locator('.choice-grid .picto', has_text=name).first.click(); await page.wait_for_timeout(120)
            fb = await page.locator('.feedback').inner_text()
            return 'correcta' in fb, fb
        await step('Juegos: secuencias usando las rutinas del perfil', t_seq())

        async def t_cats():
            await go(page, 'games/categories')
            waited = None
            for r in range(12):
                if await page.get_by_role('button', name='↺ Jugar otra vez').count(): break
                # Botones vueltos a buscar en cada intento: al acertar, la ronda se redibuja y los anteriores desaparecen.
                n = await page.locator('.choice-grid .btn').count()
                for i in range(n):
                    b = page.locator('.choice-grid .btn').nth(i)
                    try:
                        if await b.is_disabled(timeout=1500): continue
                        await b.click(timeout=1500)
                    except Exception: break
                    await page.wait_for_timeout(150)
                    if 'Correcto' in await page.locator('.feedback').last.inner_text(): break
                if waited is None:   # tras acertar no salta enseguida: espera a que termine la voz y una pausa
                    q1 = await page.locator('.feedback').last.inner_text(); await page.wait_for_timeout(1800)
                    waited = q1 == await page.locator('.feedback').last.inner_text()
                await page.wait_for_timeout(3800)
            fb = await page.locator('.feedback').first.inner_text()
            return ('Terminado' in fb or 'clasificado' in fb) and waited, f'{fb}; sigue en el mismo ejercicio 1,8 s después de acertar: {waited}'
        await step('Juegos: clasificar en categorías', t_cats())

        async def t_emo_game():
            await go(page, 'games/emotions')
            g = page.locator('.choice-grid .picto')
            for b in await g.all():
                if await b.is_disabled(): continue
                await b.click(); await page.wait_for_timeout(150)
                if 'Sí' in await page.locator('.feedback').inner_text(): break
            fb = await page.locator('.feedback').inner_text()
            return '⭐' in fb, f'respuesta="{fb}"'
        await step('Juegos: reconocer emociones', t_emo_game())

        async def t_games_fair():
            await go(page, 'games/match')
            await set_level(page, 5); await page.wait_for_timeout(300)
            dups = 0
            for _ in range(12):
                keys = await page.evaluate("[...document.querySelectorAll('.choice-grid .picto')].map(b=>{const i=b.querySelector('img');return i?i.getAttribute('src'):b.textContent.trim()})")
                if len(set(keys)) != len(keys): dups += 1
                await set_level(page, 5); await page.wait_for_timeout(120)
            # Dos fallos: se apagan y se resalta la correcta (aprendizaje sin error).
            await page.wait_for_timeout(500)
            spoken_target = await page.evaluate("__spoken.filter(x=>x.startsWith('¿Dónde está ')).slice(-1)[0].replace('¿Dónde está ','').replace('?','')")
            wrong = page.locator('.choice-grid .picto:not([aria-label="' + spoken_target + '"])')
            await wrong.nth(0).click(); await wrong.nth(0).click(force=True); await page.wait_for_timeout(100)
            await wrong.nth(1).click(); await page.wait_for_timeout(150)
            disabled = await page.locator('.choice-grid .picto:disabled').count()
            hint = await page.locator('.choice-grid .picto.hint').get_attribute('aria-label')
            fb1 = await page.locator('.feedback').inner_text()
            await page.locator('.choice-grid .picto.hint').click(); await page.wait_for_timeout(150)
            fb2 = await page.locator('.feedback').inner_text()
            await set_level(page, 1)
            await go(page, 'games/categories')
            groups = set()
            for _ in range(4):
                groups |= set(await page.locator('.choice-grid .btn').all_inner_texts())
                await go(page, 'games'); await go(page, 'games/categories')
            bad = [g for g in groups if any(x in g for x in ['Núcleo', 'Básico', 'Conversar', 'Necesidades', 'médico', 'clase', 'tienda', 'parque', 'Comiendo'])]
            ok = dups == 0 and disabled == 2 and hint == spoken_target and 'Es este' in fb1 and 'Eso es' in fb2 and not bad
            return ok, f'rondas con dibujos repetidos={dups}/12, opciones apagadas={disabled}, pista en «{hint}» (objetivo «{spoken_target}»), tras 2 fallos="{fb1}", al tocar la pista="{fb2}", grupos abstractos={bad}'
        await step('Juegos justos: sin dibujos repetidos, fallos sin repetir y pista tras dos intentos', t_games_fair())

        async def t_reading():
            res = []
            await go(page, 'games/reading')
            for lvl in [1, 2, 3, 4, 5]:
                await set_level(page, lvl); await page.wait_for_timeout(300)
                tgt = await page.locator('[data-target]').get_attribute('data-target')
                if lvl <= 2:
                    kids = await page.evaluate("(w)=>import('./js/core/store.js').then(({store})=>store.data.board.flatMap(c=>c.items).filter(i=>i.label.toLowerCase()===w).map(i=>i.id))", tgt)
                    shown = await page.locator('.read-word').inner_text()
                    # La misma palabra puede estar en dos categorías (p. ej. «jugar» en Núcleo y en Acciones): se toca la que sale.
                    sel = ', '.join(f'.choice-grid [data-key="{k}"]' for k in kids)
                    await page.locator(sel).first.click()
                    ok_l = shown == tgt
                elif lvl == 3:
                    await page.locator('.choice-grid .picto', has=page.locator('.read-word', has_text=tgt)).first.click(); ok_l = True
                else:
                    parts = tgt.split('|')
                    wrong = await page.evaluate("(p)=>{const b=[...document.querySelectorAll('.tile-piece')].find(x=>!x.disabled&&x.textContent!==p);if(b){b.click();return true}return false}", parts[0])
                    for p_ in parts:
                        await page.evaluate("(p)=>[...document.querySelectorAll('.tile-piece')].find(x=>!x.disabled&&x.textContent===p).click()", p_)
                    ok_l = (await page.locator('.word-slots').inner_text()).replace('\n', '') == ''.join(parts) and wrong
                await page.wait_for_timeout(200)
                fb = await page.locator('.feedback').last.inner_text()
                res.append((lvl, tgt, ok_l and ('Correcto' in fb or 'Muy bien' in fb or 'Eso es' in fb), fb))
                if lvl == 4: await shot(page, '18-leer-silabas')
            await set_level(page, 1)
            await go(page, 'games/name'); await page.wait_for_selector('.tile-piece')
            model = await page.locator('.slot.model').count()
            letters = await page.evaluate("[...document.querySelectorAll('.slot')].map(x=>x.textContent).join('')")
            for ch in letters:
                await page.evaluate("(p)=>[...document.querySelectorAll('.tile-piece')].find(x=>!x.disabled&&x.textContent===p).click()", ch)
            await page.wait_for_timeout(200)
            fbn = await page.locator('.feedback').last.inner_text()
            ok = all(r[2] for r in res) and model == len(letters) and letters == 'PRINCIPAL' and 'Has escrito Principal' in fbn
            return ok, f'niveles={[(r[0], r[1], r[2]) for r in res]}, nombre={letters} (modelo {model}), "{fbn}"'
        await step('Juegos de lectura (palabra, sílabas, letras) y escribir el nombre', t_reading())

        async def t_situations():
            await go(page, 'communicate')
            await page.get_by_role('tab', name='En el médico').click()
            await page.locator('#board .picto', has_text='Fiebre').click()
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            tabs = await page.locator('.cats [role=tab]').all_inner_texts()
            await page.get_by_role('button', name='Borrar toda la frase').click()
            n = sum(1 for t in tabs if any(x in t for x in ['médico', 'clase', 'tienda', 'parque', 'Comiendo']))
            return spoken == 'Tengo fiebre' and n == 5, f'voz="{spoken}", tableros de situaciones={n}'
        await step('Tableros por situaciones cotidianas', t_situations())

        async def t_emotions():
            await go(page, 'emotions')
            await page.get_by_role('button', name='Triste').click()
            await page.get_by_role('radio', name='Mal', exact=True).click()
            await page.get_by_role('button', name='Necesito un abrazo').click()
            await page.get_by_role('button', name='💾 Guardar en mi diario').click()
            await page.wait_for_timeout(300)
            tab = await page.locator('[role=tab][aria-selected=true]').inner_text()
            await page.get_by_role('tab', name='📔 Mi diario').click()
            entry = await page.locator('.list-item').first.inner_text()
            await shot(page, '07-diario-emocional')
            return 'Calmarme' in tab and 'Triste' in entry, f'tras nivel alto abre "{tab.strip()}"; diario: {entry.splitlines()[1] if len(entry.splitlines())>1 else entry}'
        await step('Emociones: termómetro, diario y propuesta de autorregulación', t_emotions())

        async def t_story_help():
            await go(page, 'stories/read/st-turno')
            for i in range(4): await page.locator('.story-page .btn.primary').click(); await page.wait_for_timeout(100)
            await go(page, 'help')
            await page.get_by_role('button', name='Me he perdido', exact=False).click()
            msg = await page.locator('.help-message').inner_text()
            await go(page, 'practice/pan')
            for i in range(4):
                await page.locator('.player .btn.big').first.click(); await page.wait_for_timeout(1500)
            fin = await page.locator('.player', has_text='Has practicado').count()
            return 'perdido' in msg and fin == 1, f'mensaje="{msg}", práctica completada={fin}'
        await step('Historias sociales, pedir ayuda y practicar situaciones', t_story_help())

        async def t_story_library():
            cl, P = await new_page(browser); CURRENT['page'] = P
            await go(P, 'stories'); hidden = await P.locator('details[data-lib="stories"]').count() == 0
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))"); await go(P, 'home'); await go(P, 'stories')
            await P.locator('summary', has_text='Historias ya escritas').click()
            await P.get_by_role('button', name='Añadir Voy al dentista').click(); await P.wait_for_timeout(400)
            badge = await P.locator('details[data-lib="stories"] .list-item', has_text='Voy al dentista').locator('.badge').count(); await shot(P, '16b-historias-escritas')
            n = await P.evaluate("import('./js/core/store.js').then(({store})=>store.data.stories.length)")
            await P.locator('.tiles .card', has_text='Voy al dentista').get_by_role('link', name='📖 Leer').click(); await P.wait_for_timeout(300)
            text = await P.locator('.story-page p[aria-live]').inner_text(); errs = P.errors
            await cl.close(); CURRENT['page'] = page
            return hidden and badge == 1 and n == 5 and 'dentista' in text and not errs, f'oculta al alumno={hidden}, añadida={badge == 1}, historias={n}, primera página="{text}", errores={errs[:2]}'
        await step('Historias ya escritas: ocultas al alumno, añadir una y leerla', t_story_library())

        async def t_backup():
            await go(page, 'settings')
            await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(700)
            if (await page.locator('dialog .error').count()) and (await page.locator('dialog .error').inner_text()).strip():
                await page.wait_for_timeout(61000)
                await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(700)
            await page.get_by_role('tab', name='💾 Copias').click()
            # Copia cifrada: contraseña errónea rechazada, correcta aceptada
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='💾 Exportar todos los perfiles').click()
                await page.locator('dialog input[name=a]').fill('clave-segura-1'); await page.locator('dialog input[name=b]').fill('clave-segura-1')
                await page.locator('dialog button[type=submit]').click()
            d = await dl.value; encpath = await d.path(); enc = open(encpath).read()
            enc_ok = '"pictomaru-backup-cifrada"' in enc and 'Pedir ayuda' not in enc and 'Principal' not in enc
            await page.set_input_files('#imp-file', encpath); await page.locator('dialog input[name=pw]').fill('otra-clave'); await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(1500); wrong = await page.locator('#toast').inner_text()
            await page.set_input_files('#imp-file', encpath); await page.locator('dialog input[name=pw]').fill('clave-segura-1'); await page.locator('dialog button[type=submit]').click()
            await page.wait_for_timeout(1500); dec_ok = await page.get_by_role('button', name='Añadir como perfiles nuevos').count()
            await page.locator('dialog').get_by_role('button', name='Cancelar').click()
            # Copia sin cifrar
            await page.locator('label.switch', has_text='Cifrar la copia').click()
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='💾 Exportar todos los perfiles').click()
            d = await dl.value; path = await d.path(); data = json.load(open(path))
            names = [p['meta']['name'] for p in data['profiles']]
            pins_leak = 'pins' in json.dumps(data)
            # Archivo no válido
            bad = os.path.join(args.out, 'copia-invalida.json'); open(bad, 'w').write('{"format":"otra"}')
            await page.set_input_files('#imp-file', bad); await page.wait_for_timeout(300)
            toast = await page.locator('#toast').inner_text()
            # Restablecer y restaurar desde el archivo exportado
            await page.get_by_role('button', name='⚠️ Restablecer la aplicación').click()
            await page.get_by_role('button', name='Continuar').click(); await page.get_by_role('button', name='Borrar todo').click()
            await page.wait_for_timeout(800)
            after_reset = await page.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('meta');t.onsuccess=()=>r(t.result.profiles.map(p=>p.name))}})")
            await go(page, 'settings'); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='💾 Copias').click()
            await page.set_input_files('#imp-file', path); await page.wait_for_timeout(400)
            await page.get_by_role('button', name='Reemplazar todo').click(); await page.get_by_role('button', name='Reemplazar').click()
            await page.wait_for_timeout(900)
            restored = await page.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('meta');t.onsuccess=()=>r(t.result.profiles.map(p=>p.name))}})")
            await go(page, 'panel'); await page.get_by_role('tab', name='🎯 Objetivos').click()
            goal = await page.locator('main', has_text='Pedir ayuda con pictograma').count()
            snaps = await page.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').getAllKeys();t.onsuccess=()=>r(t.result.filter(k=>String(k).startsWith('snap:')).length)}})")
            ok = enc_ok and 'incorrecta' in wrong and dec_ok == 1 and set(names) == {'Principal', 'Ana'} and not pins_leak and 'No es una copia' in toast and after_reset == ['Principal'] and set(restored) == {'Principal', 'Ana'} and goal == 1 and snaps >= 2
            return ok, f'cifrada sin texto legible={enc_ok}, clave errónea="{wrong}", descifrado={dec_ok}, exportados={names}, PIN en copia={pins_leak}, inválida="{toast}", tras reset={after_reset}, restaurados={restored}, objetivo recuperado={goal}, copias internas={snaps}'
        await step('Copias: cifrada con contraseña, sin cifrar, archivo inválido, restablecer e importar', t_backup())

        async def t_a11y():
            await go(page, 'communicate')
            unnamed = await page.evaluate("""[...document.querySelectorAll('button,a[href],input,select,textarea')].filter(e=>e.offsetParent!==null).filter(e=>{
              const n=(e.getAttribute('aria-label')||e.textContent||'').trim()||e.labels?.[0]?.textContent?.trim()||e.getAttribute('placeholder');return !n}).map(e=>e.outerHTML.slice(0,80))""")
            small = await page.evaluate("""[...document.querySelectorAll('main button')].filter(e=>e.offsetParent!==null).filter(e=>{const r=e.getBoundingClientRect();return r.height<40||r.width<40}).length""")
            await go(page, 'settings'); await unlock_family_no_pin(page)
            if await page.locator('dialog input.pin-input').count():
                await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click(); await page.wait_for_timeout(600)
            await page.get_by_role('tab', name='♿ Accesibilidad').click()
            await page.locator('label.switch', has_text='Alto contraste').click()
            contrast = await page.evaluate("document.documentElement.classList.contains('contrast')")
            await go(page, 'communicate'); await shot(page, '08-alto-contraste')
            return not unnamed and small == 0 and contrast, f'controles sin nombre={len(unnamed)} {unnamed[:2]}, botones <40px={small}, alto contraste={contrast}'
        await step('Accesibilidad: nombres accesibles, tamaño táctil y alto contraste', t_a11y())

        async def t_mobile():
            c2, p2 = await new_page(browser, viewport=(390, 844))
            await go(p2, 'communicate'); await shot(p2, '09-movil-comunicar')
            overflow = await p2.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
            await go(p2, 'home'); await shot(p2, '10-movil-inicio')
            await c2.close()
            return not overflow, f'desbordamiento horizontal={overflow}'
        await step('Diseño adaptable: móvil 390 px sin desbordamiento', t_mobile())

        async def t_offline():
            await page.goto(BASE); await page.wait_for_timeout(1500)
            await page.evaluate("navigator.serviceWorker.ready")
            await page.reload(); await page.wait_for_timeout(800)
            await ctx.set_offline(True)
            await page.reload(); await page.wait_for_selector('.tiles, .sentence-bar, .spaces', timeout=8000)
            await go(page, 'games'); ok = await page.locator('.tile').count()
            await ctx.set_offline(False)
            return ok >= 3, 'la app web recarga y navega sin conexión'
        await step('Sin conexión (PWA): recarga y navegación offline', t_offline())

        async def t_vault():
            c5, p5 = await new_page(browser)
            CURRENT['page'] = p5
            await p5.evaluate("(async()=>{const {store}=await import('./js/core/store.js'); store.data.favorites.unshift({id:'v1',text:'Secreto de prueba'}); store.save(); await store.flush()})()")
            await go(p5, 'settings'); await unlock_family_no_pin(p5)
            await p5.get_by_role('tab', name='💾 Copias').click()
            await p5.get_by_role('button', name='🔐 Activar protección con contraseña').click()
            await p5.locator('dialog input[name=va]').fill('clave-tablet-1'); await p5.locator('dialog input[name=vb]').fill('clave-tablet-1')
            await p5.locator('dialog button[type=submit]').click(); await p5.wait_for_timeout(4000)
            raw = await p5.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const s=q.result.transaction('kv').objectStore('kv');const m=s.get('meta');m.onsuccess=()=>{const g=s.getAll(IDBKeyRange.bound('p:','p:~'));g.onsuccess=()=>r(JSON.stringify(m.result)+JSON.stringify(g.result)+'|'+String(g.result.every(x=>x.__enc)))}}})")
            plain_leak = 'Secreto de prueba' in raw or 'Núcleo' in raw or 'Principal' in raw   # tampoco el nombre del perfil
            await p5.reload(); await p5.wait_for_timeout(1000)
            locked = await p5.get_by_role('heading', name='Datos protegidos').count()
            await p5.get_by_label('Contraseña').fill('otra-clave-9'); await p5.get_by_role('button', name='Abrir').click(); await p5.wait_for_timeout(2500)
            err = await p5.locator('.error').inner_text()
            await p5.get_by_label('Contraseña').fill('clave-tablet-1'); await p5.get_by_role('button', name='Abrir').click()
            await p5.wait_for_timeout(3000); await unlock_family_no_pin(p5)   # se recargó en Ajustes (pantalla protegida)
            await p5.wait_for_selector('#main[data-screen]', timeout=20000); await p5.wait_for_timeout(500)
            await go(p5, 'communicate'); fav = await p5.locator('.fav-row .btn', has_text='Secreto de prueba').count()
            await go(p5, 'settings'); await unlock_family_no_pin(p5); await p5.get_by_role('tab', name='💾 Copias').click()
            await p5.get_by_role('button', name='🔓 Quitar la protección').click(); await p5.locator('dialog').get_by_role('button', name='Quitar', exact=True).click(); await p5.wait_for_timeout(3000)
            raw2 = await p5.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const s=q.result.transaction('kv').objectStore('kv');const m=s.get('meta');m.onsuccess=()=>{const g=s.get('p:'+m.result.active);g.onsuccess=()=>r(JSON.stringify(g.result))}}})")
            await c5.close(); CURRENT['page'] = page
            ok = raw.endswith('|true') and not plain_leak and locked == 1 and 'incorrecta' in err and fav == 1 and 'Secreto de prueba' in raw2
            return ok, f'cifrado={raw.endswith("|true")}, texto visible={plain_leak}, pide contraseña={locked == 1}, errónea="{err}", datos tras abrir={fav == 1}, descifrado al quitar={"Secreto de prueba" in raw2}'
        await step('Protección de datos en el dispositivo: cifrado, desbloqueo y descifrado', t_vault())

        async def t_robust():
            IMP = "const {store}=await import('./js/core/store.js');const {db}=await import('./js/core/db.js');const {vault}=await import('./js/core/vault.js');"
            enc = "const enc=async()=>{const o={};for(const k of await db.keys())if(k!=='meta')o[k]=(await db.getRaw(k))?.__enc===1;return o};"
            async def ev(P, js): return await P.evaluate("async()=>{" + IMP + enc + js + "}")
            async def unlock(P):
                await P.reload(); await P.get_by_label('Contraseña').fill('clave-tablet-1'); await P.get_by_role('button', name='Abrir').click()
                await P.wait_for_selector('#main[data-screen]', timeout=20000); await P.wait_for_timeout(1500)
            # Se cierra la app a mitad del cifrado y, después, a mitad del descifrado: siempre se puede abrir y se termina solo
            HALF = "const o=db.convert;let n=0;db.convert=(k,f)=>++n>1?new Promise(()=>{}):o(k,f);"
            c, P = await new_page(browser); CURRENT['page'] = P
            await ev(P, "store.data.favorites.unshift({id:'v2',text:'Sigue aquí'});store.save();await store.flush();await store.snapshot('x')")
            half = await ev(P, HALF + "vault.enable(store,'clave-tablet-1');await new Promise(r=>setTimeout(r,2500));return Object.values(await enc())")
            await unlock(P)
            r1 = await ev(P, "return {todo:Object.values(await enc()).every(Boolean),estado:store.meta.vault.state||'',fav:store.data.favorites.some(f=>f.text==='Sigue aquí')}")
            half2 = await ev(P, HALF + "vault.disable(store).catch(()=>{});await new Promise(r=>setTimeout(r,1500));return Object.values(await enc())")
            await unlock(P)
            r2 = await ev(P, "return {nada:!Object.values(await enc()).some(Boolean),vault:!!store.meta.vault,fav:store.data.favorites.some(f=>f.text==='Sigue aquí')}")
            # Muchos cambios a la vez en un perfil que no está abierto, y abrirlo en medio: no se pierde ninguno
            r5 = await ev(P, "const m=await store.createProfile({name:'Otro',avatar:'🙂',ageGroup:'infantil'}),first=store.meta.active;const many=c=>Array.from({length:20},(_,i)=>store.updateProfileData(m.id,d=>{d.favorites.push({id:c+i,text:c+i})}));"
                "await Promise.all(many('t'));const ps=many('u');await store.switchProfile(m.id);await Promise.all(ps);await store.flush();const n=(await db.get('p:'+m.id)).favorites.filter(f=>/^[tu]\\d+$/.test(f.text)).length;await store.switchProfile(first);await store.deleteProfile(m.id);return n")
            # Sin espacio al cifrar: se deja como estaba
            r3 = await ev(P, "const o=db.convert;let n=0;db.convert=(k,f)=>{if(++n===2)return Promise.reject(new Error('sin espacio'));return o(k,f)};let e='';try{await vault.enable(store,'clave-tablet-1')}catch(x){e=x.message}db.convert=o;return {e,vault:!!store.meta.vault,cifrado:Object.values(await enc()).some(Boolean)}")
            # Restaurar una copia: si falla no se pierde nada; si va bien no quedan vídeos huérfanos
            r4 = await ev(P, "const b=store.parseBackup(JSON.stringify(await store.exportBackup()));await db.set('vid:'+store.meta.active+'.viejo','data:video/mp4;base64,AAAA');const antes=(await db.keys()).filter(k=>!k.startsWith('snap:')).sort().join();"
                "const o=db.batch;db.batch=(p={},d=[])=>Object.keys(p).some(k=>k.startsWith('p:'))?Promise.reject(new Error('sin espacio')):o(p,d);let e='';try{await store.importBackup(b,'replace')}catch(x){e=x.message}db.batch=o;"
                "const igual=antes===(await db.keys()).filter(k=>!k.startsWith('snap:')).sort().join();await store.importBackup(b,'replace');return {e,igual,huerfanos:(await db.keys()).filter(k=>k.includes('viejo')).length,fav:store.data.favorites.some(f=>f.text==='Sigue aquí')}")
            await P.reload(); await P.wait_for_selector('#main[data-screen]'); fav = await ev(P, "return store.data.favorites.some(f=>f.text==='Sigue aquí')")
            # Restablecer sin dejar copias internas
            await go(P, 'settings'); await unlock_family_no_pin(P); await P.get_by_role('tab', name='💾 Copias').click()
            await P.get_by_role('button', name='⚠️ Restablecer la aplicación').click(); await P.get_by_role('button', name='Continuar').click()
            await P.locator('dialog input[name=wipe]').check(); await P.get_by_role('button', name='Borrar todo').click(); await P.wait_for_timeout(1500)
            left = await ev(P, "let t='';for(const k of await db.keys())t+=JSON.stringify(await db.getRaw(k));return t.includes('Sigue aquí')")
            errs = P.errors; await c.close(); CURRENT['page'] = page
            ok = (r5 == 40 and True in half and False in half and r1 == {'todo': True, 'estado': '', 'fav': True} and True in half2 and False in half2 and r2 == {'nada': True, 'vault': False, 'fav': True}
                  and r3 == {'e': 'sin espacio', 'vault': False, 'cifrado': False} and r4 == {'e': 'sin espacio', 'igual': True, 'huerfanos': 0, 'fav': True} and fav and not left and not errs)
            return ok, f'cambios a la vez={r5}/40; cifrado a medias → {r1}; descifrado a medias → {r2}; sin espacio al cifrar → {r3}; restaurar → {r4}; tras restablecer del todo queda algo={left}; errores={errs[:2]}'
        await step('Datos a salvo: cifrar, descifrar o restaurar a medias no pierde nada; restablecer del todo no deja copias', t_robust())

        async def t_welcome():
            c4, p4 = await new_page(browser, skip_welcome=False)
            CURRENT['page'] = p4
            first = await p4.evaluate("document.querySelector('main').dataset.screen")
            await p4.get_by_label('Nombre de la persona usuaria').fill('Lucía')
            await p4.locator('main select').select_option('infantil')
            await p4.get_by_role('button', name='Siguiente ▶').click(); await p4.wait_for_timeout(200)
            await p4.get_by_role('button', name='🔊 Probar voz').click()
            spoken = await p4.evaluate('__spoken.slice(-1)[0]')
            await p4.get_by_role('button', name='Siguiente ▶').click(); await p4.wait_for_timeout(200)
            await p4.get_by_label('PIN de familia').fill('1357'); await p4.get_by_label('Repite el PIN').fill('1357')
            await p4.get_by_role('button', name='Siguiente ▶').click(); await p4.wait_for_timeout(800)
            await p4.locator('label.switch', has_text='🧩 Juegos').click()
            await p4.get_by_role('button', name='✓ Empezar').click(); await p4.wait_for_selector('.spaces'); await p4.wait_for_timeout(300)
            chip = await p4.locator('#profile-chip').inner_text()
            await p4.get_by_role('button', name='Lucía', exact=False).first.click(); await p4.wait_for_timeout(400)   # espacio del alumno
            games = await p4.locator('a.tile[href="#/games"]').count()
            cols = await p4.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--cols').trim()")
            pins = await p4.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('meta');t.onsuccess=()=>r(!!t.result.pins.familia&&t.result.onboarded)}})")
            await p4.reload(); await p4.wait_for_selector('#main[data-screen]'); await p4.wait_for_timeout(300)
            after = await p4.evaluate("document.querySelector('main').dataset.screen")
            await shot(p4, '12-inicio-tras-asistente')
            await c4.close(); CURRENT['page'] = page
            return first == 'welcome' and 'Lucía' in chip and games == 0 and cols == '3' and pins and after == 'spaces' and 'Lucía' in (spoken or ''), f'1ª pantalla={first}, perfil={chip.strip()}, juegos ocultos={games == 0}, columnas={cols}, PIN y asistente guardados={pins}, tras recargar={after}'
        await step('Asistente de primer uso: perfil, voz, PIN y secciones', t_welcome())

        async def t_legacy():
            legacy = """if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');
              localStorage.setItem('pictomaru-favorites-v1',JSON.stringify(['Quiero salir']));
              localStorage.setItem('pictomaru-custom-phrases-v1',JSON.stringify([{symbol:'🚲',label:'Bici',phrase:'Quiero montar en bici'}]));
              localStorage.setItem('pictomaru-routines-v1',JSON.stringify([{name:'Ir al cole',steps:['Mochila','Abrigo'],minutes:5}]));
              localStorage.setItem('pictomaru-profile-index-v1',JSON.stringify([{id:'leo1',name:'Leo'}]));
              localStorage.setItem('pictomaru-profile-data:leo1:pictomaru-mood-v1',JSON.stringify({'2026-11-20':'Contento'}));}"""
            c3, p3 = await new_page(browser, init_script=legacy)
            await p3.wait_for_timeout(500)
            names = await p3.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const t=q.result.transaction('kv').objectStore('kv').get('meta');t.onsuccess=()=>r(t.result.profiles.map(p=>p.name))}})")
            await go(p3, 'communicate')
            bici = await p3.get_by_role('tab', name='Mis mensajes').count()
            fav = await p3.locator('.fav-row .btn', has_text='Quiero salir').count()
            await go(p3, 'routines'); rut = await p3.locator('main', has_text='Ir al cole').count()
            await c3.close()
            return names == ['Principal', 'Leo'] and bici == 1 and fav == 1 and rut == 1, f'perfiles migrados={names}, categoría Mis mensajes={bici}, favorita={fav}, rutina={rut}'
        await step('Migración de datos de la versión anterior (localStorage)', t_legacy())

        async def t_teacher():
            c6, p6 = await new_page(browser)
            CURRENT['page'] = p6
            await go(p6, 'profiles')
            await p6.get_by_role('button', name='➕ Nuevo perfil').click()
            await unlock_family_no_pin(p6)
            await p6.locator('dialog input[name=n]').fill('Ana')
            await p6.locator('dialog button[type=submit]').click()
            await p6.get_by_role('button', name='Cancelar').click(); await p6.wait_for_timeout(300)
            await go(p6, 'settings'); await unlock_family_no_pin(p6)
            await p6.get_by_role('tab', name='🔐 Roles y PIN').click()
            async def mkpin(label, pin):
                await p6.locator('.list-item', has_text='PIN de ' + label).get_by_role('button', name='Crear').click()
                pw = p6.locator('dialog input[type=password]')
                await pw.nth(0).fill(pin); await pw.nth(1).fill(pin)
                await p6.locator('dialog button[type=submit]').click(); await p6.wait_for_timeout(1500)
            await p6.locator('.list-item', has_text='PIN de Profesor').get_by_role('button', name='Crear').click(); await p6.wait_for_timeout(300)
            blocked = await p6.locator('dialog').count() == 0 and 'PIN de familia' in (await p6.locator('.toast').last.inner_text())
            await mkpin('Familia', '2468'); await mkpin('Profesor', '1357')
            await p6.evaluate("location.hash='#/class'"); await p6.reload(); await p6.wait_for_selector('dialog input.pin-input', timeout=10000)
            await p6.get_by_role('radio', name='🧑‍🏫 Profesor').click()
            await p6.locator('dialog input.pin-input').fill('1357'); await p6.locator('dialog button[type=submit]').click()
            await p6.wait_for_selector('article[aria-label="Alumno Ana"]', timeout=8000)
            await p6.get_by_role('button', name='➕ Crear aula').click()
            await p6.locator('dialog input[name=aula]').fill('2º B')
            await p6.locator('dialog label.switch', has_text='Ana').click()
            await p6.locator('dialog textarea[name=nuevos]').fill('Marco\nAisha')
            await p6.locator('dialog button[type=submit]').click(); await p6.wait_for_timeout(1500)
            await p6.wait_for_selector('article[aria-label="Alumno Marco"]', timeout=8000)
            cards = await p6.locator('article[aria-label^="Alumno "]').count()
            title = await p6.locator('main h1').first.inner_text()
            aulas = await p6.evaluate("new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{q.result.transaction('kv').objectStore('kv').get('meta').onsuccess=e=>{const m=e.target.result;r(m.classes.map(c=>c.name+':'+c.createdBy+':'+c.students.map(id=>m.profiles.find(p=>p.id===id).name).sort().join('+')).join(','))}}})")
            perms = await p6.evaluate("import('./js/core/auth.js').then(({auth})=>[auth.role,auth.can('manage-profiles'),auth.can('backup'),auth.can('settings'),auth.can('create-profiles'),auth.can('evaluate-goals')].join(','))")
            await p6.locator('article[aria-label="Alumno Ana"]').get_by_role('button', name='✍️ Registro rápido').click()
            await p6.locator('dialog textarea').fill('Pide ayuda con pictogramas en el recreo')
            await p6.locator('dialog button[type=submit]').click(); await p6.wait_for_timeout(700)
            obs = await p6.evaluate("""new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{const st=q.result.transaction('kv').objectStore('kv');st.get('meta').onsuccess=e=>{const m=e.target.result;const ana=m.profiles.find(p=>p.name==='Ana');st.get('p:'+ana.id).onsuccess=e2=>{const o=(e2.target.result.observations||[])[0];r(m.active!==ana.id&&o?o.by+'|'+o.text:'')}}}})""")
            async with p6.expect_download() as dl:
                await p6.get_by_role('button', name='📊 CSV').click()
            csv = open(await (await dl.value).path(), encoding='utf-8-sig').read()
            async with p6.expect_download() as dl2:
                await p6.get_by_role('button', name='📄 Informe de la clase (PDF)').click()
            pdf = open(await (await dl2.value).path(), 'rb').read()
            await shot(p6, '13-panel-clase')
            await p6.get_by_role('tab', name='👥 Todos').click(); await p6.wait_for_timeout(800)
            todos = await p6.locator('article[aria-label^="Alumno "]').count()
            await go(p6, 'settings'); await p6.wait_for_timeout(300)
            denied = await p6.locator('dialog#pin-title, dialog [id=pin-title]').count() >= 1 or await p6.evaluate("document.querySelector('main').dataset.screen") != 'settings'
            errs6 = [e for e in p6.errors if 'ServiceWorker' not in e]
            await c6.close(); CURRENT['page'] = page
            ok = blocked and cards == 3 and todos == 4 and '2º B' in title and aulas == '2º B:profesor:Aisha+Ana+Marco' and perms == 'profesor,false,false,false,true,true' and obs.startswith('profesor|Pide ayuda') and 'Ana' in csv and 'Marco' in csv and 'Principal' not in csv and pdf[:8] == b'%PDF-1.4' and b'%%EOF' in pdf[-8:] and denied and not errs6
            return ok, f'sin PIN familia bloqueado={blocked}, aula={title.strip()} {aulas}, tarjetas aula={cards} todos={todos}, permisos={perms}, observación en perfil no activo={obs}, CSV solo del aula={"Marco" in csv and "Principal" not in csv}, PDF={pdf[:8]!r} {len(pdf)} B, Ajustes denegados={denied}, errores={errs6[:2]}'
        await step('Profesorado: rol Profesor crea un aula con alumnos, panel de clase, registro rápido e informes PDF/CSV', t_teacher())

        async def t_diary():
            c7, p7 = await new_page(browser)
            CURRENT['page'] = p7
            await p7.evaluate("""import('./js/core/store.js').then(async ({store})=>{const d=new Date();const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
              store.data.agendaDone[k]=[store.data.agenda[0].id]; store.log('rutina', store.data.routines[0].name, true); store.log('juego','Memoria nivel 1',true);
              store.data.moods.unshift({at:new Date().toISOString(),emotion:'contento',level:1,need:'',note:''}); store.save(); await store.flush();
              const leo=await store.createProfile({name:'Leo',avatar:'🙂',ageGroup:'infantil'}); await store.saveClass({id:'aula1',name:'Aula TEA',students:[leo.id, store.meta.active]});})""")
            await go(p7, 'diary'); await p7.wait_for_selector('.choice-grid .picto')
            n = await p7.locator('.choice-grid .picto').count()
            await p7.get_by_role('button', name='🔊 Contar mi día').click(); await p7.wait_for_timeout(200)
            said = await p7.evaluate('__spoken.slice(-1)[0]||""')
            await p7.locator('.card', has_text='Nota del colegio').get_by_role('button', name='✏️ Escribir').click()
            await unlock_family_no_pin(p7)
            await p7.locator('dialog textarea').fill('Hoy ha pedido agua él solo'); await p7.locator('dialog button[type=submit]').click(); await p7.wait_for_timeout(500)
            note = await p7.locator('.card', has_text='Nota del colegio').inner_text()
            async with p7.expect_download() as dl:
                await p7.get_by_role('button', name='🖼️ Compartir imagen').click()
            png = open(await (await dl.value).path(), 'rb').read(); open(os.path.join(args.out, '15-cuaderno-imagen.png'), 'wb').write(png)
            async with p7.expect_download() as dl2:
                await p7.get_by_role('button', name='📄 PDF').click()
            pdf = open(await (await dl2.value).path(), 'rb').read()
            await shot(p7, '14-cuaderno')
            await go(p7, 'class'); await p7.get_by_role('tab', name='🏫 Aula TEA').click(); await p7.wait_for_timeout(500)
            async def share():
                await p7.get_by_role('button', name='📤 Repartir al aula').click()
                await p7.locator('dialog select').nth(0).select_option('story'); await p7.locator('dialog select').nth(1).select_option(index=0)
                await p7.locator('dialog button[type=submit]').click(); await p7.wait_for_timeout(700)
                return await p7.locator('.toast').last.inner_text()
            t1 = await share(); t2 = await share()
            leo = await p7.evaluate("""import('./js/core/store.js').then(async ({store})=>{const leo=store.meta.profiles.find(p=>p.name==='Leo');const d=await store.loadProfileData(leo.id);const src=store.data.stories[0];
              return d.stories.filter(s=>s.shared===src.id).length+'|'+d.stories.length+'|'+(d.stories.find(s=>s.shared===src.id)?.title===src.title)})""")
            await p7.locator('article[aria-label="Alumno Leo"]').get_by_role('link', name='Cuaderno de Leo').click(); await p7.wait_for_timeout(500)
            leo_title = await p7.locator('main h1').first.inner_text()
            errs7 = [e for e in p7.errors if 'ServiceWorker' not in e]
            await c7.close(); CURRENT['page'] = page
            cnt, total, same = leo.split('|')
            ok = n >= 4 and 'he hecho' in said and 'contento' in said and 'pedido agua' in note and 'Familia' in note and png[:8] == b'\x89PNG\r\n\x1a\n' and len(png) > 20000 and pdf[:5] == b'%PDF-' and 'Repartido a 1 alumno.' in t1 and 'Repartido a 1 alumno.' in t2 and cnt == '1' and same == 'true' and 'Leo' in leo_title and not errs7
            return ok, f'pictogramas={n}, voz="{said[:90]}", nota="{note[:60]}", PNG={len(png)} B, PDF={pdf[:5]!r}, reparto="{t1}"/"{t2}", copias en Leo={cnt} de {total} historias, título igual={same}, cuaderno de otro alumno="{leo_title}", errores={errs7[:2]}'
        await step('Cuaderno casa-colegio (pictogramas, voz, nota, imagen y PDF) y repartir al aula sin duplicar', t_diary())

        async def t_pain():
            cl, P = await new_page(browser); CURRENT['page'] = P
            data = "import('./js/core/store.js').then(({store})=>store.data.pains.map(p=>[p.spots,p.level,p.kind,p.note]))"
            await go(P, 'help'); await P.get_by_role('link', name='🤕 Señalar dónde me duele').click(); await P.wait_for_selector('.pain-fig')
            await P.get_by_role('button', name='🔊 Decirlo').click(); empty = await P.evaluate(data)
            await P.locator('[data-spot="barriga"]').click(); await P.locator('[data-spot="brazo1"]').click(); await P.locator('[data-spot="brazo1"]').click()
            small = await P.evaluate("[...document.querySelectorAll('.pain-spot')].filter(b=>{const r=b.getBoundingClientRect();return r.width<40||r.height<40}).length")
            await P.get_by_role('button', name='Mucho', exact=True).click(); await P.get_by_role('button', name='Pinchazos').click()
            await P.get_by_role('button', name='🔊 Decirlo').click(); await shot(P, '16c-dolor')
            await P.get_by_role('button', name='🙂 Cara').click(); await P.locator('[data-spot="ojo2"]').click(); await shot(P, '16d-dolor-cara'); await P.locator('[data-spot="ojo2"]').click()
            await P.get_by_role('button', name='🔙 Espalda').click(); await shot(P, '16e-dolor-espalda')
            await P.get_by_role('button', name='🔊 Decirlo').click(); said = await P.locator('.help-message').inner_text(); one = await P.evaluate(data); kid = await P.get_by_role('tab', name='📋 Registro').count()
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('familia'))"); await go(P, 'home'); await go(P, 'pain'); await P.get_by_role('tab', name='📋 Registro').click()
            await P.get_by_role('button', name='📝 Nota').click(); await P.locator('dialog textarea').fill('Lado derecho'); await P.locator('dialog').get_by_role('button', name='Aceptar').click(); await P.wait_for_timeout(200)
            row = await P.locator('.list-item').first.inner_text(); await shot(P, '16f-dolor-registro'); await P.wait_for_timeout(500); await P.reload(); await P.wait_for_selector('#main[data-screen]'); kept = await P.evaluate(data)
            errs = P.errors; await cl.close(); CURRENT['page'] = page
            return empty == [] and said == 'Me duele mucho la barriga. Siento pinchazos.' and one == [[['barriga'], 4, 'pinchazos', '']] and kid == 0 and small == 0 and 'Lado derecho' in row and kept == [[['barriga'], 4, 'pinchazos', 'Lado derecho']] and not errs, f'frase="{said}"; apuntado={one}; registro para el alumno={kid}; puntos pequeños={small}; tras recargar={kept}; errores={errs[:2]}'
        await step('¿Dónde me duele?: señalar, decirlo una sola vez, registro solo para adultos y nota', t_pain())

        async def t_nfc():
            mock = """window.__nfc={writes:[],full:true};window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:n=>n==='NfcTags',Plugins:{NfcTags:{
              status:async()=>({available:true,enabled:true}),getLaunchTag:async()=>({uri:''}),cancel:async()=>{},addListener:(n,f)=>{window.__nfc.fire=u=>f({uri:u});},
              write:async o=>{window.__nfc.writes.push(o);if(window.__nfc.full&&!o.overwrite)throw Object.assign(new Error('Esta etiqueta ya tiene otro contenido.'),{code:'ocupada'});}}}};"""
            cl, P = await new_page(browser, init_script=mock); CURRENT['page'] = P
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))"); await go(P, 'home'); await go(P, 'tags')
            await P.locator('main select').nth(1).select_option('r-manos'); await P.get_by_role('button', name='🏷️ Escribir la etiqueta').click()
            await P.locator('dialog').get_by_role('button', name='Borrar y escribir').click(); await P.get_by_text('✅ Etiqueta escrita').wait_for(); await shot(P, '16h-etiquetas')
            w = await P.evaluate("window.__nfc.writes")
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())"); await go(P, 'home')
            fire = lambda u: P.evaluate("u=>window.__nfc.fire(u)", u)
            await fire(w[-1]['uri']); await P.wait_for_timeout(500); opened = await P.evaluate('location.hash')
            await fire('pictomaru://etiqueta/open/settings'); await fire('pictomaru://etiqueta/routine/no-existe?n=Bici'); await P.wait_for_timeout(400); same = await P.evaluate('location.hash'); warn = await P.locator('#toast').inner_text()
            await fire('pictomaru://etiqueta/say?t=Quiero%20agua'); await P.wait_for_timeout(300); said = await P.locator('#toast').inner_text()
            errs = P.errors; await cl.close(); CURRENT['page'] = page
            return [x['overwrite'] for x in w] == [False, True] and opened == same == '#/routines/play/r-manos' and 'Bici' in warn and 'Quiero agua' in said and not errs, f'escritas={w}; abre={opened}; Ajustes o rutina que no está: sigue en {same} con aviso="{warn}"; frase="{said}"; errores={errs[:2]}'
        await step('Etiquetas NFC (lector simulado): no borra otra sin preguntar, abre su rutina y no entra en Ajustes', t_nfc())

        async def t_story_check():
            cl, P = await new_page(browser); CURRENT['page'] = P
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))"); await go(P, 'home'); await go(P, 'stories/check')
            n = await P.locator('section.card').count(); await P.get_by_role('button', name='Añadir Voy al dentista para cambiarla').click(); await P.wait_for_timeout(300)
            # Con el pictograma puesto por palabra clave, elegir otro dibujo tiene que verse
            await P.locator('section[aria-label="Voy al dentista"] button.check-item').first.click(); await P.locator('dialog .emoji-pick button').first.click()
            await P.locator('dialog').get_by_role('button', name='Guardar').click(); await P.wait_for_timeout(300)
            st = await P.evaluate("import('./js/core/store.js').then(({store})=>{const x=store.data.stories.at(-1).steps[0];return [x.emoji,x.kw,x.text]})"); await shot(P, '16g-repaso')
            errs = P.errors; await cl.close(); CURRENT['page'] = page
            return n == 24 and st[0] != '🦷' and st[1] == '' and 'dentista' in st[2] and not errs, f'historias={n}; tras cambiar el dibujo={st}; errores={errs[:2]}'
        await step('Repasar pictogramas: todas a la vista y cambiar uno se nota', t_story_check())

        async def t_class_routines():
            c8, p8 = await new_page(browser)
            CURRENT['page'] = p8
            await go(p8, 'routines')
            hidden_for_user = await p8.locator('summary', has_text='Plantillas de rutinas de clase').count() == 0
            await go(p8, 'profiles'); await p8.get_by_role('button', name='➕ Nuevo perfil').click(); await unlock_family_no_pin(p8)
            await p8.get_by_role('button', name='Cancelar').click()
            await go(p8, 'routines')
            await p8.locator('summary', has_text='Plantillas de rutinas de clase').click()
            await p8.get_by_role('button', name='Añadir Recreo').click(); await p8.wait_for_timeout(400)
            badge = await p8.locator('.list-item', has_text='Recreo').locator('.badge').count()
            await p8.get_by_role('button', name='➕ Añadir todas').click(); await p8.wait_for_timeout(400)
            n = await p8.evaluate("import('./js/core/store.js').then(({store})=>store.data.routines.length)")
            await p8.locator('.card', has_text='Recreo').get_by_role('link', name='▶ Empezar').first.click(); await p8.wait_for_timeout(300)
            step = await p8.locator('.step-text').first.inner_text()
            await shot(p8, '16-rutina-recreo')
            errs8 = [e for e in p8.errors if 'ServiceWorker' not in e]
            await c8.close(); CURRENT['page'] = page
            return hidden_for_user and badge == 1 and n == 12 and 'fila' in step and not errs8, f'oculto al usuario={hidden_for_user}, Recreo añadida={badge == 1}, rutinas tras añadir todas={n}, primer paso="{step}", errores={errs8[:2]}'
        await step('Plantillas de rutinas de clase: ocultas al usuario, añadir una y todas sin duplicar', t_class_routines())

        async def t_assembly():
            c9, p9 = await new_page(browser)
            CURRENT['page'] = p9
            await p9.evaluate("""import('./js/core/store.js').then(async ({store})=>{const leo=await store.createProfile({name:'Leo',avatar:'🐯',ageGroup:'infantil'}); await store.saveClass({id:'aulaA',name:'Aula Sol',students:[leo.id, store.meta.active]});})""")
            await go(p9, 'class'); await unlock_family_no_pin(p9)
            await p9.get_by_role('tab', name='🏫 Aula Sol').click(); await p9.wait_for_timeout(400)
            await p9.get_by_role('button', name='✅ Pasar lista').click()
            await p9.get_by_role('radiogroup', name='Asistencia de Leo').get_by_role('radio', name='🏠 No ha venido').click()
            await p9.locator('dialog button[type=submit]').click(); await p9.wait_for_timeout(600)
            t_roll = await p9.locator('.toast').last.inner_text()
            card = await p9.locator('article[aria-label="Alumno Leo"]').inner_text()
            await p9.get_by_role('link', name='🗓️ Asamblea y herramientas').click(); await p9.wait_for_selector('[data-day]')
            dow = await p9.evaluate('new Date().getDay()')
            await p9.locator(f'[data-day="{(dow + 1) % 7}"]').click(); await p9.locator(f'[data-day="{(dow + 2) % 7}"]').click()
            hinted = await p9.locator(f'[data-day="{dow}"].hint').count()
            await p9.locator(f'[data-day="{dow}"]').click(); await p9.wait_for_timeout(150)
            fb_day = await p9.locator('.feedback').first.inner_text()
            await p9.get_by_role('button', name='Hace sol').click(); await p9.wait_for_timeout(600)
            await p9.locator('button[aria-label^="Leo"]').click(); await p9.wait_for_timeout(600)
            leo_lbl = await p9.locator('button[aria-label^="Leo"]').get_attribute('aria-label')
            await p9.get_by_role('button', name='🔊 Resumen de la asamblea').click(); await p9.wait_for_timeout(150)
            summ = await p9.evaluate('__spoken.slice(-1)[0]')
            await shot(p9, '17-asamblea')
            await p9.get_by_role('tab', name='🎲 Turnos').click(); await p9.wait_for_timeout(300)
            picks = []
            for _ in range(2):
                await p9.get_by_role('button', name='🎲 ¿A quién le toca?').click(); await p9.wait_for_timeout(1900)
                picks.append(await p9.locator('[role=status].step-text').inner_text())
            await p9.get_by_role('tab', name='🚦 Ruido').click()
            await p9.get_by_role('button', name='🔴 Silencio, por favor').click(); await p9.wait_for_timeout(500)
            red = await p9.locator('[data-light=rojo]').evaluate('e => getComputedStyle(e).opacity')
            await p9.get_by_role('tab', name='📜 Normas').click(); await p9.wait_for_timeout(200)
            nrules = await p9.locator('.choice-grid .picto').count()
            await p9.get_by_role('button', name='✏️ Cambiar normas').click()
            await p9.locator('dialog textarea').fill('🙂 Sonreír\nCompartir los juguetes'); await p9.locator('dialog button[type=submit]').click(); await p9.wait_for_timeout(600)
            await p9.get_by_role('tab', name='📜 Normas').click(); await p9.wait_for_timeout(200)
            rules2 = await p9.locator('.choice-grid .plabel').all_inner_texts()
            meta = await p9.evaluate("""new Promise(r=>{const q=indexedDB.open('pictomaru');q.onsuccess=()=>{q.result.transaction('kv').objectStore('kv').get('meta').onsuccess=e=>{const c=e.target.result.classes.find(x=>x.id==='aulaA');r(Object.values(c.days)[0]?.weather+'|'+c.rules.map(x=>x.emoji+x.text).join(','))}}})""")
            await go(p9, 'class'); await p9.wait_for_timeout(300)
            async with p9.expect_download() as dl:
                await p9.get_by_role('button', name='📊 CSV').click()
            csv = open(await (await dl.value).path(), encoding='utf-8-sig').read()
            errs9 = [e for e in p9.errors if 'ServiceWorker' not in e]
            await c9.close(); CURRENT['page'] = page
            ok = ('1 de 2' in t_roll and 'No ha venido' in card and hinted == 1 and 'Hoy es' in fb_day and 'llegado tarde' in leo_lbl and 'Hace sol' in summ and 'Han venido 2' in summ
                  and all('Le toca a' in x for x in picks) and picks[0] != picks[1] and float(red) == 1 and nrules == 7 and rules2 == ['Sonreír', 'Compartir los juguetes'] and meta == 'sol|🙂Sonreír,⭐Compartir los juguetes' and 'dias_presente' in csv and not errs9)
            return ok, f'lista="{t_roll}", tarjeta Leo hoy={"No ha venido" in card}, pista día={hinted}, día="{fb_day}", Leo="{leo_lbl}", resumen="{summ[:110]}", turnos={picks}, rojo={red}, normas {nrules}→{rules2}, guardado={meta}, CSV asistencia={"dias_presente" in csv}, errores={errs9[:2]}'
        await step('Asamblea: día, tiempo, quién ha venido, pasar lista, turnos justos, semáforo y normas', t_assembly())

        async def t_grid_eval():
            c10, q = await new_page(browser)
            CURRENT['page'] = q
            await q.evaluate("""import('./js/core/store.js').then(async ({store})=>{const a=await store.createProfile({name:'Leo',avatar:'🐯',ageGroup:'infantil'}); const b=await store.createProfile({name:'Mia',avatar:'🦊',ageGroup:'infantil'}); await store.saveClass({id:'aulaB',name:'Aula Luna',students:[a.id,b.id,store.meta.active]});})""")
            await go(q, 'class'); await unlock_family_no_pin(q)
            await q.get_by_role('tab', name='🏫 Aula Luna').click(); await q.wait_for_timeout(400)
            await q.get_by_role('button', name='🎯 Objetivo para el aula').click()
            await q.get_by_label('Banco de objetivos').select_option(label='Comunicación · Pide ayuda cuando la necesita')
            crit = await q.locator('dialog input[name=c]').input_value()
            await q.locator('dialog button[type=submit]').click(); await q.wait_for_timeout(800)
            t1 = await q.locator('.toast').last.inner_text()
            await q.get_by_role('button', name='📝 Evaluar en rejilla').click()
            await q.wait_for_selector('dialog [role=radiogroup]'); rows = await q.locator('dialog [role=radiogroup]').count()
            await q.get_by_role('radiogroup', name='Resultado de Leo').get_by_role('radio', name='Conseguido', exact=True).click()
            await q.get_by_role('radiogroup', name='Resultado de Mia').get_by_role('radio', name='Con apoyo').click()
            await q.get_by_label('Nota de Mia').fill('con modelado')
            await q.locator('dialog button[type=submit]').click(); await q.wait_for_timeout(800)
            t2 = await q.locator('.toast').last.inner_text()
            logs = await q.evaluate("""import('./js/core/store.js').then(async ({store})=>{const out=[];for(const p of store.meta.profiles){const d=await store.loadProfileData(p.id);const g=d.goals.find(x=>x.title==='Pide ayuda cuando la necesita');out.push(p.name+':'+(g?g.logs.map(l=>l.result+(l.note?'/'+l.note:'')+'@'+l.by).join('+'):'sin'));}return out.sort().join(' ')})""")
            await q.get_by_role('button', name='Informe trimestral de Leo').click()
            await q.locator('dialog textarea[name=valoracion]').fill('Buen trimestre, más iniciativa comunicativa.')
            async with q.expect_download() as dl:
                await q.locator('dialog button[type=submit]').click()
            path = await (await dl.value).path()
            txt = pdf_text(open(path, 'rb').read())
            errs10 = [e for e in q.errors if 'ServiceWorker' not in e]
            await c10.close(); CURRENT['page'] = page
            ok = ('4 de 5' in crit and '3 alumnos' in t1 and rows == 3 and '2 alumnos' in t2 and 'Leo:conseguido@familia' in logs and 'Mia:con-apoyo/con modelado@familia' in logs and 'Principal:@' not in logs and 'Principal:' in logs
                  and 'Informe trimestral' in txt and 'Comunicación' in txt and 'Pide ayuda' in txt and 'Buen trimestre' in txt and not errs10)
            return ok, f'criterio del banco="{crit}", "{t1}", filas={rows}, "{t2}", registros={logs}, PDF con áreas={"Comunicación" in txt}, valoración={"Buen trimestre" in txt}, errores={errs10[:2]}'
        await step('Objetivo para el aula desde el banco, evaluación en rejilla e informe trimestral PDF', t_grid_eval())

        async def t_transfer():
            PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
            ca, a = await new_page(browser)
            CURRENT['page'] = a
            await a.evaluate("""(async(png)=>{const {store}=await import('./js/core/store.js'); const ref=await store.putMedia(png); const r=store.data.routines[0]; r.name='Lavarme las manos (cole)'; r.steps[0].img=ref;
              store.meta.profiles[0].name='Lucía'; await store.saveMeta(); store.save(); await store.flush();})""", PNG)
            await go(a, 'transfer'); await unlock_family_no_pin(a); await a.wait_for_selector('summary')
            await a.locator('summary', has_text='Rutinas').click(); await a.locator('label.switch', has_text='Lavarme las manos (cole)').click()
            await a.locator('summary', has_text='Historias').click(); await a.locator('details', has_text='Historias').locator('label.switch').first.click()
            async with a.expect_download() as dl:
                await a.get_by_role('button', name='📦 Crear archivo de materiales').click()
            mat = os.path.join(args.out, 'materiales.json'); await (await dl.value).save_as(mat); mat_json = json.load(open(mat))
            await a.locator('label.switch', has_text='Lucía').click()
            await a.get_by_role('button', name='🔐 Crear archivo de alumnos').click()
            pw = a.locator('dialog input[type=password]'); await pw.nth(0).fill('Clave-Segura-2026'); await pw.nth(1).fill('Clave-Segura-2026')
            async with a.expect_download() as dl2:
                await a.locator('dialog button[type=submit]').click()
            stu = os.path.join(args.out, 'alumnos.cifrada.json'); await (await dl2.value).save_as(stu); stu_txt = open(stu).read()
            await ca.close()
            cb, b = await new_page(browser)
            CURRENT['page'] = b
            await go(b, 'transfer'); await unlock_family_no_pin(b); await b.wait_for_selector('#tr-file', state='attached')
            async def recv(path, pwd=None):
                await b.locator('#tr-file').set_input_files(path)
                if pwd:
                    await b.locator('dialog input[name=pw]').fill(pwd); await b.locator('dialog button[type=submit]').click()
                await b.wait_for_selector('dialog button[type=submit]'); await b.locator('dialog button[type=submit]').click(); await b.wait_for_timeout(900)
                return await b.locator('.toast').last.inner_text()
            r1 = await recv(mat); r2 = await recv(mat)
            got2 = await b.evaluate("""import('./js/core/store.js').then(async ({store})=>{const r=store.data.routines.filter(x=>x.name==='Lavarme las manos (cole)');const img=await store.getMedia(r[0].steps[0].img);return r.length+'|'+img.slice(0,22)+'|'+r[0].steps[0].img.startsWith('img:'+store.meta.active+'.')})""")
            r3 = await recv(stu, 'Clave-Segura-2026')
            names = await b.evaluate("import('./js/core/store.js').then(({store})=>store.meta.profiles.map(p=>p.name).join(','))")
            errsb = [e for e in b.errors if 'ServiceWorker' not in e]
            await cb.close(); CURRENT['page'] = page
            ok = len(mat_json['items']) == 2 and len(mat_json['media']) == 1 and '2 nuevos' in r1 and '0 nuevos, 2 actualizados' in r2 and got2 == '1|data:image/png;base64,|true' and '1 alumno' in r3 and names == 'Principal,Lucía' and 'Lucía' not in stu_txt and not errsb
            return ok, f'archivo materiales: {len(mat_json["items"])} elementos y {len(mat_json["media"])} foto; alumnos cifrado={"Lucía" not in stu_txt}; recibir="{r1}" / otra vez="{r2}"; rutina en B={got2}; alumnos="{r3}" → {names}; errores={errsb[:2]}'
        await step('Pasar a otra tablet: materiales con foto (sin duplicar al repetir) y alumnos cifrados', t_transfer())

        def pdf_jpegs(data):
            import re
            out = []
            for m in re.finditer(rb'/Filter /DCTDecode /Length (\d+) >>\nstream\n', data):
                st = m.end(); out.append(data[st:st + int(m.group(1))])
            return out

        async def t_print():
            await go(page, 'print'); await unlock_family_no_pin(page); await page.wait_for_selector('select[aria-label="Qué imprimir"]')
            await page.locator('select[aria-label="Tamaño"]').select_option('2')
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='🖨️ Crear PDF').click()
            d = await dl.value; data = open(await d.path(), 'rb').read()
            pages = data.count(b'/Type /Page ')
            jp = pdf_jpegs(data); status = await page.locator('[role=status]').first.inner_text()
            await shot(page, '60-imprimir')
            ok = data.startswith(b'%PDF-') and pages >= 2 and len(jp) == pages and all(j[:2] == b'\xff\xd8' and j[-2:] == b'\xff\xd9' for j in jp) and str(pages) in status and d.suggested_filename.endswith('.pdf')
            return ok, f'{d.suggested_filename}: {pages} páginas A4, {len(jp)} imágenes JPEG, estado="{status}"'
        await step('Imprimir tableros: PDF A4 con varias páginas de pictogramas', t_print())

        async def t_qr_poster():
            await go(page, 'print'); await unlock_family_no_pin(page)
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='📱 Crear cartel QR').click()
            data = open(await (await dl.value).path(), 'rb').read(); jp = pdf_jpegs(data)
            open(os.path.join(args.out, '63-cartel-qr.jpg'), 'wb').write(jp[0])
            decoded = 'sin OpenCV'
            try:
                import numpy as np, cv2
                img = cv2.imdecode(np.frombuffer(jp[0], np.uint8), cv2.IMREAD_GRAYSCALE)
                decoded = cv2.QRCodeDetector().detectAndDecode(img)[0]
            except ImportError: pass
            url = 'https://github.com/blazcamruben/pictomaru/releases/latest/download/PICTOMARU.apk'
            return data.startswith(b'%PDF-') and len(jp) == 1 and decoded == url, f'1 página, QR leído="{decoded}"'
        await step('Cartel QR: el código del PDF se lee y lleva a la última versión', t_qr_poster())

        async def t_stats():
            await go(page, 'stats/todos'); await unlock_family_no_pin(page)
            await page.wait_for_selector('section[aria-label="Frases con pictogramas por día"] svg')
            n = await page.locator('main section.card svg').count()
            lbl = await page.locator('section[aria-label="Frases con pictogramas por día"] svg').get_attribute('aria-label')
            await page.locator('section[aria-label="Frases con pictogramas por día"] summary').click()
            rows = await page.locator('section[aria-label="Frases con pictogramas por día"] table tbody tr').count()
            await shot(page, '61-graficas')
            today_total = await page.locator('section[aria-label="Frases con pictogramas por día"] table tbody tr').last.locator('td').last.inner_text()
            return n >= 2 and rows == 14 and int(today_total) >= 1, f'{n} gráficas, tabla de {rows} días, frases de hoy={today_total}, etiqueta="{lbl[:60]}…"'
        await step('Gráficas del aula: gráficas SVG con tabla de datos accesible', t_stats())

        async def t_projector():
            cid = await page.evaluate("import('./js/core/store.js').then(async ({store})=>{const c={id:'aula-proy',name:'Proyector',emoji:'🏫',students:store.meta.profiles.map(p=>p.id),rules:[],days:{}}; store.meta.classes.push(c); await store.saveMeta(); return c.id})")
            await go(page, 'assembly/' + cid); await unlock_family_no_pin(page)
            await page.get_by_role('button', name='📽️ Modo proyector').click(); await page.wait_for_timeout(300)
            on = await page.evaluate("document.documentElement.classList.contains('projector')")
            hidden = await page.evaluate("getComputedStyle(document.querySelector('header.topbar')).display")
            await shot(page, '62-proyector')
            await go(page, 'home')
            off = await page.evaluate("!document.documentElement.classList.contains('projector')")
            return on and hidden == 'none' and off, f'activado={on}, barra superior={hidden}, se quita al salir={off}'
        await step('Asamblea: modo proyector a pantalla completa y se quita al salir', t_projector())

        async def t_i18n():
            await page.evaluate("import('./js/core/store.js').then(({store})=>{store.settings.lang='en'; store.save();})")
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())")   # espacio del alumno
            await go(page, 'agenda'); await go(page, 'home'); await page.wait_for_timeout(200)
            tile = await page.locator('.tiles a.tile').first.inner_text()
            await go(page, 'panel'); await page.wait_for_selector('dialog'); await page.wait_for_timeout(200)   # espacio de adulto
            if await page.locator('dialog input.pin-input').count(): await page.locator('dialog input.pin-input').fill('2468'); await page.locator('dialog button[type=submit]').click()
            else: await unlock_family_no_pin(page)
            await page.wait_for_timeout(500); await go(page, 'home'); await page.wait_for_timeout(200)
            adult = await page.locator('.tiles a[href="#/settings"]').inner_text()
            await go(page, 'communicate'); title = await page.locator('#screen-title').inner_text()
            speak = await page.get_by_role('button', name='Say the sentence').inner_text()
            await page.evaluate("import('./js/core/store.js').then(({store})=>{store.settings.lang='es'; store.save();})")
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())")
            await go(page, 'agenda'); await go(page, 'home'); back = await page.locator('.tiles a.tile').first.inner_text()
            return 'Talk' in tile and title == 'Talk' and 'Speak' in speak and 'Ajustes' in adult and 'Comunicar' in back, f'inglés: {tile!r}, título={title!r}, botón={speak!r}, adultos={adult!r}; vuelta al castellano={back!r}'
        await step('Idioma: la parte del niño cambia de idioma y la de adultos sigue en castellano', t_i18n())

        async def t_spaces():
            cs, P = await new_page(browser); CURRENT['page'] = P
            await P.reload(); await P.wait_for_selector('#main[data-screen]'); await P.wait_for_timeout(500)
            first = await P.evaluate("document.querySelector('main').dataset.screen")
            # Alumno: sin PIN y solo lo suyo
            await P.locator('.space-card.space-alumno').click(); await P.wait_for_timeout(400)
            kid_adult_tiles = await P.locator('a.tile[href="#/settings"], a.tile[href="#/panel"], a.tile[href="#/class"]').count()
            kid_tiles = await P.locator('a.tile').count()
            await go(P, 'settings'); await P.wait_for_timeout(400)
            kid_blocked = await P.locator('dialog').count() == 1
            await P.locator('dialog').get_by_role('button', name='Cancelar').click(); await P.wait_for_timeout(300)
            # Familia: crea su PIN al entrar
            await P.locator('#role-btn').click(); await P.wait_for_selector('.spaces')
            await P.locator('.space-card.space-familia').click(); await P.wait_for_selector('dialog input[name=p1]')
            await P.locator('dialog input[name=p1]').fill('1111'); await P.locator('dialog input[name=p2]').fill('1111')
            await P.locator('dialog').get_by_role('button', name='Crear PIN y entrar').click(); await P.wait_for_timeout(600)
            fam_title = await P.locator('main h1').inner_text(); fam_hero = await P.locator('a.tile.hero').inner_text()
            await P.evaluate("import('./js/core/sync.js').then(m=>m.setDeviceName('Mamá'))")
            # Profesorado: su propio PIN; el de la familia no sirve
            await P.locator('#role-btn').click(); await P.wait_for_selector('.spaces')
            await P.locator('.space-card.space-profesor').click(); await P.wait_for_selector('dialog input[name=p1]')
            await P.locator('dialog input[name=p1]').fill('2222'); await P.locator('dialog input[name=p2]').fill('2222')
            await P.locator('dialog').get_by_role('button', name='Crear PIN y entrar').click(); await P.wait_for_timeout(600)
            prof_title = await P.locator('main h1').inner_text(); prof_hero = await P.locator('a.tile.hero').inner_text()
            await P.evaluate("import('./js/core/sync.js').then(m=>m.setDeviceName('Tutora'))")
            prof_name = await P.evaluate("import('./js/core/sync.js').then(m=>m.deviceName())")
            await shot(P, '92-espacio-profesorado')
            await P.locator('#role-btn').click(); await P.wait_for_selector('.spaces')
            await shot(P, '93-quien-usa')
            await P.locator('.space-card.space-familia').click(); await P.wait_for_selector('dialog input.pin-input')
            await P.locator('dialog input.pin-input').fill('2222'); await P.locator('dialog button[type=submit]').click(); await P.wait_for_timeout(500)
            wrong = await P.locator('dialog .error').inner_text()
            await P.locator('dialog input.pin-input').fill('1111'); await P.locator('dialog button[type=submit]').click(); await P.wait_for_timeout(600)
            fam_name = await P.evaluate("import('./js/core/sync.js').then(m=>m.deviceName())")
            # Pasar la tablet al alumno
            await P.get_by_role('button', name='🧒 Pasar al espacio', exact=False).click(); await P.wait_for_timeout(500)
            back_kid = await P.evaluate("[document.querySelector('main').dataset.screen, document.querySelector('#role-btn').textContent]")
            # Tablet solo del alumno: abre directamente su espacio
            await P.evaluate("import('./js/core/spaces.js').then(m=>m.setStartSpace('alumno'))")
            await P.evaluate("location.hash=''"); await P.reload(); await P.wait_for_selector('#main[data-screen]'); await P.wait_for_timeout(500)
            direct = await P.evaluate("document.querySelector('main').dataset.screen")
            await cs.close(); CURRENT['page'] = page
            ok = (first == 'spaces' and kid_adult_tiles == 0 and kid_tiles >= 10 and kid_blocked and 'familia' in fam_title and 'Casa y cole' in fam_hero and 'profesorado' in prof_title
                  and 'Panel de clase' in prof_hero and wrong == 'PIN incorrecto.' and prof_name == 'Tutora' and fam_name == 'Mamá' and back_kid[0] == 'home' and 'Alumno' in back_kid[1] and direct == 'home')
            return ok, f'al abrir={first}; alumno: accesos de adulto={kid_adult_tiles}, ajustes pide PIN={kid_blocked}; familia="{fam_title}" ({fam_hero.splitlines()[1] if fam_hero else ""}); profesorado="{prof_title}" ({prof_hero.splitlines()[1] if prof_hero else ""}); PIN del profe en familia="{wrong}"; nombre en el vínculo familia/profe={fam_name}/{prof_name}; pasar al alumno={back_kid}; tablet solo del alumno abre={direct}'
        await step('Espacios: alumno sin PIN, familia y profesorado cada uno con su PIN y su inicio', t_spaces())

        async def t_ai_mock():
            mock = """window.__pictomaruAIMock={calls:[],chat:async(m)=>{const u=m[m.length-1].content;window.__pictomaruAIMock.calls.push(u);
              if(/Ayudas a buscar pictogramas/.test(m[0].content))return u.split('\\n').map(w=>w+' = agua').join('\\n');
              if(/^Vocabulario para/.test(u))return 'agua\\ncomer\\nquiero\\npalabrainventadaxyz';
              if(/Historia social para/.test(u))return '1. Hoy voy al dentista.\\n2. Me siento en una silla grande.\\n- Abro la boca.\\nEl dentista mira mis dientes.\\nDespués me voy a casa contento.';
              if(/^Pasos para/.test(u))return 'Coger el cepillo\\nPoner pasta\\nCepillar los dientes\\nEnjuagar la boca';
              if(/lectura fácil/.test(u))return 'Mañana vamos al museo.\\nTraed el almuerzo.';
              if(/objetivo de aprendizaje/.test(u))return 'Objetivo: Pide ayuda con el pictograma «ayuda» cuando no puede abrir un envase.\\nCriterio: 4 de 5 ocasiones durante dos semanas.';
              return '<think>pensando</think>Texto de prueba.';}};"""
            cm, P = await new_page(browser, init_script=mock); CURRENT['page'] = P
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))"); await P.wait_for_timeout(300)
            await go(P, 'home'); tile = await P.locator('a.tile[href="#/assistant"]').count()
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Historia social"]')
            status = await P.locator('section[aria-label="Estado de la IA"]').inner_text()
            S = P.locator('section[aria-label="Historia social"]')
            await S.locator('textarea').first.fill('mudanza'); none = await S.locator('.ready').is_visible()
            await S.locator('textarea').first.fill('ir al dentista'); offer = await S.locator('.ready').inner_text()
            await S.get_by_role('button', name='📚 Usar la que ya está escrita').click(); await P.wait_for_timeout(500)
            used = await P.evaluate("import('./js/core/store.js').then(({store})=>store.data.stories.at(-1).id)")
            ready_ok = not none and 'Voy al dentista' in offer and used == 'sl-dentista'
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Historia social"]')
            await S.locator('textarea').first.fill('ir al dentista'); await S.get_by_role('button', name='✨ Generar').click()
            await S.get_by_role('button', name='💾 Guardar como historia social').click(); await P.wait_for_timeout(600)
            story = await P.evaluate("import('./js/core/store.js').then(({store})=>{const s=store.data.stories[store.data.stories.length-1];return {t:s.title,n:s.steps.length,first:s.steps[0].text,pic:s.steps.filter(x=>x.kw||x.emoji||x.img).length}})")
            screen1 = await P.evaluate("document.querySelector('main').dataset.screen")
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Rutina paso a paso"]')
            R = P.locator('section[aria-label="Rutina paso a paso"]')
            await R.locator('textarea').first.fill('lavarse los dientes'); await R.get_by_role('button', name='✨ Generar').click()
            await R.get_by_role('button', name='💾 Guardar como rutina').click(); await P.wait_for_timeout(600)
            rout = await P.evaluate("import('./js/core/store.js').then(({store})=>{const r=store.data.routines[store.data.routines.length-1];return {n:r.name,steps:r.steps.map(s=>s.text)}})")
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Objetivo de aprendizaje"]')
            G = P.locator('section[aria-label="Objetivo de aprendizaje"]')
            await G.locator('textarea').first.fill('pedir ayuda'); await G.get_by_role('button', name='✨ Generar').click()
            await G.get_by_role('button', name='💾 Crear el objetivo').click(); await P.wait_for_timeout(600)
            goal = await P.evaluate("import('./js/core/store.js').then(({store})=>{const g=store.data.goals[store.data.goals.length-1];return [g.title,g.criteria]})")
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Lectura fácil"]')
            L = P.locator('section[aria-label="Lectura fácil"]')
            await L.locator('textarea').first.fill('Estimadas familias: les comunicamos que mañana realizaremos una salida cultural al museo; rogamos que los alumnos traigan almuerzo.')
            await L.get_by_role('button', name='✨ Generar').click(); await L.get_by_role('button', name='🧩 Verlo con pictogramas').click(); await P.wait_for_timeout(600)
            t2p = await P.evaluate("[document.querySelector('main').dataset.screen, document.querySelector('main textarea').value]")
            await cm.route('https://api.arasaac.org/**', lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='[]'))
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Tablero nuevo"]')
            B = P.locator('section[aria-label="Tablero nuevo"]')
            await B.locator('textarea').first.fill('excursión al zoo'); await B.get_by_role('button', name='✨ Generar').click()
            await B.get_by_role('button', name='💾 Crear el tablero').click(); await P.wait_for_timeout(1500)
            board = await P.evaluate("import('./js/core/store.js').then(({store})=>{const c=store.data.board.at(-1);return {n:c.name,items:c.items.map(i=>i.label),pics:c.items.filter(i=>i.emoji||i.kw||i.img).length}})")
            screen_b = await P.evaluate("document.querySelector('main').dataset.screen")
            # Búsqueda por significado en Texto a pictogramas
            await go(P, 'textpicto'); await P.locator('main textarea').fill('Quiero bebercio'); await P.get_by_role('button', name='🧩 Convertir').click(); await P.wait_for_timeout(300)
            before = await P.locator('.t2p-cell.none').count()
            await P.get_by_role('button', name='🤖 Buscar por significado (IA)').click(); await P.wait_for_timeout(800)
            after = await P.locator('.t2p-cell.none').count()
            await go(P, 'assistant'); await P.wait_for_selector('section[aria-label="Mensaje para la familia"]')
            M = P.locator('section[aria-label="Mensaje para la familia"]')
            await M.locator('textarea').first.fill('hoy bien'); await M.get_by_role('button', name='✨ Generar').click(); await P.wait_for_timeout(300)
            msg = await M.locator('textarea.ai-out').input_value()
            await shot(P, '94-asistente-ia')
            # El alumno no puede entrar
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())"); await go(P, 'assistant'); await P.wait_for_timeout(400)
            kid = await P.locator('dialog').count()
            await cm.close(); CURRENT['page'] = page
            ok = (tile == 1 and 'nada sale de la tablet' in status and story['n'] == 5 and story['first'] == 'Hoy voy al dentista.' and story['pic'] >= 2 and screen1 == 'stories'
                  and rout['steps'] == ['Coger el cepillo', 'Poner pasta', 'Cepillar los dientes', 'Enjuagar la boca'] and goal[1].startswith('4 de 5') and 'Pide ayuda' in goal[0]
                  and t2p == ['textpicto', 'Mañana vamos al museo. Traed el almuerzo.'] and msg == 'Texto de prueba.' and kid == 1
                  and board['n'] == 'Excursión al zoo' and len(board['items']) == 4 and board['pics'] >= 2 and screen_b == 'communicate' and before >= 1 and after < before)
            return ready_ok and ok, f'acceso en el inicio del profesorado={tile}; historia={story}; rutina={rout}; objetivo={goal}; lectura fácil→pictogramas={t2p}; razonamiento oculto={msg!r}; el alumno no entra={kid == 1}; tablero={board}; búsqueda por significado: sin pictograma {before}→{after}'
        await step('Asistente IA del profesorado (IA simulada): historia social, rutina, objetivo, lectura fácil y mensaje', t_ai_mock())

        async def t_dictation():
            cd, P = await new_page(browser, init_script="window.__pictomaruDictationMock={calls:0,transcribe:async(s)=>{window.__pictomaruDictationMock.calls++;window.__pictomaruDictationMock.n=s.length;return 'hoy ha comido muy bien';}};")
            CURRENT['page'] = P
            await P.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))"); await P.wait_for_timeout(300)
            await go(P, 'panel'); await P.get_by_role('tab', name='📝 Observaciones').click(); await P.wait_for_timeout(300)
            ta = P.get_by_label('Nueva observación'); await ta.fill('Nota:')
            mic = P.get_by_role('button', name='Dictar por voz').first
            await mic.click(); await P.wait_for_timeout(1500)
            pressed = await mic.get_attribute('aria-pressed')
            await mic.click(); await P.wait_for_timeout(800)
            val = await ta.input_value()
            n = await P.evaluate("window.__pictomaruDictationMock.n || 0")
            # también en el cuaderno y en los mensajes del parte
            await go(P, 'link'); await P.get_by_role('tab', name='📋 Parte del día').click(); await P.wait_for_timeout(300)
            mics = await P.get_by_role('button', name='Dictar por voz').count()
            await shot(P, '95-dictado')
            await cd.close(); CURRENT['page'] = page
            ok = pressed == 'true' and val == 'Nota: hoy ha comido muy bien' and n >= 16000 and mics >= 2
            return ok, f'grabando={pressed}; texto="{val}"; muestras a 16 kHz={n}; botones de dictado en el parte={mics}'
        await step('Dictado por voz (reconocimiento simulado, micrófono de prueba): observación, parte del día', t_dictation())

        async def t_qr_link():
            import base64, io, tempfile
            ST = "import('./js/core/store.js').then(({store})=>{%s})"
            from PIL import Image
            async def ntfy(route):
                await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, body='' if '/json' in route.request.url else '{}')
            # Tablet de casa: crea el vínculo y enseña un QR para cada uno
            ca, A = await new_page(browser); await ca.route('https://ntfy.sh/**', ntfy)
            await A.evaluate(ST % "return store.updateProfileMeta(store.meta.active,{name:'Lucas',avatar:'🦁'})"); await A.wait_for_timeout(300)
            await go(A, 'link'); await unlock_family_no_pin(A); await A.wait_for_timeout(300)
            await A.get_by_label('Nombre de esta tablet').fill('Mamá'); await A.get_by_role('button', name='➕ Crear un vínculo nuevo').click()
            await A.wait_for_selector('canvas.qr-big', timeout=8000)
            qrs = {}
            for r in ('profesor', 'alumno'):
                await A.locator(f'dialog [role=tab][data-role={r}]').click(); await A.wait_for_timeout(200)
                qrs[r] = (await A.evaluate("document.querySelector('canvas.qr-big').toDataURL('image/png')"), await A.locator('dialog p[aria-live]').inner_text())
                if r == 'profesor': await shot(A, '96-qr-vinculo')
            code = await A.evaluate(ST % "return store.data.link.code")
            await A.locator('dialog').get_by_role('button', name='Cerrar').click(); await ca.close()
            def cam(png):   # vídeo de «cámara» con el QR (formato y4m que Chrome usa como cámara falsa)
                img = Image.open(io.BytesIO(base64.b64decode(png.split(',')[1]))).convert('RGB')
                frame = Image.new('RGB', (640, 480), (200, 200, 200)); frame.paste(img.resize((400, 400)), (120, 40))
                y, u, v = frame.convert('YCbCr').split(); u = u.resize((320, 240)); v = v.resize((320, 240))
                f = tempfile.NamedTemporaryFile(suffix='.y4m', delete=False)
                f.write(b'YUV4MPEG2 W640 H480 F10:1 Ip A1:1 C420jpeg\n')
                for _ in range(20): f.write(b'FRAME\n' + y.tobytes() + u.tobytes() + v.tobytes())
                f.close(); return f.name
            STATE = ST % "return import('./js/core/auth.js').then(({auth})=>({role:auth.role, n:store.meta.profiles.length, name:store.profile.name, avatar:store.profile.avatar, code:store.data.link&&store.data.link.code, names:(store.meta.sync&&store.meta.sync.names)||{}, start:store.meta.startSpace||'', screen:document.querySelector('main').dataset.screen}))"
            async def scanner(role):
                y4m = cam(qrs[role][0])
                b2 = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', f'--use-file-for-fake-video-capture={y4m}'])
                cb, B = await new_page(b2); await cb.route('https://ntfy.sh/**', ntfy)
                await B.reload(); await B.wait_for_selector('.spaces', timeout=8000)
                before = await B.evaluate(ST % "return store.meta.profiles.length")
                await B.locator('[data-qr-join]').click()   # desde «¿Quién va a usar PICTOMARU?»
                await B.wait_for_selector('dialog h2:has-text("Unirse a")', timeout=20000)
                title = await B.locator('dialog h2').inner_text(); note = await B.locator('dialog .space-as').inner_text()
                if role == 'profesor': await B.get_by_label('Nombre de esta tablet').fill('Tutora')
                await B.locator('dialog').get_by_role('button', name='🔗 Unirme').click()
                if role == 'profesor':   # entra en Profesorado: crea su PIN
                    await B.wait_for_selector('dialog input[name=p1]', timeout=8000)
                    await B.locator('dialog input[name=p1]').fill('3333'); await B.locator('dialog input[name=p2]').fill('3333')
                    await B.locator('dialog').get_by_role('button', name='Crear PIN y entrar').click()
                await B.wait_for_timeout(1500)
                res = await B.evaluate(STATE); res['before'] = before; res['title'] = title; res['note'] = note
                if role == 'alumno':   # al volver a abrir la app, arranca en el espacio del alumno
                    await B.goto(B.url.split('#')[0]); await B.wait_for_selector('#main[data-screen]'); await B.wait_for_timeout(600)
                    res['reopen'] = await B.evaluate("document.querySelector('main').dataset.screen")
                    await shot(B, '97-qr-tablet-alumno')
                await cb.close(); await b2.close(); os.unlink(y4m)
                return res
            T = await scanner('profesor'); K = await scanner('alumno')
            common = lambda r: r['title'] == 'Unirse a 🦁 Lucas' and r['n'] == r['before'] + 1 and r['name'] == 'Lucas' and r['avatar'] == '🦁' and r['code'] == code
            ok = (common(T) and T['role'] in ('profesor', 'profesional') and T['names'].get('profesor') == 'Tutora' and T['screen'] == 'home' and 'Profesorado' in qrs['profesor'][1]
                  and common(K) and K['role'] == 'usuario' and K['start'] == 'alumno' and K['names'].get('alumno') == 'Tablet de Lucas' and K['reopen'] == 'home' and 'sin PIN' in qrs['alumno'][1])
            return ok, (f'QR profesorado → «{T["title"]}», rol={T["role"]}, nombre={T["names"]}, pantalla={T["screen"]}, ficha {T["name"]} {T["avatar"]} ({T["before"]}→{T["n"]}), mismo código={T["code"] == code}; '
                        f'QR alumno → rol={K["role"]}, arranque={K["start"]}, nombre={K["names"]}, al reabrir={K["reopen"]}, mismo código={K["code"] == code}')
        await step('QR por rol: un QR para la tablet del alumno, otro para la familia y otro para el profesorado; se escanea desde «¿Quién va a usar PICTOMARU?» y cada tablet entra en su espacio de la misma ficha', t_qr_link())

        STORE = "import('./js/core/store.js').then(({store})=>{%s})"
        async def t_countdown():
            await page.evaluate(STORE % """const k=n=>{const d=new Date(Date.now()+n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
              store.data.events=[{id:'ev-cumple',title:'Cumpleaños',emoji:'🎂',kw:'cumpleaños',img:'',date:k(3),createdAt:k(-2)}]; store.save();""")
            await go(page, 'agenda'); await go(page, 'home')
            home = await page.locator('a.next-up[href="#/countdown"]').inner_text()
            await go(page, 'countdown')
            num = await page.locator('.countdown-num').first.inner_text()
            beads = await page.locator('.bead').count(); crossed = await page.locator('.bead.done').count()
            await page.locator('.countdown-picto').first.click(); await page.wait_for_timeout(200)
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '64-cuenta-atras')
            return 'Faltan 3 días para Cumpleaños' in home and num == '3' and beads == 5 and crossed == 2 and spoken == 'Faltan 3 días para Cumpleaños', f'inicio="{home.strip()}", número={num}, bolitas={beads} (tachadas {crossed}), voz="{spoken}"'
        await step('Cuenta atrás: días que faltan, bolitas tachadas, voz y aviso en el inicio', t_countdown())

        async def t_time_board():
            cat = await page.evaluate(STORE % """const c=store.data.board.filter(c=>!c.hidden&&!c.core)[2]; store.data.timeBoards=[{from:'00:00',to:'23:59',cat:c.id}]; store.save(); return c.name;""")
            await go(page, 'home'); await go(page, 'communicate')
            sel = await page.locator('[role=tab][aria-selected=true]').first.inner_text()
            await page.get_by_role('tab', name='Básico').click()
            await go(page, 'home'); await go(page, 'communicate')
            kept = await page.locator('[role=tab][aria-selected=true]').first.inner_text()
            await page.evaluate(STORE % "store.data.timeBoards=[]; store.save();")
            return cat in sel and 'Básico' in kept, f'franja → "{sel.strip()}" (esperada {cat}); tras elegir otra categoría se respeta: "{kept.strip()}"'
        await step('Tablero según la hora: abre la categoría de la franja y respeta la elección', t_time_board())

        async def t_sort():
            await go(page, 'games/sort'); await set_level(page, 1); await page.wait_for_timeout(300)
            total = await page.locator('.sort-tray .picto').count()
            bins = page.locator('.sort-bin')
            # Primera pieza arrastrando con el ratón (eventos de puntero), el resto tocando pieza y caja.
            dragged = False
            p0 = page.locator('.sort-tray .picto').first; b0 = await p0.bounding_box()
            for k in range(await bins.count()):
                bb = await bins.nth(k).bounding_box()
                await page.mouse.move(b0['x'] + b0['width'] / 2, b0['y'] + b0['height'] / 2); await page.mouse.down()
                await page.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2, steps=6); await page.mouse.up(); await page.wait_for_timeout(150)
                if await page.locator('.sort-tray .picto').count() < total: dragged = True; break
                p0 = page.locator('.sort-tray .picto').first; b0 = await p0.bounding_box()
            for _ in range(40):
                left = await page.locator('.sort-tray .picto').count()
                if not left: break
                await page.locator('.sort-tray .picto').first.click()
                for k in range(await bins.count()):
                    await bins.nth(k).click(); await page.wait_for_timeout(120)
                    if await page.locator('.sort-tray .picto').count() < left: break
            placed = await page.locator('.sort-done').count(); fb = await page.locator('.feedback').last.inner_text()
            await shot(page, '65-clasificar')
            return total >= 4 and placed == total and dragged and ('clasificado' in fb or 'Terminado' in fb), f'{placed}/{total} colocados, arrastre={dragged}, "{fb}"'
        await step('Juego Clasificar: arrastrar o tocar pieza y caja hasta colocarlo todo', t_sort())

        async def t_missing():
            await go(page, 'games/missing'); await set_level(page, 1); await page.wait_for_timeout(300)
            shown = await page.locator('.missing-row .picto').evaluate_all('els => els.map(e => e.getAttribute("aria-label"))')
            await page.get_by_role('button', name='✓ Ya me acuerdo').click(); await page.wait_for_timeout(200)
            visible = await page.locator('.missing-row .picto[role=img]').evaluate_all('els => els.map(e => e.getAttribute("aria-label"))')
            gone = [x for x in shown if x not in visible]
            gap = await page.locator('.missing-gap').count()
            await page.locator('.choice-grid:not(.missing-row) button.picto', has=page.locator(f'xpath=self::*[@aria-label="{gone[0]}"]')).first.click() if gone else None
            fb = await page.locator('.feedback').last.inner_text()
            return len(shown) == 3 and len(gone) == 1 and gap == 1 and fb.startswith('¡Sí! Faltaba ' + gone[0]), f'vistos={shown}, faltaba={gone}, "{fb}"'
        await step('Juego ¿Qué falta?: se tapan, falta uno y se encuentra', t_missing())

        async def t_abc():
            await go(page, 'panel'); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='🧭 Registro ABC').click()
            await page.get_by_role('button', name='Cambio de actividad').click()
            await page.get_by_role('button', name='Ruido o mucha gente').click()
            await page.locator('fieldset.abc-step textarea').fill('Tira el material al suelo y grita')
            await page.get_by_role('radio', name='4').click()
            await page.get_by_role('button', name='Se le ayuda con pictogramas').click()
            await page.get_by_role('button', name='Guardar registro').click(); await page.wait_for_timeout(300)
            summary = await page.locator('.card', has_text='Últimos 30 días').first.inner_text()
            item = await page.locator('ul.list li').first.inner_text()
            charts = await page.locator('section.card svg').count()
            await shot(page, '66-registro-abc')
            await page.get_by_role('tab', name='🖨️ Informe').click(); await page.wait_for_timeout(200)
            rep = await page.locator('#report-preview').inner_text()
            return '1 registro' in summary and 'intensidad media 4.0' in summary and 'Cambio de actividad; Ruido o mucha gente' in item and 'Se le ayuda con pictogramas' in item and charts >= 3 and 'Registro ABC de conducta' in rep and 'Antecedentes más frecuentes: Cambio de actividad (1)' in rep, \
                f'resumen="{summary.splitlines()[1]}", gráficas={charts}, informe con ABC={"Registro ABC de conducta" in rep}'
        await step('Registro ABC: guardar, resumen con gráficas y apartado en el informe', t_abc())

        async def t_themed_share():
            await go(page, 'communicate'); await page.get_by_role('button', name='✏️ Editar tablero').click(); await unlock_family_no_pin(page)
            await page.get_by_role('button', name='📚 Tableros temáticos').click()
            n = await page.locator('dialog .list-item').count()
            await page.get_by_role('button', name='Añadir En el dentista').click()
            await page.locator('dialog').get_by_role('button', name='Cerrar').click(); await page.wait_for_timeout(300)
            tab = await page.locator('[role=tab][aria-selected=true]').first.inner_text()
            words = await page.locator('#board .picto').count()
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='📤 Compartir como imagen').click()
            d = await dl.value; data = open(await d.path(), 'rb').read()
            open(os.path.join(args.out, '67-tablero-compartido.jpg'), 'wb').write(data)
            import struct
            i = 2; w = h_ = 0
            while i < len(data):
                if data[i] != 0xFF: break
                mk = data[i + 1]; ln = struct.unpack('>H', data[i + 2:i + 4])[0]
                if mk in (0xC0, 0xC2): h_, w = struct.unpack('>HH', data[i + 5:i + 9]); break
                i += 2 + ln
            await page.get_by_role('button', name='✓ Terminar edición').click()
            return n == 7 and 'dentista' in tab and words >= 9 and data[:2] == b'\xff\xd8' and w == 1240 and 600 < h_ < 1754 and d.suggested_filename == 'pictomaru-en-el-dentista.jpg', \
                f'{n} temas; pestaña="{tab.strip()}", {words} pictogramas; imagen {d.suggested_filename} {w}x{h_}'
        await step('Tableros temáticos y compartir una categoría como imagen', t_themed_share())

        async def t_transition():
            await page.evaluate(STORE % """const t=new Date(Date.now()+5*60000), hm=String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0');
              store.data.agenda.push({id:'aviso-test',title:'Recreo',emoji:'🛝',kw:'recreo',img:'',time:hm,days:[0,1,2,3,4,5,6],date:'',reminder:false,warn:5,routine:''}); store.save();""")
            await go(page, 'home')
            try: await page.wait_for_selector('dialog.modal .transition-box', timeout=30000)
            except Exception: return False, 'no apareció el aviso en 30 s'
            title = await page.locator('dialog.modal h2').inner_text(); clock = await page.locator('.transition-clock').inner_text()
            await page.wait_for_timeout(1300); spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '68-aviso-transicion')
            await page.get_by_role('button', name='Entendido').click()
            await page.evaluate(STORE % "store.data.agenda=store.data.agenda.filter(a=>a.id!=='aviso-test'); store.save();")
            import re as _re
            m = _re.search(r'En ([45]) minutos: Recreo', title); mm = int(clock.split(':')[0])
            return bool(m) and spoken == m.group(0) and mm in (3, 4), f'título="{title}", reloj={clock}, voz="{spoken}"'
        await step('Aviso de transición: «En N minutos» con pictograma, cuenta atrás y voz', t_transition())

        async def t_video():
            rid = await page.evaluate(STORE % "return store.data.routines[0].id")
            await go(page, 'routines/edit/' + rid); await unlock_family_no_pin(page)
            await page.locator('summary[aria-label="Añadir vídeo al paso 1"]').click()
            async with page.expect_file_chooser() as fc:
                await page.get_by_role('button', name='🖼️ Elegir de la galería').first.click()
            await (await fc.value).set_files(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'paso.mp4'))
            await page.wait_for_selector('text=🎬 Con vídeo', timeout=10000)
            await go(page, 'routines/play/' + rid); await page.wait_for_timeout(800)
            ok_meta = await page.evaluate("new Promise(r=>{const v=document.querySelector('video.step-video'); if(!v) return r(null); const f=()=>r({d:v.duration,w:v.videoWidth,src:v.src.slice(0,5)}); v.readyState>=1?f():v.addEventListener('loadedmetadata',f,{once:true}); setTimeout(()=>r({d:v.duration,w:v.videoWidth,src:v.src.slice(0,5),err:v.error&&v.error.code}),5000)})")
            label = await page.locator('video.step-video').get_attribute('aria-label')
            await shot(page, '69-video-paso')
            await go(page, 'routines/edit/' + rid)
            await page.get_by_role('button', name='Quitar el vídeo del paso 1').click()
            return bool(ok_meta) and ok_meta.get('src') == 'blob:' and (ok_meta.get('w') == 160 or ok_meta.get('err') == 4), f'vídeo: {ok_meta}, etiqueta="{label}"'
        await step('Vídeo en un paso de rutina: elegirlo, guardarlo y verlo', t_video())

        async def t_textpicto():
            await go(page, 'textpicto'); await unlock_family_no_pin(page)
            await page.get_by_label('Texto para convertir').fill('Bebe agua y vamos jugando al parque')
            await page.get_by_role('button', name='🧩 Convertir').click(); await page.wait_for_timeout(300)
            cells = await page.locator('.t2p .t2p-cell').evaluate_all('els => els.map(e => [e.getAttribute("aria-label"), e.className.includes("glue") ? "unión" : e.className.includes("none") ? "texto" : "picto"])')
            info = await page.locator('main p.muted').last.inner_text()
            await page.get_by_role('button', name='🔊 Leer').click(); await page.wait_for_timeout(200)
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await page.locator('.t2p .t2p-cell', has_text='parque').click(); await page.wait_for_timeout(150)
            word = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '70-texto-pictogramas')
            d = dict(cells)
            return all(d.get(w) == 'picto' for w in ['Bebe agua', 'vamos', 'jugando', 'parque']) and d.get('al') == 'unión' and spoken == 'Bebe agua y vamos jugando al parque' and word == 'parque', f'{cells}; {info}; voz="{spoken}"'
        await step('Texto a pictogramas: verbos conjugados e imperativos con pictograma y lectura', t_textpicto())

        async def t_tales():
            await go(page, 'tales')
            n = await page.locator('.tiles').first.locator('a.tile').count()
            await page.locator('.tiles a.tile', has_text='Toby tiene sed').click(); await page.wait_for_timeout(400)
            words = await page.locator('.tale-text .t2p-cell').count(); pictos = await page.locator('.tale-text .t2p-cell:not(.none):not(.glue)').count()
            await page.get_by_role('button', name='🔊 Leer la página').click(); await page.wait_for_timeout(200)
            whole = await page.evaluate('__spoken.slice(-1)[0]')
            before = await page.evaluate('__spoken.length')
            await page.get_by_role('button', name='👆 Palabra a palabra').click()
            seen_reading = False
            for _ in range(30):
                if await page.locator('.tale-text .t2p-cell.reading').count(): seen_reading = True; break
                await page.wait_for_timeout(50)
            for _ in range(200):
                if not await page.locator('.tale-text .reading').count(): break
                await page.wait_for_timeout(100)
            said = await page.evaluate('__spoken.slice(%d)' % before)
            await page.get_by_role('button', name='Siguiente ▶').click(); await page.wait_for_timeout(200)
            counter = await page.locator('.tale p.muted').inner_text()
            await shot(page, '71-cuento')
            return n == 3 and words >= 7 and pictos >= 3 and whole == 'Este es Toby. Toby es un perro.' and seen_reading and said[:3] == ['Este', 'es', 'Toby'] and counter == 'Página 2 de 5', \
                f'{n} cuentos; página 1: {words} palabras ({pictos} con pictograma); palabra a palabra={said}; {counter}'
        await step('Cuentos: pictograma sobre cada palabra, lectura entera y palabra a palabra', t_tales())

        async def t_lists():
            await go(page, 'lists/')
            await page.locator('.tiles a.tile', has_text='La compra').click(); await page.wait_for_timeout(300)
            cards = page.locator('.list-card'); n = await cards.count()
            for i in range(n): await cards.nth(i).click(); await page.wait_for_timeout(80)
            status = await page.locator('main p.step-text').inner_text()
            done = await page.locator('.list-card.done').count()
            await shot(page, '72-lista')
            await page.get_by_role('button', name='↺ Empezar de nuevo').click()
            reset = await page.locator('.list-card.done').count()
            await go(page, 'passport'); await unlock_family_no_pin(page); await go(page, 'lists/lista-compra')
            await page.get_by_role('link', name='✏️ Editar').click(); await page.wait_for_timeout(300)
            await page.get_by_label('Añadir varias cosas').fill('Agua, zumo de naranja, galletas')
            await page.get_by_role('button', name='➕ Añadir', exact=True).click(); await page.wait_for_timeout(300)
            items = await page.locator('ul.list li').count()
            await page.get_by_role('link', name='✓ Hecho').click(); await page.wait_for_timeout(300)
            n2 = await page.locator('.list-card').count()
            return n == 5 and done == 5 and 'terminada' in status and reset == 0 and items == 8 and n2 == 8, f'{n} cosas, tachadas {done}, "{status}", tras reiniciar {reset}; añadidas desde texto → {n2}'
        await step('Listas con pictogramas: tachar, terminar, reiniciar y añadir desde texto', t_lists())

        async def t_passport():
            await go(page, 'passport'); await unlock_family_no_pin(page)
            boxes = page.locator('main textarea'); nb = await boxes.count()
            await boxes.nth(0).fill('Uso PICTOMARU en la tablet y señalo lo que quiero.')
            await boxes.nth(4).fill('Los ruidos fuertes y esperar mucho.')
            await boxes.nth(5).fill('Un sitio tranquilo y mis auriculares.')
            await boxes.nth(5).blur()
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='📄 Crear PDF').click()
            d = await dl.value; data = open(await d.path(), 'rb').read(); jp = pdf_jpegs(data)
            open(os.path.join(args.out, '73-pasaporte.jpg'), 'wb').write(jp[0])
            saved = await page.evaluate(STORE % "return store.data.passport.calma")
            return nb == 8 and data.startswith(b'%PDF-') and len(jp) == 1 and saved.startswith('Un sitio tranquilo') and d.suggested_filename == 'pasaporte-principal.pdf', f'{nb} apartados; {d.suggested_filename}, 1 página A4; guardado="{saved}"'
        await step('Pasaporte de comunicación: se guarda y crea un PDF de una página', t_passport())

        async def t_habits():
            await go(page, 'panel'); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='🌙 Hábitos').click(); await page.wait_for_timeout(200)
            await page.get_by_label('Se acostó').fill('21:30'); await page.get_by_label('Se levantó').fill('07:15'); await page.get_by_label('Despertares').fill('2')
            await page.get_by_role('button', name='Guardar noche').click(); await page.wait_for_timeout(300)
            await page.get_by_role('radio', name='Comida', exact=True).click(); await page.get_by_role('radio', name='La mitad').click()
            await page.get_by_role('button', name='Guardar comida').click(); await page.wait_for_timeout(300)
            await page.get_by_role('radio', name='Escape').click(); await page.get_by_role('button', name='Guardar', exact=True).click(); await page.wait_for_timeout(300)
            await page.get_by_role('radio', name='En el váter u orinal').click(); await page.get_by_role('button', name='Guardar', exact=True).click(); await page.wait_for_timeout(300)
            sleep_card = await page.locator('section.card', has_text='Horas de sueño').inner_text()
            toilet_card = await page.locator('section.card', has_text='Baño').first.inner_text()
            charts = await page.locator('section.card svg').count()
            await shot(page, '74-habitos')
            await page.get_by_role('tab', name='🖨️ Informe').click(); await page.wait_for_timeout(200)
            rep = await page.locator('#report-preview').inner_text()
            return '9.8 h' in sleep_card and '2 despertares' in sleep_card.replace('2.0', '2') and '50 % en el váter' in toilet_card and charts >= 3 and 'Hábitos' in rep and 'Sueño: 1 noches' in rep, \
                f'sueño: {sleep_card.splitlines()[1] if len(sleep_card.splitlines())>1 else sleep_card}; baño: {toilet_card.splitlines()[1] if len(toilet_card.splitlines())>1 else ""}; gráficas={charts}'
        await step('Registro de hábitos: sueño, comidas y baño con resumen e informe', t_habits())

        async def t_shortcuts_card():
            await go(page, 'settings/secciones'); await unlock_family_no_pin(page); await page.wait_for_timeout(200)
            card = await page.locator('.card', has_text='Accesos directos').inner_text()
            return 'Pedir ayuda' in card and 'solo funcionan en la app de Android' in card, card.replace('\n', ' ')[:160]
        await step('Ajustes: explicación de los accesos directos (fuera de Android, sin botones)', t_shortcuts_card())

        async def t_obf():
            await go(page, 'communicate'); await page.get_by_role('button', name='✏️ Editar tablero').click(); await unlock_family_no_pin(page)
            n_items = None
            async with page.expect_download() as dl:
                await page.get_by_role('button', name='📤 Exportar categoría (OBF)').click()
            d = await dl.value; path = await d.path(); obf = json.loads(open(path, encoding='utf-8').read())
            fixed = os.path.join(args.out, 'comida.obf'); open(fixed, 'w', encoding='utf-8').write(json.dumps(obf))
            async with page.expect_download() as dl2:
                await page.get_by_role('button', name='📦 Exportar todo (OBZ)').click()
            obz = open(await (await dl2.value).path(), 'rb').read()
            import zipfile, io
            zf = zipfile.ZipFile(io.BytesIO(obz)); names = zf.namelist(); bad = zf.testzip()
            cats_before = await page.locator('.cats[aria-label="Categorías"] [role=tab]').count()
            async with page.expect_file_chooser() as fc:
                await page.get_by_role('button', name='📥 Importar tablero (OBF/OBZ)').click()
            await (await fc.value).set_files(fixed); await page.wait_for_timeout(800)
            cats_after = await page.locator('.cats[aria-label="Categorías"] [role=tab]').count()
            sel = await page.locator('[role=tab][aria-selected=true]').first.inner_text()
            imported = await page.evaluate(STORE % "return store.data.board.at(-1).items.length")
            await page.get_by_role('button', name='✓ Terminar edición').click()
            return obf['format'] == 'open-board-0.1' and len(obf['buttons']) > 5 and 'manifest.json' in names and bad is None and cats_after == cats_before + 1 and obf['name'] in sel and imported == len(obf['buttons']), \
                f'{d.suggested_filename}: {len(obf["buttons"])} botones, {len(obf["images"])} imágenes; OBZ con {len(names)} archivos (ZIP válido: {bad is None}); importado → pestaña {sel!r} con {imported} pictogramas; antes {cats_before} categorías, después {cats_after}'
        await step('Formato OBF/OBZ: exportar categoría y tablero, e importar de nuevo', t_obf())

        async def t_vote():
            cid = await page.evaluate(STORE % "const c=store.meta.classes.find(c=>c.id==='aula-proy'); if(!c){store.meta.classes.push({id:'aula-voto',name:'Votos',emoji:'🏫',students:store.meta.profiles.map(p=>p.id),rules:[],days:{}}); return store.saveMeta().then(()=>'aula-voto')} return c.id")
            await go(page, 'home'); await go(page, 'assembly/' + cid); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='🗳️ Votar').click(); await page.wait_for_timeout(300)
            await page.get_by_label('Categoría de las opciones').select_option(index=1); await page.wait_for_timeout(150)
            pool = page.locator('.vote-pool .picto')
            await pool.nth(0).click(); await pool.nth(1).click(); await pool.nth(2).click()
            labels = await page.locator('.vote-pool .picto').evaluate_all('els => els.slice(0,3).map(e => e.getAttribute("aria-label"))')
            await page.locator('label.switch', has_text='Votar por turnos').click()
            await page.get_by_role('button', name='▶ Empezar votación').click(); await page.wait_for_timeout(300)
            opts = page.locator('.vote-options .picto')
            for k in [1, 1, 0, 1, 2]:
                await opts.nth(k).click(); await page.wait_for_timeout(800)
            await page.get_by_role('button', name='🏁 Ver resultado').click(); await page.wait_for_timeout(300)
            res = await page.locator('main p.step-text').inner_text()
            bars = await page.locator('.vote-bars').get_attribute('aria-label')
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '75-votacion')
            return res.startswith('Ha ganado: ' + labels[1]) and '(5 votos)' in res and bars.startswith(labels[1] + ' 3 votos') and spoken == 'Ha ganado: ' + labels[1], f'opciones={labels}; "{res}"; barras="{bars}"'
        await step('Votación del aula: opciones con pictograma, votos y resultado', t_vote())

        async def t_month():
            await page.evaluate(STORE % """const d=new Date(); d.setDate(15); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-15';
              store.data.agenda.push({id:'excursion-mes',title:'Excursión',emoji:'🚌',kw:'excursión',img:'',time:'09:00',days:[],date:k,reminder:false,warn:0,routine:''}); store.save();""")
            await go(page, 'home'); await go(page, 'agenda')
            await page.get_by_role('tab', name='📆 Mes').click(); await page.wait_for_timeout(200)
            title = await page.locator('.month-title').inner_text()
            cells = await page.locator('button.month-cell').count()
            day15 = page.locator('button.month-cell', has=page.locator('.month-num', has_text='15')).first
            lab = await day15.get_attribute('aria-label')
            await day15.click(); await page.wait_for_timeout(200)
            detail = await page.locator('section.card', has_text='Excursión').inner_text()
            await shot(page, '76-agenda-mes')
            await page.get_by_role('button', name='Mes siguiente').click(); title2 = await page.locator('.month-title').inner_text()
            await page.evaluate(STORE % "store.data.agenda=store.data.agenda.filter(a=>a.id!=='excursion-mes'); store.save();")
            import calendar, datetime
            t = datetime.date.today(); nd = calendar.monthrange(t.year, t.month)[1]
            return cells == nd and 'Excursión' in lab and 'solo este día' in detail and title != title2, f'"{title}" con {cells} días; día 15: "{lab}"; siguiente: "{title2}"'
        await step('Agenda: vista de mes con días especiales y detalle del día', t_month())

        async def t_calm():
            await go(page, 'calm'); await page.wait_for_timeout(200)
            await page.get_by_role('button', name='▶ Empezar').click(); await page.wait_for_timeout(300)
            l1 = await page.locator('.calm-text').inner_text(); s1 = await page.evaluate('__spoken.slice(-1)[0]')
            grow = await page.locator('.balloon.grow').count()
            await page.wait_for_timeout(4200)
            l2 = await page.locator('.calm-text').inner_text(); s2 = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '77-calma-respirar')
            await page.get_by_role('button', name='⏹ Parar').click()
            await page.get_by_role('tab', name='🔢 Contar').click(); await page.get_by_role('button', name='1 → 10').click(); await page.wait_for_timeout(1900)
            nums = await page.evaluate('__spoken.slice(-2)')
            await page.get_by_role('button', name='⏹ Parar').click()
            await page.get_by_role('tab', name='🌊 Sonidos').click(); await page.get_by_role('button', name='Mar').click(); await page.wait_for_timeout(600)
            pressed = await page.get_by_role('button', name='Mar').get_attribute('aria-pressed')
            state = await page.evaluate("import('./js/core/audio.js').then(m => m.audioState())")
            await page.get_by_role('button', name='Mar').click()
            await page.get_by_role('tab', name='🧸 Lo que me calma').click(); await page.wait_for_timeout(200)
            n = await page.locator('.calm-card .choice-grid .picto').count()
            await page.get_by_role('button', name='Auriculares').click(); await page.wait_for_timeout(150)
            s3 = await page.evaluate('__spoken.slice(-1)[0]')
            await go(page, 'home')
            return l1.startswith('Coge aire') and s1 == 'Coge aire' and grow == 1 and l2 == 'Suelta el aire… (1 de 5)' and l1 == 'Coge aire… (1 de 5)' and s2 == 'Suelta' and nums == ['1', '2'] and pressed == 'true' and state == 'running' and n == 6 and s3 == 'Quiero mis auriculares', \
                f'"{l1}" → "{l2}"; contar={nums}; sonido mar={pressed} (audio {state}); {n} estrategias, voz="{s3}"'
        await step('Rincón de calma: respirar, contar, sonidos y lo que me calma', t_calm())

        async def t_usage_map():
            await page.evaluate(STORE % "const b=store.data.board.find(c=>c.id==='basico').items; store.data.usage[b[0].text||b[0].label]=12; store.data.usage[b[1].text||b[1].label]=2; store.save();")
            await go(page, 'home'); await go(page, 'panel'); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='📊 Actividad').click(); await page.wait_for_timeout(300)
            sec = page.locator('section[aria-label="Mapa de uso del tablero"]')
            await sec.get_by_label('Categoría del mapa').select_option(label='⭐ Básico'); await page.wait_for_timeout(200)
            cells = await sec.locator('.usage-cell').count(); used = await sec.locator('.usage-cell:not(.u0)').count()
            q = await sec.locator('.usage-cell').evaluate_all('els => els.filter(e => !e.classList.contains("u0")).map(e => e.getAttribute("aria-label"))')
            summary = await sec.locator('p.muted').last.inner_text()
            await sec.locator('summary').click(); rows = await sec.locator('table tbody tr').count()
            await sec.scroll_into_view_if_needed(); await shot(page, '78-mapa-uso')
            c0 = await sec.locator('.usage-cell').nth(0).get_attribute('class'); c1 = await sec.locator('.usage-cell').nth(1).get_attribute('class')
            return cells > 5 and used >= 2 and 'u3' in c0 and 'u1' in c1 and rows == cells and f'{used} de {cells}' in summary, f'{cells} pictogramas, usados {used}: {q[:3]}; "{summary}"'
        await step('Mapa de uso: el tablero coloreado por uso, con tabla de datos', t_usage_map())

        async def t_grades():
            await go(page, 'communicate'); await page.get_by_role('button', name='✏️ Editar tablero').click(); await unlock_family_no_pin(page)
            before = await page.evaluate(STORE % "return store.data.board.length")
            if before > 33: await page.evaluate(STORE % "store.data.board=store.data.board.filter(c=>!String(c.id).startsWith('tema-')&&!String(c.id).startsWith('x')&&!c.name.startsWith('📥')); store.save();")
            before = await page.evaluate(STORE % "return store.data.board.length")
            await page.get_by_role('button', name='🎓 Por cursos y niveles').click(); await page.wait_for_timeout(200)
            stages = await page.locator('dialog [role=tablist][aria-label="Etapa"] [role=tab]').all_inner_texts()
            await page.locator('dialog').get_by_role('button', name='➕ Añadir todo el curso').click(); await page.wait_for_timeout(200)
            await page.locator('dialog').get_by_role('tab', name='3.er ciclo (5.º y 6.º)').click(); await page.wait_for_timeout(150)
            p3 = await page.locator('dialog .list-item strong').all_inner_texts()
            await page.locator('dialog').get_by_role('button', name='Añadir 5.º-6.º · Matemáticas').click()
            await page.locator('dialog').get_by_role('button', name='Añadir Núcleo universal (36)').click()
            await shot(page, '79-cursos')
            await page.locator('dialog').get_by_role('button', name='Cerrar').click(); await page.wait_for_timeout(300)
            after = await page.evaluate(STORE % "return store.data.board.map(c=>c.id)")
            uc = await page.evaluate(STORE % "return store.data.board.find(c=>c.id==='nucleo-universal').items.length")
            await page.get_by_role('button', name='✓ Terminar edición').click()
            inf = [x for x in after if x.startswith('curso-inf-')]
            return len(stages) == 4 and len(inf) == 5 and 'curso-p3-mates' in after and uc == 36 and len(after) == before + 7 and '5.º-6.º · Valores Cívicos y Éticos' in p3, \
                f'etapas={stages}; añadidas: {inf} + curso-p3-mates + núcleo universal ({uc} palabras); categorías {before} → {len(after)}'
        await step('Pictogramas por cursos (Infantil y Primaria por ciclos) y núcleo universal', t_grades())

        async def t_support():
            await go(page, 'settings/accesibilidad'); await unlock_family_no_pin(page); await page.wait_for_timeout(200)
            card = page.locator('section[aria-label="Tablero según el apoyo"]')
            n = await card.locator('.support-preset').count()
            await card.locator('.support-preset', has_text='Muchísimo apoyo').click(); await page.wait_for_timeout(300)
            st = await page.evaluate(STORE % "const s=store.settings; return [s.columns,s.langLevel,s.simple,s.holdMs]")
            pressed = await page.locator('section[aria-label="Tablero según el apoyo"] .support-preset[aria-pressed=true]').inner_text()
            await go(page, 'communicate'); await page.wait_for_timeout(300)
            core_visible = await page.locator('#board .picto:not(.ghost)').count()
            await shot(page, '80-apoyo-generalizado')
            await page.evaluate(STORE % "Object.assign(store.settings,{columns:4,langLevel:5,simple:false,holdMs:0,textScale:1,keyboard:true}); store.save();")
            await go(page, 'home')
            return n == 4 and st == [2, 0, True, 600] and 'Muchísimo apoyo' in pressed, f'{n} configuraciones; «Muchísimo apoyo» → columnas={st[0]}, nivel={st[1]}, sencillo={st[2]}, pulsación={st[3]} ms; pictogramas en Comunicar={core_visible}'
        await step('Tablero según el apoyo: cuatro configuraciones que ajustan varias opciones a la vez', t_support())

        async def t_no_null():
            bad = []
            routes = ['home', 'communicate', 'agenda', 'routines', 'textpicto', 'calm', 'tales', 'lists/', 'passport', 'countdown', 'timer', 'games', 'emotions', 'stories', 'practice', 'help', 'choices', 'motivation', 'panel', 'diary', 'transfer', 'print', 'stats/todos', 'class', 'profiles', 'settings']
            await go(page, 'passport'); await unlock_family_no_pin(page)
            await page.evaluate(STORE % "store.settings.simple=true; store.save();")
            for simple in (True, False):
                for r in routes:
                    await go(page, 'help' if r != 'help' else 'home'); await go(page, r); await page.wait_for_timeout(250)
                    found = await page.evaluate("""() => { const w = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT); const out = [];
                      while (w.nextNode()) { const t = w.currentNode.nodeValue.trim(); if (/^(null|undefined|NaN|\\[object Object\\])+$/.test(t)) out.push(t); } return out; }""")
                    if found: bad.append(f'{r}{" (sencillo)" if simple else ""}: {found}')
                await page.evaluate(STORE % "store.settings.simple=false; store.save();")
            return not bad, f'{len(routes)} pantallas revisadas en modo normal y sencillo' + (': ' + '; '.join(bad) if bad else ', sin textos «null», «undefined» ni «NaN»')
        await step('Ninguna pantalla muestra «null», «undefined» o «NaN» por error', t_no_null())

        async def t_tour():
            c2, p2 = await new_page(browser, tour=True)
            await p2.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())")
            await go(p2, 'passport'); await unlock_family_no_pin(p2); await go(p2, 'home')
            await p2.wait_for_selector('.tour', timeout=5000)
            titles = []
            for _ in range(10):
                titles.append(await p2.locator('.tour h2').inner_text())
                hl = await p2.locator('.tour-target').count()
                if titles[0] and len(titles) == 2: await shot(p2, '81-visita-guiada')
                nxt = p2.locator('.tour').get_by_role('button', name='✓ Terminar')
                if await nxt.count(): await nxt.click(); break
                await p2.locator('.tour').get_by_role('button', name='Siguiente ▶').click(); await p2.wait_for_timeout(150)
            gone = await p2.locator('.tour').count() == 0
            done = await p2.evaluate("localStorage.getItem('pictomaru-tour-v1')")
            await p2.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())")
            await go(p2, 'passport'); await unlock_family_no_pin(p2); await go(p2, 'home'); await p2.wait_for_timeout(1200)
            again = await p2.locator('.tour').count()
            await c2.close()
            return len(titles) >= 6 and titles[0] == 'Modo familia o profesional' and gone and done == '1' and again == 0, f'pasos={titles}; al terminar se guarda={done}; segunda vez sin visita={again == 0}'
        await step('Visita guiada para adultos: pasos resaltados y solo la primera vez', t_tour())

        async def t_search():
            await go(page, 'passport'); await unlock_family_no_pin(page); await go(page, 'agenda'); await go(page, 'home')
            box = page.get_by_label('¿Qué quieres hacer?')
            await box.fill('votar'); r1 = await page.locator('.action-results a').first.get_attribute('href')
            await box.fill('copia de seguridad'); r2 = await page.locator('.action-results a').first.get_attribute('href')
            await box.fill('imprimir'); t3 = await page.locator('.action-results a').first.inner_text()
            await shot(page, '82-buscador')
            await page.locator('.action-results a').first.click(); await page.wait_for_timeout(300)
            title = await page.locator('#screen-title').inner_text()
            return r1 == '#/class' and r2 == '#/settings/copias' and 'Imprimir' in t3 and title == 'Imprimir tableros', f'votar→{r1}, copia→{r2}, imprimir→"{t3}" → pantalla "{title}"'
        await step('Buscador «¿Qué quieres hacer?» lleva a la pantalla buscada', t_search())

        async def t_english():
            await page.evaluate(STORE % "return import('./js/data/defaults.js').then(m=>import('./js/core/validate.js').then(v=>{const b=m.gradeBoards()[1].boards.find(x=>x.id==='curso-p1-ingles'); if(!store.data.board.some(c=>c.id===b.id)) store.data.board.push(v.normBoard([b])[0]); store.save();}))")
            await go(page, 'home'); await go(page, 'communicate')
            await page.get_by_role('tab', name='1.º-2.º · Inglés').click(); await page.wait_for_timeout(200)
            await page.locator('#board .picto', has_text='Hello').first.click(); await page.wait_for_timeout(150)
            one = await page.evaluate('[__spoken.slice(-1)[0], __spokenLang.slice(-1)[0]]')
            await page.get_by_role('tab', name='Básico').click(); await page.locator('#board .picto', has_text='Quiero').first.click()
            await page.get_by_role('button', name='Decir la frase').click(); await page.wait_for_timeout(500)
            both = await page.evaluate('[__spoken.slice(-2), __spokenLang.slice(-2)]')
            await page.get_by_role('button', name='Borrar toda la frase').click()
            return one == ['Hello', 'en'] and [x.lower() for x in both[0]] == ['hello', 'quiero'] and both[1] == ['en', 'es'], f'al tocar: {one}; frase mixta por trozos: {both}'
        await step('Inglés del cole: cada pictograma con su voz y frases mixtas por trozos', t_english())

        async def t_sign():
            await page.evaluate(STORE % "store.settings.showSigns=true; store.save();")
            await go(page, 'communicate'); await page.get_by_role('button', name='✏️ Editar tablero').click(); await unlock_family_no_pin(page)
            await page.get_by_role('tab', name='Básico').click(); await page.wait_for_timeout(200)
            await page.locator('#board .picto', has_text='Sí').first.click(); await page.wait_for_selector('dialog.modal')
            async with page.expect_file_chooser() as fc:
                await page.get_by_role('button', name='🖼️ Vídeo o foto de la galería').click()
            await (await fc.value).set_files(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fixtures', 'paso.mp4'))
            await page.wait_for_selector('text=🤟 Tiene vídeo del signo', timeout=10000)
            await page.locator('dialog.modal').get_by_role('button', name='Guardar').click(); await page.wait_for_timeout(300)
            await page.get_by_role('button', name='✓ Terminar edición').click(); await page.wait_for_timeout(200)
            await page.locator('#board .picto', has_text='Sí').first.click()
            await page.wait_for_selector('.sign-box video', timeout=5000)
            lab = await page.locator('.sign-box').get_attribute('aria-label')
            playing = await page.evaluate("new Promise(r=>{const v=document.querySelector('.sign-box video'); setTimeout(()=>r({muted:v.muted, loop:v.loop, w:v.videoWidth}),800)})")
            await shot(page, '83-signo')
            await page.get_by_role('button', name='Cerrar el signo').click()
            closed = await page.locator('.sign-box').count() == 0
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.evaluate(STORE % "store.settings.showSigns=false; store.save();")
            return lab == 'Signo de Sí' and playing['muted'] and playing['loop'] and closed, f'{lab}: {playing}; se cierra={closed}'
        await step('Lengua de signos: vídeo del signo al tocar el pictograma', t_sign())

        async def t_lite():
            c3, p3 = await new_page(browser)
            await c3.route('**/build.json', lambda r: r.fulfill(status=200, content_type='application/json', body='{"lite":true}'))
            await c3.route('**/vendor/piper/**', lambda r: r.fulfill(status=404, body=''))
            rel = {'tag_name': 'v99.0.0', 'html_url': 'https://github.com/blazcamruben/pictomaru/releases/tag/v99.0.0', 'body': '', 'assets': [
                {'name': 'PICTOMARU-99.0.0-instalable.apk', 'browser_download_url': 'https://github.com/blazcamruben/pictomaru/releases/download/v99.0.0/PICTOMARU-99.0.0-instalable.apk'},
                {'name': 'PICTOMARU-99.0.0-ligera.apk', 'browser_download_url': 'https://github.com/blazcamruben/pictomaru/releases/download/v99.0.0/PICTOMARU-99.0.0-ligera.apk'}]}
            await c3.unroute('https://api.github.com/**')
            await c3.route('https://api.github.com/**', lambda r: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps(rel)))
            # Como en la APK ligera, los archivos de la voz natural no existen: se vacía la caché del service worker.
            await p3.evaluate("Promise.all([caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))), navigator.serviceWorker.getRegistrations().then(rs=>Promise.all(rs.map(r=>r.unregister())))])")
            await p3.reload(); await p3.wait_for_timeout(1500)
            r = await p3.evaluate("import('./js/core/updates.js').then(async m=>{const u=await m.checkUpdate(); return [m.buildInfo.lite, u.url]})")
            nat = await p3.evaluate("import('./js/core/piper.js').then(m=>m.piperAvailable())")
            # En la versión completa (sin build.json) se elige la instalable.
            await c3.close()
            c4, p4 = await new_page(browser)   # otra tablet con la versión completa (sin build.json)
            await c4.unroute('https://api.github.com/**')
            await c4.route('https://api.github.com/**', lambda r: r.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, content_type='application/json', body=json.dumps(rel)))
            full = await p4.evaluate("import('./js/core/updates.js').then(async m=>{const u=await m.checkUpdate(); return [m.buildInfo.lite, u.url]})")
            await c4.close()
            return r[0] is True and r[1].endswith('-ligera.apk') and nat is False and full[0] is False and full[1].endswith('-instalable.apk'), f'ligera → {r[1].split("/")[-1]} (voz natural disponible={nat}); completa → {full[1].split("/")[-1]}'
        await step('Versión ligera: se reconoce, no usa la voz natural y se actualiza a la ligera', t_lite())

        async def t_feedback():
            await go(page, 'settings/acerca'); await unlock_family_no_pin(page); await page.wait_for_timeout(200)
            await page.get_by_label('¿Qué mejorarías?').fill('Más pictogramas de deportes')
            await page.evaluate("document.addEventListener('click', e => { const a = e.target.closest('a[target=_blank]'); if (a) e.preventDefault(); }, true)")
            await page.get_by_role('link', name='🐙 Abrir en GitHub').click()
            href = await page.get_by_role('link', name='🐙 Abrir en GitHub').get_attribute('href')
            from urllib.parse import urlparse, parse_qs
            q = parse_qs(urlparse(href).query)
            await page.get_by_role('button', name='📤 Enviar (WhatsApp, correo…)').click(); await page.wait_for_timeout(300)
            body = q.get('body', [''])[0]
            return href.startswith('https://github.com/blazcamruben/pictomaru/issues/new') and 'Más pictogramas de deportes' in body and __import__('re').search(r'PICTOMARU \d+\.\d+\.\d+', body) and 'Principal' not in body, f'título="{q.get("title",[""])[0]}"; datos técnicos incluidos, sin el nombre del perfil'
        await step('Opinión: texto con datos técnicos sin datos personales', t_feedback())

        async def t_recent():
            await go(page, 'home'); await go(page, 'communicate')
            await page.get_by_role('tab', name='Básico').click(); await page.locator('#board .picto', has_text='Quiero').first.click()
            await page.get_by_role('button', name='Decir la frase').click(); await page.wait_for_timeout(300)
            await page.get_by_role('button', name='Borrar toda la frase').click()
            await page.get_by_role('button', name='Frases recientes').click(); await page.wait_for_selector('dialog .recent-phrase')
            first = await page.locator('dialog .recent-phrase').first.inner_text()
            await page.locator('dialog .recent-phrase').first.click(); await page.wait_for_timeout(150)
            spoken = await page.evaluate('__spoken.slice(-1)[0]')
            await shot(page, '84-recientes')
            await page.locator('dialog').get_by_role('button', name='Cerrar').click()
            return first.replace('🔊 ', '').lower() == 'quiero' and spoken.lower() == 'quiero', f'primera reciente="{first}", al tocar se dice="{spoken}"'
        await step('Frases recientes: repetir con un toque lo último que se dijo', t_recent())

        async def t_phon():
            await go(page, 'games/letter'); await set_level(page, 1); await page.wait_for_timeout(300)
            word = await page.locator('.card.player .step-text').inner_text()
            L = await page.evaluate("w => w.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').charAt(0).toUpperCase()", word)
            if word[0].upper() == 'Ñ': L = 'Ñ'
            await page.get_by_role('button', name='Letra ' + L).click(); await page.wait_for_timeout(200)
            fb1 = await page.locator('.feedback').last.inner_text()
            await shot(page, '85-primera-letra')
            await go(page, 'games/syll'); await set_level(page, 2); await page.wait_for_timeout(300)
            w2 = await page.locator('.card.player .step-text').inner_text()
            n = await page.evaluate("w => import('./js/core/syllables.js').then(m => m.syllables(w).length)", w2)
            for _ in range(n): await page.get_by_role('button', name='👏 Palmada').click()
            claps = await page.locator('.claps').inner_text()
            await page.get_by_role('button', name=f'{n} sílaba' + ('' if n == 1 else 's'), exact=True).click(); await page.wait_for_timeout(200)
            fb2 = await page.locator('.feedback').last.inner_text(); split = await page.locator('.card.player .step-text').inner_text()
            await shot(page, '86-silabas')
            return fb1.startswith('¡Sí!') and f'empieza por {L}' in fb1 and fb2.startswith('¡Sí!') and claps == '👏' * n and ' - ' in split or (n == 1 and fb2.startswith('¡Sí!')), f'letra: "{fb1}"; sílabas: {w2} → {split} ({n}), "{fb2}"'
        await step('Juegos de conciencia fonológica: primera letra y número de sílabas', t_phon())

        async def t_new_games():
            out = {}
            # ¿Cuántos hay?: se cuentan tocando y se elige el número
            await go(page, 'games/count'); await set_level(page, 2); await page.wait_for_timeout(300)
            items = page.locator('.count-item'); n = await items.count()
            for i in range(n): await items.nth(i).click()
            nums = await page.locator('.count-num').all_inner_texts()
            await page.get_by_role('button', name=f'Número {n}', exact=True).click(); await page.wait_for_timeout(200)
            out['contar'] = (n, nums[-1] if nums else '', await page.locator('.feedback').last.inner_text())
            await shot(page, '101-contar')
            # El intruso: el que no es del grupo
            await go(page, 'games/odd'); await set_level(page, 1); await page.wait_for_timeout(300)
            q = await page.locator('.card.player .step-text').inner_text(); grp = q.split('«')[1].split('»')[0]
            labels = await page.locator('.choice-grid button.picto').evaluate_all("bs=>bs.map(b=>b.getAttribute('aria-label'))")
            members = await page.evaluate(STORE % "return store.data.board.filter(b=>b.name.replace(/^[^\\p{L}]+/u,'')===arguments[0]).flatMap(b=>b.items.map(i=>i.label))".replace('arguments[0]', json.dumps(grp)))
            intr = [l for l in labels if l not in members]
            if intr: await page.get_by_role('button', name=intr[0], exact=True).click(); await page.wait_for_timeout(200)
            out['intruso'] = (grp, len(labels), intr, await page.locator('.feedback').last.inner_text())
            await shot(page, '102-intruso')
            # Repite la serie: se ve el orden (con la voz) y se repite igual
            before = await page.evaluate('__spoken.length')
            await go(page, 'games/simon'); await set_level(page, 1)
            for _ in range(80):
                if await page.locator('.simon-grid button').count() and not await page.locator('.simon-grid button:disabled').count(): break
                await page.wait_for_timeout(200)
            said = await page.evaluate('__spoken.slice(%d)' % before)
            labels = await page.locator('.simon-grid button.picto').evaluate_all("bs=>bs.map(b=>b.getAttribute('aria-label'))")
            seq = [w for w in said if w in labels][-2:]
            for w in seq: await page.get_by_role('button', name=w, exact=True).click(); await page.wait_for_timeout(150)
            out['serie'] = (seq, await page.locator('.feedback').last.inner_text())
            # Las sombras: la silueta se ve negra y al acertar aparece en color
            await go(page, 'games/shadow'); await set_level(page, 2); await page.wait_for_timeout(400)
            filt = await page.locator('.shadow-box img, .shadow-box .pemoji').first.evaluate("e=>getComputedStyle(e).filter")
            key = await page.evaluate("(()=>{const s=document.querySelector('.shadow-box img'); return s? s.getAttribute('src') : document.querySelector('.shadow-box .pemoji').textContent})()")
            btns = page.locator('.choice-grid button.picto'); k = await btns.count(); hit = None
            for i in range(k):
                v = await btns.nth(i).evaluate("(b)=>{const s=b.querySelector('img'); return s? s.getAttribute('src') : b.querySelector('.pemoji')?.textContent}")
                if v == key: hit = i; break
            if hit is not None: await btns.nth(hit).click(); await page.wait_for_timeout(300)
            await shot(page, '103-sombras')
            shown = await page.locator('.shadow-box.shown').count()
            out['sombra'] = (filt, hit, shown, await page.locator('.feedback').last.inner_text())
            ok = (out['contar'][0] >= 1 and out['contar'][1] == str(out['contar'][0]) and out['contar'][2].startswith('¡Sí! Hay')
                  and len(out['intruso'][2]) == 1 and out['intruso'][3].startswith('¡Eso es!')
                  and len(out['serie'][0]) == 2 and out['serie'][1].startswith('¡Muy bien!')
                  and 'brightness(0)' in out['sombra'][0] and out['sombra'][2] == 1 and out['sombra'][3].startswith('¡Correcto!'))
            return ok, '; '.join(f'{k}={v}' for k, v in out.items())
        await step('Juegos nuevos: ¿Cuántos hay?, El intruso, Repite la serie y Las sombras', t_new_games())

        async def t_tale_library():
            await go(page, 'tales')
            lib = page.locator('[aria-label="Biblioteca de cuentos"] a.tile'); n = await lib.count()
            await lib.filter(has_text='La tormenta').click(); await page.wait_for_timeout(400)
            title = await page.locator('main h1').inner_text(); words = await page.locator('.tale-text .t2p-cell').count()
            await page.get_by_role('button', name='📥 Copiar a mis cuentos').click(); await unlock_family_no_pin(page); await page.wait_for_timeout(500)
            url = page.url
            await go(page, 'tales')
            mine = await page.locator('.tiles').first.locator('a.tile').all_inner_texts(); n2 = await lib.count()
            await shot(page, '104-biblioteca-cuentos')
            ok = n >= 10 and title == 'La tormenta' and words >= 5 and '/tales/read/lib-tormenta' in url and any('La tormenta' in m for m in mine) and n2 == n - 1
            return ok, f'biblioteca={n} cuentos; leído «{title}» ({words} palabras); copiado a mis cuentos={any("La tormenta" in m for m in mine)}; biblioteca después={n2}'
        await step('Biblioteca de cuentos: más cuentos para leer y copiar a «Mis cuentos»', t_tale_library())

        async def t_songs():
            await go(page, 'tales')
            songs = page.locator('[aria-label="Canciones populares"] a.tile'); n = await songs.count()
            await songs.filter(has_text='Los pollitos dicen').click(); await page.wait_for_timeout(400)
            words = await page.locator('.tale-text .t2p-cell').count(); text = await page.locator('.tale-text').inner_text()
            await shot(page, '109-cancion')
            ok = n == 8 and words >= 10 and 'pío' in text
            return ok, f'canciones={n}; «Los pollitos dicen»: {words} palabras con pictograma'
        await step('Canciones populares con un pictograma en cada palabra', t_songs())

        async def t_look():
            cl, L = await new_page(browser, init_script="window.__pictomaruVisionMock={classify:async()=>[{label:'banana',score:0.83},{label:'lemon',score:0.08},{label:'spaceship',score:0.05},{label:'Labrador retriever',score:0.02,index:208}]};")
            await go(L, 'games'); hero = await L.get_by_role('link', name='Apunta y aprende').count()
            await go(L, 'look'); await L.wait_for_timeout(1500)
            await L.get_by_role('button', name='📸 ¿Qué es?').click(); await L.wait_for_timeout(800)
            r = await L.locator('.look-result').inner_text(); said = await L.evaluate('__spoken.slice(-1)[0]')
            await shot(L, '111-apunta-y-aprende')
            # Con una foto elegida
            import io as _io
            from PIL import Image as _Im
            buf = _io.BytesIO(); _Im.new('RGB', (300, 300), (230, 200, 40)).save(buf, 'JPEG')
            await L.locator('main input[type=file]').set_input_files({'name': 'foto.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()}); await L.wait_for_timeout(800)
            r2 = await L.locator('.look-result').inner_text()
            await cl.close()
            ok = hero == 1 and '¡Es un plátano!' in r and 'limón' in r and 'perro' in r and said == 'Es un plátano' and '¡Es un plátano!' in r2
            return ok, f'acceso en Juegos={hero}; resultado="{r.strip()[:120]}"; voz="{said}"; con foto="{r2.strip()[:40]}"'
        await step('Apunta y aprende: reconoce el objeto, enseña su pictograma y lo dice (también con una foto)', t_look())

        async def t_fullpack():
            cl, L = await new_page(browser, init_script="window.__pictomaruVisionMock={classify:async()=>[]};")
            await go(L, 'settings'); await unlock_family_no_pin(L)
            await L.get_by_role('tab', name='💾 Copias y descargas').click(); await L.wait_for_timeout(1500)
            card = await L.locator('section[aria-label="Descargar todo"]').inner_text()
            vendor = os.path.exists(os.path.join(args.dir, 'vendor', 'transformers', 'transformers.min.js'))
            opened = ''
            if vendor or 'Apunta y aprende' in card:
                await L.locator('section[aria-label="Descargar todo"]').get_by_role('button', name='⬇️ Descargar todo').click(); await L.wait_for_timeout(500)
                opened = await L.locator('dialog').inner_text()
                await L.locator('dialog').get_by_role('button', name='Cancelar').click()
            await shot(L, '112-descargar-todo')
            await cl.close()
            ai_vendor = os.path.exists(os.path.join(args.dir, 'vendor', 'wllama'))
            ok = 'Apunta y aprende' in card and '✅ Ya está' in card and 'Descargar todo' in opened and (not ai_vendor or 'Asistente IA' in card) and (not vendor or 'Dictado por voz' in card)
            return ok, f"tarjeta={card!r}; ventana={opened[:160]!r}"
        await step('Descargar todo: lista de lo que falta y lo que ya está, y ventana para bajarlo de una vez', t_fullpack())

        async def t_new_langs():
            cl, L = await new_page(browser)
            await go(L, 'settings'); await unlock_family_no_pin(L)
            await L.get_by_role('tab', name='🔊 Voz y tablero').click()
            names = await L.get_by_label('Idioma de comunicación').locator('option').all_inner_texts()
            out = {}
            for code, yo, word in [('fr', 'Je', 'Communiquer'), ('ar', 'أنا', 'تواصل'), ('uk', 'Я', 'Спілкуватися'), ('ro', 'Eu', 'Comunică'), ('pt', 'Eu', 'Comunicar')]:
                await go(L, 'settings'); await L.get_by_role('tab', name='🔊 Voz y tablero').click()
                await L.get_by_label('Idioma de comunicación').select_option(code)
                await L.get_by_role('button', name='Traducir núcleo').click(); await L.wait_for_timeout(400)
                await L.get_by_role('button', name='🔊 Probar voz').click(); await L.wait_for_timeout(100)
                v = await L.evaluate('__spoken.slice(-1)[0]')
                core = await L.evaluate(STORE % "return store.data.board.find(c=>c.core).items.find(i=>i.id==='nucleo-yo').label")
                await L.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())"); await go(L, 'home'); await L.wait_for_timeout(300)
                home = await L.locator('main').inner_text()
                if code == 'ar': await shot(L, '110-idioma-arabe')
                out[code] = (core == yo, word in home, v[:25])
                await go(L, 'settings'); await unlock_family_no_pin(L)
            await go(L, 'settings'); await L.get_by_role('tab', name='🔊 Voz y tablero').click()
            await L.get_by_label('Idioma de comunicación').select_option('es'); await L.get_by_role('button', name='Traducir núcleo').click(); await L.wait_for_timeout(300)
            back = await L.evaluate(STORE % "return store.data.board.find(c=>c.core).items.find(i=>i.id==='nucleo-yo').label")
            await cl.close()
            ok = len(names) == 10 and all(a and b for a, b, _ in out.values()) and back == 'Yo'
            return ok, f'idiomas={len(names)}; núcleo y pantalla de inicio traducidos={ {k: v[:2] for k, v in out.items()} }; voz de prueba={ {k: v[2] for k, v in out.items()} }; vuelta al español={back}'
        await step('Idiomas para familias: francés, portugués, rumano, árabe y ucraniano', t_new_langs())

        async def t_games3():
            out = {}
            # Puzle: se resuelve cambiando piezas de dos en dos
            await go(page, 'games/puzzle'); await set_level(page, 2)
            await page.wait_for_selector('.puzzle-piece', timeout=15000); await page.wait_for_timeout(300)
            n = await page.locator('.puzzle-piece').count()
            for _ in range(20):
                labels = await page.locator('.puzzle-piece').evaluate_all("bs=>bs.map(b=>Number(b.getAttribute('aria-label').match(/Pieza (\\d+)/)[1]))")
                wrong = [i for i, k in enumerate(labels) if k != i + 1]
                if not wrong: break
                i = wrong[0]; j = labels.index(i + 1)
                await page.locator('.puzzle-piece').nth(j).click(); await page.locator('.puzzle-piece').nth(i).click(); await page.wait_for_timeout(100)
            blank = await page.locator('.puzzle-piece canvas').first.evaluate("c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let k=0;for(let i=0;i<d.length;i+=16)if(d[i]<240||d[i+1]<240||d[i+2]<240)k++;return k}")
            await shot(page, '105-puzle')
            out['puzle'] = (n, blank > 50, await page.locator('.feedback').last.inner_text())
            # Contrarios
            await go(page, 'games/opposite'); await set_level(page, 1); await page.wait_for_timeout(300)
            q = await page.locator('.card.player .step-text').inner_text(); w = q.split('«')[1].split('»')[0]
            pairs = {'grande': 'pequeño', 'frío': 'caliente', 'arriba': 'abajo', 'día': 'noche', 'contento': 'triste', 'rápido': 'lento', 'abierto': 'cerrado', 'lleno': 'vacío', 'mojado': 'seco', 'encendido': 'apagado', 'despierto': 'dormido', 'limpio': 'sucio', 'ruido': 'silencio', 'nuevo': 'viejo', 'entrar': 'salir'}
            inv = {**pairs, **{v: k for k, v in pairs.items()}}
            await page.get_by_role('button', name=inv[w], exact=True).click(); await page.wait_for_timeout(200)
            out['contrarios'] = (w, inv[w], await page.locator('.feedback').last.inner_text())
            # Sonidos: lo que dice la voz → quién lo hace
            before = await page.evaluate('__spoken.length')
            await go(page, 'games/sound'); await set_level(page, 3); await page.wait_for_timeout(900)
            said = await page.evaluate('__spoken.slice(%d)' % before)
            snd = {'¡Guau, guau!': 'perro', '¡Miau, miau!': 'gato', '¡Muuu!': 'vaca', '¡Pío, pío!': 'pájaro', '¡Cua, cua!': 'pato', '¡Beee!': 'oveja', '¡Oinc, oinc!': 'cerdo', '¡Quiquiriquí!': 'gallo', '¡Croac, croac!': 'rana', '¡Brrrum, brrrum!': 'coche', '¡Chu, chu!': 'tren', '¡Ring, ring!': 'teléfono', '¡Tic, tac!': 'reloj', '¡Din, don!': 'timbre', '¡Achís!': 'estornudo', '¡Grrr!': 'león'}
            heard = [x for x in said if x in snd][-1:] 
            if heard: await page.get_by_role('button', name=snd[heard[0]], exact=True).click(); await page.wait_for_timeout(200)
            out['sonidos'] = (heard, await page.locator('.feedback').last.inner_text())
            ok = out['puzle'][0] == 4 and out['puzle'][1] and out['puzle'][2].startswith('¡Puzle terminado!') and out['contrarios'][2].startswith('¡Sí!') and heard and out['sonidos'][1].startswith('¡Sí!')
            return ok, '; '.join(f'{k}={v}' for k, v in out.items())
        await step('Juegos: Puzle (piezas de verdad), Contrarios y ¿Quién hace este sonido?', t_games3())

        async def t_levels200():
            await go(page, 'games/puzzle'); await set_level(page, 200); await page.wait_for_selector('.puzzle-piece', timeout=15000)
            p200 = await page.locator('.puzzle-piece').count(); shown = await page.locator('.lvl-input').input_value()
            await shot(page, '108-nivel-200')
            await go(page, 'games/count'); await set_level(page, 200); await page.wait_for_timeout(300)
            heap = await page.locator('.count-item').count(); opts = await page.locator('.letter-opt').count()
            await go(page, 'games/memory'); await set_level(page, 120); await page.wait_for_timeout(300)
            cards = await page.locator('.memory-grid button, .mem-card, [data-card]').count()
            # Botones de diez en diez y límites
            await page.get_by_role('button', name='Subir diez niveles').click(); await page.wait_for_timeout(200)
            after10 = await page.locator('.lvl-input').input_value()
            await set_level(page, 999); top = await page.locator('.lvl-input').input_value()
            await set_level(page, 1); await page.get_by_role('button', name='Nivel anterior').click(); bottom = await page.locator('.lvl-input').input_value()
            # Medalla al llegar al nivel 25 (dos aciertos seguidos suben un nivel)
            await go(page, 'games/opposite'); await set_level(page, 24); await page.wait_for_timeout(300)
            pairs = {'grande': 'pequeño', 'frío': 'caliente', 'arriba': 'abajo', 'día': 'noche', 'contento': 'triste', 'rápido': 'lento', 'abierto': 'cerrado', 'lleno': 'vacío', 'mojado': 'seco', 'encendido': 'apagado', 'despierto': 'dormido', 'limpio': 'sucio', 'ruido': 'silencio', 'nuevo': 'viejo', 'entrar': 'salir'}
            inv = {**pairs, **{v: k for k, v in pairs.items()}}
            for _ in range(2):
                q = await page.locator('.card.player .step-text').inner_text(); w = q.split('«')[1].split('»')[0]
                await page.get_by_role('button', name=inv[w], exact=True).click()
                for _ in range(40):
                    await page.wait_for_timeout(200)
                    q2 = await page.locator('.card.player .step-text').inner_text()
                    if q2 != q: break
            lvl = await page.locator('.lvl-input').input_value()
            badges = await page.evaluate(STORE % "return store.data.games.badges")
            await set_level(page, 1)
            ok = p200 == 49 and shown == '200' and heap >= 1 and opts == 8 and after10 == '130' and top == '200' and bottom == '1' and lvl == '25' and any('Medalla de bronce · Contrarios' in b for b in badges)
            return ok, f'puzle nivel 200={p200} piezas; contar nivel 200: {heap} dibujos, {opts} números; +10 → {after10}; máximo={top}, mínimo={bottom}; tras 2 aciertos en el 24 → nivel {lvl}; medallas={[b for b in badges if "Medalla" in b]}'
        await step('200 niveles: más difíciles poco a poco, botones de diez en diez y medalla cada 25 niveles', t_levels200())

        async def t_routines_plus():
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('familia'))"); await go(page, 'home'); await go(page, 'routines')
            home = page.locator('details[data-tpl=home]'); await home.locator('summary').click(timeout=8000)
            ntpl = await home.locator('.list-item').count()
            await home.get_by_role('button', name='Añadir Lavarme los dientes').click(); await page.wait_for_timeout(300)
            rid = await page.evaluate(STORE % "return (store.data.routines.find(r=>r.name==='Lavarme los dientes')||{}).id")
            # Foto con la cámara directamente en un paso (aquí, un archivo de imagen)
            await go(page, 'routines/edit/' + rid); await page.wait_for_timeout(300)
            import io as _io
            from PIL import Image as _Im
            buf = _io.BytesIO(); _Im.new('RGB', (320, 240), (40, 160, 90)).save(buf, 'JPEG')
            await page.locator('input[data-step-photo="0"]').set_input_files({'name': 'cepillo.jpg', 'mimeType': 'image/jpeg', 'buffer': buf.getvalue()}); await page.wait_for_timeout(800)
            img = await page.evaluate(STORE % "return (store.data.routines.find(r=>r.name==='Lavarme los dientes')||{steps:[{}]}).steps[0].img||''")
            # Temporizador visual: el paso «Cepillar los dientes» (2 min) muestra el círculo y se va vaciando
            await go(page, 'routines/play/' + rid); await page.wait_for_timeout(400)
            await page.get_by_role('button', name='✓ Hecho').click(); await page.get_by_role('button', name='✓ Hecho').click(); await page.wait_for_timeout(300)
            visible = await page.locator('.ring-wrap:not([hidden])').count(); d0 = await page.locator('.ring-digits').inner_text()
            await page.get_by_role('button', name='⏱️ Empezar tiempo').click(); await page.wait_for_timeout(2300)
            d1 = await page.locator('.ring-digits').inner_text(); off = await page.locator('.ring-fg').get_attribute('stroke-dashoffset')
            await shot(page, '106-rutina-temporizador')
            ok = ntpl == 7 and bool(rid) and len(img) > 4 and visible == 1 and d0 == '2:00' and d1 in ('1:58', '1:57') and float(off) > 0
            return ok, f'plantillas de casa={ntpl}; foto en el paso={img[:12]!r}; círculo visible={visible}; {d0} → {d1}; vaciado={off}'
        await step('Rutinas: plantillas de casa, foto con la cámara en cada paso y temporizador visual en círculo', t_routines_plus())

        async def t_evolution():
            # Datos de 3 semanas: frases y juegos
            await page.evaluate(STORE % """const d=store.data, day=n=>{const t=new Date(Date.now()-n*864e5); return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')};
              d.metrics[day(15)]={sentences:4,words:8,taps:10,navs:2,core:3,ms:0,model:0}; d.metrics[day(8)]={sentences:9,words:27,taps:30,navs:4,core:9,ms:0,model:0}; d.metrics[day(0)]={sentences:14,words:49,taps:40,navs:5,core:14,ms:0,model:0};
              const at=n=>new Date(Date.now()-n*864e5-60e3).toISOString();   // hoy: un minuto antes (los lunes, «ayer» es otra semana)
              for(const [n,ok] of [[15,false],[15,true],[8,true],[8,true],[0,true],[0,true],[0,false]]) d.activity.push({at:at(n),type:'juego',detail:'Las sombras nivel 2',ok});
              return store.save()""")
            await go(page, 'panel'); await unlock_family_no_pin(page); await page.wait_for_timeout(300)
            await page.get_by_role('tab', name='📈 Evolución').click(); await page.wait_for_timeout(500)
            titles = await page.locator('main section.card h2').all_inner_texts()
            frases_tbl = await page.locator('section[aria-label="💬 Frases con pictogramas por semana"] table td').all_text_contents()
            game_tbl = await page.locator('section[aria-label="🎮 Juegos en el periodo"] table td').all_text_contents()
            await shot(page, '107-evolucion')
            # La última semana tiene al menos las 14 frases añadidas; «Las sombras» aparece con su porcentaje y nivel
            last_week = int(frases_tbl[-2]) if len(frases_tbl) >= 3 and frases_tbl[-2].isdigit() else 0
            gi = game_tbl.index('Las sombras') if 'Las sombras' in game_tbl else -1
            ok = (any('Frases con pictogramas por semana' in t for t in titles) and any('Aciertos en los juegos' in t for t in titles) and last_week >= 14
                  and gi >= 0 and int(game_tbl[gi + 1]) >= 7 and game_tbl[gi + 2].endswith(' %') and game_tbl[gi + 3] == '2')
            return ok, f'gráficas={titles}; frases={frases_tbl[-6:]}; juegos={game_tbl}'
        await step('Evolución: frases y palabras por semana, aciertos y nivel de cada juego', t_evolution())

        async def t_gametime():
            await page.evaluate(STORE % "return import('./js/core/ui.js').then(u=>{store.settings.gamesLimit=10; store.data.gameTime[u.todayKey()]=600; store.data.gameExtra={}; store.save();})")
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())"); await page.wait_for_timeout(200)
            await go(page, 'home'); await go(page, 'games/memory'); await page.wait_for_timeout(300)
            msg = await page.locator('main').inner_text()
            comm = await page.get_by_role('link', name='💬 Comunicar').count()
            await shot(page, '87-tiempo-juegos')
            await page.get_by_role('button', name='Adulto: dar 15 minutos más').click(); await unlock_family_no_pin(page); await page.wait_for_timeout(400)
            await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.lock())"); await go(page, 'home'); await go(page, 'games'); await page.wait_for_timeout(300)
            left = await page.locator('.badge.info').first.inner_text()
            await go(page, 'communicate'); ok_comm = await page.locator('#board').count()
            await page.evaluate(STORE % "store.settings.gamesLimit=0; store.data.gameExtra={}; store.save();")
            return 'Ahora toca descansar de los juegos' in msg and 'Hoy ya has jugado 10 minutos' in msg and comm == 1 and 'Quedan 15 min' in left and ok_comm == 1, f'bloqueo="{msg.splitlines()[2] if len(msg.splitlines())>2 else msg[:80]}"; tras 15 min más → "{left}"; Comunicar sigue disponible={ok_comm == 1}'
        await step('Tiempo de juegos: límite diario, descanso y Comunicar siempre disponible', t_gametime())

        async def t_link_supabase():
            import urllib.parse as up
            rows = []
            async def supa(route):
                req = route.request; ch = req.headers.get('x-pictomaru-channel', '')
                cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'}
                if req.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
                if req.method == 'POST':
                    b = json.loads(req.post_data)
                    if b['channel'] != ch: return await route.fulfill(status=403, headers=cors, body='{}')   # como la regla RLS del servidor
                    rows.append({'id': len(rows) + 1, 'channel': b['channel'], 'sender': b['sender'], 'payload': b['payload'], 'created_at': 'now'})
                    return await route.fulfill(status=201, headers=cors, body='')
                q = up.parse_qs(up.urlparse(req.url).query)
                c = q['channel'][0].split('.', 1)[1]; after = int(q['id'][0].split('.', 1)[1])
                out = [r for r in rows if r['channel'] == c and r['id'] > after and c == ch]
                return await route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps(out))
            SRV = "store.meta.sync={url:'https://pictomarutest.supabase.co',key:'clave-publica-de-pruebas-0123456789'}; return store.saveMeta();"
            ca, A = await new_page(browser); cb, B = await new_page(browser)
            for c in (ca, cb): await c.route('https://pictomarutest.supabase.co/**', supa)
            for P in (A, B): await P.evaluate(STORE % SRV)
            # Tablet de casa: crea el vínculo
            await go(A, 'link'); await unlock_family_no_pin(A); await A.wait_for_timeout(300)
            await A.get_by_label('Nombre de esta tablet').fill('Mamá')
            await A.get_by_role('button', name='➕ Crear un vínculo nuevo').click(); await close_qr(A); await A.wait_for_selector('.link-mini')
            await A.get_by_role('tab', name='⚙️ Vínculo').click(); await A.get_by_role('button', name='👁️ Ver').click(); code = await A.locator('.link-code').inner_text()
            # Tablet del cole: se une con el código
            await go(B, 'link'); await unlock_family_no_pin(B); await B.wait_for_timeout(300)
            await B.get_by_label('Nombre de esta tablet').fill('Tutora')
            await B.get_by_label('Código del vínculo').fill(code.lower())
            await B.get_by_role('button', name='🔗 Unirme').click(); await B.wait_for_selector('.link-mini')
            await B.get_by_label('Escribe un mensaje').fill('Mañana hay excursión, traed gorra')
            await B.locator('section[aria-label="Mensajes entre casa y el cole"]').get_by_role('button', name='Enviar').click(); await B.wait_for_timeout(800)
            # Materiales: la tutora envía una rutina
            await B.get_by_role('tab', name='📦 Materiales').click(); await B.locator('summary', has_text='Enviar materiales').click()
            await B.locator('fieldset', has_text='Rutinas').locator('input[type=checkbox]').first.check()
            await B.get_by_role('button', name='📤 Enviar lo marcado').click(); await B.wait_for_timeout(800)
            # Casa sincroniza y recibe
            await A.get_by_role('button', name='🔄 Sincronizar ahora').click(); await A.wait_for_timeout(800)
            await A.get_by_role('tab', name='💬 Mensajes').click(); msgs = await A.locator('.link-msg').all_inner_texts()
            await A.get_by_role('tab', name='⚙️ Vínculo').click(); members = await A.locator('section[aria-label="Detalles del vínculo"]').inner_text()
            await A.get_by_role('tab', name='📦 Materiales').click(); await A.get_by_role('button', name='Añadir a este perfil').click(); await A.wait_for_timeout(400)
            await shot(A, '88-vinculo')
            # Casa escribe en el cuaderno → llega al cole
            await go(A, 'diary'); await A.get_by_role('button', name='✏️ Escribir', exact=False).last.click()
            await A.locator('dialog textarea').fill('Ha dormido poco'); await A.locator('dialog').get_by_role('button', name='Guardar').click(); await A.wait_for_timeout(800)
            await B.get_by_role('button', name='🔄 Sincronizar ahora').click(); await B.wait_for_timeout(800)
            home_note = await B.evaluate(STORE % "return import('./js/core/ui.js').then(u=>(store.data.diary[u.todayKey()]||{}).home||'')")
            plain = any('excursi' in r['payload'] or 'dormido' in r['payload'] or 'Tutora' in r['payload'] for r in rows)
            await ca.close(); await cb.close()
            ok = any('Mañana hay excursión' in m for m in msgs) and 'Tutora' in members and home_note == 'Ha dormido poco' and not plain and len({r['channel'] for r in rows}) == 1
            return ok, f'código {code[:9]}…; mensaje en casa={msgs[-1][:60] if msgs else None!r}; miembros="{members.splitlines()[1] if len(members.splitlines())>1 else members}"; cuaderno en el cole="{home_note}"; {len(rows)} mensajes en el servidor, texto legible en el servidor={plain}'
        await step('Vínculo casa-cole con Supabase propio: dos tablets se sincronizan cifrado (mensajes, cuaderno, materiales)', t_link_supabase())

        async def t_link_ntfy():
            import urllib.parse as up
            msgs, files, puts, clock = [], {}, [], [1764590000]
            async def ntfy(route):
                req = route.request; u = up.urlparse(req.url); q = up.parse_qs(u.query)
                cors = {'Access-Control-Allow-Origin': '*'}
                if u.path.startswith('/file/'):
                    return await route.fulfill(status=200 if u.path in files else 404, headers=cors, body=files.get(u.path, ''))
                topic = u.path.strip('/').split('/')[0]
                if req.method in ('POST', 'PUT'):
                    body = req.post_data or ''; mid = 'm%d' % (len(msgs) + 1000)
                    if 'filename' not in q and len(body.encode()) > 4096: return await route.fulfill(status=413, headers=cors, body='{}')
                    clock[0] += 1; mid = 'm%d' % clock[0]
                    m = {'id': mid, 'time': clock[0], 'event': 'message', 'topic': topic, 'message': q['message'][0] if 'filename' in q else body}
                    if 'filename' in q: files['/file/' + mid + '.txt'] = body; m['attachment'] = {'name': 'pm.txt', 'url': 'https://ntfy.sh/file/' + mid + '.txt'}; puts.append(mid)
                    msgs.append(m); return await route.fulfill(status=200, headers=cors, body=json.dumps(m))
                since = q.get('since', ['all'])[0]
                out = [m for m in msgs if m['topic'] == topic and (since == 'all' or m['time'] >= int(since))]
                return await route.fulfill(status=200, headers=cors, body=''.join(json.dumps(m) + '\n' for m in [{'event': 'open'}] + out))
            ctxs = []
            async def tablet(name, code=None):
                c, P = await new_page(browser); ctxs.append(c); await c.route('https://ntfy.sh/**', ntfy)
                await go(P, 'link'); await unlock_family_no_pin(P); await P.wait_for_timeout(300)
                await P.get_by_label('Nombre de esta tablet').fill(name)
                if code: await P.get_by_label('Código del vínculo').fill(code); await P.get_by_role('button', name='🔗 Unirme').click()
                else: await P.get_by_role('button', name='➕ Crear un vínculo nuevo').click(); await close_qr(P)
                await P.wait_for_selector('.link-mini'); return P
            async def sync(P): await P.get_by_role('button', name='🔄 Sincronizar ahora').click(); await P.wait_for_timeout(900)
            A = await tablet('Mamá')
            await A.get_by_role('tab', name='⚙️ Vínculo').click(); status = await A.locator('section[aria-label="Detalles del vínculo"]').inner_text(); await A.get_by_role('button', name='👁️ Ver').click(); code = await A.locator('.link-code').inner_text()
            B = await tablet('Tutora', code)
            await B.get_by_label('Escribe un mensaje').fill('Mañana hay excursión, traed gorra')
            await B.locator('section[aria-label="Mensajes entre casa y el cole"]').get_by_role('button', name='Enviar').click(); await B.wait_for_timeout(800)
            await B.evaluate(STORE % "store.data.routines[0].steps.forEach(s=>s.text=(s.text||'')+' '+'paso '.repeat(120)); return store.save();")
            await B.get_by_role('tab', name='📦 Materiales').click(); await B.locator('summary', has_text='Enviar materiales').click()
            await B.locator('fieldset', has_text='Rutinas').locator('input[type=checkbox]').first.check()
            await B.get_by_role('button', name='📤 Enviar lo marcado').click(); await B.wait_for_timeout(800)
            await sync(A)
            await A.get_by_role('tab', name='💬 Mensajes').click(); got_msg = any('Mañana hay excursión' in m for m in await A.locator('.link-msg').all_inner_texts())
            await A.get_by_role('tab', name='📦 Materiales').click(); got_mat = await A.get_by_role('button', name='Añadir a este perfil').count()
            await go(A, 'diary'); await A.get_by_role('button', name='✏️ Escribir', exact=False).last.click()
            await A.locator('dialog textarea').fill('Ha dormido poco'); await A.locator('dialog').get_by_role('button', name='Guardar').click(); await A.wait_for_timeout(800)
            await go(B, 'link'); await sync(B)
            note_b = await B.evaluate(STORE % "return import('./js/core/ui.js').then(u=>(store.data.diary[u.todayKey()]||{}).home||'')")
            # Pasan más de 12 h: ntfy.sh ha borrado todo. Se une otra tablet (la logopeda) y se pone al día con el estado reenviado.
            msgs.clear(); files.clear()
            C = await tablet('Logopeda', code)
            await go(A, 'link'); await sync(A); await sync(C)
            note_c = await C.evaluate(STORE % "return import('./js/core/ui.js').then(u=>(store.data.diary[u.todayKey()]||{}).home||'')")
            await shot(C, '89-vinculo-ntfy')
            plain = any(w in json.dumps(msgs) + json.dumps(files) for w in ('excursi', 'dormido', 'Tutora', 'Logopeda'))
            topics = {m['topic'] for m in msgs}
            for c in ctxs: await c.close()
            ok = 'ntfy.sh (sin cuenta)' in status and got_msg and got_mat == 1 and note_b == 'Ha dormido poco' and note_c == 'Ha dormido poco' and len(puts) >= 1 and not plain and len(topics) == 1
            return ok, f'servidor="ntfy.sh (sin cuenta)" visible={"ntfy.sh (sin cuenta)" in status}; mensaje={got_msg}; materiales grandes como adjunto={len(puts)}; cuaderno en el cole="{note_b}"; tablet nueva tras borrarse todo="{note_c}"; texto legible en ntfy={plain}; temas={topics}'
        await step('Vínculo casa-cole sin cuenta (ntfy.sh): mensajes, materiales como adjunto, cuaderno y puesta al día tras 12 h', t_link_ntfy())

        async def t_link_secure():
            import urllib.parse as up
            msgs, files, clock = [], {}, [1764700000]
            async def ntfy(route):
                req = route.request; u = up.urlparse(req.url); q = up.parse_qs(u.query); cors = {'Access-Control-Allow-Origin': '*'}
                if u.path.startswith('/file/'): return await route.fulfill(status=200 if u.path in files else 404, headers=cors, body=files.get(u.path, ''))
                topic = u.path.strip('/').split('/')[0]
                if req.method in ('POST', 'PUT'):
                    body = req.post_data or ''; clock[0] += 1; mid = 's%d' % clock[0]
                    m = {'id': mid, 'time': clock[0], 'event': 'message', 'topic': topic, 'message': q['message'][0] if 'filename' in q else body}
                    if 'filename' in q: files['/file/' + mid + '.txt'] = body; m['attachment'] = {'name': 'pm.txt', 'url': 'https://ntfy.sh/file/' + mid + '.txt'}
                    msgs.append(m); return await route.fulfill(status=200, headers=cors, body=json.dumps(m))
                since = q.get('since', ['all'])[0]
                out = [m for m in msgs if m['topic'] == topic and (since == 'all' or m['time'] >= int(since))]
                return await route.fulfill(status=200, headers=cors, body=''.join(json.dumps(m) + '\n' for m in [{'event': 'open'}] + out))
            ST = "import('./js/core/store.js').then(({store})=>{%s})"
            ctxs = []
            async def tablet(name, code=None, limits=None):
                c, P = await new_page(browser); ctxs.append(c); await c.route('https://ntfy.sh/**', ntfy)
                await go(P, 'link'); await unlock_family_no_pin(P); await P.wait_for_timeout(300)
                if limits:   # se une con el contenido real del QR temporal de «solo ver»
                    await P.evaluate("([t,n])=>Promise.all([import('./js/core/qrscan.js'),import('./js/core/sync.js'),import('./js/core/store.js')]).then(([q,s,{store}])=>{const i=q.parsePayload(t);return s.joinLink(store.meta.active,i.code,{name:n,role:'profesor',limits:i})})", [limits, name])
                    await go(P, 'home'); await go(P, 'link')
                else:
                    await P.get_by_label('Nombre de esta tablet').fill(name)
                    if code: await P.get_by_label('Código del vínculo').fill(code); await P.get_by_role('button', name='🔗 Unirme').click()
                    else: await P.get_by_role('button', name='➕ Crear un vínculo nuevo').click(); await close_qr(P)
                await P.wait_for_selector('.link-mini'); return P
            async def sync(P):
                await P.evaluate("import('./js/core/sync.js').then(s=>s.syncAll())"); await P.wait_for_timeout(500)
                await P.evaluate("import('./js/core/sync.js').then(s=>s.syncAll())"); await P.wait_for_timeout(300)
            link = lambda P: P.evaluate(ST % "return store.data.link")
            A = await tablet('Mamá'); code0 = (await link(A))['code']
            # QR de profesorado, temporal (1 semana) y de solo ver: se lee el QR dibujado de verdad
            await A.get_by_role('tab', name='⚙️ Vínculo').click(); await A.get_by_role('button', name='📱 Mostrar QR').click()
            await A.locator('dialog [role=tab][data-role=profesor]').click()
            await A.get_by_label('Qué puede hacer').select_option('ro'); await A.get_by_label('Hasta cuándo').select_option('7'); await A.wait_for_timeout(200)
            qr_help = await A.locator('dialog p[aria-live]').inner_text()
            await shot(A, '98-qr-temporal')
            qr_text = await A.evaluate("import('./js/core/qrscan.js').then(q=>q.decode(document.querySelector('canvas.qr-big')))")
            await A.locator('dialog').get_by_role('button', name='Cerrar').click()
            B = await tablet('Tutora', code0); S = await tablet('Sustituta', limits=qr_text); X = await tablet('Abuela', code0)
            for P in (A, B, S, X, A): await sync(P)
            la = await link(A)
            members0 = {m['name']: (m['ro'], m['until'], bool(m['pub'])) for m in la['members']}
            # Solo ver: sin caja para escribir y lo que intente mandar no sale
            await S.get_by_role('tab', name='💬 Mensajes').click(); s_box = await S.get_by_label('Escribe un mensaje').count()
            s_emit = await S.evaluate(ST % "return import('./js/core/sync.js').then(s=>s.emit(store.meta.active,'msg',{text:'no debería salir'}))")
            s_note = await S.locator('.qr-limits').first.inner_text()
            # 1) Quitar a la Abuela a mano
            await go(A, 'home'); await go(A, 'link'); await A.get_by_role('tab', name='⚙️ Vínculo').click()
            await A.get_by_role('button', name='Quitar Abuela del vínculo').click(); await A.locator('dialog').get_by_role('button', name='Quitar').click(); await A.wait_for_timeout(1500)
            await shot(A, '99-vinculo-tablets')
            code1 = (await link(A))['code']
            for P in (B, S, X): await sync(P)
            lb, ls, lx = await link(B), await link(S), await link(X)
            await go(X, 'home'); await go(X, 'link'); x_card = await X.locator('main').inner_text()
            # la Tutora escribe con el código nuevo: llega a casa; la Abuela ya no lo recibe
            await B.evaluate(ST % "return import('./js/core/sync.js').then(s=>s.emit(store.meta.active,'msg',{text:'Mensaje tras quitar a la Abuela',role:'profesor'}))"); await sync(B); await sync(A); await sync(X)
            a_msgs = [m['text'] for m in (await link(A))['msgs']]; x_msgs = [m['text'] for m in (await link(X))['msgs']]
            # 2) Caduca el acceso de la Sustituta (se adelanta la fecha en casa): casa cambia el código sola y la deja fuera
            await A.evaluate(ST % "store.data.link.members.forEach(m=>{if(m.name==='Sustituta')m.until='2020-01-01'}); return store.save()")
            await sync(A); code2 = (await link(A))['code']
            for P in (B, S): await sync(P)
            lb2, ls2 = await link(B), await link(S)
            plain = any(c.replace('-', '') in json.dumps(msgs).replace('-', '') for c in (code1, code2)) or any(w in json.dumps(msgs) for w in ('Abuela', 'Sustituta', 'Tutora'))
            for c in ctxs: await c.close()
            ok = (members0.get('Sustituta') == (True, members0['Sustituta'][1], True) and members0['Sustituta'][1] != '' and members0.get('Tutora') == (False, '', True)
                  and 'Solo podrá ver' in qr_help and s_box == 0 and s_emit is False and 'solo puede ver' in s_note
                  and code1 != code0 and lb['code'] == code1 and ls['code'] == code1 and lx['revoked'] == 'out' and lx['code'] == code0 and 'ya no está vinculada' in x_card
                  and 'Mensaje tras quitar a la Abuela' in a_msgs and 'Mensaje tras quitar a la Abuela' not in x_msgs and 'no debería salir' not in a_msgs
                  and code2 not in (code0, code1) and lb2['code'] == code2 and ls2['revoked'] == 'out' and not plain
                  and sorted(m['name'] for m in lb2['members']) == ['Mamá'])
            return ok, (f'miembros={members0}; QR temporal="{qr_help[-90:]}"; solo ver: caja={s_box}, envío={s_emit}; '
                        f'quitar Abuela → Tutora y Sustituta al código nuevo={lb["code"] == code1 and ls["code"] == code1}, Abuela={lx["revoked"]}; mensaje llega a casa={"Mensaje tras quitar a la Abuela" in a_msgs}, a la Abuela={"Mensaje tras quitar a la Abuela" in x_msgs}; '
                        f'caduca Sustituta → código nuevo en la Tutora={lb2["code"] == code2}, Sustituta={ls2["revoked"]}, miembros de la Tutora={[m["name"] for m in lb2["members"]]}; códigos o nombres legibles en el servidor={plain}')
        await step('Vínculo seguro: quitar una tablet cambia el código solo para las que se quedan; QR temporal de solo ver que caduca solo', t_link_secure())

        async def t_link_work():
            import urllib.parse as up, base64
            msgs, files, clock = [], {}, [1764600000]
            async def ntfy(route):
                req = route.request; u = up.urlparse(req.url); q = up.parse_qs(u.query); cors = {'Access-Control-Allow-Origin': '*'}
                if u.path.startswith('/file/'): return await route.fulfill(status=200 if u.path in files else 404, headers=cors, body=files.get(u.path, ''))
                topic = u.path.strip('/').split('/')[0]
                if req.method in ('POST', 'PUT'):
                    body = req.post_data or ''; clock[0] += 1; mid = 'w%d' % clock[0]
                    if 'filename' not in q and len(body.encode()) > 4096: return await route.fulfill(status=413, headers=cors, body='{}')
                    m = {'id': mid, 'time': clock[0], 'event': 'message', 'topic': topic, 'message': q['message'][0] if 'filename' in q else body}
                    if 'filename' in q: files['/file/' + mid + '.txt'] = body; m['attachment'] = {'name': 'pm.txt', 'url': 'https://ntfy.sh/file/' + mid + '.txt'}
                    msgs.append(m); return await route.fulfill(status=200, headers=cors, body=json.dumps(m))
                since = q.get('since', ['all'])[0]
                out = [m for m in msgs if m['topic'] == topic and (since == 'all' or m['time'] >= int(since))]
                return await route.fulfill(status=200, headers=cors, body=''.join(json.dumps(m) + '\n' for m in [{'event': 'open'}] + out))
            ca, A = await new_page(browser); cb, B = await new_page(browser)
            for c in (ca, cb): await c.route('https://ntfy.sh/**', ntfy)
            async def tab(P, name): await P.get_by_role('tab', name=name).click(); await P.wait_for_timeout(250)
            async def sync(P): await P.get_by_role('button', name='🔄 Sincronizar ahora').first.click(); await P.wait_for_timeout(900)
            async def modal_ok(P, note=''):
                if note: await P.locator('dialog input').first.fill(note)
                await P.locator('dialog').get_by_role('button', name='Guardar').click(); await P.wait_for_timeout(400)
            # Casa crea el vínculo (familia); el cole se une con PIN de profesorado
            await go(A, 'link'); await unlock_family_no_pin(A); await A.wait_for_timeout(300)
            await A.get_by_label('Nombre de esta tablet').fill('Mamá'); await A.get_by_role('button', name='➕ Crear un vínculo nuevo').click(); await close_qr(A); await A.wait_for_selector('.link-mini')
            code = await A.evaluate(STORE % "return store.data.link.code")
            await B.evaluate("(async()=>{const {auth}=await import('./js/core/auth.js'); await auth.setPin('profesor','2468'); await auth.unlock('profesor','2468');})()")
            await go(B, 'link'); await B.wait_for_timeout(300)
            await B.get_by_label('Nombre de esta tablet').fill('Tutora'); await B.get_by_label('Código del vínculo').fill(code); await B.get_by_role('button', name='🔗 Unirme').click(); await B.wait_for_selector('.link-mini')
            # Cole: mensaje rápido
            await B.get_by_role('button', name='Necesitamos ropa de cambio 👕').click()
            await B.locator('section[aria-label="Mensajes entre casa y el cole"]').get_by_role('button', name='Enviar').click(); await B.wait_for_timeout(500)
            # Cole: objetivo en Seguimiento y registro en el cole
            await go(B, 'panel'); await B.get_by_role('button', name='➕ Nuevo objetivo').click()
            await B.locator('dialog input[name=t]').fill('Pedir agua con pictograma'); await B.locator('dialog').get_by_role('button', name='Guardar').click(); await B.wait_for_timeout(400)
            await go(B, 'link'); await tab(B, '🎯 Objetivos'); await B.get_by_role('button', name='✅ Conseguido').click(); await modal_ok(B, 'En el comedor, sin ayuda')
            # Cole: tarea para casa ligada al juego de memoria
            await tab(B, '🏠 Tareas'); await B.locator('summary', has_text='Mandar una tarea').click()
            await B.get_by_label('Actividad de la app').select_option('game:memory'); await B.get_by_label('Indicaciones').fill('Dos partidas cortas')
            await B.get_by_role('button', name='📤 Mandar').click(); await B.wait_for_timeout(300)
            # Cole: parte del día
            await tab(B, '📋 Parte del día')
            await B.get_by_role('group', name='🍽️ Comida').get_by_role('button', name='Todo', exact=True).click()
            await B.get_by_role('group', name='🙂 Ánimo').get_by_role('button', name='😄 Muy contento').click()
            await B.get_by_label('Qué ha hecho').fill('Ha contado hasta 10'); await B.get_by_label('Qué hay que traer').fill('Ropa de cambio')
            await B.get_by_role('button', name='💾 Guardar y enviar').click(); await B.wait_for_timeout(300)
            # Cole: foto del día (PNG generado)
            await tab(B, '📷 Fotos')
            png = await B.evaluate("(()=>{const c=document.createElement('canvas');c.width=c.height=300;const x=c.getContext('2d');x.fillStyle='#3a8';x.fillRect(0,0,300,300);x.fillStyle='#fff';x.fillRect(80,80,140,140);return c.toDataURL('image/png').split(',')[1]})()")
            await B.locator('input[type=file]').set_input_files(files=[{'name': 'semillas.png', 'mimeType': 'image/png', 'buffer': base64.b64decode(png)}])
            await B.get_by_label('Pie de foto').fill('Hemos plantado semillas'); await B.get_by_role('button', name='📤 Enviar foto').click(); await B.wait_for_timeout(600)
            await sync(B)
            # Casa recibe todo
            await go(A, 'link'); await sync(A)
            await tab(A, '💬 Mensajes'); got_msg = 'ropa de cambio' in (await A.locator('.link-msgs').inner_text()).lower()
            await tab(A, '🏠 Tareas'); task_txt = await A.locator('article[aria-label^="Tarea:"]').first.inner_text()
            await A.get_by_role('button', name='✅ Marcar como hecha').click(); await modal_ok(A, 'Le ha encantado')
            await tab(A, '🎯 Objetivos'); goal_txt = await A.locator('article[aria-label^="Objetivo:"]').first.inner_text()
            await A.get_by_role('button', name='🤝 Con apoyo').click(); await modal_ok(A)
            await tab(A, '📋 Parte del día'); rep_txt = await A.locator('section[aria-label="Partes anteriores"]').inner_text()
            await tab(A, '📷 Fotos'); photo_alt = await A.locator('.photo img').first.get_attribute('alt') if await A.locator('.photo img').count() else ''
            await shot(A, '90-casa-cole-fotos')
            await sync(A)
            # El cole ve la tarea hecha, el registro de casa y el «visto»
            await sync(B)
            await tab(B, '💬 Mensajes'); seen = await B.locator('.link-seen').inner_text() if await B.locator('.link-seen').count() else ''
            await tab(B, '🏠 Tareas'); done_txt = await B.locator('details', has_text='Hechas').text_content() if await B.locator('details', has_text='Hechas').count() else ''
            await tab(B, '📊 Resumen'); summary = await B.locator('section[aria-label="Resumen semanal"]').inner_text()
            await shot(B, '91-casa-cole-resumen')
            async with B.expect_download() as dl: await B.get_by_role('button', name='📄 Guardar en PDF').click()
            pdf = open(await (await dl.value).path(), 'rb').read()[:5]
            plain = any(w in json.dumps(msgs) + json.dumps(files) for w in ('semillas', 'Pedir agua', 'encantado', 'Tutora'))
            await ca.close(); await cb.close()
            ok = (got_msg and 'Juego: Memoria' in task_txt and 'Dos partidas' in task_txt and 'Pedir agua con pictograma' in goal_txt and '🏫 Cole' in goal_txt and 'Muy contento' in rep_txt and 'Ropa de cambio' in rep_txt
                  and photo_alt == 'Hemos plantado semillas' and 'Visto por Mamá' in seen and 'Le ha encantado' in done_txt and '1 hechas de 1' in summary and '🏡 Casa: 1' in summary and '🏫 Cole: 1' in summary and pdf == b'%PDF-' and not plain)
            return ok, f'mensaje rápido={got_msg}; tarea en casa={task_txt.splitlines()[0][:40]!r}; registro del cole en casa={"🏫 Cole" in goal_txt}; parte={"Muy contento" in rep_txt}; foto={photo_alt!r}; «visto»={seen!r}; tarea hecha en el cole={"Le ha encantado" in done_txt}; resumen casa/cole={"🏡 Casa: 1" in summary}/{"🏫 Cole: 1" in summary}; PDF={pdf!r}; texto legible en ntfy={plain}'
        await step('Casa y cole: objetivos compartidos, tareas para casa, parte del día, fotos, mensajes rápidos, «visto» y resumen semanal', t_link_work())

        async def t_link_away():
            import urllib.parse as up
            msgs, files, state = [], {}, {'fail': True}
            async def ntfy(route):
                req = route.request; u = up.urlparse(req.url); q = up.parse_qs(u.query); cors = {'Access-Control-Allow-Origin': '*'}
                if u.path.startswith('/file/'): return await route.fulfill(status=503 if state['fail'] else 200 if u.path in files else 404, headers=cors, body='' if state['fail'] else files.get(u.path, ''))
                topic = u.path.strip('/').split('/')[0]
                if req.method in ('POST', 'PUT'):
                    body = req.post_data or ''; mid = 'z%d' % (len(msgs) + 1000 * state.get('n', 0))
                    m = {'id': mid, 'time': int(time.time()), 'event': 'message', 'topic': topic, 'message': q['message'][0] if 'filename' in q else body}
                    if 'filename' in q: files['/file/' + mid + '.txt'] = body; m['attachment'] = {'url': 'https://ntfy.sh/file/' + mid + '.txt', 'expires': int(time.time()) + 10800}
                    msgs.append(m); return await route.fulfill(status=200, headers=cors, body=json.dumps(m))
                since = q.get('since', ['all'])[0]
                return await route.fulfill(status=200, headers=cors, body=''.join(json.dumps(m) + '\n' for m in msgs if m['topic'] == topic and (since == 'all' or m['time'] >= int(since))))
            ca, A = await new_page(browser); cb, B = await new_page(browser)
            for c in (ca, cb): await c.route('https://ntfy.sh/**', ntfy)
            async def ev(P, js, arg=None): return await P.evaluate("async(arg)=>{const {store}=await import('./js/core/store.js');const S=await import('./js/core/sync.js');const id=store.meta.active;const sync=async()=>{for(let i=0;i<40;i++){const r=await S.syncAll();if(r.reason!=='busy')return r;await new Promise(x=>setTimeout(x,100))}};" + js + "}", arg)
            code = await ev(A, "const c=await S.joinLink(id,S.newCode(),{name:'Casa',role:'familia'});await sync();return c")
            await ev(B, "await S.joinLink(id,arg,{name:'Cole',role:'profesor'});await sync()", code); await ev(A, "await sync()"); await ev(B, "await sync()")
            # Una sincronización en segundo plano no borra el mensaje a medio escribir, y lo que llega sí se ve
            await go(B, 'link'); await unlock_family_no_pin(B); await B.wait_for_timeout(300)
            await B.get_by_label('Escribe un mensaje').fill('A medio escribir'); await ev(A, "await S.emit(id,'msg',{text:'Llega mientras escribes',role:'familia'});await sync()"); await ev(B, "await sync()")
            typed = await B.get_by_label('Escribe un mensaje').input_value(); shown = 'Llega mientras escribes' in await B.locator('.link-msgs').inner_text()
            await ev(B, "store.data.link.msgs=[];store.save()")
            # Un adjunto falla un momento: se reintenta y llega una sola vez
            await ev(A, "await S.emit(id,'materials',{materials:{format:'pictomaru-materiales',items:[],pad:'x'.repeat(9000)}});await sync()")
            r1 = await ev(B, "await sync();return [store.data.link.pending.length,store.data.link.error]"); state['fail'] = False
            r2 = await ev(B, "await sync();await sync();return [store.data.link.pending.length,store.data.link.error]")
            # Fin de semana: casa escribe, cambia y quita cosas; ntfy lo borra todo antes de que el cole vuelva
            ids = await ev(A, "const [x,y]=store.data.agenda;const at=new Date().toISOString();const ev=await S.emit(id,'msg',{text:'El lunes no va al cole',role:'familia'});store.data.link.msgs.push({id:ev.id,at:ev.at,from:'Casa',role:'familia',text:'El lunes no va al cole',mine:true});"
                "Object.assign(x,{title:'Cambiada en casa',updatedAt:at});await S.emit(id,'agenda',{item:{...x,img:''}});store.data.agenda=store.data.agenda.filter(z=>z.id!==y.id);store.save();await S.emit(id,'agenda-del',{id:y.id});await sync();return [x.id,y.id]")
            msgs.clear(); files.clear(); state['n'] = 1
            await ev(B, "store.data.link.syncedAt=new Date(Date.now()-60*3600e3).toISOString();store.data.link.last-=200;await store.save();await store.flush();await sync()")
            before = await ev(B, "return store.data.link.msgs.length"); await ev(A, "await sync();await sync()"); await ev(B, "await sync();await sync()")
            r3 = await ev(B, "return {msgs:store.data.link.msgs.map(m=>m.text),titulo:store.data.agenda.find(a=>a.id===arg[0])?.title,borrada:!store.data.agenda.some(a=>a.id===arg[1])}", ids)
            leak = any(w in json.dumps(msgs) + json.dumps(files) for w in ('lunes', 'Cambiada')); errs = A.errors + B.errors
            await ca.close(); await cb.close()
            ok = typed == 'A medio escribir' and shown and r1[0] == 0 and r1[1] and r2 == [1, ''] and before == 0 and r3 == {'msgs': ['El lunes no va al cole'], 'titulo': 'Cambiada en casa', 'borrada': True} and not leak and not errs
            return ok, f'texto a medias={typed!r}, mensaje nuevo visible={shown}; adjunto con fallo pasajero: {r1} → {r2}; tras el fin de semana: {before} mensajes → {r3}; legible en el servidor={leak}; errores={errs[:2]}'
        await step('Vínculo: un adjunto que falla se reintenta y, tras días sin conexión, llegan mensajes, cambios y borrados', t_link_away())

        async def t_server_share():
            import urllib.parse as up
            KEY = 'sb_publishable_ClavePublicaDePruebas_0123'; rows, seen, mode = [], [], {'s': 404}
            async def supa(route):
                req = route.request; cors = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'}; hd = req.headers
                if req.method == 'OPTIONS': return await route.fulfill(status=204, headers=cors)
                seen.append((hd.get('apikey'), hd.get('authorization')))
                if mode['s'] != 200: return await route.fulfill(status=mode['s'], headers=cors, body='{}')
                if req.method == 'POST':
                    b = json.loads(req.post_data); rows.append({'id': len(rows) + 1, **b}); return await route.fulfill(status=201, headers=cors, body='')
                q = up.parse_qs(up.urlparse(req.url).query); ch = q['channel'][0][3:]; after = int(q.get('id', ['gt.0'])[0][3:])
                return await route.fulfill(status=200, headers=cors, content_type='application/json', body=json.dumps([r for r in rows if r['channel'] == ch and r['id'] > after]))
            async def ntfy(route):   # como ntfy.sh desde el 16/12/2026: se puede leer, pero no enviar
                if route.request.method == 'GET': return await route.fulfill(status=200, headers={'Access-Control-Allow-Origin': '*'}, body='')
                await route.fulfill(status=403, body='{}')
            ca, A = await new_page(browser); cb, B = await new_page(browser)
            for c in (ca, cb): await c.route('https://mipruebadevinculo.supabase.co/**', supa); await c.route('https://ntfy.sh/**', ntfy)
            async def link(P): return await P.evaluate(STORE % "return {srv:store.meta.sync||{},l:store.data.link}")
            # Las dos estaban unidas con ntfy.sh y lo que escriben no puede salir: se explica y no se pierde
            await go(A, 'link'); await unlock_family_no_pin(A); await A.get_by_label('Nombre de esta tablet').fill('Mamá')
            await A.get_by_role('button', name='➕ Crear un vínculo nuevo').click(); await close_qr(A); await A.wait_for_selector('.link-mini')
            code = (await link(A))['l']['code']
            await go(B, 'link'); await unlock_family_no_pin(B); await B.get_by_label('Nombre de esta tablet').fill('Tutora'); await B.get_by_label('Código del vínculo').fill(code)
            await B.get_by_role('button', name='🔗 Unirme').click(); await B.wait_for_selector('.link-mini')
            await A.get_by_label('Escribe un mensaje').fill('Escrito durante el bloqueo'); await A.get_by_role('button', name='Enviar', exact=True).click(); await A.wait_for_timeout(900)
            await A.get_by_role('button', name='🔄 Sincronizar ahora').click(); await A.wait_for_timeout(700); why = (await link(A))['l']['error']
            # En casa se pone el servidor: primero falta la tabla (se explica y no se guarda) y luego va bien
            await A.get_by_role('tab', name='⚙️ Vínculo').click(); await A.locator('summary', has_text='Servidor del vínculo').click()
            await A.get_by_label('Dirección del servidor').fill('https://mipruebadevinculo.supabase.co'); await A.get_by_label('Clave pública del servidor').fill('sb_secret_' + 'x' * 30)
            await A.get_by_role('button', name='Guardar servidor').click(); await A.wait_for_timeout(300); t_secret = await A.locator('#toast').inner_text()
            await A.get_by_label('Clave pública del servidor').fill(KEY); await A.get_by_role('button', name='Guardar servidor').click(); await A.wait_for_timeout(500); t_table = await A.locator('#toast').inner_text(); not_saved = not (await link(A))['srv'].get('url')
            mode['s'] = 200; await A.get_by_role('button', name='Guardar servidor').click(); await A.wait_for_timeout(1500)
            # El código que se comparte lleva el servidor; se pega el mensaje entero en la otra tablet
            await A.evaluate("()=>{window.__shared='';navigator.share=async d=>{window.__shared=d.text}}")
            await A.get_by_role('button', name='📤 Enviar el código').click(); await A.wait_for_timeout(400); shared = await A.evaluate('window.__shared')
            await B.evaluate(STORE % "store.data.link.msgs.push({id:'viejo',at:new Date().toISOString(),from:'x',role:'',text:'Mensaje anterior',mine:false});return store.save()")
            await B.evaluate("async(t)=>{const q=await import('./js/core/qrscan.js'),s=await import('./js/core/sync.js'),{store}=await import('./js/core/store.js');const i=q.parsePayload(t);await q.adoptServer(i.server);await s.joinLink(store.meta.active,i.code,{name:'Tutora',role:'profesor'});await new Promise(r=>setTimeout(r,600));await s.syncAll()}", shared)
            await B.wait_for_timeout(600); await B.evaluate("import('./js/core/sync.js').then(s=>s.syncAll())"); lb = await link(B)
            texts = [m['text'] for m in lb['l']['msgs']]; auth_ok = all(k == KEY and not a for k, a in seen if k and k.startswith('sb_publishable'))
            errs = [e for e in A.errors + B.errors if 'CORS' not in e]; await ca.close(); await cb.close()
            ok = 'servidor propio' in why and 'secreta' in t_secret and 'vinculo.sql' in t_table and not_saved and 'PICTOMARU:' in shared and lb['srv'].get('key') == KEY and set(texts) == {'Mensaje anterior', 'Escrito durante el bloqueo'} and lb['l']['code'] == code and auth_ok and not errs
            return ok, f'aviso="{why}"; clave secreta="{t_secret[:45]}"; sin tabla="{t_table[:60]}", guardado={not not_saved}; la otra tablet recibe servidor={lb["srv"].get("url")} y mensajes={texts}; errores={errs[:2]}'
        await step('Vínculo: servidor propio puesto en una tablet y pasado a la otra con el código, sin perder lo que no pudo salir', t_server_share())

        async def t_face():
            # La cara es de mentira (mock): se le dice hacia dónde apunta la nariz; el resto es el código real. La cara de verdad, en tests/net/face_real.py
            MOCK = "window.__pictomaruFaceMock={f:{yaw:0,pitch:0,eyeH:0,eyeV:0,lookV:0,blink:0,mouth:0,smile:0,brows:0},see:true,next(){return this.see?{...this.f}:null}};"
            c, P = await new_page(browser); CURRENT['page'] = P
            await P.add_init_script(MOCK); await P.reload(); await P.wait_for_selector('#main[data-screen]')
            async def cfg(**k): await P.evaluate("async(k)=>{const {store}=await import('./js/core/store.js');store.settings.face={...store.settings.face,...k};await store.save();await store.flush()}", k); await P.reload(); await P.wait_for_selector('#main[data-screen]')
            async def f(**k): await P.evaluate("k=>Object.assign(window.__pictomaruFaceMock.f,k)", k)
            async def aim(loc, sens=3.2):   # lleva la nariz a donde hace falta para apuntar a ese botón
                b = await loc.bounding_box(); s = P.viewport_size
                await f(yaw=-((b['x'] + b['width'] / 2) / s['width'] - .5) / sens, pitch=((b['y'] + b['height'] / 2) / s['height'] - .5) / (sens * 1.25))
            async def screen(): return await P.evaluate("document.querySelector('#main').dataset.screen")
            await go(P, 'home'); off = await P.locator('.face-ui').count()
            # 1) Con la cabeza y quedándose quieto encima
            await cfg(on=True, mode='head', select='dwell', dwell=1000); await go(P, 'home'); await P.wait_for_timeout(1700)
            chip = await P.locator('.face-chip').inner_text(); tile = P.locator('#main .tile.hero').first
            await aim(tile); await P.wait_for_timeout(600); early = await screen(); await P.wait_for_timeout(1500); s1 = await screen()
            # Si deja de verse la cara, no se elige nada
            await go(P, 'home'); await f(yaw=0, pitch=0); await P.evaluate('window.__pictomaruFaceMock.see=false'); await P.wait_for_timeout(1500)
            lost = [await screen(), 'No veo la cara' in await P.locator('.face-chip').inner_text(), await P.locator('.face-dot').is_hidden()]
            await P.evaluate('window.__pictomaruFaceMock.see=true')
            # 2) Con la cabeza y cerrando los ojos: un parpadeo no cuenta y el puntero no se mueve durante el gesto
            await cfg(select='blink', hold=600); await go(P, 'home'); await P.wait_for_timeout(1700); await aim(P.locator('#main .tile.hero').first); await P.wait_for_timeout(1500)
            await f(blink=.9); await P.wait_for_timeout(200); await f(blink=0); await P.wait_for_timeout(300); s2a = await screen()
            await f(blink=.9, pitch=.3); await P.wait_for_timeout(900); s2 = await screen(); await f(blink=0, yaw=0, pitch=0)
            # 3) Un gesto como pulsador del barrido
            await cfg(mode='switch', select='mouth', hold=400); await P.evaluate("import('./js/core/store.js').then(({store})=>{store.settings.scanMs=1200;return store.save()})")
            await go(P, 'emotions'); await go(P, 'home'); await P.wait_for_timeout(1500)
            for _ in range(80):
                if await P.locator('#main .tile.hero.scan-hl').count(): break
                await P.wait_for_timeout(100)
            await f(mouth=.9); await P.wait_for_timeout(800); s3 = await screen(); await f(mouth=0)
            # 4) Mirada: se calibra mirando los puntos y se elige; en Ajustes no está activa
            # Con la cara no se entra en el espacio de los adultos, aunque se apunte a su botón
            await cfg(mode='head', select='dwell', dwell=800); await go(P, 'spaces'); await P.wait_for_timeout(1500); await aim(P.locator('.space-familia')); await P.wait_for_timeout(2300); adults = [await screen(), await P.locator('dialog[open]').count()]; await f(yaw=0, pitch=0)
            await cfg(mode='eyes', select='dwell', dwell=1000); await go(P, 'home')
            await P.evaluate("""()=>{const m=window.__pictomaruFaceMock;m.see=true;m.look=[.5,.5];m.next=function(){const d=document.querySelector('.cal-dot');if(d)this.look=[parseFloat(d.style.left)/100,parseFloat(d.style.top)/100];
                const n=()=>(Math.random()-.5)*.004;return {...this.f,eyeH:(.5-this.look[0])*.18+n(),eyeV:(this.look[1]-.5)*.1+n(),yaw:n(),pitch:n()}}}""")
            b = await P.locator('#main .tile.hero').first.bounding_box(); s = P.viewport_size
            err = await P.evaluate("import('./js/core/facecontrol.js').then(m=>m.calibrateGaze(700)).then(r=>r.err)")
            await P.evaluate("l=>{window.__pictomaruFaceMock.look=l}", [(b['x'] + b['width'] / 2) / s['width'], (b['y'] + b['height'] / 2) / s['height']]); await P.wait_for_timeout(3200); s4 = await screen()
            await go(P, 'settings'); await unlock_family_no_pin(P); await P.wait_for_selector('#main[data-screen=settings]'); await P.wait_for_timeout(400); adult = await P.locator('.face-ui').count()
            card = P.locator('[aria-label="Control con la cara y los ojos"]'); txt = await card.inner_text()
            # 5) Probar desde Ajustes: el puntero se ve por encima del diálogo
            await card.get_by_label('Cómo se maneja').select_option('head'); await P.evaluate(MOCK); await card.get_by_role('button', name='🧪 Probar').click(); await P.wait_for_timeout(1800)
            await aim(P.get_by_role('button', name='Dibujo 🚗')); await P.wait_for_timeout(2300); trial = await P.locator('dialog [role=status]').first.inner_text(); inside = await P.locator('dialog .face-ui').count()
            await P.get_by_role('button', name='Cerrar').click(); await P.wait_for_timeout(300); after = await P.locator('.face-ui').count()
            errs = P.errors; await c.close(); CURRENT['page'] = page
            ok = (off == 0 and 'Cámara activa' in chip and early == 'home' and s1 == 'communicate' and lost == ['home', True, True] and s2a == 'home' and s2 == 'communicate' and s3 == 'communicate'
                  and adults == ['spaces', 0] and err < .1 and s4 == 'communicate' and adult == 0 and 'Precisión buena' in txt and '🚗' in trial and inside == 1 and after == 0 and not errs)
            return ok, f'apagado={off}; cabeza: {early}→{s1}; sin cara={lost}; ojos cerrados: parpadeo→{s2a}, mantener→{s2}; boca con barrido→{s3}; espacio de adultos={adults}; mirada: error {err}→{s4}; en Ajustes={adult}; probar="{trial}" encima={inside}, al cerrar={after}; errores={errs[:2]}'
        await step('Control con la cara: cabeza, gestos, barrido y mirada; sin cara no elige y en Ajustes se apaga', t_face())

        async def t_calendar():
            import datetime as dt
            c, P = await new_page(browser); CURRENT['page'] = P
            d0 = dt.date.today(); mon = d0 + dt.timedelta(days=7 - d0.weekday()); D = lambda n: (mon + dt.timedelta(days=n)).strftime('%Y%m%d'); K = lambda n: (mon + dt.timedelta(days=n)).isoformat()
            def ics(trip): return ('BEGIN:VCALENDAR\r\nX-WR-CALNAME:CEIP Prueba\r\n'
                f'BEGIN:VEVENT\r\nUID:f1\r\nSUMMARY:FESTIVO LOCAL\r\nDTSTART;VALUE=DATE:{D(0)}\r\nDTEND;VALUE=DATE:{D(2)}\r\nEND:VEVENT\r\n'
                f'BEGIN:VEVENT\r\nUID:e1\r\nSUMMARY:Excursión a la granja\\, con comida\r\nDTSTART:{D(3)}T{trip}00\r\nEND:VEVENT\r\n'
                f'BEGIN:VEVENT\r\nUID:r1\r\nSUMMARY:Reunión de padres\r\nDTSTART:{D(3)}T170000\r\nEND:VEVENT\r\n'
                f'BEGIN:VEVENT\r\nUID:s1\r\nSUMMARY:Natación\r\nDTSTART:{D(1)}T160000\r\nRRULE:FREQ=WEEKLY;BYDAY=TU\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n').encode()
            import io, zipfile
            zb = io.BytesIO(); z = zipfile.ZipFile(zb, 'w', zipfile.ZIP_DEFLATED); z.writestr('cole@group.calendar.google.com.ics', ics('0930')); z.close()
            async def load(name, data):
                await go(P, 'agenda'); await P.get_by_role('tab', name='✏️ Editar').click(); await unlock_family_no_pin(P); await P.wait_for_timeout(200)
                async with P.expect_file_chooser() as fc: await P.get_by_role('button', name='📥 Importar calendario').click()
                await (await fc.value).set_files({'name': name, 'mimeType': 'application/octet-stream', 'buffer': data}); await P.wait_for_timeout(500)
            async def on(k): return await P.evaluate("k=>import('./js/screens/agenda.js').then(m=>m.itemsForDate(new Date(k+'T12:00:00')).map(i=>(i.time||'-')+' '+i.title))", k)
            await load('cole.ical.zip', zb.getvalue()); dlg = P.locator('dialog.modal'); prev = await dlg.inner_text()
            unticked = not await dlg.get_by_label('Importar Reunión de padres').is_checked(); school = await dlg.locator('.cal-off').get_by_label('Colegio o trabajo').is_checked()
            await P.set_viewport_size({'width': 412, 'height': 860}); await P.wait_for_timeout(200); await shot(P, '89-calendario'); await P.set_viewport_size({'width': 1100, 'height': 820})
            await dlg.get_by_role('button', name='Importar').click(); await P.wait_for_timeout(400)
            hol, tue, trip, nxt = await on(K(0)), await on(K(1)), await on(K(3)), await on(K(8))
            # Otra vez, con la excursión a otra hora: se actualiza y no se repite. Un archivo que no es un calendario no rompe nada
            await load('cole.ics', ics('1015')); await P.locator('dialog.modal').get_by_role('button', name='Importar').click(); await P.wait_for_timeout(400); again = await on(K(3))
            await load('malo.ics', b'hola'); bad = await P.locator('#toast').inner_text()
            await P.reload(); await P.wait_for_selector('#main[data-screen]'); kept = await on(K(0))
            # Festivos de la comunidad: se añaden, quitan el cole y al cambiar de comunidad no quedan los de la anterior
            async def fest(region, island=None):
                await go(P, 'home'); await go(P, 'agenda'); await P.get_by_role('tab', name='✏️ Editar').click(); await unlock_family_no_pin(P); await P.wait_for_timeout(200)
                await P.get_by_role('button', name='🎉 Añadir festivos').click(); await P.get_by_label('Comunidad o ciudad autónoma').select_option(region)
                if island: await P.get_by_label('Isla').select_option(island)
                await P.get_by_role('button', name='Ver festivos').click(); await P.wait_for_timeout(200); await P.locator('dialog.modal').get_by_role('button', name='Importar').click(); await P.wait_for_timeout(400)
                return await P.evaluate("import('./js/core/store.js').then(({store})=>store.data.agenda.filter(a=>a.id.startsWith('fest-')&&a.date>='2027').map(a=>[a.date.slice(5),a.hides.length>0,a.title]))")
            f1 = await fest('clm'); f2 = await fest('canarias', 'tenerife'); f3 = await fest('canarias', 'tenerife')
            dates = [set(x[0] for x in f) for f in (f1, f2)]; future = d0 < dt.date(2027, 1, 1)
            fest_ok = (len(f1) == len(f2) == 12 and '05-31' in dates[0] and '05-31' not in dates[1] and '02-02' in dates[1]) if future else True
            fest_ok = fest_ok and len(f3) == len(f2) and all(x[1] for x in f2)
            errs = P.errors; await c.close(); CURRENT['page'] = page
            col = lambda l: any('Colegio' in x for x in l)
            ok = ('Festivo local' in prev and unticked and school and not col(hol) and '- Festivo local' in hol and '08:00 Desayunar' in hol and not col(tue) and '16:00 Natación' in tue and '09:30 Excursión a la granja, con comida' in trip and col(trip)
                  and not any('Reunión' in x for x in trip) and '16:00 Natación' in nxt and col(nxt) and [x for x in again if 'granja' in x] == ['10:15 Excursión a la granja, con comida'] and 'No es un archivo de calendario' in bad and kept == hol and fest_ok and not errs)
            return ok, f'festivo={hol}; excursión={trip}; reimportar={[x for x in again if "granja" in x]}; archivo malo="{bad[:70]}"; reuniones sin marcar={unticked}; festivos: {len(f1)} → {len(f2)} → {len(f3)}; errores={errs[:2]}'
        await step('Importar calendario (.ics y .zip de Google): pictogramas, días sin cole, repeticiones y actualizar sin repetir', t_calendar())

        async def t_scan_dialog():
            c, P = await new_page(browser); CURRENT['page'] = P
            await P.evaluate("async()=>{const {store}=await import('./js/core/store.js');store.settings.scan=true;store.settings.scanMs=600;await store.save();await store.flush();location.hash='#/emotions'}"); await P.wait_for_timeout(400); await go(P, 'home')
            await P.evaluate("()=>{window.__r='';import('./js/core/ui.js').then(u=>u.confirmDialog('¿Seguro?','Prueba','Aceptar')).then(v=>window.__r=String(v))}"); await P.wait_for_timeout(300)
            async def until(sel, n=60):
                for _ in range(n):
                    if await P.locator(sel).count(): return True
                    await P.wait_for_timeout(50)
                return False
            one = await until('dialog .btn.scan-hl'); behind = await P.locator('#main .scan-hl').count(); inside = await P.locator('dialog #scan-bar').is_visible()
            # Con la barra (tocar) y con el teclado, eligiendo «Aceptar», que no es el botón que tiene el foco
            hit = await until("dialog .btn.scan-hl:has-text('Aceptar')"); await P.locator('#scan-bar').click(); await P.wait_for_timeout(300); r1 = await P.evaluate('window.__r')
            home = await P.evaluate("document.querySelector('#scan-bar')?.parentElement===document.body||!!document.querySelector('body #scan-bar')"); back = await until('#main .scan-hl')
            await P.evaluate("()=>{window.__r='';import('./js/core/ui.js').then(u=>u.confirmDialog('¿Seguro?','Prueba','Aceptar')).then(v=>window.__r=String(v))}"); await until("dialog .btn.scan-hl:has-text('Aceptar')"); await P.keyboard.press('Space'); await P.wait_for_timeout(300); r2 = await P.evaluate('window.__r')
            await go(P, 'spaces'); seen = set()
            for _ in range(30):
                await P.wait_for_timeout(100)
                for t in await P.locator('.scan-hl').all_inner_texts(): seen.add(t.split('\n')[1] if '\n' in t else t)
            errs = P.errors; await c.close(); CURRENT['page'] = page
            return one and behind == 0 and inside and hit and r1 == 'true' and home and back and r2 == 'true' and not any('Famil' in t or 'Profes' in t for t in seen) and len(seen) == 1 and not errs, f'recorre la ventana={one}, detrás={behind}, barra dentro={inside}; tocar→{r1}, tecla→{r2}; al cerrar vuelve={back}; en espacios solo {seen}; errores={errs[:2]}'
        await step('Barrido en las ventanas emergentes: se recorren y se elige con la barra y con el pulsador; no entra en los espacios de adultos', t_scan_dialog())

        errs = [e for e in page.errors if 'ServiceWorker' not in e]
        record('Sin errores JavaScript durante toda la sesión', not errs, '; '.join(errs[:3]))
        await browser.close()
    srv.shutdown()
    passed = sum(r['ok'] for r in results)
    summary = {'fecha': time.strftime('%Y-%m-%d %H:%M:%S'), 'navegador': 'Chrome sin interfaz (Playwright)', 'total': len(results), 'superadas': passed, 'resultados': results}
    json.dump(summary, open(os.path.join(args.out, 'resultados.json'), 'w'), ensure_ascii=False, indent=2)
    print(f'\n{passed}/{len(results)} pruebas superadas')
    sys.exit(0 if passed == len(results) else 1)

asyncio.run(main())

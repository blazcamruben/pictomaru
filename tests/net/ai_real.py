"""Prueba de la IA con el modelo REAL (se ejecuta en la integración continua, que tiene internet).

Abre la app en Chrome como profesorado, descarga el modelo (Qwen3 1,7B) desde Hugging Face con el motor
wllama incluido en la app, genera una historia social y la guarda; después repite SIN conexión para comprobar que el
modelo queda en la tablet. Imprime el texto generado y los tiempos. Falla si algo no funciona.
Uso: python3 tests/net/ai_real.py --chrome /ruta/chrome
"""
import asyncio, json, os, sys, time, argparse, threading, functools, http.server, socketserver, urllib.request
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser(); ap.add_argument('--chrome', default='/usr/bin/google-chrome'); args = ap.parse_args()

# 1) Los archivos de los dos modelos existen en Hugging Face
for repo in ('ggml-org/Qwen3-1.7B-GGUF', 'Qwen/Qwen3-4B-GGUF'):
    files = json.load(urllib.request.urlopen(f'https://huggingface.co/api/models/{repo}/tree/main', timeout=30))
    ggufs = [(f['path'], round(f.get('size', 0) / 1e6)) for f in files if f['path'].endswith('.gguf')]
    print(repo, '→', ggufs)
    if not any('Q4_K_M' in p or 'Q8_0' in p for p, _ in ggufs): sys.exit(f'FALLO: {repo} no tiene Q4_K_M ni Q8_0')

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://localhost:{srv.server_address[1]}/index.html'

# El texto debe hablar del tema pedido y no copiar los ejemplos que se le dan al modelo.
def check_topic(text, must, banned, what):
    low = text.lower()
    if must not in low: sys.exit(f'FALLO: la {what} no habla del tema pedido («{must}»)')
    copied = [b for b in banned if b.lower() in low]
    if copied: sys.exit(f'FALLO: la {what} copia el ejemplo ({copied})')

async def wait_ready(page, errs, secs):
    t0 = time.time()
    while time.time() - t0 < secs:
        try:
            if await page.locator('text=✅ Listo').count(): return True
            btn = page.locator('section[aria-label="Estado de la IA"] button').last
            toast = ' | '.join(await page.locator('.toast').all_inner_texts())
            print(f'  {time.time() - t0:.0f} s:', (await btn.inner_text(timeout=3000)) if await btn.count() else '(sin botón)', ('· aviso: ' + toast) if toast.strip() else '', flush=True)
        except Exception as e: print('  (estado no disponible)', str(e)[:120], flush=True)
        await page.wait_for_timeout(30000)
    print('\n'.join(errs[-25:]))
    try: await page.screenshot(path='tests/e2e/resultados/ia-real-fallo.png')
    except Exception: pass
    return False

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
        # Perfil de navegador en disco (como una tablet): el modo temporal de Playwright no tiene espacio para 1,3 GB.
        import tempfile
        ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(prefix='pm-ia-'), executable_path=args.chrome, args=['--no-sandbox'], viewport={'width': 1100, 'height': 900})
        await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{});")
        # Esta rama puede ir por detrás de la versión publicada: el aviso no debe rehacer la pantalla a mitad de un clic.
        await ctx.route('https://api.github.com/**', lambda r: r.fulfill(status=404, headers={'Access-Control-Allow-Origin': '*'}, body='{}'))
        page = ctx.pages[0] if ctx.pages else await ctx.new_page(); errs = []
        page.on('crash', lambda: errs.append('pageerror: LA PÁGINA SE HA CERRADO (memoria)'))
        page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        page.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'Failed to load resource' not in m.text else None)
        await page.goto(URL); await page.wait_for_selector('#main[data-screen]')
        if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(500)
        await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
        await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Estado de la IA"]')
        await page.wait_for_timeout(800)
        print('Estado:', (await page.locator('section[aria-label="Estado de la IA"]').inner_text())[:200].replace('\n', ' | '))
        t0 = time.time(); await page.get_by_role('button', name='⬇️ Descargar el modelo').click()
        if not await wait_ready(page, errs, 14 * 60): sys.exit('FALLO: el modelo no se descargó')
        meta = await page.evaluate("import('./js/core/store.js').then(({store})=>store.meta.ai)")
        print(f'Descarga y carga: {time.time() - t0:.0f} s · {meta}')

        async def story(label):
            S = page.locator('section[aria-label="Historia social"]')
            await S.locator('textarea').first.fill('ir al dentista')
            t = time.time(); await S.get_by_role('button', name='✨ Generar').click()
            await S.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
            out = await S.locator('textarea.ai-out').input_value()
            print(f'--- Historia generada ({label}, {time.time() - t:.0f} s):\n{out}\n---')
            return S, out
        S, out = await story('con internet')
        n = await page.evaluate("t => import('./js/core/ai.js').then(m => m.lines(t).length)", out)
        if n < 3: sys.exit(f'FALLO: la historia tiene {n} frases (menos de 3)')
        check_topic(out, 'dentist', ['piscina', 'bañador', 'bordillo', 'abuelos', 'timbre', 'churro'], 'historia')
        if '<think>' in out: sys.exit('FALLO: se ve el razonamiento del modelo')
        await S.get_by_role('button', name='💾 Guardar como historia social').click(); await page.wait_for_timeout(800)
        saved = await page.evaluate("import('./js/core/store.js').then(({store})=>{const s=store.data.stories.at(-1);return [s.title,s.steps.length,s.steps.filter(x=>x.kw||x.emoji||x.img).length]})")
        print('Guardada como historia:', saved)
        if await page.evaluate("localStorage.getItem('pm-ai-loading')"): sys.exit('FALLO: queda la marca de «IA trabajando» tras terminar')
        mem = await page.evaluate("performance.memory ? Math.round(performance.memory.usedJSHeapSize/1e6) : -1")
        print('Memoria JS de la página (MB):', mem)
        # 2) Sin conexión a internet (en la tablet la app ya está instalada; aquí se corta todo lo que no sea la propia app)
        hits = []
        async def cut(route): hits.append(route.request.url); await route.abort()
        await ctx.route(lambda u: not u.startswith('http://localhost'), cut)
        await page.reload(); await page.wait_for_selector('#main[data-screen]')
        await page.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin('profesor'))")
        await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Historia social"]', timeout=20000)
        _, out2 = await story('SIN conexión')
        print('Peticiones a internet cortadas:', len(hits), [h for h in hits if 'hf.co' in h or 'huggingface' in h][:3])
        await ctx.unroute_all()   # vuelve internet para lo siguiente (ARASAAC para pictogramas que faltan)
        bad = [e for e in errs if 'Content Security Policy' in e or 'pageerror' in e]
        if bad: print('\n'.join(bad)); sys.exit('FALLO: errores de seguridad o de JavaScript')
        n2 = await page.evaluate("t => import('./js/core/ai.js').then(m => m.lines(t).length)", out2)
        if n2 < 3: sys.exit('FALLO: sin conexión no generó la historia')
        check_topic(out2, 'dentist', ['piscina', 'bañador', 'bordillo', 'abuelos', 'timbre', 'churro'], 'historia sin conexión')
        # Otras herramientas con el modelo real: rutina y objetivo
        R = page.locator('section[aria-label="Rutina paso a paso"]')
        await R.locator('textarea').first.fill('ponerse el abrigo'); t = time.time(); await R.get_by_role('button', name='✨ Generar').click()
        await R.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        rout = await R.locator('textarea.ai-out').input_value()
        print(f'--- Rutina ({time.time() - t:.0f} s):\n{rout}\n---')
        check_topic(rout, 'abrigo', ['grifo', 'jabón', 'mantel', 'platos', 'cubiertos', 'el pie', 'zapato'], 'rutina')
        G = page.locator('section[aria-label="Objetivo de aprendizaje"]')
        await G.locator('textarea').first.fill('que pida ayuda cuando no puede abrir algo'); t = time.time(); await G.get_by_role('button', name='✨ Generar').click()
        await G.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        gout = await G.locator('textarea.ai-out').input_value()
        print(f'--- Objetivo ({time.time() - t:.0f} s):\n{gout}\n---')
        if 'objetivo' not in gout.lower(): sys.exit('FALLO: el objetivo no tiene la línea «Objetivo:»')
        # Tablero nuevo
        B = page.locator('section[aria-label="Tablero nuevo"]')
        await B.locator('textarea').first.fill('excursión al zoo'); t = time.time(); await B.get_by_role('button', name='✨ Generar').click()
        await B.locator('p.muted', has_text='Listo en').wait_for(timeout=8 * 60000)
        bout = await B.locator('textarea.ai-out').input_value()
        print(f'--- Vocabulario del tablero ({time.time() - t:.0f} s):\n{bout}\n---')
        nb = await page.evaluate("t => import('./js/core/ai.js').then(m => m.lines(t).length)", bout)
        if nb < 6: sys.exit(f'FALLO: el tablero solo tiene {nb} palabras')
        copied = [w for w in ('carro', 'cajera', 'estantería', 'leche', 'pagar') if w in bout.lower()]
        if copied: sys.exit(f'FALLO: el tablero copia el ejemplo ({copied})')
        await B.get_by_role('button', name='💾 Crear el tablero').click(); await page.wait_for_timeout(1500)
        print('Tablero creado:', await page.evaluate("import('./js/core/store.js').then(({store})=>{const c=store.data.board.at(-1);return [c.name, c.items.length, c.items.filter(i=>i.emoji||i.kw||i.img).length]})"))
        # Búsqueda de pictogramas por significado
        await page.evaluate("location.hash='#/textpicto'"); await page.wait_for_selector('main textarea')
        await page.locator('main textarea').fill('Quiero un automóvil rojo'); await page.get_by_role('button', name='🧩 Convertir').click(); await page.wait_for_timeout(500)
        before = await page.locator('.t2p-cell.none').count()
        seek = page.get_by_role('button', name='🤖 Buscar por significado (IA)')
        if before and await seek.count():
            t = time.time()
            # Un guardado puede volver a pintar la pantalla y soltar el botón justo al pulsarlo.
            for attempt in range(4):
                try:
                    await seek.click(timeout=8000)
                    break
                except Exception:
                    if attempt == 3: raise
                    await page.wait_for_timeout(400)
            for _ in range(240):
                await page.wait_for_timeout(1000)
                if await page.get_by_role('button', name='🤖 Pensando…').count() == 0: break
            after = await page.locator('.t2p-cell.none').count()
            print(f'Búsqueda por significado ({time.time() - t:.0f} s): palabras sin pictograma {before} → {after} · aviso: {" | ".join(await page.locator(".toast").all_inner_texts())} · IA: {await page.evaluate("window.__pmLastMeaning")}')
        else: print('Búsqueda por significado: todas las palabras ya tenían pictograma', before)
        print('OK IA real en la tablet: descarga, generación, guardado y funcionamiento sin conexión')
        # Modelo de más calidad (4B): se cambia y se genera una historia. Informa, no hace fallar la prueba.
        try:
            await page.evaluate("location.hash='#/assistant'"); await page.wait_for_selector('section[aria-label="Estado de la IA"]'); await page.wait_for_timeout(800)
            page.once('dialog', lambda d: None)
            await page.get_by_role('button', name='🔁 Cambiar de modelo').click(); await page.locator('dialog').get_by_role('button', name='Cambiar', exact=True).click()
            try: await page.get_by_label('Modelo de IA').wait_for(timeout=60000)
            except Exception:
                print('Estado tras cambiar:', (await page.locator('section[aria-label="Estado de la IA"]').inner_text())[-300:], '· dialogos:', await page.locator('dialog').count(), '· meta:', await page.evaluate("import('./js/core/store.js').then(({store})=>store.meta.ai)")); raise
            await page.get_by_label('Modelo de IA').select_option('calidad')
            t0 = time.time(); await page.get_by_role('button', name='⬇️ Descargar el modelo').click()
            if await wait_ready(page, errs, 8 * 60):
                print(f'Más calidad (4B): descarga y carga {time.time() - t0:.0f} s')
                S4 = page.locator('section[aria-label="Historia social"]')
                await S4.locator('textarea').first.fill('ir al dentista'); t = time.time(); await S4.get_by_role('button', name='✨ Generar').click()
                await S4.locator('p.muted', has_text='Listo en').wait_for(timeout=7 * 60000)
                print(f'--- Historia con el modelo 4B ({time.time() - t:.0f} s):\n' + await S4.locator('textarea.ai-out').input_value() + '\n---')
            else: print('AVISO: el modelo 4B no terminó de descargarse en este equipo')
        except Exception as e: print('AVISO: prueba del modelo 4B no completada:', str(e)[:200])
        await ctx.close(); await b.close()

asyncio.run(main())

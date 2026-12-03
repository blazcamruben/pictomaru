"""Auditoría de calidad de PICTOMARU: accesibilidad, pantallas descuadradas y velocidad en una tablet lenta.

Uso:  npm run android:prepare
      python3 tests/e2e/audit.py [--chrome /ruta/chrome] [--strict]
Recorre todas las pantallas en tres temas (claro, oscuro, alto contraste), en tablet y móvil, con el texto normal y al
160 %, y comprueba de forma automática:
  - nombre accesible en botones, enlaces y campos; imágenes con texto alternativo; un título h1 por pantalla
  - contraste del texto (WCAG AA: 4,5:1, o 3:1 en texto grande)
  - tamaño de las zonas táctiles (mínimo 44 × 44 px, el de WCAG 2.5.5 y Android)
  - nada se sale por los lados (sin desplazamiento horizontal) y sin identificadores repetidos
  - errores de JavaScript
  - tiempo en dibujar cada pantalla con la CPU 6 veces más lenta (tablet modesta)
Escribe tests/e2e/resultados/auditoria.json. Con --strict termina con error si encuentra algún problema.
"""
import asyncio, json, os, sys, threading, functools, http.server, socketserver, argparse, time
from playwright.async_api import async_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--chrome', default=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'))
ap.add_argument('--out', default=os.path.join(ROOT, 'tests', 'e2e', 'resultados'))
ap.add_argument('--strict', action='store_true')
ap.add_argument('--only', default='')
ap.add_argument('--url', default='')   # compatibilidad: se sirve www/ por sí misma
args = ap.parse_args()
os.makedirs(args.out, exist_ok=True)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=os.path.join(ROOT, 'www')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://localhost:{srv.server_address[1]}/index.html'
STORE = "import('./js/core/store.js').then(({store})=>{%s})"

async def sin_aviso_de_version(ctx):
    """Esta rama puede ir por detrás de la publicada. El aviso rehace la pantalla y se lleva el foco."""
    async def bloquear(route):
        await route.abort()
    await ctx.route('https://api.github.com/**', bloquear)

ROUTES = ['spaces', 'home', 'assistant', 'communicate', 'agenda', 'routines', 'routines/play/r-manos', 'link', 'account', 'textpicto', 'calm', 'tales', 'lists/', 'passport', 'countdown', 'timer',
          'games', 'games/memory', 'games/match', 'games/sequence', 'games/categories', 'games/emotions', 'games/reading', 'games/name', 'games/syll',
          'emotions', 'stories', 'stories/read/st-medico', 'practice', 'practice/pan', 'help', 'choices', 'motivation', 'panel', 'diary',
          'assembly/aula-auditoria', 'transfer', 'print', 'stats/todos', 'class', 'profiles', 'settings']

CHECK_JS = r"""() => {
  const out = { unnamed: [], noalt: [], contrast: [], small: [], overflow: [], dupIds: [], dialogs: [], h1: 0 };
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !e.closest('[hidden],[inert],[aria-hidden=true]'); };
  const desc = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' «' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '»').replace(/\s+/g, ' ');
  const name = e => {
    if (e.getAttribute('aria-label')?.trim()) return true;
    const lb = e.getAttribute('aria-labelledby'); if (lb && lb.split(/\s+/).some(i => document.getElementById(i)?.textContent.trim())) return true;
    if (e.id && document.querySelector('label[for="' + CSS.escape(e.id) + '"]')?.textContent.trim()) return true;
    if (e.closest('label')?.textContent.trim()) return true;
    if (e.title?.trim()) return true;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName)) return ['submit', 'button', 'reset'].includes(e.type) && e.value.trim();
    if (e.textContent.trim()) return true;
    return [...e.querySelectorAll('img[alt]')].some(i => i.alt.trim());
  };
  const root = document.body;
  for (const e of root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], summary')) {
    if (!vis(e)) continue;
    if (!name(e)) out.unnamed.push(desc(e));
    // zona táctil: el propio control o su etiqueta (casillas dentro de <label>)
    const t = e.closest('label') || e, r = t.getBoundingClientRect();
    const inline = e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.parentElement && /^(P|LI|SPAN|SMALL|TD)$/.test(e.parentElement.tagName);
    if (!inline && (r.width < 44 || r.height < 44) && !e.closest('.skip-link') && !e.classList.contains('visually-hidden')) out.small.push(desc(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  }
  for (const i of root.querySelectorAll('img')) if (vis(i) && !i.hasAttribute('alt') && !i.closest('[aria-hidden=true]')) out.noalt.push((i.src || '').slice(-40));
  out.h1 = [...document.querySelectorAll('h1')].filter(vis).length;
  out.dialogs = [...document.querySelectorAll('dialog[open]')].filter(d => !d.getAttribute('aria-labelledby') && !d.getAttribute('aria-label')).map(() => 'diálogo sin título');
  const ids = {}; for (const e of document.querySelectorAll('[id]')) ids[e.id] = (ids[e.id] || 0) + 1;
  out.dupIds = Object.entries(ids).filter(([, n]) => n > 1).map(([k]) => k);
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W + 1) {
    for (const e of root.querySelectorAll('main *, header *, nav *')) { if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.right > W + 1 && !e.closest('[style*="overflow"], .scroll-x, .tabs, .cat-tabs, .cats')) { out.overflow.push(desc(e) + ' hasta ' + Math.round(r.right) + 'px'); if (out.overflow.length > 4) break; } }
    if (!out.overflow.length) for (const e of root.querySelectorAll('main *')) { if (vis(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.getBoundingClientRect().left + e.scrollWidth > W + 1) { out.overflow.push('texto que se sale: ' + desc(e)); if (out.overflow.length > 4) break; } }
    if (!out.overflow.length) out.overflow.push('página de ' + document.documentElement.scrollWidth + 'px en ' + W + 'px');
  }
  // contraste
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1]; };
  const bgOf = e => {
    const stack = [];
    for (let n = e; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) return null;   // texto sobre imagen: no se puede calcular
      if (/gradient/.test(s.backgroundImage)) { const cs = s.backgroundImage.match(/rgba?\([^)]+\)/g); if (cs) { stack.push(parse(cs[0])); break; } }
      const c = parse(s.backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; }
    }
    let bg = [255, 255, 255, 1]; for (let i = stack.length - 1; i >= 0; i--) bg = blend(stack[i], bg); return bg;
  };
  const seen = new Set();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const tn = w.currentNode, txt = tn.nodeValue.trim(); if (!txt || !/[A-Za-zÁÉÍÓÚáéíóúñÑ0-9]/.test(txt)) continue;
    const e = tn.parentElement; if (!e || seen.has(e) || !vis(e) || e.closest('svg, option, [aria-hidden=true]')) continue; seen.add(e);
    if (e.closest('button:disabled, input:disabled, [aria-disabled=true]')) continue;   // texto desactivado: WCAG no lo exige
    const s = getComputedStyle(e); let fg = parse(s.color); if (!fg) continue;
    const bg = bgOf(e); if (!bg) continue;
    fg = blend([fg[0], fg[1], fg[2], fg[3] * Number(s.opacity || 1)], bg);
    const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700, large = px >= 24 || (bold && px >= 18.66);
    if (ratio < (large ? 3 : 4.5)) out.contrast.push(desc(e) + ' ' + ratio.toFixed(2) + ':1 (' + s.color + ' sobre rgb(' + bg.slice(0, 3).map(Math.round) + '))');
  }
  return out;
}"""

async def keyboard_checks(browser):
    """Uso con teclado, mando o pulsador (que en Android se comportan como el tabulador) y avisos para TalkBack."""
    out = {}
    ctx = await browser.new_context(viewport={'width': 1280, 'height': 800}, locale='es-ES')
    await sin_aviso_de_version(ctx)
    await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{}); window.__pictomaruNoIncludedVoice=true; window.__spoken=[]; document.addEventListener('pictomaru:spoken',e=>__spoken.push(e.detail&&e.detail.text));")
    page = await ctx.new_page(); await page.goto(BASE); await page.wait_for_selector('#main[data-screen]')
    if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(300)
    # 1) foco visible en todo lo que se alcanza con el tabulador en el inicio
    invisible, reached = [], 0
    await page.evaluate("document.activeElement && document.activeElement.blur()")
    for _ in range(40):
        await page.keyboard.press('Tab')
        info = await page.evaluate("""() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e);
          const ring = (parseFloat(s.outlineWidth) >= 2 && s.outlineStyle !== 'none') || (s.boxShadow && s.boxShadow !== 'none');
          return { d: e.tagName + ' «' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 25) + '»', ring }; }""")
        if not info: continue
        reached += 1
        if not info['ring']: invisible.append(info['d'])
    out['foco_visible'] = {'ok': not invisible, 'detalle': f'{reached} paradas con el tabulador; sin indicador de foco: {sorted(set(invisible))[:6]}'}
    # 2) al cambiar de pantalla, el foco va al título (TalkBack anuncia dónde se está)
    await page.evaluate("location.hash='#/agenda'"); await page.wait_for_timeout(500)
    act = await page.evaluate("(() => { const e = document.activeElement; return e ? e.tagName + ' ' + (e.textContent || '').trim().slice(0, 30) : '' })()")
    out['foco_al_titulo'] = {'ok': act.startswith('H1'), 'detalle': act}
    # 3) comunicador manejable con teclado: pictograma con Intro y la frase se dice
    await page.evaluate("location.hash='#/communicate'"); await page.wait_for_timeout(500)
    await page.locator('#board .picto').first.focus(); await page.keyboard.press('Enter'); await page.wait_for_timeout(200)
    words = await page.locator('.sentence .sword').count()
    await page.get_by_role('button', name='Decir la frase').focus(); await page.keyboard.press('Enter'); await page.wait_for_timeout(300)
    spoken = await page.evaluate("__spoken.slice(-1)[0] || ''")
    out['comunicar_con_teclado'] = {'ok': words >= 1 and bool(spoken), 'detalle': f'palabras={words}; dicho="{spoken}"'}
    # 4) diálogos: el foco entra, Escape cierra y el foco vuelve al botón que lo abrió
    await page.evaluate("location.hash='#/help'"); await page.wait_for_timeout(400)
    await page.evaluate("""() => { const b = document.createElement('button'); b.id = 'abrir-prueba'; b.textContent = 'Abrir'; document.body.append(b);
      b.onclick = () => import('./js/core/ui.js').then(u => u.confirmDialog('Prueba', 'Texto', 'Vale')); }""")
    await page.locator('#abrir-prueba').focus(); await page.keyboard.press('Enter'); await page.wait_for_selector('dialog[open]', timeout=5000); await page.wait_for_timeout(200)
    inside = await page.evaluate("!!document.activeElement.closest('dialog')")
    await page.keyboard.press('Escape'); await page.wait_for_timeout(300)
    gone = await page.locator('dialog').count() == 0
    back = await page.evaluate("document.activeElement && document.activeElement.id")
    out['dialogos'] = {'ok': inside and gone and back == 'abrir-prueba', 'detalle': f'foco dentro={inside}; Escape cierra={gone}; foco vuelve a={back!r}'}
    # 5) los avisos se anuncian (zona viva) y la página declara el idioma
    live = await page.evaluate("(() => { const t = document.getElementById('toast'); return t && (t.getAttribute('role') === 'status' || t.getAttribute('aria-live')) ? 1 : 0 })()")
    lang = await page.evaluate("document.documentElement.lang")
    out['avisos_e_idioma'] = {'ok': bool(live) and lang.startswith('es'), 'detalle': f'zona viva={bool(live)}; idioma="{lang}"'}
    await ctx.close()
    return out

async def big_profile(browser):
    """Rendimiento con un perfil grande: 40 categorías × 100 pictogramas y 60 fotos."""
    ctx = await browser.new_context(viewport={'width': 1280, 'height': 800}, locale='es-ES')
    await sin_aviso_de_version(ctx)
    await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{}); window.__pictomaruNoIncludedVoice=true;")
    pg = await ctx.new_page(); await pg.goto(BASE); await pg.wait_for_selector('#main[data-screen]')
    if await pg.get_by_role('button', name='Saltar asistente').count(): await pg.get_by_role('button', name='Saltar asistente').first.click(); await pg.wait_for_timeout(300)
    await pg.evaluate("import('./js/core/auth.js').then(({auth})=>auth.enterWithoutPin())")
    res = await pg.evaluate("""(async()=>{
          const {store}=await import('./js/core/store.js'); const d=store.data;
          const c=document.createElement('canvas'); c.width=c.height=400; const g=c.getContext('2d');
          const refs=[]; for(let i=0;i<60;i++){ g.fillStyle='hsl('+i*6+',70%,60%)'; g.fillRect(0,0,400,400); g.fillStyle='#000'; g.font='120px sans-serif'; g.fillText(i,100,250); refs.push(await store.putMedia(c.toDataURL('image/jpeg',0.8),'img')); }
          while (d.board.length < 40) d.board.push({id:'perf'+d.board.length,name:'Prueba '+d.board.length,emoji:'📁',items:[]});
          for (const cat of d.board.slice(-26)) for (let i=cat.items.length;i<100;i++) cat.items.push({id:cat.id+'-'+i,label:'Palabra '+i,text:'Palabra '+i,emoji:'🔤',img:i%5===0?refs[i%60]:'',level:1,pos:'sustantivo'});
          const t=performance.now(); store.save(); await store.flush(); const save=performance.now()-t;
          const t2=performance.now(); await store.snapshot('prueba'); const snap=performance.now()-t2;
          const t3=performance.now(); const json=JSON.stringify(await store.exportBackup()); const exp=performance.now()-t3;
          return {items:d.board.reduce((a,c)=>a+c.items.length,0), save, snap, exp, exportMB: json.length/1e6};
        })()""")
    await pg.evaluate("location.hash='#/home'"); await pg.wait_for_timeout(200)
    t = time.time(); await pg.evaluate("location.hash='#/communicate'"); await pg.wait_for_selector('#board .picto'); render = (time.time() - t) * 1000
    sw = []
    for i in range(5):
        tabs = pg.locator('.cats [role=tab]'); n = await tabs.count()
        t = time.time(); await tabs.nth(n - 1 - i).click(); await pg.wait_for_timeout(16); await pg.evaluate("new Promise(r=>requestAnimationFrame(()=>r()))"); sw.append((time.time() - t) * 1000)
    t = time.time(); await pg.reload(); await pg.wait_for_selector('#main[data-screen]'); boot = (time.time() - t) * 1000
    res.update({'renderComunicarMs': round(render), 'cambioCategoriaMs': round(max(sw)), 'arranqueMs': round(boot)})
    await ctx.close()
    res = {k: round(v, 1) if isinstance(v, float) else v for k, v in res.items()}
    res['ok'] = res['renderComunicarMs'] < 3000 and res['cambioCategoriaMs'] < 1000 and res['arranqueMs'] < 5000 and res['save'] < 2000
    return res

async def main():
    report = {'pantallas': {}, 'tiempos': {}, 'errores_js': []}
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
        configs = [('tablet-claro', (1280, 800), "theme:'light',contrast:false,textScale:1"),
                   ('tablet-oscuro', (1280, 800), "theme:'dark',contrast:false,textScale:1"),
                   ('tablet-contraste', (1280, 800), "theme:'light',contrast:true,textScale:1"),
                   ('movil-claro-texto160', (360, 740), "theme:'light',contrast:false,textScale:1.6"),
                   ('movil-oscuro', (360, 740), "theme:'dark',contrast:false,textScale:1"),
                   # letra más ancha que la de este equipo (otras tablets traen otras fuentes): espaciado extra
                   ('movil-texto160-letra-ancha', (360, 740), "theme:'light',contrast:false,textScale:1.6")]
        for cname, vp, sets in configs:
            if args.only and args.only not in cname: continue
            ctx = await browser.new_context(viewport={'width': vp[0], 'height': vp[1]}, locale='es-ES')
            await ctx.add_init_script("try{localStorage.setItem('pictomaru-tour-v1','1')}catch(e){}; window.speechSynthesis&&(speechSynthesis.speak=()=>{}); window.__pictomaruNoIncludedVoice=true;")
            await sin_aviso_de_version(ctx)
            if 'letra-ancha' in cname: await ctx.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='body *{letter-spacing:.08em!important}';document.head.append(s)})")
            page = await ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
            await page.goto(BASE); await page.wait_for_selector('#main[data-screen]')
            if await page.get_by_role('button', name='Saltar asistente').count(): await page.get_by_role('button', name='Saltar asistente').click(); await page.wait_for_timeout(300)
            await page.evaluate(STORE % ("Object.assign(store.settings,{%s}); store.save(); return import('./js/main.js').then(m=>m.applySettings&&m.applySettings());" % sets))
            await page.evaluate("(async()=>{const {auth}=await import('./js/core/auth.js'); auth.enterWithoutPin(); const {store}=await import('./js/core/store.js'); await store.saveClass({id:'aula-auditoria',name:'Aula de prueba',students:[store.meta.active]})})()"); await page.wait_for_timeout(200)
            cdp = await ctx.new_cdp_session(page) if cname == 'tablet-claro' else None
            for r in ROUTES:
                await page.evaluate("location.hash='#/help'" if r != 'help' else "location.hash='#/home'"); await page.wait_for_timeout(250)
                if cdp: await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 6})
                t0 = time.perf_counter()
                await page.evaluate("location.hash='#/%s'" % r)
                await page.evaluate("s => new Promise(res => { const t = Date.now(); (function f() { if (document.querySelector('#main')?.dataset.screen === s || Date.now() - t > 15000) requestAnimationFrame(() => requestAnimationFrame(res)); else setTimeout(f, 10); })(); })", r.split('/')[0])
                ms = (time.perf_counter() - t0) * 1000
                if cdp: await cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1}); report['tiempos'][r] = round(ms)
                await page.wait_for_timeout(350)
                res = await page.evaluate(CHECK_JS)
                key = f'{cname}:{r}'
                probs = {k: v for k, v in res.items() if k != 'h1' and v}
                if res['h1'] != 1: probs['h1'] = f'{res["h1"]} títulos h1'
                if probs: report['pantallas'][key] = probs
                # Pantallas con pestañas: se revisa también cada pestaña
                ntabs = await page.locator('main .seg[role=tablist] [role=tab]').count()
                for ti in range(1, min(ntabs, 10)):
                    t = page.locator('main .seg[role=tablist] [role=tab]').nth(ti)
                    tname = (await t.inner_text()).strip()
                    await t.click(); await page.wait_for_timeout(300)
                    if await page.locator('dialog[open]').count():   # pestaña que pide clave de adulto: se cierra y se sigue
                        await page.keyboard.press('Escape'); await page.wait_for_timeout(200); continue
                    res = await page.evaluate(CHECK_JS)
                    probs = {k: v for k, v in res.items() if k != 'h1' and v}
                    if res['h1'] != 1: probs['h1'] = f'{res["h1"]} títulos h1'
                    if probs: report['pantallas'][f'{key}#{tname}'] = probs
                if ntabs > 1: await page.locator('main .seg[role=tablist] [role=tab]').first.click(); await page.wait_for_timeout(150)
            report['errores_js'] += [f'{cname}: {e}' for e in errs]
            await ctx.close()
        if not args.only or args.only == "teclado": report['teclado'] = await keyboard_checks(browser)
        if not args.only or args.only == "perfil": report['perfil_grande'] = await big_profile(browser)
        await browser.close()
    json.dump(report, open(os.path.join(args.out, 'auditoria.json'), 'w'), ensure_ascii=False, indent=2)
    # resumen
    tot = {}
    for key, probs in report['pantallas'].items():
        for k, v in probs.items(): tot[k] = tot.get(k, 0) + (len(v) if isinstance(v, list) else 1)
    slow = {r: ms for r, ms in report['tiempos'].items() if ms > 1000}
    print('Problemas por tipo:', json.dumps(tot, ensure_ascii=False))
    print('Pantallas con problemas:', len(report['pantallas']))
    for key, probs in list(report['pantallas'].items())[:12]:
        for k, v in probs.items(): print('  ·', key, k, '→', '; '.join(v[:3]) if isinstance(v, list) else v)
    print('Tiempos con CPU ×6 (ms):', json.dumps(report['tiempos']))
    print('Lentas (>1 s):', slow or 'ninguna')
    print('Errores JS:', report['errores_js'][:5] or 'ninguno')
    kb = report.get('teclado', {})
    for k, v in kb.items(): print(('✔ ' if v['ok'] else '✘ ') + k + ': ' + v['detalle'])
    big = report.get('perfil_grande')
    if big: print(('✔ ' if big['ok'] else '✘ ') + 'perfil grande: ' + json.dumps({k: v for k, v in big.items() if k != 'ok'}, ensure_ascii=False))
    sys.exit(1 if args.strict and (tot or slow or report['errores_js'] or any(not v['ok'] for v in kb.values()) or (big and not big['ok'])) else 0)

asyncio.run(main())

"""Auditoría automática de accesibilidad y rendimiento (Chrome sin interfaz).
Uso: npm run android:prepare && python3 tests/e2e/audit.py [--url http://localhost:8080/index.html]
Comprueba en cada pantalla: controles sin nombre accesible, imágenes sin alt, ids duplicados,
diálogos sin título, objetivos táctiles < 44 px, título de pantalla; y mide tiempos con un perfil grande."""
import asyncio, json, sys, os, argparse, time
from playwright.async_api import async_playwright
ap = argparse.ArgumentParser(); ap.add_argument('--url', default='http://localhost:8791/index.html'); ap.add_argument('--chrome', default='/usr/bin/google-chrome')
args = ap.parse_args()
SCREENS = ['home', 'communicate', 'agenda', 'routines', 'routines/play/r-manos', 'timer', 'games', 'games/memory', 'games/match', 'games/sequence', 'games/categories', 'games/emotions',
           'emotions', 'stories', 'stories/read/st-medico', 'practice', 'practice/pan', 'help', 'choices', 'motivation', 'panel', 'class', 'diary', 'assembly/aula-auditoria', 'transfer', 'games/reading', 'games/name', 'profiles', 'settings', 'welcome']
AUDIT = """() => {
  const vis = e => e.offsetParent !== null && !e.closest('[aria-hidden=true]');
  const name = e => (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || '').trim() || (e.labels && e.labels[0] && e.labels[0].textContent.trim()) || e.getAttribute('placeholder') || '';
  const ctr = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=tab], [role=radio], [role=switch]')].filter(vis);
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id); const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
  return {
    sinNombre: ctr.filter(e => !name(e) && !(e.type === 'checkbox' && e.closest('label'))).map(e => e.outerHTML.slice(0, 90)),
    imgSinAlt: [...document.querySelectorAll('main img')].filter(vis).filter(i => !i.hasAttribute('alt')).length,
    idsDuplicados: [...new Set(dup)],
    pequenos: ctr.filter(e => !e.matches('input[type=checkbox], input[type=range], .switch input, a.skip')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 44 || r.height < 44); }).map(e => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 30)),
    titulo: !!document.querySelector('main h1, main .page-title'),
    dialogosSinTitulo: [...document.querySelectorAll('dialog[open]')].filter(d => !d.getAttribute('aria-labelledby') && !d.getAttribute('aria-label')).length
  };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width': 1280, 'height': 800})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script("speechSynthesis.speak=()=>{}")
        await pg.goto(args.url); await pg.wait_for_timeout(800)
        if await pg.get_by_role('button', name='Saltar asistente').count(): await pg.get_by_role('button', name='Saltar asistente').first.click()
        await pg.evaluate("(async()=>{const {auth}=await import('./js/core/auth.js'); auth.enterWithoutPin(); const {store}=await import('./js/core/store.js'); await store.saveClass({id:'aula-auditoria',name:'Aula de prueba',students:[store.meta.active]})})()")
        problems = {}
        for sc in SCREENS:
            await pg.evaluate(f"location.hash='#/{sc}'"); await pg.wait_for_timeout(500)
            r = await pg.evaluate(AUDIT)
            bad = {k: v for k, v in r.items() if (v if k != 'titulo' else not v)}
            if bad: problems[sc] = bad
        # Rendimiento: perfil grande (40 categorías × 100 pictogramas, 60 fotos)
        t0 = time.time()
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
        print(json.dumps({'accesibilidad': problems, 'rendimiento': {k: round(v, 1) if isinstance(v, float) else v for k, v in res.items()}, 'errores': errs}, ensure_ascii=False, indent=1))
        await b.close()
        sys.exit(1 if problems or errs else 0)
asyncio.run(main())

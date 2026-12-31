import sys,asyncio
from playwright.async_api import async_playwright
async def main(u,out,w,h,m):
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        c=await b.new_context(viewport={'width':int(w),'height':int(h)},is_mobile=m=='m',has_touch=m=='m',reduced_motion='reduce'); g=await c.new_page(); g.on('pageerror',lambda e:print('error',str(e)[:300]))
        await g.goto('http://localhost:8089'+u); await g.wait_for_timeout(3500)
        H=await g.evaluate('document.documentElement.scrollHeight')
        for y in range(0,H,700): await g.evaluate(f'scrollTo(0,{y})'); await g.wait_for_timeout(120)
        await g.evaluate('scrollTo(0,0)'); await g.wait_for_timeout(1200); print(H, await g.evaluate('document.documentElement.scrollWidth')); await g.screenshot(path=out,full_page=True); await b.close()
asyncio.run(main(*sys.argv[1:]))

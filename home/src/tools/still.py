# the still pictures behind the living scene, taken from the scene itself so one melts into the other, on an ordinary night (Jan 20), plus the bus
import asyncio
from playwright.async_api import async_playwright
SHIFT="const D=Date,d=Date.parse('2027-01-20T20:00:00')-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+d)}static now(){return D.now()+d}};"
HIDE='#kite,#pencil,#tags,.hello,.top,.down,.shade,#door,.poster,#island::after,.skip{display:none!important}#sea{opacity:1!important}'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for n,w,h,s in (('island',1280,720,1.5),('island-tall',430,900,2),('bus',1500,1000,2)):
            c=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=s,reduced_motion='reduce'); await c.add_init_script(SHIFT); g=await c.new_page()
            await g.goto('http://localhost:8089/?pace=0'); await g.add_style_tag(content=HIDE); await g.wait_for_timeout(9000)
            if n=='bus': await g.evaluate("lab.go('glass')"); await g.wait_for_timeout(9000)
            await g.screenshot(path=f'/tmp/{n}.png'); await c.close()
        await b.close()
asyncio.run(main())
from PIL import Image
for n in ('island','island-tall'):
    im=Image.open(f'/tmp/{n}.png').convert('RGB'); im.save(f'/home/claude/claudeslab/home/{n}.jpg',quality=84,progressive=True,optimize=True); print(n,im.size)

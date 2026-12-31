import sys,asyncio
from playwright.async_api import async_playwright
# pages.py OUT W H M url url ... : side by side
async def main(out,w,h,m,urls):
    from PIL import Image
    w,h=int(w),int(h); ims=[]
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        c=await b.new_context(viewport={'width':w,'height':h},is_mobile=m=='m',has_touch=m=='m',reduced_motion='reduce'); g=await c.new_page()
        for i,u in enumerate(urls):
            await g.goto('http://localhost:8089'+u); await g.wait_for_timeout(1300); f=f'/tmp/pg{i}.png'; await g.screenshot(path=f); ims.append(Image.open(f).convert('RGB'))
        await b.close()
    o=Image.new('RGB',((w+10)*len(ims),h)); 
    for i,im in enumerate(ims): o.paste(im,((w+10)*i,0))
    if o.width>1990: o=o.resize((1990,int(o.height*1990/o.width)))
    o.save(out,quality=88)
asyncio.run(main(*sys.argv[1:5],sys.argv[5:]))

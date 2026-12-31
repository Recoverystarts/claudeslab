import asyncio
from playwright.async_api import async_playwright
svg=open('/home/claude/claudeslab/look/logo.svg').read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); g=await b.new_page()
        for s in (16,32,48,96,180,192,512):
            await g.set_viewport_size({'width':s,'height':s}); full=svg.replace('rx="14"','rx="0"') if s in(180,) else svg
            await g.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{s}px;height:{s}px}}</style>'+full); await g.screenshot(path=f'/home/claude/claudeslab/look/icon-{s}.png',omit_background=True)
        # maskable: room around it
        s=512; await g.set_viewport_size({'width':s,'height':s}); inner=svg.replace('<rect width="64" height="64" rx="14" fill="url(#n)"/>','')
        await g.set_content(f'<style>*{{margin:0}}body{{background:linear-gradient(#1b2f63,#0a1328);height:512px}}svg{{display:block;width:380px;height:380px;padding:66px}}</style>'+inner); await g.screenshot(path='/home/claude/claudeslab/look/icon-maskable-512.png')
        await b.close()
asyncio.run(main())
from PIL import Image
d='/home/claude/claudeslab/look/'
Image.open(d+'icon-48.png').save('/home/claude/claudeslab/favicon.ico',sizes=[(16,16),(32,32),(48,48)],append_images=[Image.open(d+'icon-16.png'),Image.open(d+'icon-32.png')])
o=Image.new('RGB',(900,520),(232,234,238)); o.paste((40,42,48),(0,400,900,520))
o.paste(Image.open(d+'icon-512.png').resize((380,380)),(10,10),Image.open(d+'icon-512.png').resize((380,380)))
o.paste(Image.open(d+'icon-maskable-512.png').resize((180,180)),(400,10))
x=400
for s in (16,32,48,96):
    im=Image.open(d+f'icon-{s}.png'); o.paste(im,(x,220),im); o.paste(im,(x,410),im); x+=s+24
im=Image.open(d+'icon-16.png').resize((128,128),0); o.paste(im,(700,220),im); o.save('/tmp/logo.png')

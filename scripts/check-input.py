"""Клавиатура, сенсорное управление и загрузка автономной сборки без сети."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=os.environ.get('GAME_URL','http://127.0.0.1:5173/')
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    errors=[]
    def monitor(page):
        page.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    def capture(name):
        if os.environ.get('INPUT_SCREENS'):
            t.screenshot(path=str(Path(os.environ['INPUT_SCREENS'])/(name+'.png')))
    def wait(key):
        t.wait_for_function("key=>window.game?.scene.isActive(key)&&game.scene.getScene(key).sys.settings.status===5",arg=key)
        assert not errors,errors
    t=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    monitor(t)
    t.goto(url)
    wait('Title')
    t.evaluate('window.scene=()=>game.scene.getScenes(true)[0]')
    cdp=t.context.new_cdp_session(t)
    def touch(event,*points):
        cdp.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=[
            dict(id=i+1,x=pt[0],y=pt[1]) for i,pt in enumerate(points)]))
    def center(selector):
        box=t.locator(selector).bounding_box()
        return (round(box['x']+box['width']/2),round(box['y']+box['height']/2))
    def scroll_help(rotated):
        panel=t.locator('#settings-panel')
        start=panel.evaluate('p=>p.scrollTop')
        x,y=center('#settings-panel')
        for i in range(-80,81,20):
            touch('touchStart' if i==-80 else 'touchMove', (x+i,y) if rotated else (x,y-i))
            t.wait_for_timeout(40)
        touch('touchEnd')
        t.wait_for_function("n=>document.querySelector('#settings-panel').scrollTop>n+50",arg=start,timeout=3000)
        assert t.evaluate('game.isPaused')
    def tap(code):
        t.locator('#touch-pad [data-code="'+code+'"]:visible').tap()
    def tap_game(x,y):
        r=t.locator('#game canvas').bounding_box()
        if t.evaluate("document.getElementById('game-shell').classList.contains('mobile-portrait')"):
            u,v=1-y/180,x/320
        else:
            u,v=x/320,y/180
        t.touchscreen.tap(r['x']+u*r['width'],r['y']+v*r['height'])
    def check_bounds():
        assert t.evaluate("""()=>{
          const controls=[...document.querySelectorAll('#touch-dpad,#touch-pad button')].filter(b=>b.offsetWidth);
          const game=document.querySelector('#game canvas').getBoundingClientRect();
          return Math.abs(game.width-innerWidth)<2 && Math.abs(game.height-innerHeight)<2 &&
            Math.abs(game.left)<2 && Math.abs(game.top)<2 && controls.every(b=>{
            const r=b.getBoundingClientRect();
            return r.x>=0&&r.y>=0&&r.width>=44&&r.height>=44&&r.right<=innerWidth&&r.bottom<=innerHeight&&
              b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          })
        }""")
    t.wait_for_timeout(650)
    t.locator('#settings-toggle').tap()
    t.locator('#controls-help summary').tap()
    t.wait_for_function('()=>game.isPaused')
    assert t.evaluate('''()=>{
      const help=document.querySelector('#controls-help');
      const panel=document.querySelector('#settings-panel');
      const r=panel.getBoundingClientRect();
      return help.open && r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        panel.scrollHeight>panel.clientHeight && panel.scrollWidth<=panel.clientWidth;
    }''')
    # Название испытания и нужные клавиши должны быть видны в одном абзаце.
    paragraphs=t.locator('#controls-help p').all_inner_texts()
    trials=t.evaluate("""async()=>Object.values((await import('/src/data/combat.ts')).trials).map(([name])=>name)""")
    for name in trials:
        assert any(name in line for line in paragraphs),name
    for name,keys in [
        ('Скачка',['пробел','↑','прыгнуть']), ('Печать',['пробел']),
        ('Перевод стрелок',['↑','↓']), ('Рыбалка',['пробел','подсечь','Esc','удочку']),
        ('У моста',['←','→','пробел','билет']), ('Выбор героя',['↓','пробел','редактор']),
        ('Перед боем в редакторе',['1','2','3','Esc','F2']),
    ]:
        assert any(name in line and all(k in line for k in keys) for line in paragraphs),(name,keys)
    capture('controls')
    scroll_help(rotated=True)
    t.locator('#settings-toggle').tap()
    t.wait_for_function('()=>!game.isPaused')
    capture('title')
    check_bounds()
    tap('Space')
    wait('Intro')
    t.wait_for_timeout(600)
    capture('portrait')
    check_bounds()
    assert t.evaluate("()=>!document.fullscreenEnabled || !!document.fullscreenElement")
    t.keyboard.down('Escape')
    t.wait_for_function('()=>scene().escAt>0')
    t.evaluate("game.events.emit('blur')")
    t.keyboard.up('Escape')
    assert t.evaluate('scene().escAt===0')
    # Первый тап включает полноэкранный режим. Chromium меняет размер только после выхода.
    t.evaluate("async()=>{if(document.fullscreenElement)await document.exitFullscreen()}")
    t.wait_for_function('()=>!document.fullscreenElement')
    t.set_viewport_size({'width':844,'height':390})
    t.wait_for_timeout(900)
    wait('Intro')
    check_bounds()
    capture('landscape')
    t.locator('#settings-toggle').tap()
    t.locator('#controls-help summary').tap()
    t.wait_for_function('()=>game.isPaused')
    scroll_help(rotated=False)
    t.locator('#settings-toggle').tap()
    t.wait_for_function('()=>!game.isPaused')
    t.keyboard.down('Escape')
    wait('Question')
    t.keyboard.up('Escape')
    t.wait_for_timeout(700)
    tap('Space')
    tap('Space')
    wait('Select')
    t.wait_for_timeout(400)
    check_bounds()
    capture('select')
    tap_game(53,78)
    wait('Detail')
    t.wait_for_timeout(400)
    capture('detail')
    tap_game(136,160)
    wait('Map')
    t.wait_for_function('()=>scene().dialog.active')
    t.keyboard.down('Space')
    t.wait_for_timeout(120)
    t.keyboard.down('Space')
    t.keyboard.up('Space')
    t.wait_for_timeout(120)
    assert t.evaluate('scene().dialog.idx===0 && scene().dialog.tw.done')
    for _ in range(16):
        if not t.evaluate('scene().dialog.active'):break
        tap('Space')
    t.wait_for_function('()=>!scene().busy')
    t.wait_for_timeout(300)
    check_bounds()
    capture('map')
    tap_game(195,9)
    wait('Journal')
    tap_game(257,10)
    wait('Map')
    tap_game(51,60)
    wait('Album')
    tap_game(257,20)
    wait('Map')
    tap_game(45,168)
    wait('LocationIntro')
    tap('Space')
    wait('Opushka')
    t.wait_for_function('()=>scene().dialog.active')
    capture('opushka')
    for _ in range(16):
        if not t.evaluate('scene().dialog.active'):break
        tap('Space')
    t.wait_for_timeout(450)
    capture('walk')
    check_bounds()
    x,y=center('#touch-dpad')
    before=t.evaluate('scene().nika.x')
    touch('touchStart',(x,y))
    touch('touchMove',(x+32,y))
    t.wait_for_function('x=>scene().nika.x>x+3',arg=before,timeout=3500)
    touch('touchMove',(x+25,y+25))
    t.wait_for_function("()=>scene().held.has('down') && scene().held.has('right')")
    touch('touchEnd')
    t.wait_for_function('()=>!scene().held.size',timeout=3500)
    # Два пальца в бою. Джойстик ведёт Искру, правая кнопка удерживает точный шаг.
    t.evaluate("()=>{scene().scene.start('Battle',{enemy:'scarecrow',training:true,returnTo:'Opushka'})}")
    wait('Battle')
    t.wait_for_function("()=>scene().mode==='text'||scene().mode==='dialog'")
    t.evaluate("()=>{scene().touchOverlay=undefined;scene().mode='dodge';scene().focus=2}")
    t.wait_for_selector('#touch-pad[data-mode=dodge]')
    check_bounds()
    x,y=center('#touch-dpad')
    a,b=center('[data-code=KeyC]')
    touch('touchStart',(x+32,y))
    touch('touchStart',(x+32,y),(a,b))
    t.wait_for_function("()=>scene().held.has('right') && scene().held.has('slow')")
    capture('two-fingers')
    touch('touchCancel')
    t.wait_for_function('()=>!scene().held.size',timeout=3500)
    # После поворота во время боя координаты пальцев меняются вместе с холстом.
    t.set_viewport_size({'width':390,'height':844})
    t.wait_for_timeout(650)
    check_bounds()
    x,y=center('#touch-dpad')
    a,b=center('[data-code=KeyC]')
    touch('touchStart',(x,y+32))
    touch('touchStart',(x,y+32),(a,b))
    t.wait_for_function("()=>scene().held.has('right') && scene().held.has('slow')",timeout=3500)
    touch('touchEnd')
    t.wait_for_function('()=>!scene().held.size',timeout=3500)
    assert not errors,errors
    print('Touch, rotation, keyboard, new game, album, journal, joystick and multitouch OK',flush=True)
    t.close()
    # У production-версии нет window.game. Смотрим на холст и подписи.
    t=browser.new_page(viewport={'width':960,'height':540},offline=True)
    monitor(t)
    failed=[]
    t.on('requestfailed',lambda req:failed.append(req.url[:120]))
    t.goto(Path('dist/game.html').resolve().as_uri())
    t.wait_for_selector('#game canvas')
    t.wait_for_timeout(2200)
    capture('offline')
    for _ in range(12):
        if t.locator('#touch-caption').text_content():break
        t.keyboard.press('Enter')
        t.wait_for_timeout(650)
    assert t.locator('#touch-caption').text_content()
    assert not failed and not errors,(failed,errors)
    print('Standalone offline intro OK',flush=True)
    browser.close()

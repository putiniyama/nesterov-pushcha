"""Проверка режима редактора в изолированном профиле локального Vite."""
from playwright.sync_api import sync_playwright
import os
from pathlib import Path

with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    t=browser.new_page(viewport={'width':960,'height':540})
    errors=[]
    t.on('pageerror',lambda e:(errors.append(str(e)),print(e,flush=True)))
    t.goto(os.environ.get('GAME_URL','http://127.0.0.1:5173/'))
    t.wait_for_function("()=>window.game?.scene.isActive('Title')")
    t.keyboard.press('Enter')
    t.wait_for_function("()=>game.scene.isActive('Intro')")
    t.evaluate("""async()=>{
        const src=performance.getEntriesByType('resource').find(r=>r.name.includes('/state/storage.ts')).name;
        const {Session, Storage, Slots}=await import(src);
        const {newGame,newMeta}=await import('/src/state/GameState.ts');
        const original=newGame('nika',newMeta());
        original.flags.push('normal_game');
        Storage.save(original); Slots.save(1,original); Storage.saveMeta(newMeta());
        window.before=JSON.stringify(localStorage);
        window.session=Session;
        window.scene=()=>game.scene.getScenes(true)[0];
        scene().scene.start('Select');
    }""")
    def wait(k):
        t.wait_for_function("k=>game.scene.isActive(k)&&scene().sys.settings.status===5&&!scene().leaving",arg=k)
        assert not errors, errors
    def shot(name):
        if os.environ.get('EDITOR_SCREENS'):
            t.wait_for_timeout(530)
            t.screenshot(path=str(Path(os.environ['EDITOR_SCREENS'])/(name+'.png')))
    def click(x,y):
        t.mouse.click(x*3,y*3)
    wait('Select')
    shot('roles')
    t.keyboard.press('ArrowDown')
    t.keyboard.press('Space')
    wait('Editor')
    click(40,45)
    shot('editor')
    click(213,48)
    assert t.evaluate('session.editor.role===1')
    for name in ['gallery','yard','stairs']:
        click(200,74)
        click(210,103)
        wait('Battle')
        assert t.evaluate("name=>scene().children.list.some(o=>o.texture?.key==='arena_'+name)",name)
        shot('floor-'+name)
        t.keyboard.press('Escape')
        wait('Editor')
    count=0
    for i,key in enumerate(['Opushka','Tower','Polyana','Ponds','Bridge']+['Journey']*4):
        click(54,31+i*14.7)
        click(216,30)
        wait(key)
        assert t.evaluate('i=>session.save.current===i && session.save.heroId==="tracker"',i)
        if i<4:
            t.wait_for_timeout(850)
            t.evaluate("""()=>{
                const c=scene();
                for(let n=0;n<40&&c.dialog.active;n++)c.dialog.handle('confirm');
                c.cameras.main.stopFollow();
            }""")
            shot('field'+str(i))
            for j,pos in enumerate([[(400,90),(654,90)],[(240,195),(240,90)],[(280,183)],[(280,166)]][i]):
                t.evaluate('p=>{scene().cameras.main.centerOn(...p)}',pos)
                shot('field'+str(i)+'-'+str(j))
        if i==0: click(176,11)
        else: t.keyboard.press('F2')
        wait('Editor')
        for j in range(1 if i in (0,8) else 3):
            for result,code in [('Пощада','2'),('Развеяно','3')]:
                click(195,102+j*15)
                wait('Battle')
                assert t.evaluate('i=>scene().chapterId===i && !!scene().editorChoice',i)
                if i==0 and code=='2':
                    shot('garden')
                    click(160,149)
                else:t.keyboard.press(code)
                wait('Editor')
                assert result in t.evaluate('scene().status.text')
            count+=1
        print(key,i+1,count,flush=True)
    click(180,102)
    wait('Battle')
    t.keyboard.press('1')
    t.wait_for_function("()=>!scene().editorChoice && ['dialog','text'].includes(scene().mode)")
    t.keyboard.press('F2')
    wait('Editor')
    t.keyboard.press('Escape')
    wait('Select')
    assert t.evaluate('()=>!session.editor && JSON.stringify(localStorage)===before && session.save.flags.includes("normal_game")')
    assert count==23 and not errors
    browser.close()

"""Exercise a real choice under the project prefix at phone and desktop widths."""
import functools,threading,shutil,os,tempfile,json
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
slug=json.loads((root/'tool.json').read_text())['id']
cfg=json.loads((root/'collection.json').read_text())
out=root/'browser-checks'
out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as t, sync_playwright() as p:
    shutil.copytree(root/'dist',Path(t)/slug)
    http=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=t))
    threading.Thread(target=http.serve_forever,daemon=True).start()
    b=p.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None,args=['--disable-gpu'])
    for w in (320,390,1280):
        errors=[]
        tab=b.new_page(viewport={'width':w,'height':880})
        tab.on('pageerror',lambda e:errors.append(str(e)))
        tab.route('**/assets/tool-metrics.js',lambda route:route.fulfill(content_type='application/javascript',body=''))
        tab.goto(f'http://127.0.0.1:{http.server_port}/{slug}/#grid=GZ40&year=2026&view=guess')
        assert not errors,errors
        assert tab.locator('h1').is_visible()
        control=tab.locator('#'+cfg['selector'])
        result=tab.locator('#result')
        assert control.is_visible() and result.is_visible(),slug
        initial=result.inner_text().strip()
        assert initial and control.locator('option').count()>1,slug
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(slug,w,'initial')
        control.focus()
        before=control.evaluate('s=>s.selectedIndex')
        control.select_option(index=1 if before==0 else 0)
        tab.wait_for_function('s=>document.querySelector("#result").innerText.trim()!==s',arg=initial,timeout=3500)
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(slug,w,'selection')
        assert not errors,errors
        assert result.inner_text().strip() and 'NaN' not in result.inner_text()
        tab.locator('#choices button').last.press('Enter')
        assert 'You got it' in tab.inner_text('#finding')
        assert tab.locator('#calendar button').count()>=9
        assert 'June 6' in tab.inner_text('#timing')
        assert 'view=replay' in tab.url and 'guess=' not in tab.url
        tab.click('#forward')
        assert tab.is_hidden('#ocean') and tab.is_visible('#atlas svg')
        assert 'Revocation' in tab.inner_text('#event')
        assert tab.get_attribute('#read','href').endswith('0617-eng.html')
        tab.reload()
        tab.wait_for_selector('#atlas svg')
        assert 'Jun 17' in tab.inner_text('#event')
        assert tab.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        tab.click('#inspect')
        assert tab.input_value('#grid')=='GZ40' and '17' in result.inner_text()
        tab.select_option('#action','seasonal')
        assert tab.is_disabled('#export') and tab.is_disabled('#notice')
        tab.select_option('#action','revocation')
        assert tab.locator('#notice option').count()>=4
        with tab.expect_download() as download:
            tab.click('#export')
        records=download.value.path().read_text().splitlines()
        assert all('"GZ40","revocation"' in row for row in records[1:])
        tab.click('#follow')
        tab.wait_for_selector('#calendar button[aria-pressed="true"]')
        tab.click('#next-round')
        assert 'HE48' in tab.inner_text('#question')
        tab.click('#skip')
        assert tab.is_visible('#ocean') and tab.is_hidden('#atlas')
        tab.select_option('#area','GV38')
        tab.locator('#calendar button').filter(has_text='Oct 22').click()
        assert 'Planned revocation' in tab.inner_text('#event')
        assert not errors,errors
        tab.screenshot(path=out/f'{slug}-{w}.png')
        tab.close()
    b.close()
    http.shutdown()
print(slug,'browser checks passed')

from playwright.sync_api import sync_playwright
from pathlib import Path
import json, time

HOST = "https://beyondmarks.ai"
rows = []
def check(area, name, expected, fn):
    actual = 'Scenario failed before observation'
    try:
        actual = fn()
        assert actual == expected
        result = "PASS"
    except AssertionError:
        result = "FAIL"
    except Exception as exc:
        actual = str(exc).split("Call log:")[0][:350]
        result = "ERROR"
    rows.append(dict(area=area,name=name,expected=str(expected),actual=str(actual),status=result))
    print(len(rows)+(60 if len(rows)<=40 else 72),result,name,flush=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    page = browser.new_page()
    page.set_default_timeout(7000)
    page.goto(HOST+"/dashboard/labs",wait_until="domcontentloaded")
    def button(label):
        return page.get_by_role("button",name=label,exact=True)
    def guest():
        page.locator(".labs-wallet a").wait_for()
        return page.locator(".labs-wallet a").get_attribute("href")
    check("Live guest","Signed-out wallet links to sign-in","/?signin=1",guest)
    def guest_review():
        page.locator(".labs-action button").click()
        return page.locator(".labs-review[open]").get_by_role("link",name="Sign in to rent").get_attribute("href")
    check("Live guest","Guest can review a quote and gets sign-in action","/?signin=1",guest_review)
    check("Live API","Read rental without signing in",401,lambda:page.request.get(HOST+"/api/labs/rental").status)
    def real_capacity():
        reply=page.request.get(HOST+"/api/labs/availability?region=centralindia")
        return reply.ok and all(isinstance(reply.json()["slots"].get(p),int) for p in ["Basic","Standard","Performance"])
    check("Live API","Central India availability returns three numeric quotas",True,real_capacity)
    page.close()

    posts=[]
    def setup(state=None,width=390,credits=300,capacity=1,expired=False,fail_first=False,ttl=650000):
        global page
        if not page.is_closed():page.close()
        page=browser.new_page(viewport={"width":width,"height":800},reduced_motion="reduce")
        page.set_default_timeout(6500)
        posts.clear()
        r=dict(id="fixture",plan="Basic",region="centralindia",gb=64,rate=6,state=state,ip="192.0.2.1",expires=round(time.time()*1000)+(-5000 if expired else ttl),charged=12)
        if state=="queued":r.pop("expires")
        user={"id":"fixture","credits":credits}
        def account(route):route.fulfill(json={"user":user})
        def slots(route):route.fulfill(json={"region":"centralindia","slots":{p:capacity for p in ["Basic","Standard","Performance"]}})
        reads=[]
        def api(route):
            if route.request.method=="POST":
                posts.append(route.request.post_data_json)
                if fail_first=="post":
                    route.fulfill(status=503,json={"error":"Rental update temporarily unavailable."});return
            else:
                reads.append(1)
                if fail_first=="read" and len(reads)==1:
                    route.fulfill(status=503,json={"error":"Rental service unavailable."});return
            route.fulfill(json={"rental":r if state else None,"credits":credits})
        page.route("**/api/auth",account)
        page.route("**/api/labs/availability?*",slots)
        page.route("**/api/labs/rental",api)
        page.goto(HOST+"/dashboard/labs",wait_until="domcontentloaded")
        page.wait_for_function("document.querySelector('.labs-action button')?.disabled === false")
        if state and fail_first!="read":page.locator(".labs-session").wait_for()
        return reads
    def quote():
        page.locator(".labs-action button").click()
        return page.locator(".labs-review[open]")
    setup()
    check("Quote","Signed-in wallet shows available funds",True,lambda:"300 credits" in page.locator(".labs-wallet").inner_text())
    check("Quote","Default Basic 30-minute reservation","180 credits",lambda:quote().locator(".labs-reserve strong").inner_text())
    def included():
        page.get_by_text("Price breakdown",exact=True).click()
        return page.locator(".labs-reserve dl").inner_text().count("Included")
    check("Quote","Base disk has no upgrade fee",1,included)
    def choose_standard():
        button("Back to plans").click()
        page.locator(".labs-card").filter(has_text="Standard").first.click()
        return quote().locator(".labs-reserve strong").inner_text()
    check("Quote","Standard quote uses 14 credits per minute","420 credits",choose_standard)
    check("Quote","Start is disabled when quote exceeds balance",True,lambda:button("Insufficient credits").is_disabled())
    def upgraded():
        button("Back to plans").click()
        page.locator(".labs-disk").filter(has_text="256 GB").click()
        page.locator(".labs-time label").first.click()
        return quote().locator(".labs-reserve strong").inner_text()
    check("Quote","Standard with largest SSD for 15 minutes","255 credits",upgraded)
    check("Quote","Empty SSH key fails required field validation",False,lambda:page.locator("#labs-key").evaluate("e=>e.checkValidity()"))
    def local_validation():
        page.locator("#labs-key").fill("invalid key")
        button("Start rental").click()
        return len(posts)
    check("Quote","Invalid key stays local",0,local_validation)
    for action,trigger,confirmation,warning in [
        ("pause","Pause computer","Confirm pause","Paused time costs 0 credits"),
        ("end","End rental","End and delete files","permanently deletes")]:
        setup("ready",320 if action=="pause" else 1440)
        def open_warning():
            button(trigger).click()
            return page.locator("dialog.labs-confirm[open]").is_visible()
        check("Confirmation",trigger+" opens a modal",True,open_warning)
        d=page.locator("dialog.labs-confirm[open]")
        check("Confirmation",trigger+" explains the consequence",True,lambda:warning in d.inner_text())
        check("Confirmation",trigger+" starts with safe keyboard focus","Cancel",lambda:d.locator("button:focus").inner_text())
        def escape():
            page.keyboard.press("Escape")
            return [d.count(),len(posts)]
        check("Confirmation",trigger+" Escape dismisses without a request",[0,0],escape)
        def cancel():
            button(trigger).click();d.get_by_role("button",name="Cancel").click()
            return [len(posts),button(trigger).evaluate("e=>document.activeElement===e")]
        check("Confirmation",trigger+" Cancel restores focus without a request",[0,True],cancel)
        def confirm():
            button(trigger).click()
            with page.expect_request(lambda req:req.method=="POST" and req.url.endswith("/api/labs/rental")):
                d.get_by_role("button",name=confirmation).click()
            page.wait_for_timeout(150)
            return list(posts)
        check("Confirmation",trigger+" confirms exactly one action",[{"action":action,"id":"fixture"}],confirm)
    setup("paused",320)
    check("Countdown","Paused timer at phone width fits card",True,lambda:page.locator(".labs-session").evaluate("e=>e.scrollWidth<=e.clientWidth+1"))
    def ticking():
        before=page.get_by_role("timer").get_attribute("aria-label")
        page.wait_for_function("(v)=>document.querySelector('[role=timer]').ariaLabel!==v",arg=before,timeout=3000)
        return True
    check("Countdown","Time keeps counting down through pause",True,ticking)
    check("Countdown","Reduced motion disables flip animation","none",lambda:page.locator(".labs-clock-face").first.evaluate("e=>getComputedStyle(e,'::before').animationName"))
    check("Lifecycle UI","Paused state offers resume",True,lambda:button("Resume computer").is_visible())
    setup("paused",expired=True)
    check("Expiry","Expired countdown clamps to zero",["00","00"],lambda:page.locator(".labs-clock-face").all_inner_texts())
    check("Expiry","Resume unavailable after the displayed deadline",True,lambda:button("Resume computer").count()==0 or button("Resume computer").is_disabled())
    setup("queued")
    check("Lifecycle UI","Preparing a computer does not show a ready countdown",0,lambda:page.get_by_role("timer").count())
    check("Lifecycle UI","Preparing rental can be cancelled",True,lambda:button("End rental").is_visible())
    setup("ending")
    check("Lifecycle UI","Ending hides action triggers",0,lambda:page.locator(".labs-session button:visible").count())
    setup("closed")
    check("Lifecycle UI","Closed receipt shows settled credits",True,lambda:"12 credits charged" in page.locator(".labs-session").inner_text())
    setup("ready",fail_first="post")
    def failed_pause():
        button("Pause computer").click();button("Confirm pause").click()
        page.locator(".labs-options > [role=alert]").wait_for()
        return [page.locator(".labs-options > [role=alert]").inner_text(),button("Pause computer").is_enabled()]
    check("Recovery","Failed pause explains the error and permits retry",["Rental update temporarily unavailable.",True],failed_pause)
    reads=setup("ready",fail_first="read")
    def recovered():
        page.locator(".labs-session").wait_for(timeout=40000)
        return len(reads)>=2
    check("Recovery","First rental read fails; next poll recovers",True,recovered)
    check("Recovery","Recovered status clears the old service alert",0,lambda:page.locator(".labs-options > [role=alert]:visible").count())
    setup(capacity=0)
    check("Capacity UI","No quota shows waiting status","Waiting for capacity",lambda:page.locator(".labs-region-status[data-state=full]").inner_text())
    def full_block():
        d=quote();return d.locator("button[form=labs-launch]").is_disabled()
    check("Capacity UI","Start unavailable while region shows zero slots",True,full_block)
    def empty_search():
        button("Back to plans").click()
        page.locator(".labs-region-change").click()
        page.get_by_role("searchbox").fill("no matching location xyz")
        return page.get_by_text("No matching regions.",exact=True).is_visible()
    check("Regions","Unmatched region search gives an empty state",True,empty_search)
    assert len(rows)==40
    setup('paused',ttl=8000)
    def expires_while_open():
        resume=button('Resume computer')
        if not resume.is_enabled():return False
        page.wait_for_function("document.querySelector('.labs-session button:disabled') !== null",timeout=12000)
        return resume.is_disabled() and not posts
    check('Expiry regression','Deadline passes with paused card still open',True,expires_while_open)
    setup(capacity=None)
    def unknown_capacity():
        return quote().locator('button[form=labs-launch]').is_disabled()
    check('Capacity regression','Unknown quota prevents booking',True,unknown_capacity)
    def capacity_change(count):
        page.unroute('**/api/labs/availability?*')
        page.route('**/api/labs/availability?*',lambda r:r.fulfill(json={'region':'centralindia','slots':{'Basic':count,'Standard':1,'Performance':1}}))
        with page.expect_response(lambda r:'/api/labs/availability?' in r.url):
            page.evaluate("window.dispatchEvent(new Event('focus'))")
        page.wait_for_function("(count)=>document.querySelector('button[form=labs-launch]').disabled === (count === 0)",arg=count)
        return page.locator('button[form=labs-launch]').is_enabled()
    check('Capacity regression','Capacity returns with review open',True,lambda:capacity_change(1))
    check('Capacity regression','Region fills while review is open',False,lambda:capacity_change(0))
    def implicit_full():
        page.locator('#labs-key').fill('ssh-rsa example')
        page.locator('#labs-launch').evaluate('f=>f.requestSubmit()')
        page.wait_for_timeout(200)
        return len(posts)
    check('Capacity regression','Form submission while capacity is zero',0,implicit_full)
    reads=setup('ready',fail_first='post')
    def poll_after_action_error():
        button('Pause computer').click();button('Confirm pause').click()
        page.locator('.labs-options > [role=alert]').wait_for()
        n=len(reads)
        for _ in range(55):
            page.wait_for_timeout(200)
            if len(reads)>n:break
        return len(reads)>n and page.locator('.labs-options > [role=alert]').inner_text()=='Rental update temporarily unavailable.'
    check('Recovery regression','Successful poll preserves a failed action message',True,poll_after_action_error)
    setup(fail_first='post')
    d=quote();page.locator('#labs-key').fill('ssh-rsa example')
    def start_fails():
        button('Start rental').click()
        d.locator('[role=alert]').wait_for()
        page.wait_for_function("!document.querySelector('button[form=labs-launch]').disabled")
        return posts[-1]['requestId']
    def unchanged_retry():
        first=start_fails()
        return start_fails()==first
    check('Replay regression','Retry the same selection after a network error',True,unchanged_retry)
    def changed_retry():
        old=posts[-1]['requestId']
        button('Back to plans').click()
        page.locator('.labs-disk').filter(has_text='128 GB').click()
        quote()
        return start_fails()!=old and posts[-1]['gb']==128
    check('Replay regression','Edit storage after error and retry',True,changed_retry)
    browser.close()
assert len(rows)==48,len(rows)
Path(__file__).with_name("browser-results.json").write_text(json.dumps(rows,indent=2))
raise SystemExit(any(r["status"]!="PASS" for r in rows))

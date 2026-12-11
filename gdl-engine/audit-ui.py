"""Targeted RC7.2 audit through visible questionnaire/Overview controls only.
No code or answers are injected into the application; JS is used to read results.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os
html=(Path(__file__).resolve().parents[1]/'Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html').read_text()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=b.new_page(viewport={'width':390,'height':844},timezone_id='America/Chicago',reduced_motion='reduce');page.set_default_timeout(5000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def init(dob):
        global page
        page.close()
        page=b.new_page(viewport={'width':390,'height':844},timezone_id='America/Chicago',reduced_motion='reduce');page.set_default_timeout(5000);page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content(html,wait_until='domcontentloaded')
        page.locator('#dob').fill(dob)
        page.locator('.advanced-date summary').click();page.locator('#asof').fill('2026-12-08')
    def next(): page.locator('#questionNext').click()
    def history(kind,value):page.locator(f'[data-history="{kind}History"][data-value="{value}"]').click()
    def choose(kind,value):page.locator(f'[data-select="{kind}"][data-value="{value}"]').click()
    def answer_history(traffic=None):
        history('traffic','Yes' if traffic else 'No');history('alcohol','No')
        if traffic:page.locator('#traffic').fill(traffic)
        next()
    def get_state():
        page.wait_for_timeout(300)
        return page.evaluate('''()=>({structured:window.__gdlStructuredResult?.canCalculate ? {intermediate:{state:window.__gdlStructuredResult.intermediate.state,date:window.__gdlStructuredResult.intermediate.dateISO},full:{state:window.__gdlStructuredResult.full.state,date:window.__gdlStructuredResult.full.dateISO},next:window.__gdlStructuredResult.next?.name}:null, wizard:!document.getElementById('questionFlow').classList.contains('hidden'),step:document.querySelector('.question-step.active')?.dataset.step,error:document.getElementById('questionError').textContent,cardText:document.getElementById('permitMilestoneCard').innerText})''')
    findings=[]
    # Confirm the exact reapplication reapplication scenario through real user actions.
    init('2006-06-23');next();answer_history('2026-09-13');choose('privilegeStatus','none');next();choose('credential','Nondriver ID');next();page.locator('#credentialIssue').fill('2026-07-17');page.locator('#credentialExpiry').fill('2029-07-17');next()
    page.locator('#priorHeld + .simple-choice button').filter(has_text='Yes').click();page.locator('#priorCredentialType').select_option('Full License');page.locator('#priorCredentialIssue').fill('2025-07-11');page.locator('#priorLicenseExpiry').fill('2027-06-23');next()
    s=get_state(); assert s['structured']['intermediate']=={'state':'future','date':'2027-03-14'} and s['structured']['full']['date']=='2027-06-23',s
    findings.append({'id':'UI01','finding':'reapplication through actual questionnaire','result':'PASS','detail':s})
    # Changing credential type in overview must not reuse dates from a different document.
    page.locator('#applicantOverview > summary').click();page.get_by_role('button',name='Edit Most recent credential',exact=True).click();page.locator('.overview-item.is-editing select').select_option('Full License');s=get_state();findings.append({'id':'UI02','finding':'Changing credential type retains issue and expiry from prior Nondriver ID','result':'FLAG' if s['structured'] and s['structured']['full']['state']=='current' else 'CHECK','detail':{**s,'issue':page.locator('#credentialIssue').input_value(),'expiry':page.locator('#credentialExpiry').input_value()}})
    # Historical invalid issue date accepted through wizard.
    init('2010-10-05');next();answer_history();choose('privilegeStatus','none');next();choose('credential','Intermediate License');next();page.locator('#credentialIssue').fill('2025-10-05');page.locator('#credentialExpiry').fill('2027-10-05');next();s=get_state();findings.append({'id':'UI03','finding':'Underage issuance is not rejected in actual questionnaire','result':'FLAG' if s['structured'] else 'PASS','detail':s})
    # Suspension immediate follow-up placement, and preview despite incomplete reinstatement.
    init('2006-06-23');next();answer_history('2026-09-13');choose('privilegeStatus','suspended');page.wait_for_timeout(250);visible=page.locator('#restoreDate').is_visible();s=get_state();findings.append({'id':'UI04','finding':'Suspension selected but required reinstatement date deferred to last screen; preliminary permit card still suggests eligibility','result':'FLAG','detail':{**s,'restoreVisibleOnStatusScreen':visible}})
    # Existing valid Full License should not show a next issuance date and future record gate.
    init('2006-06-23');next();answer_history('2026-09-13');choose('privilegeStatus','none');next();choose('credential','Full License');next();page.locator('#credentialIssue').fill('2025-07-11');page.locator('#credentialExpiry').fill('2027-06-23');next();s=get_state();page.evaluate('buildPrintRecap()');txt=page.locator('#printRecap').text_content();findings.append({'id':'UI05','finding':'Current Full License with conviction is presented with lookback dates in print report','result':'FLAG' if 'Applicable GDL lookback end dates:' in txt else 'PASS','detail':{**s,'printedLookback':txt[txt.find('Applicable GDL lookback end dates:'):][:250] if 'Applicable GDL lookback end dates:' in txt else ''}})
    print(json.dumps({'browser':b.version,'findings':findings,'uncaughtErrors':errors},indent=2));b.close()

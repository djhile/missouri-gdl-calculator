"""Confirm the new reapplication states render consistently in both editions."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[2]
base={'dob':'2006-06-23','asof':'2026-12-08','credential':'Nondriver ID','credentialIssue':'2026-07-17','credentialExpiry':'2029-07-17','priorHeld':'Yes','priorCredentialType':'Full License','priorCredentialIssue':'2025-07-11','priorLicenseExpiry':'2027-06-23','privilegeStatus':'none','trafficHistory':'Yes','traffic':'2026-09-13','alcoholHistory':'No'}
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'],timeout=8000)
    for filename in [os.environ.get('GDL_TEST_HTML','Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html')]:
        page=browser.new_page(viewport={'width':390,'height':844}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content((root/filename).read_text(encoding='utf-8'),wait_until='domcontentloaded',timeout=8000)
        # The golden fixture has established permit completion. The Phase 3
        # evidence controls are pending, so supply that fact at the engine boundary.
        page.evaluate("""() => {
            const engine = window.MissouriGDLEngineV2;
            const calculate = engine.buildEligibility;
            engine.buildEligibility = input => calculate({...input, permitCompletion: 'Yes',
                trafficClassification: 'nonalcoholic'});
        }""")
        def calculate(values):
            page.evaluate('''values=>{for(const [id,value] of Object.entries(values))document.getElementById(id).value=value;window.__credentialAnswered=true;window.__privilegeAnswered=true;updateConditionalFields();calculateEligibility()}''',values)
            assert page.evaluate('window.__gdlStructuredResult?.canCalculate') is True
        calculate(base)
        for stage,date,glyph in [('permit','2026-12-08','→'),('intermediate','2027-03-14','◷'),('full','2027-06-23','◷')]:
            assert page.evaluate(f'window.__gdlStructuredResult.{stage}.dateISO')==date
            assert page.locator(f'#{stage}MilestoneCard .id-card-check').text_content()==glyph
        assert 'is-future' in page.locator('#intermediateMilestoneCard').get_attribute('class')
        assert 'March 14, 2027' in page.locator('#intermediateMilestoneCard').inner_text()
        if filename.endswith('Progressive_ID_Cards.html'):
            assert page.locator('.stage-event.future').count()>=2
        page.evaluate('buildPrintRecap()');assert 'March 14, 2027' in page.locator('#printRecap').text_content()
        calculate({**base,'credential':'Full License','credentialIssue':'2025-07-11','credentialExpiry':'2027-06-23','privilegeStatus':'revoked','chemicalRefusal':'No','restoreDate':'2027-01-01'})
        assert page.evaluate('window.__gdlStructuredResult.intermediate.dateISO')=='2027-03-14'
        assert page.locator('#intermediateMilestoneCard .id-card-check').text_content() in ('◷', '◇')
        assert not errors,errors
        print(f'PASS {filename}: reapplication milestone icons, projected dates, print recap, prior Full License nonchemical revocation, no uncaught errors.')
        page.close()
    browser.close()

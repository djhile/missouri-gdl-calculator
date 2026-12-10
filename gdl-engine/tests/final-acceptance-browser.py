"""End-to-end acceptance via actual controls; no direct injection of applicant answers."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import os
ROOT=Path(__file__).resolve().parents[2]
HTML=ROOT/os.environ.get('GDL_TEST_HTML','Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html')
URL=os.environ.get('GDL_TEST_URL','').rstrip('/')
if URL:
    URL += '/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':int(os.environ.get('GDL_TEST_WIDTH','390')),'height':844},reduced_motion='reduce',timezone_id='America/Chicago');page.set_default_timeout(4000)
    errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
    if URL:
        response=page.goto(URL,wait_until='domcontentloaded')
        assert response and response.ok and page.url.startswith('https://')
        assert 'RC1 Development Preview' in page.title()
        assert page.locator('meta[http-equiv="Content-Security-Policy"]').count()==1
    else:
        page.set_content(HTML.read_text(encoding='utf-8'),wait_until='domcontentloaded')
    def click(s): page.locator(s).click()
    def loss(value): click(f'[data-active-loss="{value}"]')
    def next_step(): click('#questionNext')
    def answer(field,value): click(f'[data-history="{field}"][data-value="{value}"]')
    def choose(field,value): click(f'[data-select="{field}"][data-value="{value}"]')
    def binary(field,value): page.locator(f'#{field} + .simple-choice button').filter(has_text=value).click()
    def wait_result():
        # Playwright's wait_for_function uses eval in the page, which the
        # preview CSP correctly blocks. Wait on the visible result instead.
        expect(page.locator('#dashboardState')).to_have_text('Projection available')
        assert page.evaluate('window.__gdlStructuredResult?.canCalculate') is True
    def fill_applicant(dob):
        page.locator('#dob').fill(dob)
        if not page.locator('#asof').is_visible():
            click('.advanced-date summary')
        page.locator('#asof').fill('2026-12-08')

    fill_applicant('2010-10-05');next_step();answer('trafficHistory','No');answer('alcoholHistory','Yes');next_step();assert page.locator('#questionError').is_visible();page.locator('#alcohol').fill('2026-11-02');next_step()
    loss('Yes');choose('privilegeStatus','revoked')
    page.locator('#restoreDate').fill('2027-10-01');binary('chemicalRefusal','No');next_step()
    choose('credential','Intermediate License');next_step();page.locator('#credentialIssue').fill('2026-10-05');page.locator('#credentialExpiry').fill('2029-10-05');next_step();wait_result()
    assert not page.locator('#questionFlow').is_visible();assert page.evaluate('window.__gdlStructuredResult.intermediate.dateISO')=='2027-11-03';print('PASS: actual questionnaire, required date error, revoked nonchemical path, projected lookback.')
    assert page.locator('#eligibilityTimeline .stage-event time[datetime="2027-11-03"]').count()==1
    assert page.locator('button[data-date="2027-10-01"]').count()==1
    expect(page.locator('#overviewChips')).to_contain_text('Revoked')
    page.locator('#applicantOverview > summary').click();page.get_by_role('button',name='Edit Currently suspended or revoked?',exact=True).click();edit=page.locator('.overview-item.is-editing select');assert edit.is_visible();assert edit.bounding_box()['x']>=0;edit.select_option('No')
    expect(page.locator('#dashboardState')).to_have_text('Review required')
    assert page.evaluate('window.__gdlStructuredResult.baseline.nonChemicalRevocation') is False
    assert page.locator('#restoreDate').input_value()==''
    assert page.locator('#chemicalRefusal').input_value()==''
    expect(page.locator('#overviewChips')).to_contain_text('Not determined')
    page.get_by_role('combobox',name='What is the status of this driving credential?',exact=True).select_option('valid')
    page.get_by_role('combobox',name='Do you still owe complete examinations for reapplication?',exact=True).select_option('No')
    wait_result()
    expect(page.locator('#overviewChips')).to_contain_text('StatusValid')
    page.get_by_role('button',name='Edit Credential expiration date',exact=True).click()
    page.locator('.overview-item.is-editing input').fill('2029-10-06')
    expect(page.locator('#dashboardState')).to_have_text('Review required')
    assert page.locator('#credentialValidity').input_value()==''
    assert page.locator('#outstandingRetest').input_value()==''
    page.get_by_role('combobox',name='What is the status of this driving credential?',exact=True).select_option('valid')
    page.get_by_role('combobox',name='Do you still owe complete examinations for reapplication?',exact=True).select_option('No')
    wait_result()
    page.get_by_role('button',name='Edit Alcohol-related contact?',exact=True).click();page.locator('.overview-item.is-editing select').select_option('No');assert page.locator('#alcohol').input_value()=='';wait_result();print('PASS: Overview privilege and alcohol edits, dependent answer clearing.')
    page.get_by_role('button',name='Edit Date of birth',exact=True).click();click('#resetBtn');page.wait_for_timeout(250);assert page.locator('#dob').input_value()=='';assert page.evaluate('window.__gdlStructuredResult') is None;assert page.locator('.overview-item.is-editing').count()==0;assert page.locator('#questionFlow').is_visible();print('PASS: Start Over clears edit state and results.')
    fill_applicant('2007-06-14');next_step();answer('trafficHistory','No');answer('alcoholHistory','No');next_step();loss('No');next_step();choose('credential','None');next_step();wait_result();assert page.evaluate('window.__gdlStructuredResult.next.name')=='Full License (Under 21)';assert not page.locator('#questionFlow').is_visible();print('PASS: adult direct path through actual questionnaire.')
    expect(page.locator('#overviewChips')).to_contain_text('StatusEligible')
    assert 'Applicant status · Eligible' in page.evaluate('buildPrintRecap().textContent')
    click('#resetBtn')
    fill_applicant('2007-06-14');next_step();answer('trafficHistory','No');answer('alcoholHistory','No');next_step()
    loss('No');next_step();choose('credential','Full License');next_step()
    page.locator('#credentialIssue').fill('2026-06-14')
    page.locator('#credentialExpiry').fill('2029-06-14')
    page.locator('#credentialValidity').select_option('valid')
    page.locator('#outstandingRetest').select_option('No')
    page.locator('#credentialIssue').fill('2026-06-15')
    assert page.locator('#credentialValidity').input_value()==''
    assert page.locator('#outstandingRetest').input_value()==''
    print('PASS: credential evidence requires reconfirmation after questionnaire and Overview edits.')
    assert not errors,errors
    assert requests==([URL] if URL else []),requests
    print('PASS: no uncaught errors or application network requests during tested flows.')
    browser.close()

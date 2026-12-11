"""Synthetic Phase 2.5 journeys using questionnaire controls and displayed results."""
from datetime import datetime, timezone
from pathlib import Path
import os
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = ROOT / os.environ.get(
    'GDL_TEST_HTML', 'Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html')
URL = os.environ.get('GDL_TEST_URL')

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width': 390, 'height': 844}, timezone_id='America/Chicago',
                            reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors = []
    requests = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    if URL:
        page.goto(URL, wait_until='domcontentloaded')
    else:
        page.set_content(HTML.read_text(encoding='utf-8'), wait_until='domcontentloaded')

    def open_overview():
        overview = page.locator('#applicantOverview')
        if overview.get_attribute('open') is None:
            overview.locator('summary').first.click()

    def select(field, value):
        page.locator('#' + field).select_option(value)

    def fill(field, value):
        page.locator('#' + field).fill(value)

    def next_step():
        page.locator('#questionNext').click()

    def choose(field, value):
        page.locator(f'[data-select="{field}"][data-value="{value}"]').click()

    def start(dob='2007-01-15', events=False, loss=None, restore='2026-12-09',
              chemical=False, actual=None, overlap=False, asof='2026-12-08', traffic='2026-09-13',
              alcohol='2026-09-21', record_details=None):
        page.locator('#resetBtn').click()
        fill('dob', dob)
        if not page.locator('#asof').is_visible():
            page.locator('.advanced-date summary').click()
        fill('asof', asof)
        next_step()
        if page.locator('[data-step="record"]').is_visible():
            for field in ('trafficHistory', 'alcoholHistory'):
                reported = events is True or (events == 'traffic' and field == 'trafficHistory') or (
                    events == 'alcohol' and field == 'alcoholHistory')
                page.locator(f'[data-history="{field}"][data-value="{"Yes" if reported else "No"}"]').click()
            if events is True or events == 'traffic':
                fill('traffic', traffic)
            if events is True or events == 'alcohol':
                fill('alcohol', alcohol)
            if record_details:
                record_details()
            elif page.locator('#trafficClassification').is_visible():
                select('trafficClassification', 'nonalcoholic')
            next_step()
        # The first answer is followed by the applicable controls on the same step.
        page.locator(f'[data-active-loss="{"Yes" if loss else "No"}"]').click()
        if loss:
            choose('privilegeStatus', loss)
            if loss == 'revoked':
                page.locator('#chemicalRefusal + .simple-choice button').filter(
                    has_text='Yes' if chemical else 'No').click()
                if chemical:
                    select('independentNonchemicalRevocation', 'Yes' if overlap else 'No')
            expect(page.locator('#restoreDate')).to_be_visible()
            fill('restoreDate', restore)
        else:
            expect(page.locator('#restoreDate')).to_be_hidden()
            if actual:
                select('restorationReported', 'Yes')
                fill('actualReinstatementDate', '2026-12-01')
                select('reinstatementFrom', actual)
        next_step()
        expect(page.locator('[data-step="credential"]')).to_be_visible()

    def credential(kind, issue='2025-02-01', expires='2027-01-15', *, details=None):
        choose('credential', kind)
        next_step()
        if kind == 'None':
            return
        fill('credentialIssue', issue)
        fill('credentialExpiry', expires)
        if details:
            details()
        if page.locator('#permitHistoryBasis').is_visible() and not page.locator('#permitHistoryBasis').input_value():
            select('permitHistoryBasis', 'first')
        next_step()
        if page.locator('[data-step="permit"]').is_visible():
            for name in ('hours40', 'night10'):
                page.locator('#' + name + ' + .simple-choice button').filter(has_text='Yes').click()
            next_step()
        expect(page.locator('#questionFlow')).to_be_hidden()

    def valid_status(label):
        expect(page.locator('#overviewChips')).to_contain_text('Status' + label)

    def next_action(label):
        expect(page.locator('#dashCredential')).to_contain_text(label)

    def printed(label):
        assert label in page.evaluate('buildPrintRecap().textContent')

    expect(page.locator('#optionalCalendar')).not_to_have_attribute('open', '')
    page.locator('#optionalCalendar > summary').click()

    start()
    credential('None')
    valid_status('Eligible')
    next_action('Apply for Full License')

    start()
    credential('Intermediate License', details=lambda: (select('credentialValidity', 'valid'), select('outstandingRetest', 'No')))
    valid_status('Valid')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Currently valid')
    open_overview()
    page.get_by_role('button', name='Edit Credential expiration date', exact=True).click()
    page.locator('.overview-item.is-editing input').press('Escape')
    expect(page.get_by_role('button', name='Edit Credential expiration date', exact=True)).to_be_focused()
    assert page.locator('#credentialExpiry').input_value() == '2027-01-15'
    assert page.locator('#credentialValidity').input_value() == 'valid'
    valid_status('Valid')

    for kind in ('Intermediate License', 'Full License'):
        start(events=True)
        credential(kind, expires='2026-10-08', details=lambda: (
            select('outstandingRetest', 'No'), select('ordinaryRenewalConfirmed', 'Yes')))
        valid_status('Eligible')
        next_action('Renew ' + kind)
        key = 'intermediate' if kind.startswith('Intermediate') else 'full'
        expect(page.locator(f'#{key}MilestoneCard')).to_contain_text('Eligible to renew')
        expect(page.locator('#eligibilityTimeline')).to_contain_text('Eligible to renew')
        expect(page.locator('#calendarEvents')).to_contain_text('Eligible to renew')
        printed('Renew ' + kind)
        if kind == 'Full License':
            expect(page.locator('[data-overview-edit="trafficHistory"]')).to_have_count(0)
            expect(page.locator('[data-overview-edit="alcoholHistory"]')).to_have_count(0)

    for loss_type in ('suspended', 'revoked'):
        start(events=True, loss=loss_type, chemical=loss_type == 'revoked')
        credential('Intermediate License', details=lambda: (
            select('credentialValidity', 'withheld'), select('outstandingRetest', 'No')))
        next_action('Recover Intermediate License')
        expect(page.locator('#summaryFacts')).to_contain_text('Confirm actual full reinstatement')
        expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Conditional return')
        printed('Confirm actual full reinstatement')

    start(events=True, loss='suspended')
    credential('Intermediate License', details=lambda: (
        select('credentialValidity', 'withheld'), select('outstandingRetest', 'No')))
    open_overview()
    expect(page.locator('[data-overview-edit="ordinaryRenewalConfirmed"]')).to_have_count(0)
    page.locator('[data-overview-edit="restoreDate"]').click()
    page.locator('.overview-item.is-editing input').fill('2027-02-02')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Additional information required')
    expect(page.locator('[data-overview-edit="credentialValidity"]')).to_have_count(0)
    page.locator('[data-overview-edit="ordinaryRenewalConfirmed"]').click()
    page.locator('.overview-item.is-editing select').select_option('Yes')
    next_action('Renew Intermediate License')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('February 2, 2027')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Conditional renewal')
    printed('February 2, 2027')

    start(actual='nonchemical_revocation')
    credential('Intermediate License')
    open_overview()
    page.locator('[data-overview-edit="activeLossAnswer"]').click()
    page.locator('.overview-item.is-editing select').select_option('Yes')
    expect(page.locator('.overview-item.is-editing select')).to_have_attribute('aria-label', 'Driving privilege')
    page.locator('.overview-item.is-editing select').select_option('suspended')
    page.locator('.overview-item.is-editing input').fill('2026-12-09')
    valid_status('Suspended')
    page.locator('[data-overview-edit="activeLossAnswer"]').click()
    page.locator('.overview-item.is-editing select').select_option('No')
    expect(page.locator('#overviewChips')).to_contain_text('Invalidated')
    assert page.locator('#actualReinstatementDate').input_value() == '2026-12-01'
    assert page.locator('#restoreDate').input_value() == ''

    start(events=True, loss='revoked', chemical=True)
    credential('Intermediate License', expires='2026-10-08', details=lambda: (
        select('outstandingRetest', 'No'), select('ordinaryRenewalConfirmed', 'Yes')))
    next_action('Renew Intermediate License')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Conditional renewal')

    start(events=True, loss='suspended')
    credential('Intermediate License', expires='2026-05-08')
    expect(page.locator('#overviewChips')).to_contain_text('Retesting required')

    def former_during_loss():
        page.locator('#priorHeld + .simple-choice button').filter(has_text='Yes').click()
        select('priorCredentialType', 'Intermediate License')
        fill('priorCredentialIssue', '2025-02-01')
        fill('priorLicenseExpiry', '2027-01-15')
        select('nondriverIdDuringLoss', 'Yes')
        select('credentialValidity', 'withheld')
        select('outstandingRetest', 'No')

    start(events=True, loss='suspended')
    credential('Nondriver ID', '2026-07-17', '2029-07-17', details=former_during_loss)
    next_action('Recover Intermediate License')
    expect(page.locator('#dashboardExplanation')).to_contain_text('Surrender the Nondriver ID')

    for completed_exams in (False, True):
        start(events=True, actual='nonchemical_revocation')
        def historical():
            if completed_exams:
                fill('writtenExamCompletedDate', '2026-12-02')
                fill('skillsExamCompletedDate', '2026-12-03')
        credential('Intermediate License', details=historical)
        valid_status('Eligible')
        expect(page.locator('#overviewChips')).to_contain_text('Invalidated')
        expect(page.locator('#overviewChips')).to_contain_text(
            'Credential issuance required' if completed_exams else 'Retesting required')
        if completed_exams:
            open_overview()
            page.locator('[data-overview-edit="writtenExamRetestOn"]').click()
            page.locator('.overview-item.is-editing input').fill('2026-12-09')
            expect(page.locator('#overviewChips')).to_contain_text('Retesting required')
            assert page.locator('#writtenExamCompletedDate').input_value() == '2026-12-02'
            assert page.locator('#skillsExamCompletedDate').input_value() == '2026-12-03'
            assert page.locator('#writtenExamRetestOn').input_value() == '2026-12-09'

    start(actual='nonchemical_revocation')
    credential('Instruction Permit', '2026-12-04', '2027-12-04',
               details=lambda: select('credentialValidity', 'valid'))
    valid_status('Valid')
    expect(page.locator('#permitMilestoneCard')).to_contain_text('Currently valid')

    start()
    credential('Full License', details=lambda: select('outstandingRetest', 'No'))
    valid_status('Not determined')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('Additional information required')

    start(dob='2005-12-08', loss='revoked', chemical=True, overlap=True)
    credential('Full License')
    expect(page.locator('#overviewChips')).to_contain_text('Retesting required')
    next_action('Reapply for Full License')

    def confirmed_prior_full():
        page.locator('#priorHeld + .simple-choice button').filter(has_text='Yes').click()
        select('priorCredentialType', 'Full License')
        fill('priorCredentialIssue', '2025-07-11')
        fill('priorLicenseExpiry', '2027-06-23')
        expect(page.locator('#permitCompletion')).to_be_visible()

    start(dob='2006-06-23', events='traffic')
    credential('Nondriver ID', '2026-07-17', '2029-07-17', details=confirmed_prior_full)
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('March 14, 2027')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('June 23, 2027')

    start(dob='2008-02-01', events='traffic')
    credential('None')
    next_action('Apply for Intermediate License')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Optional supervised practice')
    intermediate_row = page.locator('#eligibilityTimeline .stage-event').filter(
        has=page.get_by_role('button', name='Intermediate License — view requirements', exact=True))
    expect(intermediate_row.locator('time')).to_have_attribute('datetime', '2027-03-14')
    expect(page.locator('#calendarEvents')).to_contain_text('Intermediate License')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('March 14, 2027')
    intermediate_row.get_by_role('button').click()
    expect(page.get_by_text('Exempt — Age 18+', exact=True).first).to_be_visible()
    printed('March 14, 2027')
    printed('Optional supervised practice')

    start(dob='2008-02-01', events=True)
    credential('None')
    next_action('Apply for Full License')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Optional Intermediate pathway')

    start(dob='2008-12-08', asof='2026-12-07')
    credential('Instruction Permit', '2026-06-01', '2027-06-01', details=lambda: (
        select('credentialValidity', 'valid'), select('outstandingRetest', 'No')))
    open_overview()
    expect(page.locator('[data-overview-edit="hours40"]')).to_be_visible()
    page.locator('[data-overview-edit="asof"]').click()
    page.locator('.overview-item.is-editing input').fill('2026-12-08')
    expect(page.locator('[data-overview-edit="hours40"]')).to_have_count(0)
    assert page.locator('#hours40').input_value() == ''
    assert page.locator('#asof').input_value() == '2026-12-08'
    # Changing the calculation date advances to the first record answer that
    # needs reconfirmation. Close that editor before editing the date again.
    page.locator('.overview-item.is-editing select').press('Escape')
    assert page.locator('#asof').input_value() == '2026-12-07'
    expect(page.locator('[data-overview-edit="hours40"]')).to_be_visible()
    assert page.locator('#hours40').input_value() == 'Yes'

    start(dob='2009-03-01')
    credential('Instruction Permit', '2026-10-01', '2027-10-01', details=lambda: (
        select('credentialValidity', 'valid'), select('outstandingRetest', 'No'),
        select('permitHistoryBasis', 'reissued'), fill('originalPermitIssue', '2026-06-09')))
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('December 8, 2026')
    open_overview()
    page.locator('[data-overview-edit="originalPermitIssue"]').click()
    page.locator('.overview-item.is-editing input').fill('2026-06-10')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('December 9, 2026')
    assert page.locator('#originalPermitIssue').input_value() == '2026-06-10'
    assert page.locator('#credentialIssue').input_value() == '2026-10-01'

    start(dob='2009-03-01')
    credential('Instruction Permit', '2026-06-01', '2026-12-01')
    next_action('Graduate to Intermediate License')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Direct Intermediate graduation')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Direct Intermediate graduation')
    expect(page.locator('#calendarEvents')).to_contain_text('Direct Intermediate graduation')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Optional supervised practice')
    printed('Graduate to Intermediate License')
    printed('Permit renewal is optional')

    start(dob='2009-03-01', events='traffic', traffic='2026-07-02', actual='suspension')

    def enter_historical_permit_loss():
        select('credentialValidity', 'valid')
        select('outstandingRetest', 'No')
        select('permitHistoryBasis', 'first')
        select('permitCreditInterruption', 'Yes')
        fill('permitActualLossStart', '2026-11-28')
        editor = page.locator('#permitLossEditor')
        editor.get_by_role('button', name='Add historical loss').click()
        editor.get_by_label('Loss start date').fill('2026-08-31')
        editor.get_by_label('Actual reinstatement date').fill('2026-09-15')
        next_step()
        expect(page.locator('#questionError')).to_contain_text('Apply or cancel your historical loss edits')
        editor.get_by_role('button', name='Apply loss periods').click()

    credential('Instruction Permit', '2026-06-01', '2027-06-01', details=enter_historical_permit_loss)
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('January 3, 2027')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('January 3, 2027')
    expect(page.locator('#calendarEvents')).to_contain_text('Intermediate License')
    printed('January 3, 2027')
    open_overview()
    change_periods = page.locator('[data-overview-edit="permitLossPeriods"]')
    change_periods.click()
    editor = page.locator('.overview-item.is-editing')
    editor.get_by_label('Loss start date').fill('2026-07-01')
    editor.get_by_label('Loss start date').press('Escape')
    expect(change_periods).to_be_focused()
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('January 3, 2027')
    change_periods.click()
    editor.get_by_label('Loss start date').fill('2026-07-01')
    editor.get_by_role('button', name='Apply loss periods').click()
    # July 1–September 14 excludes 76 days. November 28–30 excludes
    # three more. The uninterrupted November 30 date moves to February 17.
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('February 17, 2027')
    printed('February 17, 2027')

    start(dob='2009-01-07')
    credential('Instruction Permit', '2026-06-09', '2027-06-09', details=lambda: (
        select('credentialValidity', 'valid'), select('outstandingRetest', 'No')))
    next_action('Apply for Intermediate License')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('Early graduation after Intermediate')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('Obtain an issued valid Intermediate License')
    expect(page.locator('#calendarEvents')).to_contain_text('Step 2 · Obtain an issued valid Intermediate License')
    expect(page.locator('#calendarEvents')).to_contain_text('Step 3 · Graduate to Full License')
    printed('Obtain an issued valid Intermediate License')

    start(dob='2009-01-07')
    credential('Intermediate License', '2025-11-01', '2026-06-07', details=lambda: (
        select('outstandingRetest', 'No'), select('ordinaryRenewalConfirmed', 'Yes')))
    next_action('Graduate to Full License')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Optional Intermediate renewal')
    expect(page.locator('#overviewChips')).to_contain_text('Expired')
    printed('Separate renewal is unnecessary')

    start(events='alcohol', alcohol='2026-08-15')
    credential('None')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('August 16, 2027')
    expect(page.locator('#eligibilityTimeline')).to_contain_text('August 16, 2027')
    expect(page.locator('#calendarEvents')).to_contain_text('Full License')
    printed('August 16, 2027')
    open_overview()
    edit_alcohol = page.locator('[data-overview-edit="alcohol"]')
    edit_alcohol.click()
    page.locator('.overview-item.is-editing input').press('Escape')
    expect(edit_alcohol).to_be_focused()
    edit_alcohol.click()
    page.locator('.overview-item.is-editing input').fill('2026-08-16')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('August 17, 2027')
    assert page.locator('#alcohol').input_value() == '2026-08-16'
    page.locator('[data-overview-edit="alcoholHistory"]').click()
    page.locator('.overview-item.is-editing select').select_option('No')
    assert page.locator('#alcohol').input_value() == ''
    expect(page.locator('#fullMilestoneCard')).to_contain_text('December 8, 2026')

    def flag_intermediate_classification():
        select('trafficClassification', 'alcohol_related')
        select('nonalcoholicTrafficHistory', 'Yes')

    start(events='traffic', record_details=flag_intermediate_classification)
    credential('None')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('Additional information required')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('September 14, 2027')
    open_overview()
    page.locator('[data-overview-edit="nonalcoholicTrafficDate"]').click()
    page.locator('.overview-item.is-editing input').fill('2026-06-01')
    expect(page.locator('#intermediateMilestoneCard')).to_contain_text('December 8, 2026')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('September 14, 2027')

    def pending_existing_order():
        select('credentialValidity', 'valid')
        select('outstandingRetest', 'No')
        page.locator('#independentExamEvidence > summary').click()
        editor = page.locator('#examinationOrdersEditor')
        editor.get_by_role('button', name='Add examination order').click()
        editor.get_by_label('Order transaction', exact=True).select_option('existing_credential')
        editor.get_by_label('Credential named in order').select_option('Intermediate License')
        editor.get_by_label('Did DOR expressly confirm this transaction?').select_option('Yes')
        editor.get_by_label('Order disposition').select_option('pending')
        editor.get_by_label('Vision test', exact=True).check()
        editor.get_by_label('Order deadline').fill('2026-12-07')
        editor.get_by_role('button', name='Apply examination orders').click()

    start()
    credential('Intermediate License', details=pending_existing_order)
    valid_status('Valid')
    expect(page.locator('#dashboardExplanation')).to_contain_text('Independent DOR examination order outstanding')
    printed('Confirm the current disposition with Missouri DOR')
    open_overview()
    edit_order = page.locator('[data-overview-edit="examinationOrders"]')
    edit_order.click()
    page.locator('.overview-item.is-editing select').first.press('Escape')
    expect(edit_order).to_be_focused()
    valid_status('Valid')

    page.clock.set_fixed_time(datetime(2027, 1, 12, 18, tzinfo=timezone.utc))
    start(dob='2009-02-10', asof='2027-01-11')
    credential('Intermediate License', '2025-11-01', '2026-07-10', details=lambda: (
        select('outstandingRetest', 'No'), select('ordinaryRenewalConfirmed', 'Yes')))
    next_action('Graduate to Full License')
    expect(page.locator('#overviewChips')).to_contain_text('Expired')
    printed('January 11, 2027')

    page.clock.set_fixed_time(datetime(2030, 12, 10, 18, tzinfo=timezone.utc))
    start(dob='2012-02-29', asof='2030-01-29')
    credential('Intermediate License', '2028-02-29', '2030-05-21', details=lambda: (
        select('credentialValidity', 'valid'), select('outstandingRetest', 'No')))
    expect(page.locator('#overviewChips')).to_contain_text('Age17 years')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('January 30, 2030')
    expect(page.locator('#eligibilityTimeline time[datetime="2030-01-30"]').first).to_be_visible()
    expect(page.locator('#calendarGrid button[data-date="2030-01-30"]')).to_be_visible()
    page.get_by_role('switch', name='Focus Mode').check()
    expect(page.locator('#fullMilestoneCard')).to_be_visible()
    printed('January 30, 2030')
    printed('February 29, 2012')
    page.get_by_role('switch', name='Focus Mode').uncheck()

    start(dob='2012-02-29', asof='2030-02-28')
    credential('Instruction Permit', '2029-03-01', '2030-05-21', details=lambda: (
        select('credentialValidity', 'valid'), select('outstandingRetest', 'No')))
    expect(page.locator('#overviewChips')).to_contain_text('Age17 years')
    open_overview()
    expect(page.locator('[data-overview-edit="hours40"]')).to_be_visible()
    page.locator('[data-overview-edit="dob"]').click()
    page.locator('.overview-item.is-editing input').fill('2012-02-28')
    expect(page.locator('#overviewChips')).to_contain_text('Age17 years')
    expect(page.locator('[data-overview-edit="hours40"]')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(page.locator('[data-overview-edit="hours40"]')).to_be_visible()

    start(dob='2008-02-29', asof='2029-02-28', events='alcohol', alcohol='2028-11-02')
    credential('None')
    expect(page.locator('#overviewChips')).to_contain_text('Age20 years')
    expect(page.locator('#fullMilestoneCard')).to_contain_text('March 1, 2029')
    open_overview()
    expect(page.locator('[data-overview-edit="alcoholHistory"]')).to_be_visible()
    page.locator('[data-overview-edit="asof"]').click()
    page.locator('.overview-item.is-editing input').fill('2029-03-01')
    expect(page.locator('#overviewChips')).to_contain_text('Age21 years')
    expect(page.locator('[data-overview-edit="alcoholHistory"]')).to_have_count(0)
    expect(page.locator('#fullMilestoneCard')).to_contain_text('March 1, 2029')

    for width in (360, 768, 1280):
        page.set_viewport_size({'width': width, 'height': 844})
        toggle = page.locator('#themeToggle')
        if toggle.is_visible():
            theme_before = page.locator('html').get_attribute('data-theme')
            toggle.focus()
            toggle.press('Space')
            assert page.locator('html').get_attribute('data-theme') != theme_before
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width

    page.locator('#resetBtn').click()
    fill('dob', '2007-01-15')
    page.locator('#questionSkip').click()
    expect(page.locator('#applicantOverview')).to_have_attribute('open', '')
    expect(page.locator('#overviewChips')).to_contain_text('Not determined')
    assert page.evaluate('window.__gdlStructuredResult') is None

    assert not errors, errors
    assert requests == ([URL] if URL else []), requests
    if URL or os.environ.get('GDL_TEST_HTML'):
        policy = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content')
        assert "connect-src 'none'" in policy and "form-action 'none'" in policy
        assert len(policy.split("'sha256-")) == 3
    if URL:
        assert page.evaluate('Object.keys(localStorage).every(key => key === "gdl-theme")')
        assert page.evaluate('sessionStorage.length') == 0
    print('PASS: Phase 2.5 visible renewal, return, reapplication, status and responsive journeys.')
    browser.close()

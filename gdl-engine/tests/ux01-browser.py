"""Exercise the public UX01 screens and conditional projections using synthetic facts."""
import os
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[2]
html = root / os.environ.get("GDL_TEST_HTML", "Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html")
url = os.environ.get("GDL_TEST_URL") or "http://ux01.test/"
captures = os.environ.get("GDL_UX01_SCREENSHOTS")

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width in (390, 820, 1280):
        page = browser.new_page(viewport={"width": width, "height": 900}, timezone_id="America/Chicago")
        page.clock.set_fixed_time(datetime(2026, 12, 14, 18, tzinfo=timezone.utc))
        errors, requests = [], []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: requests.append(request.url))
        if not os.environ.get("GDL_TEST_URL"):
            page.route(url, lambda route: route.fulfill(
                body=html.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8"))
        page.goto(url)

        def active(name):
            expect(page.locator(f'[data-step="{name}"]')).to_have_class("question-step active")

        def advance():
            page.locator("#questionNext").click()

        def choice(field, value):
            page.locator(f'[data-select="{field}"][data-value="{value}"]').click()

        def capture(name):
            if captures:
                output = Path(captures)
                output.mkdir(parents=True, exist_ok=True)
                page.evaluate("window.scrollTo(0, 0)")
                page.screenshot(path=output / f"ux01-{name}-{width}.png", full_page=True)

        active("dob")
        expect(page.locator("#questionBack")).to_be_hidden()
        expect(page.locator("#asof")).to_be_hidden()
        capture("initial")
        page.locator("#dob").fill("2010-01-06")
        advance()
        active("credential")
        expect(page.locator('[data-select="credential"][data-value="Full License"]')).to_be_hidden()
        choice("credential", "Instruction Permit")
        page.locator("#credentialIssue").fill("2026-01-06")
        page.locator("#credentialExpiry").fill("2027-01-06")
        page.locator("#permitHistoryBasis").select_option("first")
        capture("credential")
        advance()
        active("status")
        if width >= 820:
            page.locator("#quickEntry > summary").press("Enter")
            expect(page.locator("#quickPreview-credential")).to_have_value("Instruction Permit")
            expect(page.locator("#quickPreview-credentialIssue")).to_have_value("2026-01-06")
            page.locator("#quickPreview-credentialExpiry").fill("2027-01-07")
            page.locator("#quickPreview-credentialExpiry").press("Tab")
            expect(page.locator("#credentialExpiry")).to_have_value("2027-01-07")
            page.locator("#quickPreview-credentialExpiry").fill("2027-01-06")
            page.locator("#quickPreview-credentialExpiry").press("Tab")
            expect(page.locator("#questionFlow")).to_be_visible()
            expect(page.locator("#activeLossAnswer")).to_be_hidden()
            expect(page.locator("#privilegeStatus")).to_be_hidden()
            expect(page.locator("#dashCurrentCredential")).to_have_text("Instruction Permit")
            assert page.evaluate("""() => {
                const bounds = id => document.getElementById(id).getBoundingClientRect();
                return Math.abs(bounds('questionFlow').top - bounds('eligibilityDashboard').top) < 2
                    && bounds('questionFlow').right < bounds('eligibilityDashboard').left
                    && bounds('quickEntry').top >= bounds('questionFlow').bottom
                    && Math.abs(bounds('permitMilestoneCard').top - bounds('intermediateMilestoneCard').top) < 2;
            }""")
            capture("desktop-concept")
            page.locator("#quickEntry > summary").press("Enter")
        choice("privilegeStatus", "none")
        page.locator('[data-answer-field="restorationReported"][data-value="No"]').click()
        page.locator("#credentialValidity").select_option("valid")
        page.locator("#outstandingRetest").select_option("No")
        advance()
        active("record")
        expect(page.locator("#questionSkip")).to_be_hidden()
        page.locator('[data-history="trafficHistory"][data-value="No"]').click()
        page.locator('[data-history="alcoholHistory"][data-value="No"]').click()
        advance()
        expect(page.locator("#applicantOverview")).to_have_attribute("open", "")
        expect(page.locator("#intermediateMilestoneCard")).to_contain_text("December 14, 2026")
        assert page.evaluate("window.__gdlStructuredResult.intermediate.state") == "conditional"
        assert page.evaluate("window.__gdlStructuredResult.applicantFacts.permitHistory.supervisedHoursComplete") is None
        expect(page.locator('[data-overview-edit="hours40"], [data-overview-edit="examinationOrders"]')).to_have_count(0)
        assert "December 14, 2026" in page.evaluate("buildPrintRecap().textContent")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        capture("projection")
        guided = page.evaluate("JSON.stringify(window.__gdlStructuredResult.presentation)")

        page.locator("#resetBtn").click()
        page.locator("#quickEntry > summary").press("Enter")
        page.locator("#quickAllFields").click()
        page.locator("#dob").fill("2010-01-06")
        page.locator("#credential").select_option("Instruction Permit")
        page.locator("#credential").press("Tab")
        expect(page.locator("#credentialIssue")).to_be_focused()
        page.locator("#credentialIssue").fill("2026-01-06")
        page.locator("#credentialExpiry").fill("2027-01-06")
        page.locator("#permitHistoryBasis").select_option("first")
        page.locator("#privilegeStatus").select_option("none")
        page.locator("#restorationReported").select_option("No")
        page.locator("#credentialValidity").select_option("valid")
        page.locator("#outstandingRetest").select_option("No")
        page.locator("#trafficHistory").select_option("No")
        page.locator("#alcoholHistory").select_option("No")
        expect(page.locator("#intermediateMilestoneCard")).to_contain_text("December 14, 2026")
        assert page.evaluate("JSON.stringify(window.__gdlStructuredResult.presentation)") == guided
        capture("standard-quick")

        page.locator("#resetBtn").click()
        page.locator("#dob").fill("2004-12-14")
        advance()
        active("credential")
        expect(page.locator('[data-select="credential"][data-value="Full License — 21 & Over"]')).to_be_visible()
        choice("credential", "None")
        advance()
        active("status")
        expect(page.locator("#questionNext")).to_contain_text("Finish")
        expect(page.locator("#questionSkip")).to_be_hidden()
        page.locator("#resetBtn").click()
        page.locator("#dob").fill("2007-02-15")
        advance()
        choice("credential", "None")
        advance()
        choice("privilegeStatus", "none")
        page.locator('[data-answer-field="restorationReported"][data-value="No"]').click()
        advance()
        active("record")
        page.locator('[data-history="trafficHistory"][data-value="Yes"]').click()
        page.locator("#traffic").fill("2026-09-04")
        page.locator("#trafficClassification").select_option("alcohol_related")
        page.locator("#nonalcoholicTrafficHistory").select_option("No")
        page.locator('[data-answer-field="trafficIsAlcoholContact"][data-value="Yes"]').click()
        expect(page.locator("#carriedAlcoholDate")).to_contain_text("September 4, 2026")
        page.locator('[data-history="alcoholHistory"][data-value="No"]').click()
        capture("record")
        advance()
        expect(page.locator("#fullMilestoneCard")).to_contain_text("September 5, 2027")
        assert page.evaluate("readApplicantInput().alcoholHistory") == "Yes"
        page.locator('#overviewGrid [data-overview-edit="privilegeStatus"]').click()
        overview = page.locator('.overview-item.is-editing select')
        overview.select_option("revoked")
        page.keyboard.press("Escape")
        assert page.evaluate("readApplicantInput().activeLoss") == "No"
        page.locator("#resetBtn").click()
        page.locator("#dob").fill("2007-02-15")
        advance()
        choice("credential", "None")
        advance()
        choice("privilegeStatus", "suspended")
        page.locator("#currentLossStart").fill("2026-12-01")
        page.locator("#restoreDate").fill("2027-01-05")
        capture("suspension")
        choice("privilegeStatus", "none")
        page.locator('[data-answer-field="restorationReported"][data-value="Yes"]').click()
        page.locator("#reinstatementFrom").select_option("suspension")
        page.locator("#previousLossStart").fill("2026-11-01")
        page.locator("#actualReinstatementDate").fill("2026-12-10")
        capture("history")
        page.locator("#questionSkip").click()
        expect(page.locator("#applicantOverview")).to_have_attribute("open", "")
        assert page.evaluate("readApplicantInput().actualReinstatementDate") == "2026-12-10"
        quick = page.locator("#quickEntry")
        expect(quick).not_to_have_attribute("open", "")
        quick.locator(":scope > summary").press("Enter")
        page.locator("#quickAllFields").click()
        expect(quick.locator("#dob")).to_be_visible()
        assert page.evaluate("new Set([...document.querySelectorAll('[id]')].map(el=>el.id)).size === document.querySelectorAll('[id]').length")
        expect(quick.locator("#lossHistorySummary")).to_contain_text("December 10, 2026")
        page.locator("#otherLosses").select_option("Yes")
        page.get_by_role("button", name="+ Add Another Suspension or Revocation Period").click()
        editor = page.locator("#additionalLossesEditor")
        editor.get_by_label("Previous action").select_option("revocation")
        editor.get_by_label("Effective start date").fill("2026-10-01")
        editor.get_by_label("Actual full reinstatement date").fill("2026-11-05")
        editor.get_by_label("Was this a Chemical Refusal Revocation?").select_option("Yes")
        editor.get_by_role("button", name="Apply loss periods").click()
        assert page.evaluate("establishedAlcoholDate()") == "2026-10-01"
        expect(quick.locator("#credential")).to_be_visible()
        expect(quick.locator(".credential-picker")).to_be_hidden()
        quick.locator("#trafficHistory").select_option("No")
        quick.locator("#alcoholHistory").select_option("No")
        expect(page.locator("#dashboardState")).not_to_have_text("Awaiting answers")
        assert page.evaluate("window.__gdlStructuredResult?.canCalculate === true")
        before = page.evaluate("JSON.stringify(readApplicantInput())")
        outcome = page.evaluate("JSON.stringify(window.__gdlStructuredResult.presentation)")
        page.get_by_role("switch", name="Focus Mode").check()
        expect(page.locator(".intake-layout #quickEntry")).to_be_visible()
        assert page.evaluate("JSON.stringify(readApplicantInput())") == before
        assert page.evaluate("JSON.stringify(window.__gdlStructuredResult.presentation)") == outcome
        editor.get_by_role("button", name="+ Add Another Suspension or Revocation Period").click()
        expect(editor.get_by_role("status")).to_contain_text("Unapplied edits")
        page.keyboard.press("Escape")
        expect(editor.get_by_role("status")).to_be_empty()
        assert page.evaluate("JSON.stringify(readApplicantInput())") == before
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        capture("r2-focus")
        page.locator("#themeToggle").click()
        capture("r2-focus-dark")
        page.locator("#themeToggle").click()
        page.get_by_role("switch", name="Focus Mode").uncheck()
        expect(quick).to_have_attribute("open", "")
        if os.environ.get("GDL_TEST_HTML"):
            policy = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
            assert "connect-src 'none'" in policy and len(policy.split("'sha256-")) == 3
        assert not errors, errors
        assert requests == [url], requests
        assert page.evaluate('Object.keys(localStorage).every(key => key === "gdl-theme") && sessionStorage.length === 0')
        page.close()
    browser.close()
    print("PASS: UX01 public screen order, age filtering, shared Overview and conditional permit projection.")

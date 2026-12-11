"""Local synthetic Phase 3A acceptance and optional screenshots.

Run against the standalone HTML or set GDL_TEST_HTML=deployment/index.html
after the established build to exercise its script-hash CSP.
"""
from datetime import datetime, timezone
from pathlib import Path
import os
import re
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = ROOT / os.environ.get("GDL_TEST_HTML", "Missouri_GDL_Eligibility_Calculator_Progressive_ID_Cards.html")
SCREENSHOTS = os.environ.get("GDL_PHASE3_SCREENSHOTS")


def start(page, *, traffic=False, alcohol=False, dob="2007-02-15", asof="2026-12-10", reset=True):
    if reset:
        page.locator("#resetBtn").click()
    page.locator("#dob").fill(dob)
    if not page.locator("#asof").is_visible():
        page.locator(".advanced-date summary").click()
    page.locator("#asof").fill(asof)
    page.locator("#questionNext").click()
    for field, present in (("trafficHistory", traffic), ("alcoholHistory", alcohol)):
        page.locator(f'[data-history="{field}"][data-value="{"Yes" if present else "No"}"]').click()
    if traffic:
        page.locator("#traffic").fill("2026-09-04")
        page.locator("#trafficClassification").select_option("nonalcoholic")


def select_credential(page, credential):
    page.locator("#questionNext").click()
    page.locator('[data-active-loss="No"]').click()
    page.locator("#questionNext").click()
    page.locator(f'[data-select="credential"][data-value="{credential}"]').click()
    page.locator("#questionNext").click()


def order(editor, transaction, disposition, credential="Intermediate License"):
    editor.get_by_role("button", name="Add examination order").click()
    row = editor.locator("fieldset").last
    row.get_by_label("Order transaction", exact=True).select_option(transaction)
    row.get_by_label("Credential named in order").select_option(credential)
    row.get_by_label("Did DOR expressly confirm this transaction?").select_option("Yes")
    row.get_by_label("Order disposition").select_option(disposition)
    return row


def capture(page, name, locator=None):
    if SCREENSHOTS:
        destination = Path(SCREENSHOTS)
        destination.mkdir(parents=True, exist_ok=True)
        path = destination / f"{name}.png"
        if locator:
            locator.screenshot(path=path)
        else:
            page.screenshot(path=path)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    page = browser.new_page(viewport={"width": 1280, "height": 950}, timezone_id="America/Chicago",
                            reduced_motion="reduce", color_scheme="light")
    page.set_default_timeout(5000)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))
    page.clock.set_fixed_time(datetime(2026, 12, 10, 18, tzinfo=timezone.utc))
    fixture_url = "http://phase3a.test/"
    # Fulfill the single navigation inside Playwright. A real test origin lets
    # us inspect storage without running a server or transmitting fixture data.
    page.route(fixture_url, lambda route: route.fulfill(
        body=HTML.read_text(encoding="utf-8"), content_type="text/html; charset=utf-8"))
    page.goto(fixture_url, wait_until="domcontentloaded")
    expect(page.locator("#optionalCalendar")).not_to_have_attribute("open", "")
    for width in (1280, 390):
        page.set_viewport_size({"width": width, "height": 950})
        capture(page, f"phase3a-initial-{width}")
    page.set_viewport_size({"width": 1280, "height": 950})

    start(page, traffic=True)
    # The summary is beside an active wizard at desktop width.
    question = page.locator("#questionFlow").bounding_box()
    summary = page.locator("#eligibilityDashboard").bounding_box()
    assert question["x"] < summary["x"] and question["y"] == summary["y"]
    select_credential(page, "Intermediate License")
    page.locator("#credentialIssue").fill("2025-02-15")
    page.locator("#credentialExpiry").fill("2026-12-15")
    page.locator("#credentialValidity").select_option("valid")
    page.locator("#outstandingRetest").select_option("No")
    page.locator("#independentExamEvidence > summary").click()
    editor = page.locator("#examinationOrdersEditor")
    renewal = order(editor, "ordinary_renewal", "accepted")
    renewal.get_by_label("Written test", exact=True).check()
    renewal.get_by_label("Written test acceptance date").fill("2026-12-09")
    renewal.get_by_label("Driving skills test", exact=True).check()
    renewal.get_by_label("Driving skills test acceptance date").fill("2026-12-10")
    existing = order(editor, "existing_credential", "pending")
    existing.get_by_label("Vision test", exact=True).check()
    existing.get_by_label("Order deadline").fill("2026-12-09")
    distinct = order(editor, "issuance", "pending", "Full License")
    distinct.get_by_label("Road-sign test", exact=True).check()
    capture(page, "phase3a-examination-orders", editor)
    editor.get_by_role("button", name="Apply examination orders").click()
    page.locator("#questionNext").click()
    expect(page.locator("#applicantOverview")).to_have_attribute("open", "")
    expect(page.locator("#overviewChips")).to_contain_text("StatusValid")
    expect(page.locator("#fullMilestoneCard")).to_contain_text("Additional information required")
    assert page.evaluate("window.__gdlStructuredResult.applicantFacts.examinations.orders[2].credentialType") == "Full License"
    edit_order = page.locator('[data-overview-edit="examinationOrders"]')
    edit_order.click()
    current_editor = page.locator(".overview-item.is-editing")
    # Remove only the Full issuance order and retain the Intermediate orders.
    current_editor.locator("fieldset").last.get_by_role("button", name="Remove examination order").click()
    current_editor.get_by_role("button", name="Apply examination orders").click()
    expect(page.locator("#fullMilestoneCard")).to_contain_text("September 5, 2027")
    outcome = page.evaluate("""() => {
      const result = window.__gdlStructuredResult;
      return { renewal: result.transactions.ordinaryRenewal.dateISO,
        orders: result.applicantFacts.examinations.orders };
    }""")
    assert outcome["renewal"] == "2026-12-10"
    assert outcome["orders"][0]["acceptedDates"] == {"written": "2026-12-09", "skills": "2026-12-10"}
    assert len(outcome["orders"]) == 2
    expect(page.locator("#intermediateMilestoneCard .id-card-check")).to_have_text("★")
    expect(page.locator("#fullMilestoneCard .id-card-check")).not_to_have_text("★")
    capture(page, "phase3a-completed-overview", page.locator("#applicantOverview"))
    page.locator("#intermediateMilestoneCard").press("Enter")
    expect(page.locator("#intermediateStagePanel")).to_be_visible()
    capture(page, "phase3a-expanded-requirements", page.locator("#intermediateStagePanel"))

    edit_order.click()
    current_editor.get_by_label("Vision test acceptance date").fill("2026-12-08")
    current_editor.get_by_label("Vision test acceptance date").press("Escape")
    expect(edit_order).to_be_focused()
    assert page.evaluate("window.__gdlStructuredResult.applicantFacts.examinations.orders[1].acceptedDates.vision") is None
    edit_order.click()
    current_editor.get_by_label("Vision test acceptance date").fill("2026-12-08")
    current_editor.get_by_role("button", name="Apply examination orders").click()
    expect(edit_order).to_be_focused()
    page.evaluate("buildPrintRecap()")
    assert page.evaluate("window.__gdlStructuredResult.applicantFacts.examinations.orders[1].acceptedDates.vision") == "2026-12-08"

    expiry = page.locator('[data-overview-edit="credentialExpiry"]')
    expiry.click()
    current_editor.locator('input[type="date"]').fill("2026-12-16")
    expect(current_editor.locator("select")).to_be_visible()
    expect(page.locator("#overviewChips")).to_contain_text("StatusValid")
    assert page.evaluate("window.__gdlStructuredResult.applicantFacts.credential.printedExpirationDate") == "2026-12-15"
    current_editor.locator("select").press("Escape")
    expect(expiry).to_be_focused()
    assert page.locator("#credentialExpiry").input_value() == "2026-12-15"
    assert page.locator("#credentialValidity").input_value() == "valid"

    recap = page.evaluate("buildPrintRecap().textContent")
    for text in ("Phase 3A", "Written test · Accepted December 9, 2026",
                 "Driving skills test · Accepted December 10, 2026", "Vision test · Accepted December 8, 2026"):
        assert text in recap, text
    assert page.pdf().startswith(b"%PDF-")
    edit_order.click()
    for _ in range(12):
        extra = order(current_editor, "existing_credential", "pending")
        extra.get_by_label("Road-sign test", exact=True).check()
    current_editor.get_by_role("button", name="Apply examination orders").click()
    expect(edit_order).to_be_focused()
    recap = page.evaluate("buildPrintRecap().textContent")
    assert recap.count("Road-sign test · Required by order") == 12
    complex_pdf = page.pdf()
    assert len(re.findall(rb"/Type[ ]*/Page[^A-Za-z]", complex_pdf)) > 1
    assert len(re.findall(rb"/Type[ ]*/Page[^A-Za-z]", page.pdf(format="A4"))) > 1
    if SCREENSHOTS:
        (Path(SCREENSHOTS) / "phase3a-complex-print.pdf").write_bytes(complex_pdf)

    start(page, alcohol=True)
    page.locator("#alcoholEventsWrap > summary").click()
    actions = page.locator("#alcoholEventsEditor")
    for kind, field, date in (
        ("administrative_suspension", "Actual effective action date", "2026-09-16"),
        ("alcohol_conviction", "Applicable conviction date", "2026-11-10"),
        ("restricted_privilege", "DOR-recognized effective administrative date", "2026-07-16"),
    ):
        actions.get_by_role("button", name="Add alcohol action").click()
        row = actions.locator("fieldset").last
        row.get_by_label("Action type").select_option(kind)
        row.get_by_label("DOR-confirmed applicability").select_option("applicable")
        row.get_by_label(field).fill(date)
    actions.get_by_role("button", name="Apply alcohol actions").click()
    expect(page.locator("#alcohol")).to_be_disabled()
    select_credential(page, "None")
    expect(page.locator("#fullMilestoneCard")).to_contain_text("November 11, 2027")
    expect(page.locator("#eligibilityTimeline")).to_contain_text("November 11, 2027")
    page.locator("#optionalCalendar > summary").click()
    expect(page.locator("#calendarMonth")).to_be_visible()
    expect(page.locator("#calendarJump")).to_be_visible()
    expect(page.locator("#optionalCalendar")).to_have_attribute("open", "")
    capture(page, "phase3a-expanded-calendar", page.locator("#optionalCalendar"))

    start(page, dob="2010-01-06", asof="2026-08-30")
    select_credential(page, "Instruction Permit")
    page.locator("#credentialIssue").fill("2026-01-06")
    page.locator("#credentialExpiry").fill("2027-01-06")
    page.locator("#credentialValidity").select_option("valid")
    page.locator("#outstandingRetest").select_option("No")
    page.locator("#permitHistoryBasis").select_option("first")
    page.locator("#permitCreditInterruption").select_option("Yes")
    losses = page.locator("#permitLossEditor")

    def add_loss(editor, kind, restoration):
        editor.get_by_role("button", name="Add historical loss").click()
        row = editor.locator("fieldset").last
        row.get_by_label("Loss type").select_option(kind)
        row.get_by_label("Loss start date").fill("2026-04-07")
        row.get_by_label("Actual reinstatement date").fill(restoration)
        return row

    add_loss(losses, "suspension", "2026-06-01")
    losses.get_by_role("button", name="Apply loss periods").click()
    page.locator("#questionNext").click()
    for name in ("hours40", "night10"):
        page.locator(f'button[data-answer-field="{name}"][data-value="Yes"]').click()
    page.locator("#questionNext").click()
    expect(page.locator("#intermediateMilestoneCard")).to_contain_text("August 31, 2026")
    edit_losses = page.locator('[data-overview-edit="permitLossPeriods"]')
    edit_losses.click()
    edited = page.locator(".overview-item.is-editing")
    revocation = add_loss(edited, "revocation", "2026-06-01")
    revocation.get_by_label("Was a new permit required?").select_option("Yes")
    revocation.get_by_label("New permit issue date, if known").fill("2026-07-01")
    capture(page, "phase3a-historical-loss-workflow", edited)
    edited.get_by_role("button", name="Apply loss periods").click()
    expect(page.locator("#intermediateMilestoneCard")).to_contain_text("October 1, 2026")
    edit_losses.click()
    edited.locator("fieldset").last.get_by_role("button", name="Remove period").click()
    page.keyboard.press("Escape")
    expect(page.locator("#intermediateMilestoneCard")).to_contain_text("October 1, 2026")
    edit_losses.click()
    edited.locator("fieldset").last.get_by_role("button", name="Remove period").click()
    edited.get_by_role("button", name="Apply loss periods").click()
    expect(page.locator("#intermediateMilestoneCard")).to_contain_text("August 31, 2026")

    page.get_by_role("switch", name="Dark Mode").press("Space")
    notice = page.locator(".development-preview-notice")
    notice_color = notice.evaluate("(banner) => getComputedStyle(banner).color")
    assert notice.locator("a").evaluate("(link) => getComputedStyle(link).color") == notice_color
    page.evaluate("window.scrollTo(0, 0)")
    capture(page, "phase3a-dark-appearance")
    page.get_by_role("switch", name="Dark Mode").press("Space")

    start(page)
    select_credential(page, "None")
    expect(page.locator("#dashCredential")).to_contain_text("Apply for Full License")
    page.evaluate("buildPrintRecap()")
    assert len(re.findall(rb"/Type[ ]*/Page[^A-Za-z]", page.pdf())) == 1

    for width in (320, 390, 768, 1000, 1280):
        page.set_viewport_size({"width": width, "height": 920})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if SCREENSHOTS and width in (390, 1280):
            destination = Path(SCREENSHOTS)
            destination.mkdir(parents=True, exist_ok=True)
            page.locator("#reopenQuestionFlow").click()
            page.locator("#questionFlow").scroll_into_view_if_needed()
            page.evaluate("window.scrollTo(0, 0)")
            page.screenshot(path=destination / f"phase3a-{width}.png")
            page.locator("#questionNext").click()
            page.locator("#roadmapBoard").screenshot(path=destination / f"phase3a-milestones-{width}.png")
    assert not errors, errors
    assert requests == [fixture_url], requests
    assert page.evaluate('Object.keys(localStorage).every(key => key === "gdl-theme") && sessionStorage.length === 0')
    if os.environ.get("GDL_TEST_HTML"):
        policy = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute("content")
        assert "connect-src 'none'" in policy and len(policy.split("'sha256-")) == 3
    print("PASS: Phase 3A structured orders and alcohol actions, atomic Overview editing, layout, planning, print and privacy.")
    browser.close()

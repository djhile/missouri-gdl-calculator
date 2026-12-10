"""Check the published notice in the same responsive and print modes as the app."""
from pathlib import Path
import os
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HTML = ROOT / os.environ.get('GDL_TEST_HTML', 'deployment/index.html')
URL = os.environ.get('GDL_TEST_URL')
COMMIT = os.environ.get('GITHUB_SHA')

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (390, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 900},
                                color_scheme='light', reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        if URL:
            response = page.goto(URL, wait_until='domcontentloaded')
            assert response and response.ok and page.url.startswith('https://')
        else:
            page.set_content(HTML.read_text(encoding='utf-8'), wait_until='domcontentloaded')
        if COMMIT:
            expect(page.locator('meta[name="gdl-build-commit"]')).to_have_attribute('content', COMMIT)
        expect(page).to_have_title('Missouri GDL Calculator — RC1 Development Preview')
        notice = page.get_by_role('complementary', name='Development preview notice')
        for theme in ('light', 'dark'):
            expect(page.locator('html')).to_have_attribute('data-theme', theme)
            for focus in (False, True):
                toggle = page.get_by_role('switch', name='Focus Mode')
                if toggle.is_checked() != focus:
                    toggle.press('Space')
                assert toggle.is_checked() == focus
                expect(notice).to_be_visible()
                expect(notice).to_contain_text('Development Preview · RC1 · Phase 2.5')
                expect(notice.get_by_role('link', name='Missouri Department of Revenue')).to_have_attribute(
                    'href', 'https://dor.mo.gov/driver-license/')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.evaluate('buildPrintRecap()')
            page.emulate_media(media='print')
            expect(notice).to_be_hidden()
            expect(page.locator('#printRecap h1')).to_have_text('Missouri GDL Eligibility Summary · RC1 Development Preview')
            expect(page.locator('#printRecap .print-meta')).to_contain_text('Phase 2.5')
            expect(page.locator('#printRecap .print-meta')).to_be_visible()
            assert page.pdf().startswith(b'%PDF-')
            page.emulate_media(media='screen')
            if theme == 'light':
                page.get_by_role('switch', name='Dark Mode').press('Space')
        assert not errors, errors
        page.close()
    print('PASS: RC1 Phase 2.5 notice on mobile, desktop, light, dark, Focus Mode, and PDF.')
    browser.close()

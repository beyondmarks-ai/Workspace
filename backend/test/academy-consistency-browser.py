"""Run against a local Workspace production build on port 3096."""

from pathlib import Path
import sys
import unittest
from playwright.sync_api import expect, sync_playwright


ORIGIN = 'http://127.0.0.1:3096'
STUDENT = {'id': 'a' * 64, 'name': 'Pricing Fixture', 'academyAccess': 'paid', 'credits': 500}
NOW = 1796889600000


class AcademyPricing(unittest.TestCase):
    def setUp(self):
        self.page = self.browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
        self.page.route('https://fonts.googleapis.com/**', lambda route: route.abort())
        self.page.route('**/api/auth', lambda route: route.fulfill(json={'user': STUDENT}))
        self.addCleanup(self.page.close)

    def open(self, path):
        self.page.goto(ORIGIN + path, wait_until='domcontentloaded')

    def test_pricing_shows_term_cost_and_daily_grants(self):
        self.open('/pricing')
        plans = [('classes', '2,000', '1 month', 'No daily plan credits'),
                 ('interactive', '4,500', '3 months', '500 credits per day'),
                 ('all-access', '6,000', '6 months', '1,500 credits per day')]
        for slug, amount, months, credits in plans:
            plan = self.page.locator('#' + slug)
            expect(plan.locator('.plan-price')).to_contain_text(amount)
            expect(plan.locator('.plan-price')).to_contain_text(months)
            expect(plan.get_by_text(credits, exact=True)).to_be_visible()
        details = self.page.get_by_role('button', name='Plan and upgrade details')
        details.focus()
        expect(self.page.get_by_role('tooltip')).to_contain_text('first month of your current plan')
        self.page.keyboard.press('Escape')
        expect(self.page.get_by_role('tooltip')).to_have_count(0)
        expect(self.page.get_by_role('link', name='Recharge credits')).to_have_count(0)

    def test_benefit_icons_open_on_hover_and_keep_cards_aligned(self):
        self.page.set_viewport_size({'width': 1280, 'height': 940})
        self.open('/pricing')
        cards = self.page.locator('.plan-card')
        self.assertEqual(cards.count(), 3)
        for selector in ['.plan-price-value', '.plan-benefits', '.plan-cta']:
            tops = [card.locator(selector).bounding_box()['y'] for card in cards.all()]
            self.assertLess(max(tops) - min(tops), 2, tops)
        interactive = self.page.locator('#interactive')
        info = interactive.get_by_role('button', name='Interactive: 500 credits per day')
        info.hover()
        expect(interactive.get_by_role('tooltip')).to_contain_text('after payment confirmation')
        self.page.get_by_role('heading', name='Choose your flow.').hover()
        expect(interactive.get_by_role('tooltip')).to_have_count(0)
        self.assertEqual(self.page.evaluate('document.documentElement.scrollWidth'), 1280)

    def test_benefit_info_is_available_on_touch(self):
        phone = self.browser.new_page(viewport={'width': 320, 'height': 780}, has_touch=True, reduced_motion='reduce')
        try:
            phone.route('https://fonts.googleapis.com/**', lambda route: route.abort())
            phone.goto(ORIGIN + '/pricing', wait_until='domcontentloaded')
            icon = phone.get_by_role('button', name='Classes: No daily plan credits')
            icon.tap()
            expect(phone.get_by_role('tooltip')).to_contain_text('without spending credits')
            icon.tap()
            expect(phone.get_by_role('tooltip')).to_have_count(0)
            self.assertEqual(phone.evaluate('document.documentElement.scrollWidth'), 320)
        finally:
            phone.close()

    def test_select_later_opens_classroom_preview_destination(self):
        self.open('/pricing?access=required')
        expect(self.page.get_by_role('link', name='Select later', exact=False)).to_have_attribute('href', '/dashboard')

    def test_conflicting_coupon_never_shows_discount(self):
        requests = []

        def checkout(route):
            requests.append(route.request.post_data_json)
            route.fulfill(status=409, json={'error': 'Open checkout', 'course': None,
                                          'pending': {'id': 'order_Fixture', 'plan': 'classes', 'amount': 200000},
                                          'upgrades': []})

        self.page.route('**/api/auth/checkout', checkout)
        self.open('/pricing')
        plan = self.page.locator('#all-access')
        plan.get_by_text('Have a coupon?').click()
        plan.get_by_role('textbox', name='All Access coupon code').fill('AUDIT')
        plan.get_by_role('button', name='Apply').click()
        expect(plan.get_by_role('dialog')).to_contain_text('Open order: Classes')
        expect(plan.locator('del')).to_have_count(0)
        self.assertEqual(requests, [{'action': 'quote', 'plan': 'all-access', 'coupon': 'AUDIT'}])

    def test_upgrade_shows_previous_payment_net_price_and_credit_loss(self):
        self.page.route('**/api/auth/checkout', lambda route: route.fulfill(status=409, json={
            'error': 'Course already purchased',
            'course': {'plan': 'classes', 'amount': 200000, 'paidAt': NOW, 'end': NOW + 2678400000, 'active': True},
            'upgradeUntil': NOW + 2678400000,
            'upgrades': [{'plan': 'all-access', 'from': 'order_Fixture', 'originalAmount': 600000,
                          'credit': 200000, 'amount': 400000, 'months': 6}],
        }))
        self.open('/pricing')
        self.page.get_by_role('button', name='Choose All Access').click()
        dialog = self.page.get_by_role('dialog', name='Upgrade to All Access')
        expect(dialog).to_contain_text('Credit for what you already paid')
        expect(dialog).to_contain_text('unused plan credits, including rollover credits, will be lost')
        expect(dialog.get_by_role('button', name='Upgrade to All Access for ₹4,000')).to_be_visible()

    def test_refund_and_certificate_copy_distinguishes_demo_and_paid_access(self):
        self.open('/about')
        expect(self.page.get_by_role('heading', name='Course certificates')).to_be_visible()
        expect(self.page.get_by_role('link', name='Verify a certificate')).to_have_attribute('href', '/certificates')
        expect(self.page.get_by_text('7 calendar days of payment')).to_be_visible()
        expect(self.page.get_by_text('advance renewal', exact=False)).to_have_count(0)
        self.open('/certificates')
        expect(self.page.get_by_role('heading', name='Verify a certificate')).to_be_visible()
        self.page.get_by_role('link', name='Try the demo').click()
        expect(self.page.get_by_text('This is a sample. It has no official validity.')).to_be_visible()
        expect(self.page.get_by_role('link', name='Download sample')).to_be_visible()


if __name__ == '__main__':
    chrome = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
    with sync_playwright() as playwright:
        AcademyPricing.browser = playwright.chromium.launch(executable_path=chrome if chrome.exists() else None)
        result = unittest.main(argv=sys.argv, verbosity=2, exit=False).result
        AcademyPricing.browser.close()
    raise SystemExit(0 if result.wasSuccessful() else 1)

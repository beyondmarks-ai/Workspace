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
        expect(self.page.get_by_text('The classroom preview includes lesson outlines', exact=False)).to_be_visible()
        expect(self.page.get_by_role('link', name='Recharge credits')).to_have_count(0)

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

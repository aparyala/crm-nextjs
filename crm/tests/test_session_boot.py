# Copyright (c) 2026, Frappe Technologies Pvt. Ltd. and Contributors
# See license.txt

from unittest.mock import patch

import frappe

from crm.api.session import get_boot
from crm.tests import CRMTestCase as FrappeTestCase

SALES_USER = "boot-rep@example.com"
NON_CRM_USER = "boot-outsider@example.com"


def _ensure_user(email, roles):
	if not frappe.db.exists("User", email):
		user = frappe.get_doc(
			{"doctype": "User", "email": email, "first_name": "Boot", "send_welcome_email": 0}
		).insert(ignore_permissions=True)
		if roles:
			user.add_roles(*roles)


class TestGetBoot(FrappeTestCase):
	@classmethod
	def setUpClass(cls):
		super().setUpClass()
		_ensure_user(SALES_USER, ["Sales User"])
		_ensure_user(NON_CRM_USER, [])

	def tearDown(self):
		frappe.set_user("Administrator")
		super().tearDown()

	@patch("crm.www.crm.get_set_password_link", return_value=None)
	def test_returns_the_same_boot_as_the_crm_page(self, _link):
		frappe.set_user(SALES_USER)
		result = get_boot()

		self.assertNotIn("redirect", result)
		boot = result["boot"]
		for key in (
			"csrf_token",
			"site_name",
			"socketio_port",
			"sysdefaults",
			"timezone",
			"translated_messages",
			"crm_setup_pending",
			"has_automation_engine",
		):
			self.assertIn(key, boot)
		self.assertEqual(boot["site_name"], frappe.local.site)

	def test_users_without_crm_access_get_only_a_csrf_token(self):
		frappe.set_user(NON_CRM_USER)
		result = get_boot()

		self.assertEqual(set(result), {"not_permitted", "csrf_token"})
		self.assertTrue(result["not_permitted"])
		self.assertTrue(result["csrf_token"])

	@patch("crm.www.crm.get_set_password_link", return_value="/update-password?key=abc")
	def test_returns_the_set_password_link_instead_of_boot(self, _link):
		frappe.set_user(SALES_USER)
		self.assertEqual(get_boot(), {"redirect": "/update-password?key=abc"})

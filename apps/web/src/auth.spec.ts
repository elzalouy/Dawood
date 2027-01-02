import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_GRANULAR_PERMISSIONS } from "@dawood/contracts";
import {
  can,
  isClientUser,
  navFor,
  pageForPath,
  type WebUser,
} from "./auth.ts";

function user(
  role: WebUser["role"],
  permissions: readonly string[],
): WebUser {
  return {
    id: "00000000-0000-4000-8000-000000000099",
    email: "test@dawood.local",
    fullName: "Test User",
    role,
    clientId: role === "CLIENT" ? "11111111-1111-4111-8111-111111111111" : null,
    companyId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    permissions: [...permissions],
  };
}

describe("Phase 4 web permission registry", () => {
  it("shows Finance for Management and hides it for Design", () => {
    const management = user(
      "MANAGEMENT",
      DEFAULT_GRANULAR_PERMISSIONS.MANAGEMENT,
    );
    const design = user(
      "INTERIOR_DESIGN_ENGINEER",
      DEFAULT_GRANULAR_PERMISSIONS.INTERIOR_DESIGN_ENGINEER,
    );
    assert.equal(
      navFor(management).some((page) => page.to === "/finance"),
      true,
    );
    assert.equal(
      navFor(design).some((page) => page.to === "/finance"),
      false,
    );
  });

  it("keeps Quality Daily reports and Finance Workforce out of the menu", () => {
    const quality = user(
      "QUALITY_PROCUREMENT_ENGINEER",
      DEFAULT_GRANULAR_PERMISSIONS.QUALITY_PROCUREMENT_ENGINEER,
    );
    const finance = user(
      "FINANCE_ACCOUNTANT",
      DEFAULT_GRANULAR_PERMISSIONS.FINANCE_ACCOUNTANT,
    );
    assert.equal(can(quality, "daily_reports.read"), true);
    assert.equal(
      navFor(quality).some((page) => page.to === "/daily-reports"),
      false,
    );
    assert.equal(can(finance, "workforce.read"), true);
    assert.equal(
      navFor(finance).some((page) => page.to === "/workforce"),
      false,
    );
  });

  it("gates Approve with finance.approve", () => {
    const management = user(
      "MANAGEMENT",
      DEFAULT_GRANULAR_PERMISSIONS.MANAGEMENT,
    );
    const finance = user(
      "FINANCE_ACCOUNTANT",
      DEFAULT_GRANULAR_PERMISSIONS.FINANCE_ACCOUNTANT,
    );
    assert.equal(can(management, "finance.approve"), true);
    assert.equal(can(finance, "finance.approve"), false);
  });

  it("blocks Users route without users.read", () => {
    const page = pageForPath("/users");
    const management = user(
      "MANAGEMENT",
      DEFAULT_GRANULAR_PERMISSIONS.MANAGEMENT,
    );
    assert.equal(page?.permission, "users.read");
    assert.equal(can(management, page?.permission ?? ""), false);
  });

  it("keeps Super Admin on the staff shell even with portal.read", () => {
    const admin = user("SUPER_ADMIN", DEFAULT_GRANULAR_PERMISSIONS.SUPER_ADMIN);
    const client = user("CLIENT", DEFAULT_GRANULAR_PERMISSIONS.CLIENT);
    assert.equal(can(admin, "portal.read"), true);
    assert.equal(isClientUser(admin), false);
    assert.equal(isClientUser(client), true);
  });
});

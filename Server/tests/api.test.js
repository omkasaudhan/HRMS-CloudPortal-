const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, describe, it } = require("node:test");

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hrms-server-test-"));
process.env.NODE_ENV = "test";
process.env.HRMS_DB_FILE = path.join(tempDir, "test-data.json");

const app = require("../app");

let server;
let baseUrl;

async function apiRequest(route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  return { status: response.status, data };
}

describe("HRMS Express API", () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("responds on legacy /getdata and /api/health", async () => {
    const legacy = await apiRequest("/getdata");
    assert.equal(legacy.status, 200);
    assert.equal(legacy.data, "Hello from getDataApi");

    const health = await apiRequest("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.success, true);
    assert.equal(health.data.counts.employees, 6);
  });

  it("handles signup, login, profile check, and password change", async () => {
    const unauth = await apiRequest("/api/auth/me");
    assert.equal(unauth.status, 401);

    const signupRes = await apiRequest("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        name: "Test Manager",
        email: "manager@example.com",
        password: "Password123",
      }),
    });
    assert.equal(signupRes.status, 201);
    assert.ok(signupRes.data.token);
    assert.equal(signupRes.data.user.email, "manager@example.com");

    const dupSignup = await apiRequest("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        name: "Test Manager",
        email: "manager@example.com",
        password: "Password123",
      }),
    });
    assert.equal(dupSignup.status, 409);

    const meRes = await apiRequest("/api/auth/me", {
      headers: { Authorization: `Bearer ${signupRes.data.token}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.name, "Test Manager");

    const changePwd = await apiRequest("/api/auth/change-password", {
      method: "POST",
      headers: { Authorization: `Bearer ${signupRes.data.token}` },
      body: JSON.stringify({
        currentPassword: "Password123",
        newPassword: "NewPassword123",
      }),
    });
    assert.equal(changePwd.status, 200);

    const loginNew = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "manager@example.com",
        password: "NewPassword123",
      }),
    });
    assert.equal(loginNew.status, 200);
    assert.ok(loginNew.data.token);
  });

  it("performs full employee CRUD and validation", async () => {
    const created = await apiRequest("/api/employees", {
      method: "POST",
      body: JSON.stringify({
        name: "Alex Rivera",
        email: "alex@example.com",
        department: "Engineering",
        position: "DevOps Engineer",
        joinDate: "2026-12-01",
        salary: 92000,
      }),
    });
    assert.equal(created.status, 201);
    const empId = created.data.employee.id;

    const dup = await apiRequest("/api/employees", {
      method: "POST",
      body: JSON.stringify({
        name: "Alex Dup",
        email: "alex@example.com",
        department: "Engineering",
        position: "SRE",
      }),
    });
    assert.equal(dup.status, 409);

    const updated = await apiRequest(`/api/employees/${empId}`, {
      method: "PUT",
      body: JSON.stringify({ position: "Staff DevOps Engineer" }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.employee.position, "Staff DevOps Engineer");

    const toggled = await apiRequest(`/api/employees/${empId}/status`, {
      method: "PATCH",
      body: JSON.stringify({}),
    });
    assert.equal(toggled.status, 200);
    assert.equal(toggled.data.employee.status, "Inactive");

    const deleted = await apiRequest(`/api/employees/${empId}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);

    const missing = await apiRequest(`/api/employees/${empId}`);
    assert.equal(missing.status, 404);
  });

  it("performs attendance marking, initialization, status patch, and delete", async () => {
    const badTime = await apiRequest("/api/attendance", {
      method: "POST",
      body: JSON.stringify({
        employeeId: 1,
        date: "2026-12-20",
        status: "Present",
        checkIn: "18:00",
        checkOut: "09:00",
      }),
    });
    assert.equal(badTime.status, 400);

    const init = await apiRequest("/api/attendance/initialize", {
      method: "POST",
      body: JSON.stringify({ date: "2026-12-20" }),
    });
    assert.equal(init.status, 201);
    assert.equal(init.data.createdCount, 6);

    const recordId = init.data.records[0].id;
    const patched = await apiRequest(`/api/attendance/${recordId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: "Late" }),
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.record.status, "Late");

    const removed = await apiRequest(`/api/attendance/${recordId}`, {
      method: "DELETE",
    });
    assert.equal(removed.status, 200);
  });

  it("performs project CRUD and progress completion transitions", async () => {
    const created = await apiRequest("/api/projects", {
      method: "POST",
      body: JSON.stringify({
        name: "API Integration Suite",
        department: "Engineering",
        leadId: 1,
        progress: 90,
        status: "In Progress",
        priority: "High",
        budget: 30000,
      }),
    });
    assert.equal(created.status, 201);
    const projectId = created.data.project.id;

    const bumped = await apiRequest(`/api/projects/${projectId}/progress`, {
      method: "PATCH",
      body: JSON.stringify({ delta: 10 }),
    });
    assert.equal(bumped.status, 200);
    assert.equal(bumped.data.project.progress, 100);
    assert.equal(bumped.data.project.status, "Completed");

    const deleted = await apiRequest(`/api/projects/${projectId}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 200);
  });

  it("computes reports summary and updates/resets settings", async () => {
    const reports = await apiRequest("/api/reports/summary?timeframe=quarter");
    assert.equal(reports.status, 200);
    assert.equal(reports.data.timeframe, "quarter");
    assert.equal(reports.data.departmentPayroll.length, 6);

    const updatedSettings = await apiRequest("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        companyName: "Nova Tech HRMS",
        gracePeriodMinutes: 20,
      }),
    });
    assert.equal(updatedSettings.status, 200);
    assert.equal(updatedSettings.data.settings.companyName, "Nova Tech HRMS");

    const badSettings = await apiRequest("/api/settings", {
      method: "PUT",
      body: JSON.stringify({
        workStartTime: "18:00",
        workEndTime: "09:00",
      }),
    });
    assert.equal(badSettings.status, 400);

    const reset = await apiRequest("/api/settings/reset", {
      method: "POST",
    });
    assert.equal(reset.status, 200);
    assert.equal(reset.data.settings.companyName, "Acme Corp HRMS");
  });

  it("returns 404 JSON for unknown routes", async () => {
    const res = await apiRequest("/api/does-not-exist");
    assert.equal(res.status, 404);
    assert.equal(res.data.success, false);
  });
});

const db = require("../Database/db");
const {
  HttpError,
  matchesSearch,
  parsePositiveId,
} = require("../Utils/httpHelpers");

const PROJECT_STATUSES = new Set([
  "Planning",
  "In Progress",
  "On Hold",
  "Completed",
]);
const PROJECT_PRIORITIES = new Set(["High", "Medium", "Low"]);

function validateProjectPayload(body, employees) {
  const name = String(body.name || "").trim();
  const department = String(body.department || "Engineering").trim();
  const status = String(body.status || "Planning").trim();
  const priority = String(body.priority || "Medium").trim();
  const startDate = String(body.startDate || "").trim();
  const deadline = String(body.deadline || "").trim();
  const budget = Math.max(0, Number(body.budget ?? 0));
  const rawProgress = Number(body.progress ?? 0);

  if (!name) throw new HttpError(400, "Project name is required.");
  if (!PROJECT_STATUSES.has(status)) {
    throw new HttpError(400, `Invalid project status: "${status}".`);
  }
  if (!PROJECT_PRIORITIES.has(priority)) {
    throw new HttpError(400, `Invalid project priority: "${priority}".`);
  }
  if (startDate && deadline && deadline < startDate) {
    throw new HttpError(400, "Deadline cannot be earlier than start date.");
  }
  if (Number.isNaN(budget)) {
    throw new HttpError(400, "Budget must be a valid number.");
  }
  if (Number.isNaN(rawProgress)) {
    throw new HttpError(400, "Progress must be a valid number.");
  }

  const progress = Math.min(100, Math.max(0, rawProgress));
  const leadId =
    body.leadId !== undefined && body.leadId !== ""
      ? parsePositiveId(body.leadId, "leadId")
      : employees[0]?.id || 1;

  const teamSet = new Set(
    Array.isArray(body.teamIds) ? body.teamIds.map(Number).filter(Boolean) : [],
  );
  if (leadId) teamSet.add(leadId);

  return {
    name,
    department,
    leadId,
    teamIds: Array.from(teamSet),
    status: progress === 100 ? "Completed" : status,
    priority,
    progress,
    startDate,
    deadline,
    budget,
    description: String(body.description || "").trim(),
  };
}

function listProjects(req, res) {
  const { status, priority, department, search } = req.query;
  const state = db.readData();
  const employeeMap = new Map(state.employees.map((e) => [e.id, e]));

  const projects = state.projects.filter((proj) => {
    if (status && status !== "All" && proj.status !== status) return false;
    if (priority && priority !== "All" && proj.priority !== priority) {
      return false;
    }
    if (department && department !== "All" && proj.department !== department) {
      return false;
    }

    const leadName = employeeMap.get(proj.leadId)?.name || "";
    const teamNames = proj.teamIds
      .map((id) => employeeMap.get(id)?.name || "")
      .join(" ");

    return matchesSearch(
      [
        proj.name,
        proj.department,
        proj.status,
        proj.priority,
        proj.description,
        leadName,
        teamNames,
      ],
      search,
    );
  });

  res.json({
    success: true,
    count: projects.length,
    projects,
  });
}

function getProjectById(req, res) {
  const id = parsePositiveId(req.params.id, "project ID");
  const { projects } = db.readData();
  const project = projects.find((p) => p.id === id);
  if (!project) {
    throw new HttpError(404, `Project ${id} not found.`);
  }
  res.json({ success: true, project });
}

function createProject(req, res) {
  const created = db.updateData((state) => {
    const clean = validateProjectPayload(req.body || {}, state.employees);
    const project = {
      id: db.getNextId(state.projects),
      ...clean,
    };
    state.projects.unshift(project);
    return project;
  });

  res.status(201).json({
    success: true,
    project: created,
  });
}

function updateProject(req, res) {
  const id = parsePositiveId(req.params.id, "project ID");
  const updated = db.updateData((state) => {
    const idx = state.projects.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Project ${id} not found.`);
    }
    const merged = { ...state.projects[idx], ...(req.body || {}) };
    const clean = validateProjectPayload(merged, state.employees);
    state.projects[idx] = { id, ...clean };
    return state.projects[idx];
  });

  res.json({
    success: true,
    project: updated,
  });
}

function adjustProjectProgress(req, res) {
  const id = parsePositiveId(req.params.id, "project ID");
  const updated = db.updateData((state) => {
    const proj = state.projects.find((p) => p.id === id);
    if (!proj) {
      throw new HttpError(404, `Project ${id} not found.`);
    }

    let nextProgress = proj.progress;
    if (req.body?.progress !== undefined) {
      nextProgress = Number(req.body.progress);
    } else if (req.body?.delta !== undefined) {
      nextProgress = proj.progress + Number(req.body.delta);
    } else {
      throw new HttpError(400, "Provide either progress or delta.");
    }

    if (Number.isNaN(nextProgress)) {
      throw new HttpError(400, "Progress value must be numeric.");
    }

    proj.progress = Math.min(100, Math.max(0, nextProgress));
    if (proj.progress === 100) {
      proj.status = "Completed";
    } else if (proj.progress > 0 && proj.status === "Planning") {
      proj.status = "In Progress";
    } else if (proj.progress < 100 && proj.status === "Completed") {
      proj.status = "In Progress";
    }
    return proj;
  });

  res.json({
    success: true,
    project: updated,
  });
}

function deleteProject(req, res) {
  const id = parsePositiveId(req.params.id, "project ID");
  const removed = db.updateData((state) => {
    const idx = state.projects.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new HttpError(404, `Project ${id} not found.`);
    }
    const [deleted] = state.projects.splice(idx, 1);
    return deleted;
  });

  res.json({
    success: true,
    project: removed,
  });
}

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  adjustProjectProgress,
  deleteProject,
};

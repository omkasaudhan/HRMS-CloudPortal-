import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import StatCards from "./StatCards";
import {
  DEPARTMENTS,
  INITIAL_EMPLOYEES,
  formatCurrency,
  getEmployeeAvatar,
  matchesSearchQuery,
} from "./hrmsData";
import { projectsApi } from "../../services/hrmsApi";
import "./Projects.css";

const PROJECT_STATUSES = ["Planning", "In Progress", "On Hold", "Completed"];
const PROJECT_PRIORITIES = ["High", "Medium", "Low"];

const STATUS_CLASS_MAP = {
  Planning: "proj-status-planning",
  "In Progress": "proj-status-progress",
  "On Hold": "proj-status-hold",
  Completed: "proj-status-completed",
};

const PRIORITY_CLASS_MAP = {
  High: "proj-priority-high",
  Medium: "proj-priority-medium",
  Low: "proj-priority-low",
};

const INITIAL_PROJECTS = [
  {
    id: 1,
    name: "HRMS Cloud Portal v2",
    department: "Engineering",
    leadId: 1,
    teamIds: [1, 2, 6],
    status: "In Progress",
    priority: "High",
    progress: 72,
    startDate: "2026-09-01",
    deadline: "2026-12-30",
    budget: 85000,
    description:
      "Modernize employee self-service, attendance tracking, and automated payroll exports.",
  },
  {
    id: 2,
    name: "Annual Talent Onboarding Drive",
    department: "HR",
    leadId: 2,
    teamIds: [2, 4],
    status: "In Progress",
    priority: "Medium",
    progress: 55,
    startDate: "2026-10-10",
    deadline: "2027-01-15",
    budget: 32000,
    description:
      "Standardize onboarding checklists, welcome kits, and 30-60-90 day review templates.",
  },
  {
    id: 3,
    name: "Q4 Enterprise Sales Pipeline",
    department: "Sales",
    leadId: 3,
    teamIds: [3, 4, 5],
    status: "Completed",
    priority: "High",
    progress: 100,
    startDate: "2026-08-01",
    deadline: "2026-11-30",
    budget: 48000,
    description:
      "Launch outbound CRM sequences and regional partner enablement collateral.",
  },
  {
    id: 4,
    name: "FY27 Budget & Cost Audit",
    department: "Finance",
    leadId: 5,
    teamIds: [5, 6],
    status: "Planning",
    priority: "Medium",
    progress: 20,
    startDate: "2026-12-01",
    deadline: "2027-02-20",
    budget: 24000,
    description:
      "Departmental cost center forecast and headcount planning for upcoming fiscal year.",
  },
  {
    id: 5,
    name: "Brand Refresh & Careers Site",
    department: "Marketing",
    leadId: 4,
    teamIds: [4, 1],
    status: "On Hold",
    priority: "Low",
    progress: 40,
    startDate: "2026-09-15",
    deadline: "2027-01-25",
    budget: 29500,
    description:
      "Redesign public careers landing pages with employee testimonials and team stories.",
  },
];

function createEmptyProjectForm(employees = INITIAL_EMPLOYEES) {
  const firstId = employees[0]?.id;
  return {
    name: "",
    department: "Engineering",
    leadId: firstId !== undefined ? String(firstId) : "",
    teamIds: firstId !== undefined ? [firstId] : [],
    status: "Planning",
    priority: "Medium",
    progress: 15,
    startDate: "2026-12-01",
    deadline: "2027-01-31",
    budget: "25000",
    description: "",
  };
}

/**
 * Projects tab for tracking departmental initiatives, team assignments,
 * progress updates, and grid/table views.
 */
function Projects() {
  const outletContext = useOutletContext() || {};
  const employees = outletContext.employees || INITIAL_EMPLOYEES;
  const globalSearch = outletContext.searchQuery || "";

  const [projects, setProjects] = useState(INITIAL_PROJECTS);

  useEffect(() => {
    let cancelled = false;
    projectsApi
      .list()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.projects)) {
          setProjects(res.projects);
        }
      })
      .catch(() => {
        // Fallback silently to initial projects when server is offline
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [localSearch, setLocalSearch] = useState("");
  const [viewMode, setViewMode] = useState("grid");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState(() =>
    createEmptyProjectForm(employees),
  );

  const employeeMap = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => map.set(emp.id, emp));
    return map;
  }, [employees]);

  const filteredProjects = useMemo(() => {
    const activeSearch = localSearch || globalSearch;
    return projects.filter((proj) => {
      if (statusFilter !== "All" && proj.status !== statusFilter) return false;
      if (priorityFilter !== "All" && proj.priority !== priorityFilter) {
        return false;
      }
      if (
        departmentFilter !== "All" &&
        proj.department !== departmentFilter
      ) {
        return false;
      }

      const lead = employeeMap.get(proj.leadId);
      const teamNames = proj.teamIds
        .map((id) => employeeMap.get(id)?.name || "")
        .join(" ");

      return matchesSearchQuery(
        [
          proj.name,
          proj.department,
          proj.status,
          proj.priority,
          proj.description,
          lead?.name,
          teamNames,
        ],
        activeSearch,
      );
    });
  }, [
    projects,
    statusFilter,
    priorityFilter,
    departmentFilter,
    localSearch,
    globalSearch,
    employeeMap,
  ]);

  const stats = useMemo(() => {
    const total = projects.length;
    const inProgress = projects.filter((p) => p.status === "In Progress").length;
    const completed = projects.filter((p) => p.status === "Completed").length;
    const totalBudget = projects.reduce((sum, p) => sum + (p.budget || 0), 0);

    return [
      {
        label: "Total Projects",
        value: total,
        icon: "💼",
        color: "#667eea",
        subtitle: `${filteredProjects.length} currently shown`,
      },
      {
        label: "In Progress",
        value: inProgress,
        icon: "🚀",
        color: "#3b82f6",
        subtitle: "Active delivery streams",
      },
      {
        label: "Completed",
        value: completed,
        icon: "✅",
        color: "#10b981",
        subtitle:
          total > 0
            ? `${Math.round((completed / total) * 100)}% completion rate`
            : "0% completion rate",
      },
      {
        label: "Allocated Budget",
        value: formatCurrency(totalBudget),
        icon: "💰",
        color: "#8b5cf6",
        subtitle: "Across all departments",
      },
    ];
  }, [projects, filteredProjects.length]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormError("");
    setFormData(createEmptyProjectForm(employees));
    setShowForm(true);
  };

  const openEditForm = (project) => {
    setEditingId(project.id);
    setFormError("");
    setFormData({
      name: project.name,
      department: project.department,
      leadId: String(project.leadId),
      teamIds: [...project.teamIds],
      status: project.status,
      priority: project.priority,
      progress: project.progress,
      startDate: project.startDate,
      deadline: project.deadline,
      budget: String(project.budget),
      description: project.description,
    });
    setShowForm(true);
  };

  const toggleTeamMember = (empId) => {
    setFormData((prev) => {
      const exists = prev.teamIds.includes(empId);
      const nextTeam = exists
        ? prev.teamIds.filter((id) => id !== empId)
        : [...prev.teamIds, empId];
      return { ...prev, teamIds: nextTeam };
    });
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    if (!trimmedName) {
      setFormError("Project name is required.");
      return;
    }
    if (
      formData.startDate &&
      formData.deadline &&
      formData.deadline < formData.startDate
    ) {
      setFormError("Deadline cannot be earlier than start date.");
      return;
    }

    const leadIdNum = Number(formData.leadId);
    const mergedTeam = formData.teamIds.includes(leadIdNum)
      ? formData.teamIds
      : [leadIdNum, ...formData.teamIds];
    const progressNum = Math.min(100, Math.max(0, Number(formData.progress) || 0));
    const derivedStatus =
      progressNum === 100 ? "Completed" : formData.status;

    const payload = {
      name: trimmedName,
      department: formData.department,
      leadId: leadIdNum,
      teamIds: mergedTeam,
      status: derivedStatus,
      priority: formData.priority,
      progress: progressNum,
      startDate: formData.startDate,
      deadline: formData.deadline,
      budget: Math.max(0, Number(formData.budget) || 0),
      description: formData.description.trim(),
    };

    try {
      if (editingId !== null) {
        const res = await projectsApi.update(editingId, payload);
        setProjects((prev) =>
          prev.map((proj) => (proj.id === editingId ? res.project : proj)),
        );
      } else {
        const res = await projectsApi.create(payload);
        setProjects((prev) => [res.project, ...prev]);
      }
    } catch (err) {
      if (!err.isNetworkError) {
        setFormError(err.message);
        return;
      }
      setProjects((prev) => {
        if (editingId !== null) {
          return prev.map((proj) =>
            proj.id === editingId ? { ...proj, ...payload } : proj,
          );
        }
        const nextId =
          prev.reduce((max, proj) => Math.max(max, proj.id), 0) + 1;
        return [{ id: nextId, ...payload }, ...prev];
      });
    }

    setShowForm(false);
    setEditingId(null);
    setFormError("");
  };

  const handleAdjustProgress = async (projectId, delta) => {
    try {
      const res = await projectsApi.adjustProgress(projectId, { delta });
      setProjects((prev) =>
        prev.map((proj) => (proj.id === projectId ? res.project : proj)),
      );
      return;
    } catch (err) {
      if (!err.isNetworkError) return;
    }

    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== projectId) return proj;
        const nextProgress = Math.min(100, Math.max(0, proj.progress + delta));
        let nextStatus = proj.status;
        if (nextProgress === 100) {
          nextStatus = "Completed";
        } else if (nextProgress > 0 && proj.status === "Planning") {
          nextStatus = "In Progress";
        } else if (nextProgress < 100 && proj.status === "Completed") {
          nextStatus = "In Progress";
        }
        return { ...proj, progress: nextProgress, status: nextStatus };
      }),
    );
  };

  const handleDeleteProject = async (projectId) => {
    try {
      await projectsApi.remove(projectId);
    } catch (err) {
      if (!err.isNetworkError) return;
    }
    setProjects((prev) => prev.filter((proj) => proj.id !== projectId));
  };

  return (
    <div className="projects-page">
      <StatCards stats={stats} />

      <section className="projects-section">
        <div className="section-header">
          <div>
            <h2>Projects Workspace</h2>
            <p className="proj-subtitle">
              Plan deliverables, allocate teams, and monitor completion milestones.
            </p>
          </div>
          <div className="proj-header-actions">
            <div className="proj-view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={`proj-toggle-btn ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
              >
                ⊞ Grid
              </button>
              <button
                type="button"
                className={`proj-toggle-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
              >
                ☰ Table
              </button>
            </div>
            <button
              type="button"
              className="btn-add-employee"
              onClick={() => (showForm ? setShowForm(false) : openCreateForm())}
            >
              {showForm ? "✕ Close Form" : "+ New Project"}
            </button>
          </div>
        </div>

        <div className="proj-filter-bar">
          <div className="proj-filter-group">
            <label htmlFor="proj-status-filter">Status</label>
            <select
              id="proj-status-filter"
              className="proj-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              {PROJECT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="proj-filter-group">
            <label htmlFor="proj-priority-filter">Priority</label>
            <select
              id="proj-priority-filter"
              className="proj-select"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="All">All Priorities</option>
              {PROJECT_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </div>

          <div className="proj-filter-group">
            <label htmlFor="proj-dept-filter">Department</label>
            <select
              id="proj-dept-filter"
              className="proj-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="proj-filter-group">
            <label htmlFor="proj-search-input">Search Projects</label>
            <input
              id="proj-search-input"
              type="text"
              className="proj-input"
              placeholder="Title, lead, or team..."
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
            />
          </div>
        </div>

        {showForm && (
          <form className="add-employee-form proj-form" onSubmit={handleFormSubmit}>
            <h3>
              {editingId !== null ? "Edit Project" : "Create New Project"}
            </h3>
            {formError && <p className="proj-form-error">{formError}</p>}

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="proj-name">Project Title *</label>
                <input
                  id="proj-name"
                  type="text"
                  className="proj-input"
                  placeholder="Enter project name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="proj-dept">Department *</label>
                <select
                  id="proj-dept"
                  className="proj-select"
                  value={formData.department}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      department: e.target.value,
                    }))
                  }
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="proj-lead">Project Lead *</label>
                <select
                  id="proj-lead"
                  className="proj-select"
                  value={formData.leadId}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, leadId: e.target.value }))
                  }
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.department})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="proj-budget">Budget (USD)</label>
                <input
                  id="proj-budget"
                  type="number"
                  min="0"
                  step="500"
                  className="proj-input"
                  value={formData.budget}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, budget: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="proj-status">Status</label>
                <select
                  id="proj-status"
                  className="proj-select"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, status: e.target.value }))
                  }
                >
                  {PROJECT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="proj-priority">Priority</label>
                <select
                  id="proj-priority"
                  className="proj-select"
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      priority: e.target.value,
                    }))
                  }
                >
                  {PROJECT_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="proj-start">Start Date</label>
                <input
                  id="proj-start"
                  type="date"
                  className="proj-input"
                  value={formData.startDate}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      startDate: e.target.value,
                    }))
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="proj-deadline">Deadline</label>
                <input
                  id="proj-deadline"
                  type="date"
                  className="proj-input"
                  value={formData.deadline}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      deadline: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="proj-progress">
                  Progress ({formData.progress}%)
                </label>
                <input
                  id="proj-progress"
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  className="proj-range"
                  value={formData.progress}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      progress: Number(e.target.value),
                    }))
                  }
                />
              </div>
              <div className="form-group">
                <label htmlFor="proj-desc">Description</label>
                <input
                  id="proj-desc"
                  type="text"
                  className="proj-input"
                  placeholder="Key objectives and deliverables"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="proj-team-picker">
              <span className="proj-team-label">Assign Team Members</span>
              <div className="proj-team-chips">
                {employees.map((emp) => {
                  const selected = formData.teamIds.includes(emp.id);
                  return (
                    <button
                      key={emp.id}
                      type="button"
                      className={`proj-member-chip ${selected ? "selected" : ""}`}
                      onClick={() => toggleTeamMember(emp.id)}
                    >
                      <img src={getEmployeeAvatar(emp.id)} alt={emp.name} />
                      <span>{emp.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-submit">
                {editingId !== null ? "Update Project" : "Create Project"}
              </button>
              <button
                type="button"
                className="btn-cancel"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setFormError("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {filteredProjects.length === 0 ? (
          <div className="proj-empty-card">
            <p>No projects match your current filters.</p>
            <button
              type="button"
              className="btn-add-employee"
              onClick={openCreateForm}
            >
              + Create First Project
            </button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="proj-grid">
            {filteredProjects.map((proj) => {
              const lead = employeeMap.get(proj.leadId);
              return (
                <article key={proj.id} className="proj-card">
                  <div className="proj-card-top">
                    <span className="proj-dept-tag">{proj.department}</span>
                    <div className="proj-badges">
                      <span
                        className={`proj-badge ${PRIORITY_CLASS_MAP[proj.priority] || ""}`}
                      >
                        {proj.priority}
                      </span>
                      <span
                        className={`proj-badge ${STATUS_CLASS_MAP[proj.status] || ""}`}
                      >
                        {proj.status}
                      </span>
                    </div>
                  </div>

                  <h3 className="proj-card-title">{proj.name}</h3>
                  <p className="proj-card-desc">
                    {proj.description || "No project summary provided."}
                  </p>

                  <div className="proj-progress-block">
                    <div className="proj-progress-header">
                      <span>Completion</span>
                      <strong>{proj.progress}%</strong>
                    </div>
                    <div className="proj-progress-track">
                      <div
                        className={`proj-progress-fill ${proj.progress === 100 ? "complete" : ""}`}
                        style={{ width: `${proj.progress}%` }}
                      />
                    </div>
                    <div className="proj-progress-controls">
                      <button
                        type="button"
                        className="proj-step-btn"
                        onClick={() => handleAdjustProgress(proj.id, -10)}
                        disabled={proj.progress === 0}
                      >
                        -10%
                      </button>
                      <button
                        type="button"
                        className="proj-step-btn"
                        onClick={() => handleAdjustProgress(proj.id, 10)}
                        disabled={proj.progress === 100}
                      >
                        +10%
                      </button>
                    </div>
                  </div>

                  <div className="proj-meta-row">
                    <div>
                      <span className="proj-meta-label">Lead</span>
                      <div className="proj-lead-info">
                        {lead && (
                          <img
                            src={getEmployeeAvatar(lead.id)}
                            alt={lead.name}
                          />
                        )}
                        <span>{lead ? lead.name : "Unassigned"}</span>
                      </div>
                    </div>
                    <div>
                      <span className="proj-meta-label">Team</span>
                      <div className="proj-avatar-stack">
                        {proj.teamIds.map((memberId) => {
                          const member = employeeMap.get(memberId);
                          if (!member) return null;
                          return (
                            <img
                              key={memberId}
                              src={getEmployeeAvatar(memberId)}
                              alt={member.name}
                              title={member.name}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="proj-card-footer">
                    <div className="proj-footer-dates">
                      <span>Due: {proj.deadline || "TBD"}</span>
                      <strong>{formatCurrency(proj.budget)}</strong>
                    </div>
                    <div className="action-buttons">
                      <button
                        type="button"
                        className="btn-edit"
                        onClick={() => openEditForm(proj)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn-delete"
                        onClick={() => handleDeleteProject(proj.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="employees-table-wrapper proj-table-wrapper">
            <table className="employees-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Department</th>
                  <th>Lead</th>
                  <th>Team</th>
                  <th>Deadline</th>
                  <th>Budget</th>
                  <th>Progress</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProjects.map((proj) => {
                  const lead = employeeMap.get(proj.leadId);
                  return (
                    <tr key={proj.id}>
                      <td className="employee-name">{proj.name}</td>
                      <td>{proj.department}</td>
                      <td>{lead ? lead.name : "Unassigned"}</td>
                      <td>{proj.teamIds.length} members</td>
                      <td>{proj.deadline || "TBD"}</td>
                      <td>{formatCurrency(proj.budget)}</td>
                      <td>
                        <div className="proj-table-progress">
                          <div className="proj-progress-track">
                            <div
                              className={`proj-progress-fill ${proj.progress === 100 ? "complete" : ""}`}
                              style={{ width: `${proj.progress}%` }}
                            />
                          </div>
                          <span>{proj.progress}%</span>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`proj-badge ${PRIORITY_CLASS_MAP[proj.priority] || ""}`}
                        >
                          {proj.priority}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`proj-badge ${STATUS_CLASS_MAP[proj.status] || ""}`}
                        >
                          {proj.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditForm(proj)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDeleteProject(proj.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default Projects;

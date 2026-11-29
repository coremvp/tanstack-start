import '@tanstack/react-start/server-only';

import {
  ProjectRepository,
  type ProjectCursor,
} from "@/lib/db/repositories/project.repository";
import { OrganizationRepository } from "@/lib/db/repositories/organization.repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  canPerformOrganizationAction,
  type OrganizationAction,
} from "@/services/organizations/permissions";

export class ProjectUnauthenticatedError extends Error {
  readonly code = "project_unauthenticated";
}
export class ProjectNotFoundError extends Error {
  readonly code = "project_not_found";
}
export class ProjectArchivedError extends Error {
  readonly code = "project_archived";
}
export class ProjectForbiddenError extends Error {
  readonly code = "project_access_denied";
}

const requireActor = async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous)
    throw new ProjectUnauthenticatedError();
  await OrganizationRepository.ensurePersonal(user.id);
  return user.id;
};

const requireAccess = async (
  userId: string,
  organizationId: string,
  action: OrganizationAction,
) => {
  const role = await OrganizationRepository.findRole(userId, organizationId);
  if (!role) throw new ProjectNotFoundError();
  if (!canPerformOrganizationAction(role, action))
    throw new ProjectForbiddenError();
};

const pageSize = 20;

const decodeCursor = (value: string | undefined): ProjectCursor | null => {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    );
    if (
      !Array.isArray(parsed) ||
      parsed.length !== 2 ||
      typeof parsed[0] !== "string" ||
      typeof parsed[1] !== "string" ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(parsed[0]) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        parsed[1],
      )
    ) {
      throw new Error("Invalid cursor.");
    }
    const createdAt = new Date(parsed[0]);
    if (
      Number.isNaN(createdAt.getTime()) ||
      createdAt.toISOString() !== parsed[0]
    )
      throw new Error("Invalid cursor.");
    return { createdAt, id: parsed[1] };
  } catch {
    throw new ProjectInvalidCursorError();
  }
};

export class ProjectInvalidCursorError extends Error {
  readonly code = "invalid_request";
}

export const listProjects = async (
  organizationId: string,
  archived: boolean,
  cursor?: string,
) => {
  const userId = await requireActor();
  await requireAccess(userId, organizationId, "read_project");
  const rows = await ProjectRepository.list(
    organizationId,
    archived,
    decodeCursor(cursor),
    pageSize + 1,
  );
  const data = rows.slice(0, pageSize);
  const last = data.at(-1);
  return {
    data,
    nextCursor:
      rows.length > pageSize && last
        ? Buffer.from(
            JSON.stringify([last.createdAt.toISOString(), last.id]),
          ).toString("base64url")
        : null,
  };
};

export const createProject = async (organizationId: string, name: string) => {
  const userId = await requireActor();
  await requireAccess(userId, organizationId, "create_project");
  return ProjectRepository.create(organizationId, name);
};

export const getProject = async (projectId: string) => {
  const userId = await requireActor();
  const project = await ProjectRepository.findById(projectId);
  if (!project) throw new ProjectNotFoundError();
  await requireAccess(userId, project.organizationId, "read_project");
  return project;
};

export const changeProject = async (
  projectId: string,
  operation:
    | { action: "rename"; name: string }
    | { action: "archive" }
    | { action: "restore" },
) => {
  const userId = await requireActor();
  const current = await ProjectRepository.findById(projectId);
  if (!current) throw new ProjectNotFoundError();
  const organizationId = current.organizationId;
  await requireAccess(
    userId,
    organizationId,
    operation.action === "rename"
      ? "rename_project"
      : operation.action === "archive"
        ? "archive_project"
        : "restore_project",
  );
  if (operation.action === "rename") {
    const project = await ProjectRepository.rename(
      organizationId,
      projectId,
      operation.name,
    );
    if (project) return project;
    const existing = await ProjectRepository.findForOrganization(
      organizationId,
      projectId,
    );
    if (existing?.archivedAt) throw new ProjectArchivedError();
    throw new ProjectNotFoundError();
  }
  const project =
    operation.action === "archive"
      ? await ProjectRepository.archive(organizationId, projectId)
      : await ProjectRepository.restore(organizationId, projectId);
  if (!project) throw new ProjectNotFoundError();
  return project;
};

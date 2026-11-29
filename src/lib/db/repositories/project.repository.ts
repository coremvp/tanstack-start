import '@tanstack/react-start/server-only';

import { and, desc, eq, isNotNull, isNull, lt, or } from "drizzle-orm";

import { getDb } from "../database";
import { projects } from "../models/projects";

export type ProjectCursor = { createdAt: Date; id: string };

export const ProjectRepository = {
  async create(organizationId: string, name: string) {
    const [project] = await getDb()
      .insert(projects)
      .values({ organizationId, name })
      .returning();
    if (!project) throw new Error("Project creation failed.");
    return project;
  },

  async list(
    organizationId: string,
    archived: boolean,
    cursor: ProjectCursor | null,
    limit: number,
  ) {
    return getDb()
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.organizationId, organizationId),
          archived
            ? isNotNull(projects.archivedAt)
            : isNull(projects.archivedAt),
          cursor
            ? or(
                lt(projects.createdAt, cursor.createdAt),
                and(
                  eq(projects.createdAt, cursor.createdAt),
                  lt(projects.id, cursor.id),
                ),
              )
            : undefined,
        ),
      )
      .orderBy(desc(projects.createdAt), desc(projects.id))
      .limit(limit);
  },

  async findForOrganization(organizationId: string, projectId: string) {
    const [project] = await getDb()
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.organizationId, organizationId),
          eq(projects.id, projectId),
        ),
      )
      .limit(1);
    return project ?? null;
  },

  async findById(projectId: string) {
    const [project] = await getDb()
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);
    return project ?? null;
  },

  async rename(organizationId: string, projectId: string, name: string) {
    const [project] = await getDb()
      .update(projects)
      .set({ name, updatedAt: new Date() })
      .where(
        and(
          eq(projects.organizationId, organizationId),
          eq(projects.id, projectId),
          isNull(projects.archivedAt),
        ),
      )
      .returning();
    return project ?? null;
  },

  async archive(organizationId: string, projectId: string) {
    const now = new Date();
    const [project] = await getDb()
      .update(projects)
      .set({ archivedAt: now, updatedAt: now })
      .where(
        and(
          eq(projects.organizationId, organizationId),
          eq(projects.id, projectId),
          isNull(projects.archivedAt),
        ),
      )
      .returning();
    return project ?? this.findForOrganization(organizationId, projectId);
  },

  async restore(organizationId: string, projectId: string) {
    const [project] = await getDb()
      .update(projects)
      .set({ archivedAt: null, updatedAt: new Date() })
      .where(
        and(
          eq(projects.organizationId, organizationId),
          eq(projects.id, projectId),
          isNotNull(projects.archivedAt),
        ),
      )
      .returning();
    return project ?? this.findForOrganization(organizationId, projectId);
  },
};

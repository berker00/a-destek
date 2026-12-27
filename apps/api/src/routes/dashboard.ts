import type { FastifyInstance } from "fastify";
import { desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  bannedIps,
  cannedResponses,
  customers,
  departments,
  internalRequests,
  projects,
  tickets,
  users,
  webhooks,
} from "../db/schema.js";
import { getInactivityTimeoutMinutes } from "../lib/inactivity-sweeper.js";
import { getActiveLicenseState } from "../lib/license-service.js";
import { getActiveFileSharingConfig } from "../lib/uploads.js";
import { getWelcomeMessageConfig } from "../lib/welcome-bot.js";
import { requireAdmin } from "../middleware/auth.js";

export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get("/v1/dashboard/overview", {
    preHandler: [requireAdmin],
    schema: {
      tags: ["Dashboard"],
      summary: "Get comprehensive system overview metrics for administrators",
    },
    handler: async () => {
      const [
        allTickets,
        allUsers,
        allCustomers,
        allProjects,
        allDepartments,
        allInternal,
        allWebhooks,
        allBannedIps,
        allCanned,
        recentActiveTicketRows,
        recentActiveInternalRows,
      ] = await Promise.all([
        db
          .select({
            id: tickets.id,
            projectId: tickets.projectId,
            assigneeId: tickets.assigneeId,
            status: tickets.status,
            priority: tickets.priority,
            closedReason: tickets.closedReason,
            createdAt: tickets.createdAt,
          })
          .from(tickets),
        db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            role: users.role,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db
          .select({
            id: customers.id,
            verified: customers.verified,
          })
          .from(customers),
        db
          .select({
            id: projects.id,
            name: projects.name,
            domain: projects.domain,
            widgetLocale: projects.widgetLocale,
          })
          .from(projects),
        db.select({ id: departments.id }).from(departments),
        db
          .select({
            id: internalRequests.id,
            status: internalRequests.status,
          })
          .from(internalRequests),
        db
          .select({
            id: webhooks.id,
            active: webhooks.active,
          })
          .from(webhooks),
        db.select({ id: bannedIps.id }).from(bannedIps),
        db.select({ id: cannedResponses.id }).from(cannedResponses),
        db
          .select({
            id: tickets.id,
            publicCode: tickets.publicCode,
            subject: tickets.subject,
            status: tickets.status,
            priority: tickets.priority,
            ipAddress: tickets.ipAddress,
            updatedAt: tickets.updatedAt,
            projectName: projects.name,
            customerName: customers.name,
            customerEmail: customers.email,
            assigneeName: users.name,
          })
          .from(tickets)
          .innerJoin(projects, eq(tickets.projectId, projects.id))
          .innerJoin(customers, eq(tickets.customerId, customers.id))
          .leftJoin(users, eq(tickets.assigneeId, users.id))
          .where(
            inArray(tickets.status, ["open", "in_progress", "waiting_customer"])
          )
          .orderBy(desc(tickets.updatedAt))
          .limit(8),
        db
          .select({
            id: internalRequests.id,
            requestNumber: internalRequests.requestNumber,
            subject: internalRequests.subject,
            status: internalRequests.status,
            priority: internalRequests.priority,
            updatedAt: internalRequests.updatedAt,
            departmentName: departments.name,
            requesterName: users.name,
          })
          .from(internalRequests)
          .innerJoin(departments, eq(internalRequests.departmentId, departments.id))
          .innerJoin(users, eq(internalRequests.requesterId, users.id))
          .where(ne(internalRequests.status, "closed"))
          .orderBy(desc(internalRequests.updatedAt))
          .limit(6),
      ]);

      const nowMs = Date.now();
      const dayAgoMs = nowMs - 24 * 60 * 60 * 1000;

      const ticketSummary = {
        total: allTickets.length,
        active: 0,
        archived: 0,
        open: 0,
        inProgress: 0,
        waitingCustomer: 0,
        resolved: 0,
        closed: 0,
        urgentActive: 0,
        unassignedActive: 0,
        timedOut: 0,
        createdLast24h: 0,
      };

      const activeByAssignee = new Map<string, number>();
      const activeByProject = new Map<string, number>();
      const totalByProject = new Map<string, number>();

      for (const t of allTickets) {
        totalByProject.set(
          t.projectId,
          (totalByProject.get(t.projectId) ?? 0) + 1
        );

        const isClosed = t.status === "resolved" || t.status === "closed";
        if (isClosed) {
          ticketSummary.archived += 1;
        } else {
          ticketSummary.active += 1;
          activeByProject.set(
            t.projectId,
            (activeByProject.get(t.projectId) ?? 0) + 1
          );
          if (t.priority === "urgent") ticketSummary.urgentActive += 1;
          if (!t.assigneeId) {
            ticketSummary.unassignedActive += 1;
          } else {
            activeByAssignee.set(
              t.assigneeId,
              (activeByAssignee.get(t.assigneeId) ?? 0) + 1
            );
          }
        }

        if (t.status === "open") ticketSummary.open += 1;
        if (t.status === "in_progress") ticketSummary.inProgress += 1;
        if (t.status === "waiting_customer") ticketSummary.waitingCustomer += 1;
        if (t.status === "resolved") ticketSummary.resolved += 1;
        if (t.status === "closed") ticketSummary.closed += 1;
        if (t.closedReason === "timeout") ticketSummary.timedOut += 1;
        if (t.createdAt.getTime() >= dayAgoMs) ticketSummary.createdLast24h += 1;
      }

      const internalSummary = {
        total: allInternal.length,
        active: 0,
        archived: 0,
        open: 0,
        inProgress: 0,
        answered: 0,
        departmentsCount: allDepartments.length,
      };
      for (const r of allInternal) {
        if (r.status === "closed") internalSummary.archived += 1;
        else internalSummary.active += 1;
        if (r.status === "open") internalSummary.open += 1;
        if (r.status === "in_progress") internalSummary.inProgress += 1;
        if (r.status === "answered") internalSummary.answered += 1;
      }

      const byRole = {
        owner: 0,
        admin: 0,
        agent: 0,
        department_staff: 0,
      };
      for (const u of allUsers) {
        if (u.role === "owner") byRole.owner += 1;
        else if (u.role === "admin") byRole.admin += 1;
        else if (u.role === "department_staff") byRole.department_staff += 1;
        else byRole.agent += 1;
      }

      const fileCfg = getActiveFileSharingConfig();
      const welcomeCfg = getWelcomeMessageConfig();
      const license = getActiveLicenseState();

      return {
        tickets: ticketSummary,
        internal: internalSummary,
        users: {
          total: allUsers.length,
          byRole,
          members: allUsers.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            activeTicketCount: activeByAssignee.get(u.id) ?? 0,
            createdAt: u.createdAt.toISOString(),
          })),
        },
        security: {
          totalCustomers: allCustomers.length,
          verifiedCustomers: allCustomers.filter((c) => c.verified).length,
          bannedIpsCount: allBannedIps.length,
          fileSharingEnabled: fileCfg.enabled,
          welcomeBotEnabled: welcomeCfg.enabled,
          inactivityTimeoutMinutes: getInactivityTimeoutMinutes(),
        },
        platform: {
          projectsCount: allProjects.length,
          webhooksCount: allWebhooks.length,
          activeWebhooksCount: allWebhooks.filter((w) => w.active).length,
          cannedResponsesCount: allCanned.length,
          licenseTier: license.tier,
          projects: allProjects.map((p) => ({
            id: p.id,
            name: p.name,
            domain: p.domain,
            widgetLocale: p.widgetLocale,
            activeTickets: activeByProject.get(p.id) ?? 0,
            totalTickets: totalByProject.get(p.id) ?? 0,
          })),
        },
        recentActiveTickets: recentActiveTicketRows.map((t) => ({
          ...t,
          updatedAt: t.updatedAt.toISOString(),
        })),
        recentActiveInternal: recentActiveInternalRows.map((r) => ({
          ...r,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    },
  });
}

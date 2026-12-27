import type { FastifyReply, FastifyRequest } from "fastify";
import { hasFeature } from "@a-destek/licensing";
import type { FeatureKey, UserRole } from "@a-destek/shared";
import { getActiveLicenseState } from "../lib/license-service.js";

export interface JwtUserPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtUserPayload;
    user: JwtUserPayload;
  }
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    return reply.status(401).send({
      error: "UNAUTHORIZED",
      message: "Authentication required.",
    });
  }
}

export async function requireSupportAgent(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  await authenticate(request, reply);
  if (reply.sent) return;
  if (request.user.role === "department_staff") {
    return reply.status(403).send({
      error: "DEPARTMENT_STAFF_RESTRICTED",
      message:
        "Department staff cannot communicate directly with external customers. Use Internal Desk consultations instead.",
    });
  }
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  await authenticate(request, reply);
  if (reply.sent) return;
  if (request.user.role !== "owner" && request.user.role !== "admin") {
    return reply.status(403).send({
      error: "FORBIDDEN",
      message: "Administrator privileges required.",
    });
  }
}

export function requireFeature(feature: FeatureKey) {
  return async (_request: FastifyRequest, reply: FastifyReply) => {
    const state = getActiveLicenseState();
    if (!hasFeature(state, feature)) {
      return reply.status(402).send({
        error: "LICENSE_REQUIRED",
        feature,
        tier: state.tier,
        message: `This feature (${feature}) requires an active Pro Lifetime or Agency Lifetime license.`,
      });
    }
  };
}

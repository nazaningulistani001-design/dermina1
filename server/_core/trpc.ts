import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { assertSameOrigin } from "./security";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape }) {
    const { stack: _stack, ...safeData } = shape.data;
    return { ...shape, data: safeData };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

const requireSameOrigin = t.middleware(async opts => {
  if (opts.ctx.req.method !== "GET" && opts.ctx.req.method !== "HEAD") {
    try {
      assertSameOrigin(opts.ctx.req);
    } catch {
      throw new TRPCError({ code: "FORBIDDEN", message: "درخواست نامعتبر است." });
    }
  }
  return opts.next();
});

export const csrfProcedure = t.procedure.use(requireSameOrigin);

export const adminProcedure = t.procedure.use(requireSameOrigin).use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

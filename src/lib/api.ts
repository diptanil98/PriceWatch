import { NextResponse, type NextRequest } from "next/server";
import { ZodError, z } from "zod";
import mongoose from "mongoose";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string = "error",
    public details?: unknown,
  ) {
    super(message);
  }
}

export interface ApiErrorBody {
  error: { message: string; code: string; details?: unknown };
}

export function ok<T>(data: T, status = 200): NextResponse<{ data: T }> {
  return NextResponse.json({ data }, { status });
}

export function fail(
  status: number,
  message: string,
  code = "error",
  details?: unknown,
): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: { message, code, details } }, { status });
}

export type RouteContext<P extends Record<string, string> = Record<string, string>> = {
  params: Promise<P>;
};

/** Central error handler: wraps a route handler and converts thrown errors to JSON. */
export function handle<P extends Record<string, string> = Record<string, string>>(
  fn: (req: NextRequest, ctx: RouteContext<P>) => Promise<Response>,
) {
  return async (req: NextRequest, ctx: RouteContext<P>): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof ApiError) return fail(err.status, err.message, err.code, err.details);
      if (err instanceof ZodError) {
        return fail(400, "Validation failed", "validation_error", z.flattenError(err));
      }
      if (err instanceof mongoose.Error.CastError) return fail(400, "Invalid identifier", "bad_id");
      if (err instanceof SyntaxError) return fail(400, "Invalid JSON body", "bad_json");
      console.error("[api] unhandled error", err);
      return fail(500, "Something went wrong on our side", "internal_error");
    }
  };
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body", "bad_json");
  }
}

export function parseObjectId(id: string): mongoose.Types.ObjectId {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, "Invalid identifier", "bad_id");
  return new mongoose.Types.ObjectId(id);
}

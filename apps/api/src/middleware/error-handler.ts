import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";
import { isAppError } from "@raive/core";

export function onError(err: Error, c: Context): Response {
  if (isAppError(err)) {
    return c.json(
      {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      },
      err.statusCode as ContentfulStatusCode,
    );
  }

  if (err instanceof ZodError) {
    return c.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          details: err.flatten(),
        },
      },
      400,
    );
  }

  if (err instanceof HTTPException) {
    return c.json(
      { error: { code: "HTTP_EXCEPTION", message: err.message } },
      err.status,
    );
  }

  console.error("[api] unhandled error", err);
  return c.json(
    { error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } },
    500,
  );
}

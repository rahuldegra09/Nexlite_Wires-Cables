import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const REQUEST_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function getSubmissionId(formData: FormData) {
  const value = formData.get("_submissionId");
  if (typeof value !== "string" || !REQUEST_ID_PATTERN.test(value)) {
    throw new Error("This form expired. Refresh the page and submit again.");
  }
  return value;
}

export async function registerSubmission(
  tx: Prisma.TransactionClient,
  id: string,
  operation: string,
) {
  await tx.submissionRequest.create({
    data: { id, operation },
  });
}

export async function completeSubmission(
  tx: Prisma.TransactionClient,
  id: string,
  entityId: string,
) {
  await tx.submissionRequest.update({
    where: { id },
    data: { entityId },
  });
}

export function isUniqueConstraintError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function findCompletedSubmission(
  id: string,
  operation: string,
) {
  const submission = await prisma.submissionRequest.findUnique({
    where: { id },
  });

  if (!submission || submission.operation !== operation || !submission.entityId) {
    return null;
  }

  return { ...submission, entityId: submission.entityId };
}

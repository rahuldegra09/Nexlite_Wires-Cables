CREATE TABLE "SubmissionRequest" (
    "id" TEXT NOT NULL,
    "operation" TEXT NOT NULL,
    "entityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubmissionRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SubmissionRequest_createdAt_idx"
ON "SubmissionRequest"("createdAt");

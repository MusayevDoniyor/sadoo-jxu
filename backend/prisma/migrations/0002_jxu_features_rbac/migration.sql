-- Dynamic plans: free-form slug, feature list, i18n, ordering
ALTER TABLE "Plan" ALTER COLUMN "slug" TYPE TEXT USING "slug"::TEXT;
ALTER TABLE "SystemSettings" ALTER COLUMN "defaultPlanSlug" DROP DEFAULT;
ALTER TABLE "SystemSettings" ALTER COLUMN "defaultPlanSlug" TYPE TEXT USING "defaultPlanSlug"::TEXT;
ALTER TABLE "SystemSettings" ALTER COLUMN "defaultPlanSlug" SET DEFAULT 'FREE';
DROP TYPE "PlanSlug";

ALTER TABLE "Plan"
  ADD COLUMN "i18n" JSONB,
  ADD COLUMN "durationDays" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "documentsLimit" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Carry the old capability columns over into the feature list before dropping them
UPDATE "Plan" SET "features" = ARRAY(
  SELECT DISTINCT f FROM unnest(
    ARRAY['chat']
    || CASE WHEN "canTranslate" THEN ARRAY['translate'] ELSE ARRAY[]::TEXT[] END
    || ARRAY(SELECT 'export:' || jsonb_array_elements_text("exports"))
  ) AS f
);
ALTER TABLE "Plan" DROP COLUMN "exports", DROP COLUMN "canTranslate", DROP COLUMN "canSubtitles";
ALTER TABLE "Plan" ALTER COLUMN "aiModel" SET DEFAULT 'gemini-2.5-flash';

-- Admin RBAC
ALTER TABLE "Admin"
  ADD COLUMN "passwordHash" TEXT,
  ADD COLUMN "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "lastLoginAt" TIMESTAMP(3);

-- User profile for documents + per-user feature grants
ALTER TABLE "User"
  ADD COLUMN "position" TEXT,
  ADD COLUMN "unit" TEXT,
  ADD COLUMN "extraFeatures" TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "UsageTracking" ADD COLUMN "documents" INTEGER NOT NULL DEFAULT 0;

-- Task control (topshiriqlar nazorati)
CREATE TYPE "TaskStatus" AS ENUM ('OPEN', 'DONE', 'CANCELLED');
CREATE TABLE "Task" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "lessonId" TEXT,
  "title" TEXT NOT NULL,
  "owner" TEXT,
  "dueText" TEXT,
  "dueDate" TIMESTAMP(3),
  "status" "TaskStatus" NOT NULL DEFAULT 'OPEN',
  "remindedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Task_userId_status_idx" ON "Task"("userId", "status");
CREATE INDEX "Task_dueDate_idx" ON "Task"("dueDate");
ALTER TABLE "Task" ADD CONSTRAINT "Task_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

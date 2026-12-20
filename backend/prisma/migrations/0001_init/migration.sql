CREATE TYPE "PlanSlug" AS ENUM ('FREE', 'PRO', 'PREMIUM');
CREATE TYPE "LessonStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED', 'DELETED');
CREATE TYPE "MediaType" AS ENUM ('VOICE', 'AUDIO', 'VIDEO', 'VIDEO_NOTE', 'IMAGE', 'PDF', 'URL');
CREATE TYPE "AdminRole" AS ENUM ('ADMIN', 'SUPER_ADMIN');
CREATE TYPE "TransactionType" AS ENUM ('TOP_UP', 'PLAN_PURCHASE', 'REFERRAL', 'BONUS', 'ADJUSTMENT');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "telegramId" BIGINT, "telegramUsername" TEXT, "phone" TEXT, "email" TEXT, "fullName" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true, "language" TEXT NOT NULL DEFAULT 'uz', "defaultScript" TEXT NOT NULL DEFAULT 'lat', "autoSave" BOOLEAN NOT NULL DEFAULT true, "toneDetection" BOOLEAN NOT NULL DEFAULT false, "subtitleSettings" JSONB,
  "referralCode" TEXT NOT NULL, "referredById" TEXT, "balance" DECIMAL(14,2) NOT NULL DEFAULT 0, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Admin" ("id" TEXT NOT NULL, "email" TEXT NOT NULL, "name" TEXT NOT NULL, "role" "AdminRole" NOT NULL DEFAULT 'ADMIN', "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Admin_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Plan" (
  "id" TEXT NOT NULL, "slug" "PlanSlug" NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "price" DECIMAL(14,2) NOT NULL DEFAULT 0, "yearlyPrice" DECIMAL(14,2),
  "mediaMinutesLimit" INTEGER NOT NULL DEFAULT 0, "youtubeLinksLimit" INTEGER NOT NULL DEFAULT 0, "conversationsLimit" INTEGER NOT NULL DEFAULT 0, "exports" JSONB NOT NULL DEFAULT '["PDF"]', "canTranslate" BOOLEAN NOT NULL DEFAULT false, "canSubtitles" BOOLEAN NOT NULL DEFAULT false, "hasWatermark" BOOLEAN NOT NULL DEFAULT true, "aiModel" TEXT NOT NULL DEFAULT 'gemini-2.5-flash', "isActive" BOOLEAN NOT NULL DEFAULT true, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Plan_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Subscription" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "planId" TEXT NOT NULL, "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3), "extraMediaMinutes" INTEGER NOT NULL DEFAULT 0, "extraYoutubeLinks" INTEGER NOT NULL DEFAULT 0, "extraConversations" INTEGER NOT NULL DEFAULT 0, CONSTRAINT "Subscription_pkey" PRIMARY KEY ("id"));
CREATE TABLE "UsageTracking" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "period" TEXT NOT NULL, "mediaMinutes" INTEGER NOT NULL DEFAULT 0, "youtubeLinks" INTEGER NOT NULL DEFAULT 0, "conversations" INTEGER NOT NULL DEFAULT 0, "summaryTokens" INTEGER NOT NULL DEFAULT 0, "translationTokens" INTEGER NOT NULL DEFAULT 0, CONSTRAINT "UsageTracking_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Lesson" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "title" TEXT NOT NULL, "status" "LessonStatus" NOT NULL DEFAULT 'PROCESSING', "mediaType" "MediaType" NOT NULL, "mediaUrl" TEXT, "mediaFileId" TEXT, "mediaSize" INTEGER, "sourceUrl" TEXT, "rawTranscript" TEXT, "analysis" JSONB, "difficulty" TEXT, "tags" TEXT[] DEFAULT ARRAY[]::TEXT[], "durationSeconds" INTEGER, "qualityRating" INTEGER, "modelVersion" TEXT, "promptVersion" TEXT, "errorMessage" TEXT, "expiresAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Lesson_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Transaction" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "amount" DECIMAL(14,2) NOT NULL, "type" "TransactionType" NOT NULL, "note" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id"));
CREATE TABLE "RefreshToken" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ReferralReward" ("id" TEXT NOT NULL, "referrerId" TEXT NOT NULL, "inviteeId" TEXT NOT NULL, "amount" DECIMAL(14,2) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ReferralReward_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ActivityLog" ("id" TEXT NOT NULL, "adminId" TEXT, "action" TEXT NOT NULL, "entity" TEXT NOT NULL, "entityId" TEXT, "details" JSONB, "ip" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id"));
CREATE TABLE "SystemSettings" ("id" INTEGER NOT NULL DEFAULT 1, "maintenanceMode" BOOLEAN NOT NULL DEFAULT false, "registrationEnabled" BOOLEAN NOT NULL DEFAULT true, "botEnabled" BOOLEAN NOT NULL DEFAULT true, "defaultPlanSlug" "PlanSlug" NOT NULL DEFAULT 'FREE', "referralBonusAmount" DECIMAL(14,2) NOT NULL DEFAULT 5000, "maxFileSizeMB" INTEGER NOT NULL DEFAULT 200, "mediaRetentionMonths" INTEGER NOT NULL DEFAULT 6, "toggles" JSONB, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "User_telegramId_key" ON "User"("telegramId");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");
CREATE INDEX "User_telegramId_idx" ON "User"("telegramId");
CREATE UNIQUE INDEX "Admin_email_key" ON "Admin"("email");
CREATE UNIQUE INDEX "Plan_slug_key" ON "Plan"("slug");
CREATE INDEX "Subscription_userId_expiresAt_idx" ON "Subscription"("userId", "expiresAt");
CREATE UNIQUE INDEX "UsageTracking_userId_period_key" ON "UsageTracking"("userId", "period");
CREATE INDEX "Lesson_userId_createdAt_idx" ON "Lesson"("userId", "createdAt");
CREATE INDEX "Lesson_status_idx" ON "Lesson"("status");
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE UNIQUE INDEX "ReferralReward_referrerId_inviteeId_key" ON "ReferralReward"("referrerId", "inviteeId");
CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "UsageTracking" ADD CONSTRAINT "UsageTracking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "Admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

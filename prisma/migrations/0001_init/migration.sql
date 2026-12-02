-- Smart Signal initial schema

-- CreateEnum
CREATE TYPE "AccessStatus" AS ENUM ('PENDING_VERIFICATION', 'NOT_REFERRAL', 'ACTIVE', 'SUSPENDED', 'BLOCKED');
CREATE TYPE "ConnectionStatus" AS ENUM ('CONNECTED', 'EXPIRED', 'REVOKED', 'ERROR');
CREATE TYPE "TradingPermission" AS ENUM ('UNKNOWN', 'GRANTED', 'DENIED');
CREATE TYPE "TokenTxType" AS ENUM ('DEPOSIT_CREDIT', 'TRADE_USAGE', 'ADMIN_ADD', 'ADMIN_REMOVE', 'REFUND', 'ADJUSTMENT');
CREATE TYPE "TradeDirection" AS ENUM ('UP', 'DOWN');
CREATE TYPE "TradeMode" AS ENUM ('AUTO', 'SIGNAL', 'MANAGED');
CREATE TYPE "TradeStatus" AS ENUM ('OPEN', 'WON', 'LOST', 'DRAW');
CREATE TYPE "SignalStatus" AS ENUM ('DRAFT', 'PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED');
CREATE TYPE "SignalResult" AS ENUM ('WIN', 'LOSS', 'DRAW');
CREATE TYPE "SignalAudience" AS ENUM ('ALL', 'ACTIVE_ONLY', 'GROUP');
CREATE TYPE "TradingModeSetting" AS ENUM ('AUTO', 'SIGNAL');
CREATE TYPE "AccountType" AS ENUM ('DEMO', 'REAL');
CREATE TYPE "CommandSource" AS ENUM ('AUTO', 'SIGNAL', 'MANAGED');
CREATE TYPE "CommandStatus" AS ENUM ('PENDING', 'EXECUTING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "binodexUserId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "avatar" TEXT,
    "language" TEXT NOT NULL DEFAULT 'ru',
    "accessStatus" "AccessStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "accessReason" TEXT,
    "isPartnerClient" BOOLEAN NOT NULL DEFAULT false,
    "referralVerifiedAt" TIMESTAMP(3),
    "referralCheckedAt" TIMESTAMP(3),
    "lastActiveAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BinodexAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "encryptedAccessToken" TEXT NOT NULL,
    "encryptedRefreshToken" TEXT NOT NULL,
    "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "refreshExpiresAt" TIMESTAMP(3) NOT NULL,
    "connectionStatus" "ConnectionStatus" NOT NULL DEFAULT 'CONNECTED',
    "tradingPermission" "TradingPermission" NOT NULL DEFAULT 'UNKNOWN',
    "canTrade" BOOLEAN,
    "lastSyncAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BinodexAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TokenBalance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TokenBalance_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TokenBalance_balance_nonnegative" CHECK ("balance" >= 0)
);

CREATE TABLE "TokenTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "TokenTxType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceBefore" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TokenTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "binodexPaymentId" TEXT NOT NULL,
    "amountUsd" DECIMAL(18,2) NOT NULL,
    "tokensPerUsd" DECIMAL(18,4) NOT NULL,
    "creditedTokens" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Trade" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "binodexTradeId" TEXT,
    "commandId" TEXT NOT NULL,
    "signalId" TEXT,
    "assetId" INTEGER NOT NULL,
    "pair" TEXT NOT NULL,
    "direction" "TradeDirection" NOT NULL,
    "expiry" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "isDemo" BOOLEAN NOT NULL DEFAULT true,
    "mode" "TradeMode" NOT NULL,
    "status" "TradeStatus" NOT NULL DEFAULT 'OPEN',
    "payout" DECIMAL(8,2),
    "result" DECIMAL(18,2),
    "openPrice" DECIMAL(24,8),
    "closePrice" DECIMAL(24,8),
    "tokensUsed" INTEGER NOT NULL DEFAULT 0,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "Trade_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Signal" (
    "id" TEXT NOT NULL,
    "assetId" INTEGER,
    "pair" TEXT NOT NULL,
    "direction" "TradeDirection" NOT NULL,
    "expiry" INTEGER NOT NULL,
    "comment" TEXT,
    "status" "SignalStatus" NOT NULL DEFAULT 'DRAFT',
    "result" "SignalResult",
    "audience" "SignalAudience" NOT NULL DEFAULT 'ACTIVE_ONLY',
    "groupId" TEXT,
    "startAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "Signal_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "UserGroupMember" (
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "UserGroupMember_pkey" PRIMARY KEY ("groupId","userId")
);

CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tradingMode" "TradingModeSetting" NOT NULL DEFAULT 'SIGNAL',
    "autoTradingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoTradingBlocked" BOOLEAN NOT NULL DEFAULT false,
    "signalsAllowed" BOOLEAN NOT NULL DEFAULT true,
    "allowManagedTrading" BOOLEAN NOT NULL DEFAULT false,
    "accountType" "AccountType" NOT NULL DEFAULT 'DEMO',
    "riskSettings" JSONB NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'ru',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeveloperSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LoginAttempt" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AdminAuditLog" (
    "id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "developerId" TEXT,
    "targetUserId" TEXT,
    "description" TEXT NOT NULL,
    "metadata" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TradingCommand" (
    "id" TEXT NOT NULL,
    "commandId" TEXT NOT NULL,
    "batchId" TEXT,
    "userId" TEXT NOT NULL,
    "source" "CommandSource" NOT NULL,
    "status" "CommandStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "result" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "executedAt" TIMESTAMP(3),
    CONSTRAINT "TradingCommand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AcademyVideo" (
    "id" TEXT NOT NULL,
    "lessonKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "youtubeUrl" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademyVideo_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PlatformSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_binodexUserId_key" ON "User"("binodexUserId");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_username_idx" ON "User"("username");
CREATE UNIQUE INDEX "BinodexAccount_userId_key" ON "BinodexAccount"("userId");
CREATE UNIQUE INDEX "TokenBalance_userId_key" ON "TokenBalance"("userId");
CREATE UNIQUE INDEX "TokenTransaction_referenceId_key" ON "TokenTransaction"("referenceId");
CREATE INDEX "TokenTransaction_userId_createdAt_idx" ON "TokenTransaction"("userId", "createdAt");
CREATE UNIQUE INDEX "Payment_binodexPaymentId_key" ON "Payment"("binodexPaymentId");
CREATE INDEX "Payment_userId_createdAt_idx" ON "Payment"("userId", "createdAt");
CREATE UNIQUE INDEX "Trade_binodexTradeId_key" ON "Trade"("binodexTradeId");
CREATE UNIQUE INDEX "Trade_commandId_key" ON "Trade"("commandId");
CREATE INDEX "Trade_userId_openedAt_idx" ON "Trade"("userId", "openedAt");
CREATE INDEX "Trade_status_idx" ON "Trade"("status");
CREATE INDEX "Signal_status_publishedAt_idx" ON "Signal"("status", "publishedAt");
CREATE UNIQUE INDEX "UserGroup_name_key" ON "UserGroup"("name");
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE UNIQUE INDEX "DeveloperSession_tokenHash_key" ON "DeveloperSession"("tokenHash");
CREATE INDEX "LoginAttempt_key_createdAt_idx" ON "LoginAttempt"("key", "createdAt");
CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");
CREATE INDEX "AdminAuditLog_targetUserId_idx" ON "AdminAuditLog"("targetUserId");
CREATE UNIQUE INDEX "TradingCommand_commandId_key" ON "TradingCommand"("commandId");
CREATE INDEX "TradingCommand_batchId_idx" ON "TradingCommand"("batchId");
CREATE INDEX "TradingCommand_userId_createdAt_idx" ON "TradingCommand"("userId", "createdAt");
CREATE INDEX "ActivityLog_userId_createdAt_idx" ON "ActivityLog"("userId", "createdAt");
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
CREATE INDEX "AcademyVideo_lessonKey_idx" ON "AcademyVideo"("lessonKey");

-- AddForeignKey
ALTER TABLE "BinodexAccount" ADD CONSTRAINT "BinodexAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TokenBalance" ADD CONSTRAINT "TokenBalance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TokenTransaction" ADD CONSTRAINT "TokenTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Trade" ADD CONSTRAINT "Trade_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "Signal"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Signal" ADD CONSTRAINT "Signal_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "UserGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "UserGroupMember" ADD CONSTRAINT "UserGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "UserGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserGroupMember" ADD CONSTRAINT "UserGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdminAuditLog" ADD CONSTRAINT "AdminAuditLog_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TradingCommand" ADD CONSTRAINT "TradingCommand_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

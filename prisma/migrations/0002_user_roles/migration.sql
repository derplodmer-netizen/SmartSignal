-- Trader-blogger role: referral check bypassed, Admin Panel access via own Binodex login
CREATE TYPE "UserRole" AS ENUM ('USER', 'BLOGGER');
ALTER TABLE "User" ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'USER';
CREATE INDEX "User_role_idx" ON "User"("role");

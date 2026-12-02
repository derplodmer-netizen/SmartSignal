-- Built-in automatic signal generator
CREATE TYPE "SignalSource" AS ENUM ('MANUAL', 'AUTO');
ALTER TABLE "Signal" ADD COLUMN "source" "SignalSource" NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "Signal" ADD COLUMN "entryPrice" DECIMAL(24,8);
ALTER TABLE "Signal" ADD COLUMN "exitPrice" DECIMAL(24,8);
CREATE INDEX "Signal_source_pair_createdAt_idx" ON "Signal"("source", "pair", "createdAt");

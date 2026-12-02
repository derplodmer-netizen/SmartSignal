-- New users start with managed trading allowed (they can turn it off in Settings).
ALTER TABLE "UserSettings" ALTER COLUMN "allowManagedTrading" SET DEFAULT true;

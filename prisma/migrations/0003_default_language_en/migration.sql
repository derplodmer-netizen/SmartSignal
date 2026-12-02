-- English is the default interface language
ALTER TABLE "User" ALTER COLUMN "language" SET DEFAULT 'en';
ALTER TABLE "UserSettings" ALTER COLUMN "language" SET DEFAULT 'en';

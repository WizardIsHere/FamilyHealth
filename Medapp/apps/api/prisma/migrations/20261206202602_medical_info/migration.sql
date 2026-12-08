-- AlterTable
ALTER TABLE "MemberProfile" ADD COLUMN     "allergies" TEXT,
ADD COLUMN     "bloodGroup" TEXT,
ADD COLUMN     "conditions" TEXT,
ADD COLUMN     "emergencyContacts" JSONB NOT NULL DEFAULT '[]';

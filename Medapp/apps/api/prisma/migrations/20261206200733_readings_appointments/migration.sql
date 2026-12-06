-- CreateEnum
CREATE TYPE "ReadingKind" AS ENUM ('BP', 'SUGAR');

-- CreateEnum
CREATE TYPE "SugarContext" AS ENUM ('FASTING', 'AFTER_MEAL', 'RANDOM');

-- CreateTable
CREATE TABLE "Reading" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "kind" "ReadingKind" NOT NULL,
    "systolic" INTEGER,
    "diastolic" INTEGER,
    "pulse" INTEGER,
    "sugar" INTEGER,
    "context" "SugarContext",
    "takenAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "recordedById" TEXT,
    "selfRecorded" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "doctor" TEXT NOT NULL,
    "purpose" TEXT,
    "place" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdById" TEXT,
    "remindedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Reading_memberId_kind_takenAt_idx" ON "Reading"("memberId", "kind", "takenAt");

-- CreateIndex
CREATE INDEX "Appointment_memberId_startsAt_idx" ON "Appointment"("memberId", "startsAt");

-- CreateIndex
CREATE INDEX "Appointment_startsAt_remindedAt_idx" ON "Appointment"("startsAt", "remindedAt");

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "MemberProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

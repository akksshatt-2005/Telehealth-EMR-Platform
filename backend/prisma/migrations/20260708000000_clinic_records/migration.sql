ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'RECEPTIONIST';

-- CreateTable
CREATE TABLE "offline_prescriptions" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "patient_name" TEXT NOT NULL,
    "patient_age" INTEGER NOT NULL,
    "patient_gender" TEXT NOT NULL,
    "diagnosis" TEXT NOT NULL,
    "medications" JSONB NOT NULL DEFAULT '[]',
    "advice" TEXT,
    "required_tests" TEXT,
    "pageWidth" INTEGER NOT NULL DEFAULT 800,
    "pageHeight" INTEGER NOT NULL DEFAULT 1120,
    "fontSize" DOUBLE PRECISION NOT NULL DEFAULT 13,
    "marginSize" INTEGER NOT NULL DEFAULT 40,
    "rowSpacing" INTEGER NOT NULL DEFAULT 12,
    "use_letterhead" BOOLEAN NOT NULL DEFAULT false,
    "reference_id" TEXT,
    "patient_phone" TEXT,
    "chief_complaints" TEXT,
    "bp" TEXT,
    "pulse" TEXT,
    "weight" TEXT,
    "follow_up_date" TIMESTAMPTZ,
    "consult_date" TIMESTAMPTZ,
    "private_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "offline_prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicines" (
    "id" UUID NOT NULL,
    "doctor_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "dosage" TEXT,
    "composition" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "medicines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "medicines_doctor_id_name_key" ON "medicines"("doctor_id", "name");

-- AddForeignKey
ALTER TABLE "offline_prescriptions" ADD CONSTRAINT "offline_prescriptions_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicines" ADD CONSTRAINT "medicines_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctor_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "prescriptions" ADD COLUMN IF NOT EXISTS "pdf_url" TEXT;

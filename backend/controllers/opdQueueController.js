import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const isPlaceholderPhone = (val) => {
  if (!val) return true;
  const digits = String(val).replace(/\D/g, '');
  if (!digits || digits.length < 7) return true;
  return /^(\d)\1{6,}$/.test(digits) || digits === '1234567890' || digits === '0123456789';
};

function invalidFee(value) {
  return value !== undefined && (value === null || !String(value).trim() ||
    !Number.isFinite(Number(value)) || Number(value) < 0);
}

function unavailable(res) {
  return res.status(503).json({ success: false, message: 'Queue unavailable. Refresh before retrying.' });
}

let tableChecked = false;
export async function ensureOpdQueueTable() {
  if (tableChecked) return;
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "opd_queue" (
        "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "token_number" SERIAL,
        "patient_name" TEXT NOT NULL,
        "patient_phone" TEXT,
        "patient_age" INTEGER NOT NULL,
        "patient_gender" TEXT NOT NULL,
        "reference_id" TEXT,
        "bp" TEXT,
        "pulse" TEXT,
        "weight" TEXT,
        "sugar" TEXT,
        "temperature" TEXT,
        "chief_complaints" TEXT,
        "private_notes" TEXT,
        "patient_type" TEXT NOT NULL DEFAULT 'NEW',
        "fee_status" TEXT NOT NULL DEFAULT 'PAID',
        "fee_amount" NUMERIC NOT NULL DEFAULT 700,
        "payment_mode" TEXT NOT NULL DEFAULT 'CASH',
        "status" TEXT NOT NULL DEFAULT 'WAITING',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } catch (err) {
    console.warn('ensureOpdQueueTable create notice:', err.message);
  }

  // Execute each ALTER TABLE independently so PostgreSQL accepts the statements
  const alterColumns = [
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "patient_phone" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "reference_id" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "bp" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "pulse" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "weight" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "sugar" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "temperature" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "chief_complaints" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "private_notes" TEXT;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "patient_type" TEXT NOT NULL DEFAULT 'NEW';`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "fee_status" TEXT NOT NULL DEFAULT 'PAID';`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "fee_amount" NUMERIC NOT NULL DEFAULT 700;`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "payment_mode" TEXT NOT NULL DEFAULT 'CASH';`,
    `ALTER TABLE "opd_queue" ADD COLUMN IF NOT EXISTS "prescription_id" TEXT;`
  ];

  for (const query of alterColumns) {
    try {
      await prisma.$executeRawUnsafe(query);
    } catch (err) {
      console.warn('ensureOpdQueueTable alter notice:', err.message);
    }
  }

  tableChecked = true;
}

/**
 * Check in a patient at the front desk / reception into the live OPD queue.
 */
export async function checkInPatient(req, res) {
  await ensureOpdQueueTable();

  const {
    patientName,
    patientPhone,
    patientAge,
    patientGender,
    referenceId,
    bp,
    pulse,
    weight,
    sugar,
    temperature,
    chiefComplaints,
    privateNotes,
    patientType,
    feeStatus,
    feeAmount,
    paymentMode
  } = req.body;

  if (!patientName || !patientName.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Please provide the patient name.'
    });
  }

  const ageNum = parseInt(patientAge, 10);
  if (invalidFee(feeAmount)) {
    return res.status(400).json({ success: false, message: 'Invalid fee amount.' });
  }

  if (isNaN(ageNum) || ageNum <= 0) {
    return res.status(400).json({
      success: false,
      message: 'Please provide a valid patient age.'
    });
  }

  try {
    const { duplicate, checkinRecord } = await prisma.$transaction(async tx => {
      // Serialize duplicate detection, reference allocation and token allocation across desks.
      await tx.$executeRawUnsafe('LOCK TABLE "opd_queue" IN SHARE ROW EXCLUSIVE MODE');
      let finalPatientType = patientType === 'FOLLOW_UP' ? 'FOLLOW_UP' : 'NEW';
      const cleanPhone = !isPlaceholderPhone(patientPhone) ? String(patientPhone).trim() : null;
      const cleanRefInput = referenceId ? String(referenceId).trim() : null;

      // Prevent accidental double check-in of the exact same patient who is already WAITING/IN_CONSULTATION today
      // or was just checked in within the last 120 seconds.
      const duplicateRows = await tx.$queryRawUnsafe(`
        SELECT * FROM "opd_queue"
        WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
          AND LOWER(TRIM("patient_name")) = LOWER(TRIM($1))
          AND "patient_age" = $2
          AND LOWER(COALESCE("patient_gender", '')) = LOWER(COALESCE($3, ''))
          AND (
            ($4::text IS NOT NULL AND LOWER(COALESCE("patient_phone", '')) = LOWER($4::text))
            OR ($4::text IS NULL AND "patient_phone" IS NULL)
            OR ($5::text IS NOT NULL AND LOWER(COALESCE("reference_id", '')) = LOWER($5::text))
          )
          AND (
            "status" IN ('WAITING', 'IN_CONSULTATION')
            OR "created_at" >= (CURRENT_TIMESTAMP - INTERVAL '120 seconds')
          )
        ORDER BY "created_at" DESC
        LIMIT 1;
      `, patientName.trim(), ageNum, patientGender || 'Male', cleanPhone, cleanRefInput);

      if (duplicateRows.length) return { duplicate: duplicateRows[0] };

      // If checking in with an existing Reference ID from previous prescriptions, treat as FOLLOW_UP
      // even when paying consultation fees after a long gap.
      if (finalPatientType === 'NEW' && referenceId && String(referenceId).trim()) {
        const existingRefRx = await tx.offlinePrescription.findFirst({
          where: { referenceId: { equals: String(referenceId).trim(), mode: 'insensitive' } },
          select: { id: true }
        });
        if (existingRefRx) {
          finalPatientType = 'FOLLOW_UP';
        }
      }

      const finalFeeStatus = ['PAID', 'PENDING', 'FREE'].includes(feeStatus) ? feeStatus : (finalPatientType === 'FOLLOW_UP' ? 'FREE' : 'PAID');
      const finalPaymentMode = ['CASH', 'UPI', 'FREE'].includes(paymentMode) ? paymentMode : (finalFeeStatus === 'FREE' ? 'FREE' : 'CASH');
      const finalFeeAmount = finalFeeStatus === 'FREE' ? 0 : (feeAmount === undefined ? 700 : Number(feeAmount));

      // Generate or reuse Reference ID
      let finalReferenceId = referenceId ? referenceId.trim() : null;
      if (!finalReferenceId) {
        const currentYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date()));
        // Look up max serial in offline prescriptions and current queue
        const existingRefs = await tx.$queryRawUnsafe(`
          SELECT reference_id FROM "offline_prescriptions"
          WHERE reference_id IS NOT NULL AND reference_id LIKE '%/' || $1
          UNION
          SELECT reference_id FROM "opd_queue"
          WHERE reference_id IS NOT NULL AND reference_id LIKE '%/' || $1
        `, currentYear.toString());

        let maxSerial = 0;
        for (const row of existingRefs) {
          if (row.reference_id) {
            const num = parseInt(row.reference_id.split('/')[0], 10);
            if (!isNaN(num) && num > maxSerial) {
              maxSerial = num;
            }
          }
        }
        finalReferenceId = `${maxSerial + 1}/${currentYear}`;
      }

      // Get today's token number (starts fresh from 1 each day)
      const todayTokens = await tx.$queryRawUnsafe(`
        SELECT COALESCE(MAX(token_number), 0)::int AS max_token FROM "opd_queue"
        WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
      `);
      const todayTokenNum = todayTokens[0].max_token + 1;

      // Insert new OPD check-in record
      const result = await tx.$queryRawUnsafe(`
        INSERT INTO "opd_queue" (
          "token_number",
          "patient_name",
          "patient_phone",
          "patient_age",
          "patient_gender",
          "reference_id",
          "bp",
          "pulse",
          "weight",
          "sugar",
          "temperature",
          "chief_complaints",
          "private_notes",
          "patient_type",
          "fee_status",
          "fee_amount",
          "payment_mode",
          "status",
          "created_at",
          "updated_at"
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 'WAITING', NOW(), NOW()
        ) RETURNING *;
      `,
        todayTokenNum,
        patientName.trim(),
        cleanPhone,
        ageNum,
        patientGender || 'Male',
        finalReferenceId,
        bp ? bp.trim() : null,
        pulse ? pulse.trim() : null,
        weight ? weight.trim() : null,
        sugar ? sugar.trim() : null,
        temperature ? temperature.trim() : null,
        chiefComplaints ? chiefComplaints.trim() : null,
        privateNotes ? privateNotes.trim() : null,
        finalPatientType,
        finalFeeStatus,
        finalFeeAmount,
        finalPaymentMode
      );

      return { checkinRecord: result[0] };
    });

    if (duplicate) {
      return res.status(200).json({
        success: true, deduplicated: true, item: duplicate,
        message: `${patientName.trim()} is already checked in as Token #${duplicate.token_number}.`
      });
    }

    // Emit live real-time update via Socket.IO if attached to express app
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('opd_queue_updated', {
          action: 'CHECKED_IN',
          patient: checkinRecord
        });
      }
    } catch (socketErr) {
      console.warn('Socket emit notice for opd checkin:', socketErr.message);
    }

    return res.status(201).json({
      success: true,
      message: `Patient ${patientName.trim()} checked in successfully. Token #${checkinRecord.token_number}.`,
      item: checkinRecord
    });
  } catch (error) {
    return unavailable(res);
  }
}

/**
 * Fetch current active OPD queue (today's waiting, in consultation, and completed).
 */
export async function getOpdQueue(req, res) {
  await ensureOpdQueueTable();

  try {
    const targetDate = req.query.date ? String(req.query.date).trim() : null;
    let queue;

    try {
      if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        queue = await prisma.$queryRawUnsafe(`
          SELECT * FROM "opd_queue"
          WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = $1::date
          ORDER BY
            CASE 
              WHEN "status" = 'WAITING' THEN 1
              WHEN "status" = 'IN_CONSULTATION' THEN 2
              WHEN "status" = 'COMPLETED' THEN 3
              ELSE 4
            END,
            "token_number" ASC;
        `, targetDate);
      } else {
        queue = await prisma.$queryRawUnsafe(`
          SELECT * FROM "opd_queue"
          WHERE (created_at AT TIME ZONE 'Asia/Kolkata')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
          ORDER BY
            CASE 
              WHEN "status" = 'WAITING' THEN 1
              WHEN "status" = 'IN_CONSULTATION' THEN 2
              WHEN "status" = 'COMPLETED' THEN 3
              ELSE 4
            END,
            "token_number" ASC;
        `);
      }
    } catch (tzErr) {
      // Fallback query if timezone conversion is unsupported in underlying database
      if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        queue = await prisma.$queryRawUnsafe(`
          SELECT * FROM "opd_queue"
          WHERE created_at::date = $1::date
          ORDER BY
            CASE 
              WHEN "status" = 'WAITING' THEN 1
              WHEN "status" = 'IN_CONSULTATION' THEN 2
              WHEN "status" = 'COMPLETED' THEN 3
              ELSE 4
            END,
            "token_number" ASC;
        `, targetDate);
      } else {
        queue = await prisma.$queryRawUnsafe(`
          SELECT * FROM "opd_queue"
          WHERE created_at >= CURRENT_DATE
          ORDER BY
            CASE 
              WHEN "status" = 'WAITING' THEN 1
              WHEN "status" = 'IN_CONSULTATION' THEN 2
              WHEN "status" = 'COMPLETED' THEN 3
              ELSE 4
            END,
            "token_number" ASC;
        `);
      }
    }

    return res.status(200).json({
      success: true,
      queue: queue || []
    });
  } catch (error) {
    return unavailable(res);
  }
}

/**
 * Update patient status in queue (e.g. IN_CONSULTATION, COMPLETED, CANCELLED).
 */
export async function updateQueueStatus(req, res) {
  await ensureOpdQueueTable();

  const { id } = req.params;
  const { status, feeStatus, paymentMode, feeAmount, patientType, prescriptionId } = req.body;
  if (invalidFee(feeAmount)) {
    return res.status(400).json({ success: false, message: 'Invalid fee amount.' });
  }


  try {
    const fields = [];
    const values = [];
    let idx = 1;

    if (status !== undefined) {
      fields.push(`"status" = $${idx++}`);
      values.push(status);
    }
    if (feeStatus !== undefined) {
      fields.push(`"fee_status" = $${idx++}`);
      values.push(feeStatus);
    }
    if (paymentMode !== undefined) {
      fields.push(`"payment_mode" = $${idx++}`);
      values.push(paymentMode);
    }
    if (feeAmount !== undefined) {
      fields.push(`"fee_amount" = $${idx++}`);
      values.push(feeStatus === 'FREE' ? 0 : Number(feeAmount));
    }
    if (patientType !== undefined) {
      fields.push(`"patient_type" = $${idx++}`);
      values.push(patientType);
    }
    if (prescriptionId !== undefined) {
      fields.push(`"prescription_id" = $${idx++}`);
      values.push(prescriptionId ? String(prescriptionId) : null);
    }

    if (fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields provided for update.'
      });
    }

    fields.push(`"updated_at" = NOW()`);
    values.push(id);

    const query = `
      UPDATE "opd_queue"
      SET ${fields.join(', ')}
      WHERE "id" = $${idx}::uuid
      RETURNING *;
    `;

    const result = await prisma.$queryRawUnsafe(query, ...values);

    if (result.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Queue item not found.'
      });
    }

    // Emit live socket event
    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('opd_queue_updated', {
          action: 'STATUS_UPDATED',
          patient: result[0]
        });
      }
    } catch (socketErr) {
      console.warn('Socket emit notice for queue status:', socketErr.message);
    }

    return res.status(200).json({
      success: true,
      item: result[0]
    });
  } catch (error) {
    return unavailable(res);
  }
}

/**
 * Delete / Remove item from OPD queue.
 */
export async function deleteQueueItem(req, res) {
  await ensureOpdQueueTable();

  const { id } = req.params;

  try {
    const deleted = await prisma.$queryRawUnsafe(`
      DELETE FROM "opd_queue" WHERE "id" = $1::uuid AND "status" = 'WAITING' RETURNING "id";
    `, id);
    if (!deleted.length) {
      return res.status(409).json({ success: false, message: 'Visit is no longer waiting.' });
    }

    try {
      const io = req.app.get('io');
      if (io) {
        io.emit('opd_queue_updated', {
          action: 'DELETED',
          id
        });
      }
    } catch (socketErr) {
      console.warn('Socket emit notice:', socketErr.message);
    }

    return res.status(200).json({
      success: true,
      message: 'Queue item deleted.'
    });
  } catch (error) {
    console.error('Error in deleteQueueItem:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete queue item.'
    });
  }
}

/**
 * Search existing patients by phone number, name, or reference ID.
 * Groups by patient name + reference ID so all family members registered under a phone number are cleanly returned!
 */
export async function searchPatients(req, res) {
  const query = (req.query.q || '').trim();

  if (!query || query.length < 1) {
    return res.status(200).json({
      success: true,
      patients: []
    });
  }

  try {
    const serial = query.split('/')[0].trim();

    const prescriptions = await prisma.offlinePrescription.findMany({
      where: {
        OR: [
          { referenceId: { contains: query, mode: 'insensitive' } },
          { referenceId: { startsWith: `${serial}/` } },
          { referenceId: { equals: query, mode: 'insensitive' } },
          { patientName: { contains: query, mode: 'insensitive' } },
          { patientPhone: { contains: query, mode: 'insensitive' } }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 30
    });

    const seen = new Set();
    const patients = [];
    for (const rx of prescriptions) {
      const key = `${(rx.patientName || '').toLowerCase().trim()}_${(rx.referenceId || '').trim()}`;
      if (!seen.has(key)) {
        seen.add(key);
        patients.push({
          referenceId: rx.referenceId,
          patientName: rx.patientName,
          patientPhone: !isPlaceholderPhone(rx.patientPhone) ? rx.patientPhone : '',
          patientAge: rx.patientAge,
          patientGender: rx.patientGender,
          chiefComplaints: rx.chiefComplaints,
          bp: rx.bp,
          pulse: rx.pulse,
          weight: rx.weight,
          createdAt: rx.createdAt,
          consultDate: rx.consultDate
        });
      }
    }

    return res.status(200).json({
      success: true,
      patients: patients.slice(0, 12)
    });
  } catch (error) {
    console.error('Error in searchPatients:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to search patients.'
    });
  }
}

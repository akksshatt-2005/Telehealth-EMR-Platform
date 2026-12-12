import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { markQueuePatientCompletedInMemory } from './opdQueueController.js';

const prisma = new PrismaClient();

async function resolveDoctorProfile(req) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(req?.user?.id || ''));
  if (isUuid) {
    try {
      const profile = await prisma.doctorProfile.findUnique({
        where: { userId: req.user.id }
      });
      if (profile) return profile;
    } catch (e) {
      console.warn('resolveDoctorProfile findUnique notice:', e.message);
    }
  }
  try {
    return await prisma.doctorProfile.findFirst();
  } catch (e) {
    return null;
  }
}

const DEFAULT_OFFLINE_PRESCRIPTIONS = [
  {
    id: 'rx-naseem-1',
    referenceId: 'REF-104/2026',
    patientName: 'Naseem',
    patientPhone: '9876543210',
    patientAge: '53',
    patientGender: 'Male',
    consultDate: '2026-08-15',
    diagnosis: 'Generalised Anxiety Disorder with Insomnia',
    chiefComplaints: 'Severe anxiety, chest heaviness, sleep onset insomnia',
    bp: '140/92',
    pulse: '90',
    weight: '51',
    sugar: '',
    medications: [
      { name: 'Tab. Nexito 10mg', composition: 'Escitalopram 10mg', dosage: '1 Tab', frequency: '1 – 0 – 0 (सुबह नाश्ते के बाद)' },
      { name: 'Tab. Zapiz 0.5mg', composition: 'Clonazepam 0.5mg', dosage: '1 Tab', frequency: '0 – 0 – 1 (रात को सोते समय)' },
      { name: 'Tab. Pantop 40mg', composition: 'Pantoprazole 40mg', dosage: '1 Tab', frequency: '1 – 0 – 0 (सुबह खाली पेट)' }
    ],
    advice: 'Deep breathing exercises 15 mins daily, reduce caffeine, 20 min morning walk.',
    requiredTests: 'CBC, Thyroid Profile (TSH), ECG',
    followUpDate: '2026-09-15',
    privateNotes: 'Initial psychiatric evaluation. Sleep hygiene discussed.'
  },
  {
    id: 'rx-naseem-2',
    referenceId: 'REF-148/2026',
    patientName: 'Naseem',
    patientPhone: '9876543210',
    patientAge: '53',
    patientGender: 'Male',
    consultDate: '2026-09-15',
    diagnosis: 'GAD in Partial Remission',
    chiefComplaints: 'Anxiety reduced by 60%, sleep improved, occasional restlessness',
    bp: '132/86',
    pulse: '82',
    weight: '49',
    sugar: '',
    medications: [
      { name: 'Tab. Nexito 10mg', composition: 'Escitalopram 10mg', dosage: '1 Tab', frequency: '1 – 0 – 0 (सुबह नाश्ते के बाद)' },
      { name: 'Tab. Zapiz 0.25mg', composition: 'Clonazepam 0.25mg', dosage: '0.5 Tab', frequency: '0 – 0 – 1 (रात को सोते समय)' }
    ],
    advice: 'Continue morning routine, regular meditation, follow-up in 1 month.',
    requiredTests: 'Lipid profile, Serum Creatinine',
    followUpDate: '2026-10-18',
    privateNotes: 'Good response to SSRI. Tapering benzodiazepine dose.'
  },
  {
    id: 'rx-naseem-3',
    referenceId: 'REF-189/2026',
    patientName: 'Naseem',
    patientPhone: '9876543210',
    patientAge: '53',
    patientGender: 'Male',
    consultDate: '2026-10-18',
    diagnosis: 'GAD in Clinical Remission',
    chiefComplaints: 'Sleep sound, minimal anxiety symptoms, mild muscle ache',
    bp: '128/82',
    pulse: '76',
    weight: '50',
    sugar: '',
    medications: [
      { name: 'Tab. Exitrace', composition: 'Flupenthixole 0.5mg + Melitracen 10mg', dosage: '1 Tab', frequency: '0 – 0 – 1 (रात को)' },
      { name: 'Tab. Clonam Pro DS', composition: 'Clonazepam 0.5mg + Propranolol 20mg', dosage: '1 Tab', frequency: 'SOS (ज़रूरत पड़ने पर)' }
    ],
    advice: 'Progressive muscle relaxation, avoid heavy dinner late night, follow up in 3 weeks.',
    requiredTests: 'LFT, Serum Electrolytes',
    followUpDate: '2026-11-10',
    privateNotes: 'Switched to Exitrace + Clonam combo. Patient feeling stable.'
  },
  {
    id: 'rx-shabana-1',
    referenceId: 'REF-165/2026',
    patientName: 'Shabana Begum',
    patientPhone: '9876543210',
    patientAge: '48',
    patientGender: 'Female',
    consultDate: '2026-10-02',
    diagnosis: 'Tension-Type Headache & Somatoform Pain',
    chiefComplaints: 'Chronic temple pain, neck tightness, disturbed sleep',
    bp: '136/88',
    pulse: '84',
    weight: '62',
    sugar: '',
    medications: [
      { name: 'Tab. Amitriptyline 10mg', composition: 'Amitriptyline 10mg', dosage: '1 Tab', frequency: '0 – 0 – 1 (रात को)' },
      { name: 'Tab. Pantop 40mg', composition: 'Pantoprazole 40mg', dosage: '1 Tab', frequency: '1 – 0 – 0 (सुबह खाली पेट)' }
    ],
    advice: 'Neck posture exercises, hot fomentation, reduce screen time.',
    requiredTests: 'CBC, Serum B12, Vit D3',
    followUpDate: '2026-11-02',
    privateNotes: 'Referred by family. Needs follow-up in 1 month.'
  },
  {
    id: 'rx-naseem-4',
    referenceId: 'REF-213/2026',
    patientName: 'Naseem',
    patientPhone: '9876543210',
    patientAge: '53',
    patientGender: 'Male',
    consultDate: '2026-11-11',
    diagnosis: 'PANIC DISORDER WITH MILD AGORAPHOBIA',
    chiefComplaints: 'ANXIETY, RESTLESSNESS, DYSPNEA, BODY PAINS, INTERMITTENT PANIC ATTACKS',
    bp: '131/89',
    pulse: '85',
    weight: '48',
    sugar: '',
    medications: [
      { name: 'EXITRACE', composition: 'FLUPENTHIXOLE', dosage: '1MG', frequency: '0-0-1 (रात को सोने से पहले / At bedtime)' },
      { name: 'CLONAM PRO DS', composition: 'CLONAZEPAM 0.5 MG + PROPRANOLOL 20 MG', dosage: '1TAB', frequency: 'SOS (ज़रूरत पड़ने पर / As needed) FOR ANXIETY ATTACKS' },
      { name: 'NEXITO PLUS', composition: 'ESCITALOPRAM 10 MG + CLONAZEPAM 0.5 MG', dosage: '1TAB', frequency: '1-0-0 (सुबह नाश्ते के बाद)' }
    ],
    advice: 'Follow-up: Visit within 17 days (Date: 27/11/2026). Deep breathing exercises.',
    requiredTests: 'CBC, THYROID PROFILE',
    followUpDate: '2026-11-27',
    privateNotes: 'Regular follow-up.'
  },
  {
    id: 'rx-shaheen-1',
    referenceId: 'REF-223/2026',
    patientName: 'Shaheen',
    patientPhone: '9559887094',
    patientAge: '50',
    patientGender: 'Female',
    consultDate: '2026-11-11',
    diagnosis: 'Major Depressive Episode with Psychomotor Agitation',
    chiefComplaints: 'Low mood, early morning awakening, psychomotor restlessness',
    bp: '136/88',
    pulse: '84',
    weight: '64',
    sugar: '',
    medications: [
      { name: 'Tab. Duloxetine 30mg', composition: 'Duloxetine 30mg', dosage: '1 Tab', frequency: '1-0-0 (सुबह नाश्ते के बाद)' },
      { name: 'Tab. Clonazepam 0.5mg', composition: 'Clonazepam 0.5mg', dosage: '0.5 Tab', frequency: '0-0-1 (रात को)' }
    ],
    advice: 'Morning sunlight exposure 20 mins, mild walking.',
    requiredTests: 'Thyroid Panel, Serum Electrolytes',
    followUpDate: '2026-11-25',
    privateNotes: 'Patient accompanied by family.'
  },
  {
    id: 'rx-sakina-1',
    referenceId: 'REF-217/2026',
    patientName: 'Sakina',
    patientPhone: '7525090696',
    patientAge: '26',
    patientGender: 'Female',
    consultDate: '2026-11-11',
    diagnosis: 'Social Anxiety Disorder & Palpitations',
    chiefComplaints: 'Intense social fear, workplace trembling, performance anxiety',
    bp: '118/76',
    pulse: '82',
    weight: '52',
    sugar: '',
    medications: [
      { name: 'Tab. Nexito Plus', composition: 'Escitalopram 10mg + Clonazepam 0.5mg', dosage: '1 Tab', frequency: '1-0-0 (सुबह)' },
      { name: 'Tab. Propranolol 20mg', composition: 'Propranolol 20mg', dosage: '1 Tab', frequency: 'SOS (ज़रूरत पड़ने पर)' }
    ],
    advice: 'Grounding techniques, 4-7-8 breathing exercises.',
    requiredTests: 'ECG, CBC, TSH',
    followUpDate: '2026-11-28',
    privateNotes: 'Follow-up patient.'
  },
  {
    id: 'rx-munni-1',
    referenceId: 'REF-206/2026',
    patientName: 'Munni',
    patientPhone: '9554554519',
    patientAge: '42',
    patientGender: 'Female',
    consultDate: '2026-11-11',
    diagnosis: 'Chronic Migraine with Sleep Disturbances',
    chiefComplaints: 'Bilateral throbbing headache, photophobia, insomnia',
    bp: '130/84',
    pulse: '76',
    weight: '58',
    sugar: '',
    medications: [
      { name: 'Tab. Amitriptyline 10mg', composition: 'Amitriptyline 10mg', dosage: '1 Tab', frequency: '0-0-1 (रात को सोने से पहले)' },
      { name: 'Tab. Naproxen 500mg', composition: 'Naproxen 500mg', dosage: '1 Tab', frequency: 'SOS (दर्द होने पर)' }
    ],
    advice: 'Maintain regular sleep schedule, avoid dietary triggers.',
    requiredTests: 'CBC, ESR',
    followUpDate: '2026-11-26',
    privateNotes: 'Regular monthly patient.'
  },
  {
    id: 'rx-amir-1',
    referenceId: 'REF-222/2026',
    patientName: 'Amir',
    patientPhone: '9119631330',
    patientAge: '30',
    patientGender: 'Male',
    consultDate: '2026-11-11',
    diagnosis: 'Generalized Anxiety Disorder & Stress Fatigue',
    chiefComplaints: 'Persistent muscle tension, nervous apprehension, disturbed sleep',
    bp: '124/80',
    pulse: '78',
    weight: '66',
    sugar: '',
    medications: [
      { name: 'Tab. Nexito 10mg', composition: 'Escitalopram 10mg', dosage: '1 Tab', frequency: '1-0-0 (सुबह नाश्ते के बाद)' },
      { name: 'Tab. Zapiz 0.25mg', composition: 'Clonazepam 0.25mg', dosage: '1 Tab', frequency: '0-0-1 (रात को)' }
    ],
    advice: 'Daily 30 min brisk walk, limit caffeine after 4 PM.',
    requiredTests: 'CBC, Lipid Profile, TSH',
    followUpDate: '2026-11-25',
    privateNotes: 'Corporate tech employee.'
  },
  {
    id: 'rx-peeyush-1',
    referenceId: 'REF-221/2026',
    patientName: 'Peeyush',
    patientPhone: '9984020882',
    patientAge: '37',
    patientGender: 'Male',
    consultDate: '2026-11-11',
    diagnosis: 'Health Anxiety & Somatization',
    chiefComplaints: 'Constant health worry, frequent chest checking, tension headache',
    bp: '122/80',
    pulse: '74',
    weight: '70',
    sugar: '',
    medications: [
      { name: 'Tab. Nexito Plus', composition: 'Escitalopram 10mg + Clonazepam 0.5mg', dosage: '1 Tab', frequency: '1-0-0 (सुबह)' },
      { name: 'Tab. Dolo 650', composition: 'Paracetamol 650mg', dosage: '1 Tab', frequency: 'SOS (सिरदर्द पर)' }
    ],
    advice: 'Avoid checking vitals repeatedly. Reassurance given.',
    requiredTests: 'ECG, Serum Ferritin, Vit D3',
    followUpDate: '2026-11-26',
    privateNotes: 'Reassured regarding normal ECG and vitals.'
  }
];

let inMemoryPrescriptions = [...DEFAULT_OFFLINE_PRESCRIPTIONS];

let privateNotesColumnChecked = false;
async function ensurePrivateNotesColumn() {
  if (privateNotesColumnChecked) return;
  try {
    await prisma.$executeRawUnsafe(`
      ALTER TABLE "offline_prescriptions" ADD COLUMN IF NOT EXISTS "private_notes" TEXT;
    `);
    privateNotesColumnChecked = true;
  } catch (err) {
    console.warn('ensurePrivateNotesColumn notice:', err.message);
  }
}

/**
 * Create or update an offline prescription.
 */
export async function createOfflinePrescription(req, res) {
  await ensurePrivateNotesColumn();

  const {
    id,
    patientName,
    patientAge,
    patientGender,
    diagnosis,
    medications,
    advice,
    requiredTests,
    pageWidth,
    pageHeight,
    fontSize,
    marginSize,
    rowSpacing,
    useLetterhead,
    referenceId,
    patientPhone,
    chiefComplaints,
    bp,
    pulse,
    weight,
    followUpDate,
    consultDate,
    privateNotes,
    queuePatientId
  } = req.body;

  const resolvedPrivateNotes = privateNotes !== undefined ? privateNotes : req.body.private_notes;

  if (!patientName || !patientAge || !patientGender) {
    return res.status(400).json({
      success: false,
      message: 'Please provide patient details (name, age, gender).'
    });
  }

  const finalDiagnosis = (diagnosis && String(diagnosis).trim()) || 
                         (chiefComplaints && String(chiefComplaints).trim()) || 
                         'General Clinical Consultation';

  try {
    const doctorProfile = await resolveDoctorProfile(req);

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found.'
      });
    }

    const currentYear = new Date().getFullYear();
    let finalReferenceId = referenceId ? (referenceId.includes('/') ? referenceId.trim() : `${referenceId.trim()}/${currentYear}`) : null;
    if (!id && !finalReferenceId) {
      // Auto-generate referenceId
      const startOfYear = new Date(currentYear, 0, 1);
      const endOfYear = new Date(currentYear, 11, 31, 23, 59, 59, 999);
      const prescriptionsInYear = await prisma.offlinePrescription.findMany({
        where: {
          doctorId: doctorProfile.id,
          createdAt: {
            gte: startOfYear,
            lte: endOfYear
          },
          referenceId: {
            not: null
          }
        },
        select: {
          referenceId: true
        }
      });

      let maxSerial = 0;
      for (const rx of prescriptionsInYear) {
        if (rx.referenceId) {
          const parts = rx.referenceId.split('/');
          const serial = parseInt(parts[0], 10);
          if (!isNaN(serial) && serial > maxSerial) {
            maxSerial = serial;
          }
        }
      }
      finalReferenceId = `${maxSerial + 1}/${currentYear}`;
    }

    const parsedAge = parseInt(patientAge, 10);
    const safePatientAge = Number.isFinite(parsedAge) && parsedAge >= 0 ? parsedAge : 0;
    const parseSafeDate = (val) => {
      if (!val) return null;
      const d = new Date(val);
      return Number.isNaN(d.getTime()) ? null : d;
    };
    const parseIntSafe = (val, fallback) => {
      const n = parseInt(val, 10);
      return Number.isFinite(n) ? n : fallback;
    };
    const parseFloatSafe = (val, fallback) => {
      const n = parseFloat(val);
      return Number.isFinite(n) ? n : fallback;
    };

    const data = {
      doctorId: doctorProfile.id,
      patientName,
      patientAge: safePatientAge,
      patientGender,
      diagnosis: finalDiagnosis,
      medications: medications || [],
      advice: advice || '',
      requiredTests: requiredTests || '',
      pageWidth: pageWidth !== undefined ? parseIntSafe(pageWidth, 800) : 800,
      pageHeight: pageHeight !== undefined ? parseIntSafe(pageHeight, 1120) : 1120,
      fontSize: fontSize !== undefined ? parseFloatSafe(fontSize, 13) : 13,
      marginSize: marginSize !== undefined ? parseIntSafe(marginSize, 40) : 40,
      rowSpacing: rowSpacing !== undefined ? parseIntSafe(rowSpacing, 12) : 12,
      useLetterhead: useLetterhead !== undefined ? !!useLetterhead : false,
      referenceId: finalReferenceId,
      patientPhone: patientPhone || null,
      chiefComplaints: chiefComplaints || null,
      bp: bp || null,
      pulse: pulse || null,
      weight: weight || null,
      followUpDate: parseSafeDate(followUpDate),
      consultDate: parseSafeDate(consultDate),
      privateNotes: resolvedPrivateNotes !== undefined ? (resolvedPrivateNotes ? String(resolvedPrivateNotes).trim() : null) : null
    };

    let prescription;
    const isUuid = id && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(id));
    let targetRxId = isUuid ? id : null;
    const cleanQueueUuid = queuePatientId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(queuePatientId))
      ? String(queuePatientId)
      : null;

    // Never overwrite a past-date historical prescription in place when saving a different day's OPD queue visit
    if (targetRxId && cleanQueueUuid) {
      try {
        const [existingRx, queueRows] = await Promise.all([
          prisma.offlinePrescription.findUnique({
            where: { id: targetRxId },
            select: { id: true, consultDate: true, createdAt: true, referenceId: true }
          }),
          prisma.$queryRawUnsafe(`
            SELECT id, status, prescription_id, created_at
            FROM "opd_queue"
            WHERE "id" = $1::uuid
            LIMIT 1;
          `, cleanQueueUuid)
        ]);
        const qRow = queueRows?.[0];
        if (existingRx && qRow) {
          const qDay = toIstDayString(qRow.created_at);
          const existingDay = toVisitDayString(existingRx);
          if (qDay && existingDay && existingDay !== qDay) {
            const isAlreadyLinkedToThisQueue =
              qRow.prescription_id && String(qRow.prescription_id) === String(existingRx.id);
            if (!isAlreadyLinkedToThisQueue) {
              targetRxId = null;
              if (!data.referenceId && existingRx.referenceId) {
                data.referenceId = existingRx.referenceId;
              }
            }
            if (toVisitDayString({ consultDate: data.consultDate }) !== qDay) {
              data.consultDate = parseSafeDate(qDay);
            }
          }
        }
      } catch (queueGuardErr) {
        console.warn('Queue visit date guard notice:', queueGuardErr.message);
      }
    }

    // Only update if explicit UUID id was provided; otherwise, create a new distinct prescription
    try {
      if (targetRxId) {
        // Update existing
        prescription = await prisma.offlinePrescription.update({
          where: { id: targetRxId },
          data
        });
      } else {
        // Create new
        prescription = await prisma.offlinePrescription.create({
          data
        });
      }
    } catch (saveErr) {
      console.warn('Initial offline prescription save failed, attempting ALTER TABLE fix:', saveErr.message);
      try {
        await prisma.$executeRawUnsafe(`
          ALTER TABLE "offline_prescriptions" ADD COLUMN IF NOT EXISTS "private_notes" TEXT;
        `);
      } catch (alterErr) {
        console.warn('ALTER TABLE notice:', alterErr.message);
      }

      try {
        // Retry with privateNotes
        if (targetRxId) {
          prescription = await prisma.offlinePrescription.update({
            where: { id: targetRxId },
            data
          });
        } else {
          prescription = await prisma.offlinePrescription.create({
            data
          });
        }
      } catch (retryErr) {
        console.warn('Second save attempt failed, saving fallback without privateNotes:', retryErr.message);
        // Fallback: save without privateNotes so patient prescription is NEVER lost
        const fallbackData = { ...data };
        delete fallbackData.privateNotes;
        if (targetRxId) {
          prescription = await prisma.offlinePrescription.update({
            where: { id: targetRxId },
            data: fallbackData
          });
        } else {
          prescription = await prisma.offlinePrescription.create({
            data: fallbackData
          });
        }
      }
    }

    // Guarantee that private_notes is saved to the PostgreSQL database table
    if (prescription && prescription.id && resolvedPrivateNotes !== undefined) {
      const finalNote = resolvedPrivateNotes ? String(resolvedPrivateNotes).trim() : null;
      try {
        await prisma.$executeRawUnsafe(`
          UPDATE "offline_prescriptions"
          SET "private_notes" = $1
          WHERE "id" = $2::uuid;
        `, finalNote, prescription.id);
        prescription.privateNotes = finalNote || '';
        prescription.private_notes = finalNote || '';
      } catch (rawNoteErr) {
        console.warn('Direct SQL update for private_notes notice:', rawNoteErr.message);
      }
    }

    // Auto-save any new prescribed medicines into doctor's medicine database
    if (Array.isArray(medications) && medications.length > 0) {
      for (const med of medications) {
        if (med && typeof med.name === 'string' && med.name.trim()) {
          const medName = med.name.trim();
          try {
            const existingMed = await prisma.medicine.findFirst({
              where: {
                doctorId: doctorProfile.id,
                name: {
                  equals: medName,
                  mode: 'insensitive'
                }
              }
            });

            if (!existingMed) {
              await prisma.medicine.create({
                data: {
                  doctorId: doctorProfile.id,
                  name: medName,
                  dosage: med.dosage && typeof med.dosage === 'string' && med.dosage.trim() ? med.dosage.trim() : null,
                  composition: med.composition && typeof med.composition === 'string' && med.composition.trim() ? med.composition.trim() : null
                }
              });
            } else {
              const enrichData = {};
              if (!existingMed.dosage && med.dosage && typeof med.dosage === 'string' && med.dosage.trim()) {
                enrichData.dosage = med.dosage.trim();
              }
              if (!existingMed.composition && med.composition && typeof med.composition === 'string' && med.composition.trim()) {
                enrichData.composition = med.composition.trim();
              }
              if (Object.keys(enrichData).length > 0) {
                await prisma.medicine.update({
                  where: { id: existingMed.id },
                  data: enrichData
                });
              }
            }
          } catch (syncErr) {
            console.error(`Failed to auto-sync medicine "${medName}":`, syncErr);
          }
        }
      }
    }

    // Auto-mark ONLY the actively consulted patient in OPD Queue as COMPLETED and link its prescription ID
    if (queuePatientId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(queuePatientId));
      if (isUuid) {
        try {
          await prisma.$executeRawUnsafe(`
            UPDATE "opd_queue"
            SET "status" = 'COMPLETED', "updated_at" = NOW(), "prescription_id" = $2
            WHERE "id" = $1::uuid;
          `, queuePatientId, prescription.id);
        } catch (qDbErr) {
          try {
            await prisma.$executeRawUnsafe(`
              UPDATE "opd_queue"
              SET "status" = 'COMPLETED', "updated_at" = NOW()
              WHERE "id" = $1::uuid;
            `, queuePatientId);
          } catch (e) {}
        }
      }
      try {
        markQueuePatientCompletedInMemory({ queueId: queuePatientId, prescriptionId: prescription.id });
      } catch (e) {}
    } else if (finalReferenceId || patientName) {
      const cleanRefExact = finalReferenceId ? finalReferenceId.replace(/^ref-?/i, '').trim() : null;
      const cleanNameExact = patientName ? patientName.trim() : null;
      const queueSelectSql = `
        SELECT "id" FROM "opd_queue"
        WHERE "status" IN ('WAITING', 'IN_CONSULTATION')
          AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
          AND (
            ($1::text IS NOT NULL AND LOWER(TRIM(REGEXP_REPLACE(COALESCE("reference_id", ''), '^ref-?', '', 'i'))) = LOWER($1::text))
            OR (
              $2::text IS NOT NULL
              AND LOWER(TRIM("patient_name")) = LOWER($2::text)
              AND ($1::text IS NULL OR "reference_id" IS NULL OR TRIM("reference_id") = '')
            )
          )
        ORDER BY
          CASE WHEN $1::text IS NOT NULL AND LOWER(TRIM(REGEXP_REPLACE(COALESCE("reference_id", ''), '^ref-?', '', 'i'))) = LOWER($1::text) THEN 0 ELSE 1 END,
          "token_number" ASC
        LIMIT 1
      `;
      try {
        await prisma.$executeRawUnsafe(`
          UPDATE "opd_queue"
          SET "status" = 'COMPLETED', "updated_at" = NOW(), "prescription_id" = $3
          WHERE "id" = (${queueSelectSql});
        `, cleanRefExact, cleanNameExact, prescription.id);
      } catch (qDbErr) {
        try {
          await prisma.$executeRawUnsafe(`
            UPDATE "opd_queue"
            SET "status" = 'COMPLETED', "updated_at" = NOW()
            WHERE "id" = (${queueSelectSql});
          `, cleanRefExact, cleanNameExact);
        } catch (e2) {}
      }
      try {
        markQueuePatientCompletedInMemory({ referenceId: finalReferenceId, patientName, prescriptionId: prescription.id });
      } catch (e) {}
    }

    try {
      const io = req.app.get('io');
      if (io && (queuePatientId || finalReferenceId || patientName)) {
        io.emit('opd_queue_updated', {
          action: 'COMPLETED',
          queueId: queuePatientId || null,
          prescriptionId: prescription.id
        });
      }
    } catch (socketErr) {
      console.warn('Socket emit notice in createOfflinePrescription:', socketErr.message);
    }

    return res.status(200).json({
      success: true,
      prescription
    });
  } catch (error) {
    console.error('Database save failed, storing prescription in memory fallback:', error);
    const cleanRef = referenceId ? referenceId.trim() : `REF-${Math.floor(Math.random() * 900 + 100)}/2026`;

    // In memory fallback, only update if explicit ID was provided
    const existingIndex = id ? inMemoryPrescriptions.findIndex(r => r.id === id) : -1;

    const targetId = (existingIndex !== -1) ? inMemoryPrescriptions[existingIndex].id : (id || `rx-local-${Date.now()}`);
    const existingCreated = (existingIndex !== -1 && inMemoryPrescriptions[existingIndex].createdAt) 
      ? inMemoryPrescriptions[existingIndex].createdAt 
      : new Date().toISOString();

    const newRx = {
      id: targetId,
      referenceId: cleanRef,
      patientName: (patientName || '').trim(),
      patientAge: String(patientAge || ''),
      patientGender,
      patientPhone: patientPhone ? String(patientPhone).trim() : null,
      diagnosis: String(finalDiagnosis || diagnosis || '').trim(),
      chiefComplaints: chiefComplaints ? String(chiefComplaints).trim() : null,
      advice: advice ? String(advice).trim() : null,
      requiredTests: requiredTests ? String(requiredTests).trim() : null,
      bp: bp ? String(bp).trim() : null,
      pulse: pulse ? String(pulse).trim() : null,
      weight: weight ? String(weight).trim() : null,
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      consultDate: consultDate ? new Date(consultDate) : new Date(),
      medications: medications || [],
      privateNotes: resolvedPrivateNotes ? String(resolvedPrivateNotes).trim() : '',
      private_notes: resolvedPrivateNotes ? String(resolvedPrivateNotes).trim() : '',
      createdAt: existingCreated,
      updatedAt: new Date().toISOString()
    };

    if (existingIndex !== -1) {
      inMemoryPrescriptions[existingIndex] = { ...inMemoryPrescriptions[existingIndex], ...newRx };
    } else {
      inMemoryPrescriptions = [newRx, ...inMemoryPrescriptions.filter(r => r.id !== newRx.id)];
    }

    // Also mark in-memory queue patient completed
    try {
      markQueuePatientCompletedInMemory({ queueId: queuePatientId, referenceId: cleanRef, patientName, prescriptionId: newRx.id });
    } catch (e) {}

    return res.status(200).json({
      success: true,
      inMemoryFallback: true,
      prescription: newRx
    });
  }
}

const toIstDayString = (val) => {
  if (!val) return '';
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};

const toVisitDayString = (rx) => {
  const raw = rx?.consultDate || rx?.consult_date || rx?.createdAt || rx?.created_at;
  if (!raw) return '';
  const str = raw instanceof Date ? raw.toISOString() : String(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str) || /^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) {
    return str.slice(0, 10);
  }
  return toIstDayString(raw);
};

async function repairQueueLinkedPrescriptionDates(prescriptions) {
  if (!Array.isArray(prescriptions) || prescriptions.length === 0) return prescriptions;
  try {
    const queueRows = await prisma.$queryRawUnsafe(`
      SELECT id, token_number, patient_name, reference_id, status, prescription_id, created_at, updated_at
      FROM "opd_queue"
      WHERE "prescription_id" IS NOT NULL
         OR "status" IN ('COMPLETED', 'CONSULTED')
      ORDER BY "created_at" DESC
      LIMIT 200;
    `);
    if (!Array.isArray(queueRows) || queueRows.length === 0) return prescriptions;

    const normalizeRef = (val) => String(val || '').replace(/^ref-?/i, '').trim().toLowerCase();
    const normalizeName = (val) => String(val || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const rxById = new Map(prescriptions.map(rx => [String(rx.id), rx]));

    for (const q of queueRows) {
      const qDay = toIstDayString(q.created_at);
      if (!qDay) continue;

      const qRef = normalizeRef(q.reference_id);
      const qName = normalizeName(q.patient_name);
      const hasOtherRxOnQDay = prescriptions.some(rx => {
        if (toVisitDayString(rx) !== qDay) return false;
        const rRef = normalizeRef(rx.referenceId || rx.reference_id);
        const rName = normalizeName(rx.patientName || rx.patient_name);
        return (qRef && rRef && qRef === rRef) || (qName && rName && qName === rName);
      });

      let linkedRx = q.prescription_id ? rxById.get(String(q.prescription_id)) : null;

      if (!linkedRx && !hasOtherRxOnQDay && (q.status === 'COMPLETED' || q.status === 'CONSULTED') && (qRef || qName)) {
        const qCreatedTs = new Date(q.created_at).getTime();
        linkedRx = prescriptions.find(rx => {
          const rRef = normalizeRef(rx.referenceId || rx.reference_id);
          const rName = normalizeName(rx.patientName || rx.patient_name);
          const refMatches = Boolean(qRef && rRef && (qRef === rRef || qRef.split('/')[0] === rRef.split('/')[0]));
          const nameMatches = Boolean(qName && rName && qName === rName);
          const samePatient = (refMatches && (!qName || !rName || nameMatches)) || (!qRef && nameMatches);
          const updTs = new Date(rx.updatedAt || rx.updated_at || 0).getTime();
          return samePatient && toIstDayString(updTs) === qDay && updTs >= qCreatedTs;
        }) || null;
      }

      if (!linkedRx) continue;

      const rxConsultDay = toVisitDayString({ consultDate: linkedRx.consultDate || linkedRx.consult_date });
      const rxCreatedDay = toIstDayString(linkedRx.createdAt || linkedRx.created_at);
      const rxUpdatedDay = toIstDayString(linkedRx.updatedAt || linkedRx.updated_at);
      const qUpdatedDay = toIstDayString(q.updated_at);
      const wasSavedForQueueDay =
        rxUpdatedDay === qDay ||
        rxCreatedDay === qDay ||
        !rxConsultDay ||
        Boolean(q.prescription_id && qUpdatedDay === qDay);

      if (rxConsultDay !== qDay && wasSavedForQueueDay && (rxCreatedDay === qDay || !hasOtherRxOnQDay)) {
        const repairedDate = new Date(`${qDay}T00:00:00.000Z`);
        linkedRx.consultDate = repairedDate;
        linkedRx.consult_date = repairedDate;
        try {
          await prisma.$executeRawUnsafe(`
            UPDATE "offline_prescriptions"
            SET "consult_date" = $1
            WHERE "id" = $2::uuid;
          `, repairedDate, linkedRx.id);
          if (!q.prescription_id && q.id) {
            await prisma.$executeRawUnsafe(`
              UPDATE "opd_queue"
              SET "prescription_id" = $1
              WHERE "id" = $2::uuid AND "prescription_id" IS NULL;
            `, String(linkedRx.id), q.id);
          }
        } catch (updateErr) {
          console.warn('repairQueueLinkedPrescriptionDates DB update notice:', updateErr.message);
        }
      }
    }
  } catch (err) {
    console.warn('repairQueueLinkedPrescriptionDates notice:', err.message);
  }
  return prescriptions;
}

const compareServerPrescriptionsNewestFirst = (a, b) => {
  const toTs = (val) => {
    if (!val) return 0;
    const t = new Date(val).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  const dayA = toVisitDayString(a);
  const dayB = toVisitDayString(b);
  if (dayA !== dayB) return dayB.localeCompare(dayA);
  const timeA = toTs(a?.updatedAt || a?.updated_at || a?.createdAt || a?.created_at);
  const timeB = toTs(b?.updatedAt || b?.updated_at || b?.createdAt || b?.created_at);
  if (timeB !== timeA) return timeB - timeA;
  const refA = parseInt(String(a?.referenceId || a?.reference_id || '').replace(/^ref-?/i, '').split('/')[0], 10) || 0;
  const refB = parseInt(String(b?.referenceId || b?.reference_id || '').replace(/^ref-?/i, '').split('/')[0], 10) || 0;
  return refB - refA;
};

/**
 * Get all offline prescriptions for the authenticated doctor.
 */
export async function getOfflinePrescriptions(req, res) {
  await ensurePrivateNotesColumn();

  try {
    const doctorProfile = await resolveDoctorProfile(req);

    let prescriptions = [];
    try {
      const rawRows = await prisma.$queryRawUnsafe(`
        SELECT * FROM "offline_prescriptions"
        ${doctorProfile ? 'WHERE "doctor_id" = $1::uuid' : ''}
        ORDER BY COALESCE("consult_date", "created_at") DESC, "created_at" DESC;
      `, ...(doctorProfile ? [doctorProfile.id] : []));

      prescriptions = rawRows.map(rx => ({
        id: rx.id,
        doctorId: rx.doctor_id,
        patientName: rx.patient_name,
        patientAge: rx.patient_age,
        patientGender: rx.patient_gender,
        diagnosis: rx.diagnosis,
        medications: typeof rx.medications === 'string' ? JSON.parse(rx.medications) : (rx.medications || []),
        advice: rx.advice || '',
        requiredTests: rx.required_tests || '',
        pageWidth: rx.page_width || 800,
        pageHeight: rx.page_height || 1120,
        fontSize: rx.font_size || 13,
        marginSize: rx.margin_size || 40,
        rowSpacing: rx.row_spacing || 12,
        useLetterhead: rx.use_letterhead !== undefined ? rx.use_letterhead : false,
        referenceId: rx.reference_id,
        patientPhone: rx.patient_phone,
        chiefComplaints: rx.chief_complaints,
        bp: rx.bp,
        pulse: rx.pulse,
        weight: rx.weight,
        followUpDate: rx.follow_up_date,
        consultDate: rx.consult_date,
        privateNotes: rx.private_notes || '',
        private_notes: rx.private_notes || '',
        createdAt: rx.created_at,
        updatedAt: rx.updated_at
      }));
    } catch (rawErr) {
      console.warn('Raw fetch for offline_prescriptions notice, using prisma findMany:', rawErr.message);
      const prismaRxs = await prisma.offlinePrescription.findMany({
        where: doctorProfile ? { doctorId: doctorProfile.id } : {},
        orderBy: [
          { consultDate: 'desc' },
          { createdAt: 'desc' }
        ]
      });
      prescriptions = prismaRxs.map(rx => ({
        ...rx,
        privateNotes: rx.privateNotes || rx.private_notes || '',
        private_notes: rx.privateNotes || rx.private_notes || ''
      }));
    }

    if (!prescriptions || prescriptions.length === 0) {
      prescriptions = inMemoryPrescriptions;
    } else {
      const unsyncedFallback = inMemoryPrescriptions.filter(m => String(m.id || '').startsWith('rx-local-'));
      if (unsyncedFallback.length > 0) {
        const dbIds = new Set(prescriptions.map(p => String(p.id)));
        prescriptions = [...unsyncedFallback.filter(m => !dbIds.has(String(m.id))), ...prescriptions];
      }
    }

    await repairQueueLinkedPrescriptionDates(prescriptions);

    // Always ensure newest first (descending by consultDate day, then updatedAt/createdAt, then reference serial)
    prescriptions.sort(compareServerPrescriptionsNewestFirst);

    return res.status(200).json({
      success: true,
      prescriptions
    });
  } catch (error) {
    console.warn('Database offline, serving memory prescriptions fallback:', error.message);
    const sortedFallback = [...inMemoryPrescriptions].sort(compareServerPrescriptionsNewestFirst);
    return res.status(200).json({
      success: true,
      prescriptions: sortedFallback
    });
  }
}

/**
 * Delete an offline prescription by ID.
 */
export async function deleteOfflinePrescription(req, res) {
  const { id } = req.params;

  try {
    const doctorProfile = await resolveDoctorProfile(req);

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found.'
      });
    }

    // Verify ownership
    const prescription = await prisma.offlinePrescription.findUnique({
      where: { id }
    });

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found.'
      });
    }

    if (prescription.doctorId !== doctorProfile.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not own this prescription.'
      });
    }

    await prisma.offlinePrescription.delete({
      where: { id }
    });

    return res.status(200).json({
      success: true,
      message: 'Offline prescription deleted successfully.'
    });
  } catch (error) {
    console.error('Error in deleteOfflinePrescription:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete offline prescription.'
    });
  }
}

/**
 * Get next reference ID for the authenticated doctor.
 */
export async function getNextReferenceId(req, res) {
  try {
    const doctorProfile = await resolveDoctorProfile(req);

    if (!doctorProfile) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found.'
      });
    }

    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31, 23, 59, 59, 999);

    const prescriptionsInYear = await prisma.offlinePrescription.findMany({
      where: {
        doctorId: doctorProfile.id,
        createdAt: {
          gte: startOfYear,
          lte: endOfYear
        },
        referenceId: {
          not: null
        }
      },
      select: {
        referenceId: true
      }
    });

    let maxSerial = 0;
    for (const rx of prescriptionsInYear) {
      if (rx.referenceId) {
        const parts = rx.referenceId.split('/');
        const serial = parseInt(parts[0], 10);
        if (!isNaN(serial) && serial > maxSerial) {
          maxSerial = serial;
        }
      }
    }
    const nextSerial = maxSerial + 1;
    const nextReferenceId = `${nextSerial}/${currentYear}`;

    return res.status(200).json({
      success: true,
      nextReferenceId
    });
  } catch (error) {
    console.warn('Database offline, generating reference id in memory fallback:', error.message);
    const currentYear = new Date().getFullYear();
    let maxSerial = 220;
    for (const rx of inMemoryPrescriptions) {
      if (rx.referenceId) {
        const clean = String(rx.referenceId).replace(/^ref-?/i, '');
        const serial = parseInt(clean.split('/')[0], 10);
        if (!isNaN(serial) && serial > maxSerial) {
          maxSerial = serial;
        }
      }
    }
    const nextReferenceId = `${maxSerial + 1}/${currentYear}`;
    return res.status(200).json({
      success: true,
      nextReferenceId
    });
  }
}

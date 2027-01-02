import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";
import { isValidPhoneNumber } from "@/lib/validation";

type ResidentInput = {
  id?: string;
  residentNumber?: string;
  fullName?: string;
  dateOfBirth?: string;
  gender?: string;
  admissionDate?: string;
  address?: string;
  phone?: string;
  emergencyContact?: string;
  allergies?: string;
  dietaryRequirements?: string;
  mobilityRequirements?: string;
  communicationPreferences?: string;
  supportNeeds?: string;
  additionalNotes?: string;
  pronouns?: string;
  carSeatType?: string;
  medicationsSummary?: string;
  pharmacyName?: string;
  pharmacyContact?: string;
  mealPlan?: string;
  sleepingHabits?: string;
  toiletingSupport?: string;
  schoolName?: string;
  schoolGrade?: string;
};

function todayInToronto() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateResidentDate(value: string | undefined, label: string) {
  if (!value) return null;
  if (!isValidDateOnly(value)) return `${label} must be a valid date`;
  if (value > todayInToronto()) return `${label} cannot be in the future`;
  return null;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = new URL(request.url).searchParams.get("search")?.trim() ?? "";
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const values: string[] = [];
  const clauses = ["r.status != 'discharged'"];

  if (search) {
    values.push(`%${search}%`);
    clauses.push(
      `(r.full_name ILIKE $${values.length} OR r.resident_number ILIKE $${values.length})`,
    );
  }
  if (residentIds && residentIds.length === 0) {
    return NextResponse.json({ residents: [] });
  }
  if (residentIds) {
    values.push(residentIds.join(","));
    clauses.push(`r.id = ANY(string_to_array($${values.length}, ',')::uuid[])`);
  }

  const result = await getPool().query(
    `SELECT r.id, r.resident_number, r.full_name, r.date_of_birth, r.gender,
            r.admission_date, r.status, r.address, r.phone, r.emergency_contact,
            r.allergies, r.dietary_requirements, r.additional_notes,
            r.photograph_url, r.pronouns, r.car_seat_type, r.medications_summary,
            r.pharmacy_name, r.pharmacy_contact, r.meal_plan, r.sleeping_habits,
            r.toileting_support, r.school_name, r.school_grade
     FROM residents r
     WHERE ${clauses.join(" AND ")}
     ORDER BY r.full_name ASC`,
    values,
  );
  return NextResponse.json({ residents: result.rows });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  const body = (await request.json()) as ResidentInput;
  if (!body.id)
    return NextResponse.json(
      { error: "Resident id is required" },
      { status: 400 },
    );
  const authorizedResidents = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  if (
    !permissions.includes("residents.manage") &&
    (!authorizedResidents || !authorizedResidents.includes(body.id))
  ) {
    return NextResponse.json(
      { error: "You cannot update this resident" },
      { status: 403 },
    );
  }
  const fullName = body.fullName?.trim();
  if (!fullName)
    return NextResponse.json(
      { error: "Full name is required" },
      { status: 400 },
    );
  const residentResult = await getPool().query<{ resident_number: string }>(
    "SELECT resident_number FROM residents WHERE id = $1",
    [body.id],
  );
  const resident = residentResult.rows[0];
  if (!resident)
    return NextResponse.json({ error: "Resident not found" }, { status: 404 });
  if (
    body.residentNumber !== undefined &&
    body.residentNumber.trim() !== resident.resident_number
  )
    return NextResponse.json(
      { error: "Resident number cannot be changed" },
      { status: 400 },
    );
  if (!isValidPhoneNumber(body.phone))
    return NextResponse.json(
      { error: "Phone number must contain 10 to 15 digits and no letters" },
      { status: 400 },
    );
  const dateError =
    validateResidentDate(body.dateOfBirth, "Date of birth") ??
    validateResidentDate(body.admissionDate, "Admission date");
  if (dateError)
    return NextResponse.json({ error: dateError }, { status: 400 });
  try {
    const result = await getPool().query(
      `UPDATE residents SET full_name = $1, date_of_birth = NULLIF($2, '')::date,
       gender = NULLIF($3, ''), admission_date = NULLIF($4, '')::date, address = NULLIF($5, ''),
       phone = NULLIF($6, ''), emergency_contact = NULLIF($7, ''), allergies = NULLIF($8, ''),
       dietary_requirements = NULLIF($9, ''), mobility_requirements = NULLIF($10, ''),
       communication_preferences = NULLIF($11, ''), support_needs = NULLIF($12, ''),
       additional_notes = NULLIF($13, ''), pronouns = NULLIF($14, ''),
       car_seat_type = NULLIF($15, ''), medications_summary = NULLIF($16, ''),
       pharmacy_name = NULLIF($17, ''), pharmacy_contact = NULLIF($18, ''),
       meal_plan = NULLIF($19, ''), sleeping_habits = NULLIF($20, ''),
       toileting_support = NULLIF($21, ''), school_name = NULLIF($22, ''),
       school_grade = NULLIF($23, ''), updated_by = $24, updated_at = now()
       WHERE id = $25 RETURNING id`,
      [
        fullName,
        body.dateOfBirth ?? "",
        body.gender ?? "",
        body.admissionDate ?? "",
        body.address ?? "",
        body.phone ?? "",
        body.emergencyContact ?? "",
        body.allergies ?? "",
        body.dietaryRequirements ?? "",
        body.mobilityRequirements ?? "",
        body.communicationPreferences ?? "",
        body.supportNeeds ?? "",
        body.additionalNotes ?? "",
        body.pronouns ?? "",
        body.carSeatType ?? "",
        body.medicationsSummary ?? "",
        body.pharmacyName ?? "",
        body.pharmacyContact ?? "",
        body.mealPlan ?? "",
        body.sleepingHabits ?? "",
        body.toiletingSupport ?? "",
        body.schoolName ?? "",
        body.schoolGrade ?? "",
        session.id,
        body.id,
      ],
    );
    if (!result.rowCount)
      return NextResponse.json(
        { error: "Resident not found" },
        { status: 404 },
      );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'updated', 'resident', $2, $3::jsonb)`,
      [session.id, body.id, JSON.stringify({ fullName })],
    );
    return NextResponse.json({ id: body.id });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505")
      return NextResponse.json(
        { error: "That resident number is already in use" },
        { status: 409 },
      );
    console.error("Resident update failed", error);
    return NextResponse.json(
      { error: "Unable to update resident" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("residents.manage"))
    return NextResponse.json(
      { error: "You do not have permission to delete residents" },
      { status: 403 },
    );

  const body = (await request.json()) as { id?: string };
  if (!body.id)
    return NextResponse.json(
      { error: "Resident id is required" },
      { status: 400 },
    );
  const authorizedResidents = await getAuthorizedResidentIds(
    session.id,
    session.role,
  );
  if (authorizedResidents && !authorizedResidents.includes(body.id))
    return NextResponse.json(
      { error: "You cannot delete this resident" },
      { status: 403 },
    );

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const resident = await client.query<{ full_name: string }>(
      "SELECT full_name FROM residents WHERE id = $1 FOR UPDATE",
      [body.id],
    );
    if (!resident.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Resident not found" },
        { status: 404 },
      );
    }

    await client.query(
      "DELETE FROM medication_administration WHERE resident_id = $1",
      [body.id],
    );
    await client.query("DELETE FROM medications WHERE resident_id = $1", [
      body.id,
    ]);
    for (const table of [
      "daily_care_logs",
      "health_records",
      "appointments",
      "behaviour_records",
      "resident_assessments",
      "progress_reports",
      "resident_care_plans",
      "resident_staff_assignments",
    ]) {
      await client.query(`DELETE FROM ${table} WHERE resident_id = $1`, [
        body.id,
      ]);
    }
    await client.query(
      "UPDATE incident_reports SET resident_id = NULL WHERE resident_id = $1",
      [body.id],
    );
    await client.query("DELETE FROM residents WHERE id = $1", [body.id]);
    await client.query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'deleted', 'resident', $2, $3::jsonb)`,
      [
        session.id,
        body.id,
        JSON.stringify({ fullName: resident.rows[0].full_name }),
      ],
    );
    await client.query("COMMIT");
    return NextResponse.json({ ok: true });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Resident deletion failed", error);
    return NextResponse.json(
      { error: "Unable to delete resident and related records" },
      { status: 500 },
    );
  } finally {
    client.release();
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("residents.manage")) {
    return NextResponse.json(
      { error: "You do not have permission to create residents" },
      { status: 403 },
    );
  }

  let body: ResidentInput;
  try {
    body = (await request.json()) as ResidentInput;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 },
    );
  }

  const fullName = body.fullName?.trim();
  if (!fullName) {
    return NextResponse.json(
      { error: "Full name is required" },
      { status: 400 },
    );
  }
  if (!isValidPhoneNumber(body.phone))
    return NextResponse.json(
      { error: "Phone number must contain 10 to 15 digits and no letters" },
      { status: 400 },
    );
  const dateError =
    validateResidentDate(body.dateOfBirth, "Date of birth") ??
    validateResidentDate(body.admissionDate, "Admission date");
  if (dateError)
    return NextResponse.json({ error: dateError }, { status: 400 });

  try {
    const numberResult = await getPool().query<{ next_number: number }>(
      `SELECT COALESCE(MAX(
         CASE WHEN resident_number ~ '^RES[0-9]{4}$'
         THEN substring(resident_number FROM 4)::int ELSE 0 END
       ), 0) + 1 AS next_number
       FROM residents`,
    );
    const nextNumber = Number(numberResult.rows[0].next_number);
    if (nextNumber > 9999)
      return NextResponse.json(
        { error: "No resident numbers are available" },
        { status: 409 },
      );
    const residentNumber = `RES${String(nextNumber).padStart(4, "0")}`;
    const result = await getPool().query<{ id: string }>(
      `INSERT INTO residents (
         resident_number, full_name, date_of_birth, gender, admission_date,
         address, phone, emergency_contact, allergies, dietary_requirements,
         mobility_requirements, support_needs, additional_notes, created_by, updated_by
       ) VALUES ($1, $2, NULLIF($3, '')::date, NULLIF($4, ''), NULLIF($5, '')::date,
         NULLIF($6, ''), NULLIF($7, ''), NULLIF($8, ''), NULLIF($9, ''), NULLIF($10, ''),
         NULLIF($11, ''), NULLIF($12, ''), NULLIF($13, ''), $14, $14)
       RETURNING id`,
      [
        residentNumber,
        fullName,
        body.dateOfBirth ?? "",
        body.gender ?? "",
        body.admissionDate ?? "",
        body.address ?? "",
        body.phone ?? "",
        body.emergencyContact ?? "",
        body.allergies ?? "",
        body.dietaryRequirements ?? "",
        body.mobilityRequirements ?? "",
        body.supportNeeds ?? "",
        body.additionalNotes ?? "",
        session.id,
      ],
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'created', 'resident', $2, $3::jsonb)`,
      [
        session.id,
        result.rows[0].id,
        JSON.stringify({ residentNumber, fullName }),
      ],
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return NextResponse.json(
        { error: "That resident number is already in use" },
        { status: 409 },
      );
    }
    console.error("Resident creation failed", error);
    return NextResponse.json(
      { error: "Unable to create resident" },
      { status: 500 },
    );
  }
}

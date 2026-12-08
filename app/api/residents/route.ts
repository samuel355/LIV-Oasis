import { NextResponse } from "next/server";
import { getSession, getUserPermissions } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/access";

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
  supportNeeds?: string;
  additionalNotes?: string;
};

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = new URL(request.url).searchParams.get("search")?.trim() ?? "";
  const residentIds = await getAuthorizedResidentIds(session.id, session.role);
  const values: string[] = [];
  const clauses = ["r.status != 'discharged'"];

  if (search) {
    values.push(`%${search}%`);
    clauses.push(`(r.full_name ILIKE $${values.length} OR r.resident_number ILIKE $${values.length})`);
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
            r.allergies, r.dietary_requirements, r.additional_notes
     FROM residents r
     WHERE ${clauses.join(" AND ")}
     ORDER BY r.full_name ASC`,
    values
  );
  return NextResponse.json({ residents: result.rows });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  const body = (await request.json()) as ResidentInput;
  if (!body.id) return NextResponse.json({ error: "Resident id is required" }, { status: 400 });
  const authorizedResidents = await getAuthorizedResidentIds(session.id, session.role);
  if (!permissions.includes("residents.manage") && (!authorizedResidents || !authorizedResidents.includes(body.id))) {
    return NextResponse.json({ error: "You cannot update this resident" }, { status: 403 });
  }
  const residentNumber = body.residentNumber?.trim();
  const fullName = body.fullName?.trim();
  if (!residentNumber || !fullName) return NextResponse.json({ error: "Resident number and full name are required" }, { status: 400 });
  try {
    const result = await getPool().query(
      `UPDATE residents SET resident_number = $1, full_name = $2, date_of_birth = NULLIF($3, '')::date,
       gender = NULLIF($4, ''), admission_date = NULLIF($5, '')::date, address = NULLIF($6, ''),
       phone = NULLIF($7, ''), emergency_contact = NULLIF($8, ''), allergies = NULLIF($9, ''),
       dietary_requirements = NULLIF($10, ''), mobility_requirements = NULLIF($11, ''),
       support_needs = NULLIF($12, ''), additional_notes = NULLIF($13, ''),
       updated_by = $14, updated_at = now() WHERE id = $15 RETURNING id`,
      [residentNumber, fullName, body.dateOfBirth ?? "", body.gender ?? "", body.admissionDate ?? "",
        body.address ?? "", body.phone ?? "", body.emergencyContact ?? "", body.allergies ?? "",
        body.dietaryRequirements ?? "", body.mobilityRequirements ?? "", body.supportNeeds ?? "",
        body.additionalNotes ?? "", session.id, body.id]
    );
    if (!result.rowCount) return NextResponse.json({ error: "Resident not found" }, { status: 404 });
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'updated', 'resident', $2, $3::jsonb)`,
      [session.id, body.id, JSON.stringify({ residentNumber, fullName })]
    );
    return NextResponse.json({ id: body.id });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") return NextResponse.json({ error: "That resident number is already in use" }, { status: 409 });
    console.error("Resident update failed", error);
    return NextResponse.json({ error: "Unable to update resident" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const permissions = await getUserPermissions(session.id);
  if (!permissions.includes("residents.manage")) {
    return NextResponse.json({ error: "You do not have permission to create residents" }, { status: 403 });
  }

  let body: ResidentInput;
  try {
    body = (await request.json()) as ResidentInput;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const fullName = body.fullName?.trim();
  if (!fullName) {
    return NextResponse.json({ error: "Full name is required" }, { status: 400 });
  }

  try {
    const numberResult = await getPool().query<{ next_number: number }>(
      `SELECT COALESCE(MAX(
         CASE WHEN resident_number ~ '^RES-[0-9]+$'
         THEN substring(resident_number FROM 5)::int ELSE 0 END
       ), 0) + 1 AS next_number
       FROM residents`
    );
    const residentNumber = `RES-${String(numberResult.rows[0].next_number).padStart(3, "0")}`;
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
        session.id
      ]
    );
    await getPool().query(
      `INSERT INTO audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
       VALUES ($1, 'created', 'resident', $2, $3::jsonb)`,
      [session.id, result.rows[0].id, JSON.stringify({ residentNumber, fullName })]
    );
    return NextResponse.json({ id: result.rows[0].id }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "23505") {
      return NextResponse.json({ error: "That resident number is already in use" }, { status: 409 });
    }
    console.error("Resident creation failed", error);
    return NextResponse.json({ error: "Unable to create resident" }, { status: 500 });
  }
}

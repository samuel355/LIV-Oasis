# LIV Oasis – GROUP HOME STAFF DOCUMENTATION & INCIDENT REPORTING SYSTEM

> Product identity: **LIV Oasis**  
> Organization: **Oasis Living Health Services**

## Project objective

Build a complete, modern, secure, web-based Group Home Management System for Oasis Living Health Services. Replace paper group home logbooks with a centralized digital platform for resident care, staff management, medication logs, incident reporting, house operations, and management reporting.

This must be a functional, database-driven application with authentication, role-based access, forms, search, filtering, reporting, responsive layouts, and real persistence. Do not build a static visual prototype, use fake dashboard statistics, or leave non-functional buttons and simulated database operations. LIV must support continuous communication between morning (7:00 AM–3:00 PM), afternoon (3:00 PM–11:00 PM), and overnight (11:00 PM–7:00 AM) staff.

## User roles

- **Super Administrator:** full access, facilities, users, roles, permissions, settings, all records and reports.
- **Administrator:** residents, staff, daily records, incidents, reports, facility operations.
- **Supervisor / Manager:** daily monitoring, resident records, documentation review, staff activity, incidents, tasks, reports.
- **Caregiver / Support Worker:** assigned residents, daily care, medication administration, activities, observations, handovers, incidents, house checklists.
- **Read-only User:** authorized records and reports without editing permissions.

## Core modules

1. Dashboard with database-backed resident, staff, documentation, medication, incident, appointment, maintenance, activity, and notification metrics; charts, recent activity, and notifications.
2. Resident management with profiles, admission/discharge, emergency contacts, guardians, medical history, allergies, dietary and mobility needs, communication preferences, support needs, care plans, behaviour plans, medications, providers, goals, documents, and searchable history.
3. Daily care logs with date/time, resident, staff, shift, presentation, mood, physical well-being, hygiene, nutrition, fluids, medication reference, activities, outings, interactions, sleep, health/behaviour observations, support, outcomes, and notes. Support drafts, permissions, history, filters, printing, and PDF export.
4. Shift assignments, attendance, Morning/Afternoon/Night/Custom shifts, and searchable handovers covering staff, resident concerns, medication, behaviour, appointments, tasks, incidents, and instructions.
5. Medication administration records (MAR) with prescriptions, schedules, administration status, refusal/omission reasons, PRN reasons, outcomes, history, filters, printable reports, immutable submitted records, and audit metadata.
6. Incident reports with categories, unique references, involved residents/staff/witnesses, event details, actions, intervention, notifications, outcomes, follow-up, attachments, supervisor notes, statuses, history, filters, and reports.
7. Health and appointment records with illness, symptoms, injuries, observations, appointment calendar/reminders, provider details, notes, treatments, and follow-up.
8. Behaviour and well-being ABC records using objective, respectful language and trend reporting.
9. Activities and resident development for recreation, exercise, education, employment, social/community participation, independent living, personal development, participation, assistance, observations, and goals.
10. House operations: cleaning and hygiene checklists, food/inventory, meal planning, safety inspections and drills, maintenance requests, and vehicle management.
11. Staff management with profiles, contact details, job information, qualifications, training, certifications, facilities, shifts, emergency contacts, scheduling, attendance, reminders, performance, and documentation activity. Restrict sensitive data.
12. Reports and analytics for care, medications, incidents, behaviour, health, appointments, handovers, staff, cleaning, safety, maintenance, activities, and development. Filter by resident, staff, facility, date range, shift, and category; export PDF, Excel, and CSV.
13. Template-backed document exports. Authorized users can export shift notes to the supplied `Note.docx` layout and incident reports to the supplied `Incident report.pdf` layout. Both exports use the LIV Oasis identity and include the saved record content.
14. In-app notifications for appointments, pending documentation, tasks, medication exceptions, incidents, follow-ups, maintenance, and expiring certifications.
15. Security and audit trail: secure authentication, RBAC, facility access restrictions, secure sessions and expiration, document storage, backups, retention settings, created/modified metadata, statuses, and traceable history. Submitted records must not be silently deleted or overwritten.

## Design and technical requirements

Brand the product **LIV Oasis** with a premium, clean, minimal, accessible, mobile-responsive healthcare interface. Use the LIV Oasis logo, deep navy, teal, white, light grey, muted green, amber, and red for critical alerts. Use a left sidebar, top navigation, dashboard cards, searchable tables, clean forms, charts, calendar, notifications, and profile menu.

Recommended stack:

- Next.js, TypeScript, Tailwind CSS, shadcn/ui, and Recharts.
- Next.js server APIs or a dedicated backend.
- PostgreSQL with Prisma or a safe PostgreSQL data layer.
- Secure authentication with role-based permissions.
- Zod validation, secure cloud document storage, pagination, search, filtering, logging, migrations, and automated tests.

The normalized relational model should cover users, roles, permissions, facilities, residents, emergency contacts, care plans, medical records, medications, schedules, MAR records, daily care logs, shifts, handovers, incidents, behaviour, activities, goals, appointments, staff, schedules, training, cleaning, inspections, inventory, maintenance, notifications, documents, and audit logs.

## Delivery phases

1. Project setup, database architecture, authentication, roles/permissions, facility management, dashboard.
2. Resident management, resident profiles, daily care logs, shift management, handovers.
3. MAR, health records, behaviour documentation, incident reporting.
4. Activities, resident development, house operations, staff management.
5. Reports, analytics, notifications, audit trails, PDF and Excel exports.
6. Testing, security review, performance optimization, and deployment.

## Acceptance criteria

Users can log in securely; authorization is enforced; facilities and residents can be managed; caregivers can create and retrieve daily care logs; medication and incident workflows function; shifts, handovers, house operations, reports, exports, search, and filtering work; records persist in the database; the application is responsive; and all major workflows are tested.


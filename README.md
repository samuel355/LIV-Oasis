# LIV Oasis

LIV Oasis is the Oasis Living Health Services group home staff documentation and incident reporting system.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Apply the additive PostgreSQL/Supabase schema:

   ```bash
   npm run db:migrate
   ```

3. Create the first super administrator. The password is hashed before storage:

   ```bash
   npm run db:create-admin -- admin@example.com 'use-a-strong-password' 'Admin Name'
   ```

4. Start the application:

   ```bash
   npm run dev
   ```

The application reads `.env.local`, uses `DATABASE_URL`, and signs browser sessions with `JWT_ACCESS_SECRET`. For HTTPS production deployments, set `SECURE_COOKIES=true`; leave it unset for local HTTP development. All application tables are stored in the `alberta` PostgreSQL schema. Do not commit `.env.local`.

## Current implementation

- Protected dashboard with signed cookie sessions.
- Role and permission seed data.
- Facilities, users, residents, daily care logs, audit logs, and notifications foundation tables.
- Live dashboard table counts from PostgreSQL.
- Additive migration and administrator bootstrap scripts.
# LIV-Oasis

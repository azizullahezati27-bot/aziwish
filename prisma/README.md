# Prisma database layer

This schema maps Prisma to the existing Supabase PostgreSQL tables:
`profiles`, `posts`, `post_likes`, and `comments`.

## Local setup

1. Install Node.js 20 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and replace the database password placeholders.
4. Run `npm run db:validate`.
5. Run `npm run db:generate`.

Supabase Auth tables and triggers remain managed by Supabase and are intentionally not modeled as Prisma-owned tables.

## Important

- Never commit `.env.local` or a real database password.
- Use the transaction pooler URL for app connections and the session pooler URL for direct operations.
- `supabase/schema.sql` remains the source of truth for constraints, Row Level Security, and auth triggers.
- Do not run `prisma db push` against production without reviewing changes first.
- Prisma Client is server-side only; never import it into browser JavaScript.

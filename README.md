# Finora — Know where your money goes

Finora is a React, TypeScript, and Vite personal-finance app. Supabase Auth handles account access, and Supabase tables store each user's transactions and budgets.

## Run locally

Requirements: Node.js 22.18+ and npm.

1. Install dependencies with `npm install`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. `VITE_SUPABASE_PUBLISHABLE_KEY` can be used instead of the anon-key variable. Use a public anon/publishable key only; never put a service-role key in the frontend.
3. Start the development server with `npm run dev`.
4. Run checks with `npm run typecheck`, `npm run lint`, and `npm run build`.

The Supabase URL and public key must belong to the same project that contains the user's Auth account and app tables.

For local email verification, Vite runs at `http://localhost:5173`. In Supabase, set **Authentication → URL Configuration → Site URL** to `http://localhost:5173`, and add `http://localhost:5173/auth/callback` and `http://localhost:5173/login` to **Redirect URLs**. The first is used after signup confirmation; the second is used for password recovery. Request a new confirmation email after changing these settings; previously sent links retain their old redirect target.

## Database columns used

The app reads and writes these fields:

- `transactions`: `id`, `user_id`, `title`, `transaction_date`, `amount`, `category`, and `type` (`income` or `expense`).
- `budgets`: `id`, `user_id`, `category`, and `amount`.

Enable RLS and create policies for authenticated users so `user_id = auth.uid()` applies to reads, inserts, updates, and deletes. The app also filters each request by the current user's ID. Additional transaction fields such as payment method, notes, and recurring status are not present in the current table and are not offered by the transaction form.

## Features

- Supabase email/password sign-up, sign-in, email confirmation, and password reset.
- User-scoped dashboard, transactions, budgets, analytics, and reports.
- Transaction search, sorting, pagination, duplication, deletion with undo, and CSV export.
- Profile settings, appearance preferences, notifications, and an account-data export.
- Responsive layouts, keyboard command palette, and mobile navigation.

Passwords are sent only to Supabase Auth; the app does not write passwords to application tables.

import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, expect, it } from "vitest";

// Runs the real schema in a local Postgres and checks nobody can read someone else's pay.
const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";
const db = new PGlite();

async function as(role: string, id: string, sql: string) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [id]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query(sql)).rows;
  });
}

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`);
  await db.exec(readFileSync("supabase/schema.sql", "utf8"));
  await as("authenticated", A, `insert into public.records (kind, id, data) values ('shift', '1', '{"tips": 78}')`);
});

it("shows people only their own records", async () => {
  expect(await as("authenticated", A, "select * from public.records")).toHaveLength(1);
  expect(await as("authenticated", B, "select * from public.records")).toHaveLength(0);
  expect(await as("authenticated", B, "update public.records set data = '{}' returning id")).toHaveLength(0);
  expect(await as("authenticated", B, "delete from public.records returning id")).toHaveLength(0);
});
it("stops writing into another account", async () => {
  await expect(as("authenticated", B, `insert into public.records values ('${A}', 'shift', '2', '{}')`)).rejects.toThrow(/row-level security/);
});
it("blocks anyone signed out", async () => {
  await expect(as("anon", "", "select * from public.records")).rejects.toThrow(/permission denied/);
  await expect(as("anon", "", "select public.delete_my_account()")).rejects.toThrow(/permission denied/);
});
it("deletes only your own account", async () => {
  await as("authenticated", B, "select public.delete_my_account()");
  expect((await db.query("select id from auth.users")).rows).toEqual([{ id: A }]);
  await as("authenticated", A, "select public.delete_my_account()");
  expect((await db.query("select * from public.records")).rows).toHaveLength(0);
});

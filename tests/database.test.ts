import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { makeEntry } from "../lib/model";

test("Postgres enforces account isolation, optimistic concurrency, quotas and reminder deduplication", async () => {
  const db = await PGlite.create();
  const owner = crypto.randomUUID(),
    stranger = crypto.randomUUID();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create schema storage;
      create table auth.users(id uuid primary key);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
      create table storage.objects(bucket_id text,name text);
      alter table storage.objects enable row level security;
      create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth,storage to authenticated;
      grant select,insert,delete on storage.objects to authenticated;
    `);
    for (const file of [
      "202612080001_workspace.sql",
      "202612080002_reminders.sql",
      "202612080003_search.sql",
    ])
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    await db.query("insert into auth.users values ($1),($2)", [
      owner,
      stranger,
    ]);
    const setUser = async (id: string) => {
      await db.exec("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ]);
    };
    await setUser(owner);
    const goal = makeEntry("goal", "Private goal");
    const task = makeEntry("task", "Private task", {
      goalId: goal.id,
      date: "2026-12-08",
    });
    const settings = makeEntry("settings", "Owner", {
      data: { timezone: "Asia/Kolkata", reminder: true },
    });
    const save = (entry: unknown) =>
      db.query<{ rev: number }>(
        "select rev from public.save_entry($1::jsonb)",
        [JSON.stringify(entry)],
      );
    assert.equal((await save(goal)).rows[0].rev, 1);
    assert.equal((await save(task)).rows[0].rev, 1);
    assert.equal(
      (await save({ ...task, rev: 1, title: "Updated private task" })).rows[0]
        .rev,
      2,
    );
    await assert.rejects(
      save({ ...task, rev: 1, title: "Stale tab" }),
      /changed since it was loaded/,
    );
    await save(settings);
    assert.equal(
      (
        await db.query(
          "select id from public.workspace_entries where search_document @@ websearch_to_tsquery('simple','updated private task')",
        )
      ).rows.length,
      1,
    );
    await db.query("insert into storage.objects values ('attachments',$1)", [
      owner + "/private.pdf",
    ]);
    await setUser(stranger);
    assert.equal(
      (await db.query("select * from public.workspace_entries")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await assert.rejects(
      save(makeEntry("task", "Cross-account link", { goalId: goal.id })),
      /foreign key/,
    );
    await assert.rejects(
      db.query("select public.reserve_ai_request($1,1)", [owner]),
      /permission denied/,
    );
    await db.exec("set role service_role");
    const reserve = () =>
      db.query<{ reserve_ai_request: boolean }>(
        "select public.reserve_ai_request($1,1)",
        [owner],
      );
    assert.equal((await reserve()).rows[0].reserve_ai_request, true);
    assert.equal((await reserve()).rows[0].reserve_ai_request, false);
    const deliver = () =>
      db.query<{ n: number }>(
        "select public.deliver_workspace_reminders('2026-12-08T05:00:00Z') as n",
      );
    assert.equal((await deliver()).rows[0].n, 1);
    assert.equal((await deliver()).rows[0].n, 0);
    await setUser(owner);
    assert.equal(
      (
        await db.query(
          "select id from public.workspace_entries where kind='notification'",
        )
      ).rows.length,
      1,
    );
    await setUser(stranger);
    assert.equal(
      (
        await db.query(
          "select id from public.workspace_entries where kind='notification'",
        )
      ).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});

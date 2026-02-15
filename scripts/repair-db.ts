import { config } from "dotenv";
import { db } from "../lib/db";
import { sql } from "drizzle-orm";

config({ path: ".env" });

async function main() {
    console.log("Starting DB Repair...");

    try {
        // 1. Create Functions and Triggers for Accounts (from accounts.sql)
        console.log("Restoring Account Functions & Triggers...");

        await db.execute(sql`
      -- Function to handle new user setup
      CREATE OR REPLACE FUNCTION public.new_user_created_setup()
      RETURNS TRIGGER
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = ''
      AS $$
      DECLARE
        user_name text;
        picture_url text;
      BEGIN
        if new.raw_user_meta_data ->> 'name' is not null then
            user_name := new.raw_user_meta_data ->> 'name';
        end if;
        if user_name is null and new.email is not null then
            user_name := split_part(new.email, '@', 1);
        end if;
        if user_name is null then
            user_name := '';
        end if;
        if new.raw_user_meta_data ->> 'avatar_url' is not null then
            picture_url := new.raw_user_meta_data ->> 'avatar_url';
        else
            picture_url := null;
        end if;

        INSERT INTO public.accounts (id, name, picture_url, email)
        VALUES (new.id, user_name, picture_url, new.email)
        ON CONFLICT (id) DO NOTHING;
        
        RETURN new;
      END;
      $$;

      -- Trigger for new user creation
      DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
      CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE PROCEDURE public.new_user_created_setup();

      -- Function to sync email updates
      CREATE OR REPLACE FUNCTION public.handle_update_user_email()
      RETURNS TRIGGER
      LANGUAGE plpgsql
      SECURITY DEFINER
      SET search_path = ''
      AS $$
      BEGIN
        UPDATE public.accounts
        SET email = new.email
        WHERE id = new.id;
        RETURN new;
      END;
      $$;

      -- Trigger for email updates
      DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
      CREATE TRIGGER on_auth_user_updated
      AFTER UPDATE OF email ON auth.users
      FOR EACH ROW EXECUTE PROCEDURE public.handle_update_user_email();
    `);

        // 2. Backfill Accounts for existing users
        console.log("Backfilling missing accounts...");
        await db.execute(sql`
      INSERT INTO public.accounts (id, name, email, picture_url)
      SELECT 
        id, 
        COALESCE(raw_user_meta_data->>'name', split_part(email, '@', 1)), 
        email, 
        raw_user_meta_data->>'avatar_url'
      FROM auth.users
      WHERE id NOT IN (SELECT id FROM public.accounts)
      ON CONFLICT (id) DO NOTHING;
    `);

        // 3. Enable RLS (Optional but recommended)
        console.log("Enabling RLS on accounts...");
        await db.execute(sql`
      ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
      
      DROP POLICY IF EXISTS accounts_read ON public.accounts;
      CREATE POLICY accounts_read ON public.accounts FOR SELECT
      TO authenticated USING ((select auth.uid()) = id);

      DROP POLICY IF EXISTS accounts_update ON public.accounts;
      CREATE POLICY accounts_update ON public.accounts FOR UPDATE
      TO authenticated USING ((select auth.uid()) = id)
      WITH CHECK ((select auth.uid()) = id);
    `);

        console.log("✅ Repair Complete!");
        process.exit(0);

    } catch (error) {
        console.error("❌ Repair Failed:", error);
        process.exit(1);
    }
}

main();

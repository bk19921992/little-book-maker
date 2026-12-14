-- Signed-out visitors (the anon role) never need these tables: every RLS
-- policy here is for `authenticated`, and server code uses the service role.
-- Revoking the grants hides them from the public GraphQL schema
-- (Supabase advisor lint 0026) without changing what any signed-in user can do.
revoke all on table
  public.books,
  public.character_photos,
  public.entitlements,
  public.generation_usage,
  public.guest_plan_usage,
  public.image_jobs,
  public.image_job_items,
  public.print_orders
from anon;

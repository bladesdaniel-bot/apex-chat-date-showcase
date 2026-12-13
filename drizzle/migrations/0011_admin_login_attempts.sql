CREATE TABLE public.admin_login_attempts (
  email text PRIMARY KEY,
  failures integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admin_login_attempts TO service_role;
ALTER TABLE public.admin_login_attempts ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.admin_login_attempts IS 'Staff login failure counter; server-only (no client policies).';
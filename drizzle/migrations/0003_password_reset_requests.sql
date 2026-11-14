UPDATE public.password_reset_tokens SET used = true WHERE used = false;
COMMENT ON TABLE public.password_reset_tokens IS 'DEPRECATED: replaced by password_reset_requests (admin-approved, requester-bound resets)';

CREATE TABLE public.password_reset_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  username text NOT NULL,
  code text NOT NULL,
  claim_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','used','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

REVOKE ALL ON public.password_reset_requests FROM anon, authenticated;
GRANT ALL ON public.password_reset_requests TO service_role;
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX password_reset_requests_status_idx ON public.password_reset_requests (status, created_at DESC);
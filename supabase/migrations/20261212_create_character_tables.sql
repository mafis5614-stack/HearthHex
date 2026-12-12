-- ==========================================
-- HEARTH & HEX
-- Phase 1.3 - Character Database
-- ==========================================

-- 1. CHARACTER LIBRARY
CREATE TABLE public.characters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  character_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. CAMPAIGN CHARACTER STATE
CREATE TABLE public.campaign_characters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  current_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (campaign_id, character_id)
);

-- 3. LIMIT MAXIMUM 3 CHARACTERS PER ACCOUNT
CREATE OR REPLACE FUNCTION public.enforce_character_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.user_id::text, 0)
  );

  IF (
    SELECT count(*)
    FROM public.characters
    WHERE user_id = NEW.user_id
      AND id IS DISTINCT FROM NEW.id
  ) >= 3 THEN
    RAISE EXCEPTION 'Maksimal 3 karakter per akun.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER character_limit_trigger
BEFORE INSERT OR UPDATE OF user_id
ON public.characters
FOR EACH ROW
EXECUTE FUNCTION public.enforce_character_limit();

-- 4. HELPER: DM CAN READ CHARACTERS USED IN THEIR CAMPAIGNS
CREATE OR REPLACE FUNCTION public.can_dm_read_character(
  p_character_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.campaign_characters cc
    JOIN public.campaigns c
      ON c.id = cc.campaign_id
    WHERE cc.character_id = p_character_id
      AND c.owner_id = auth.uid()
  );
$$;

-- 5. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_characters ENABLE ROW LEVEL SECURITY;

-- 6. CHARACTER POLICIES

CREATE POLICY "Users can view own characters"
ON public.characters
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "DM can view campaign characters"
ON public.characters
FOR SELECT
TO authenticated
USING (public.can_dm_read_character(id));

CREATE POLICY "Users can create own characters"
ON public.characters
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own characters"
ON public.characters
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete own characters"
ON public.characters
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- 7. CAMPAIGN CHARACTER POLICIES

CREATE POLICY "Owners and DMs can view campaign characters"
ON public.campaign_characters
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.characters ch
    WHERE ch.id = character_id
      AND ch.user_id = (SELECT auth.uid())
  )
  OR public.is_campaign_owner(campaign_id)
);

CREATE POLICY "Character owners can join campaigns"
ON public.campaign_characters
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.characters ch
    WHERE ch.id = character_id
      AND ch.user_id = (SELECT auth.uid())
  )
  AND (
    public.is_campaign_owner(campaign_id)
    OR public.is_campaign_member(campaign_id)
  )
);

CREATE POLICY "Owners and DMs can update campaign state"
ON public.campaign_characters
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.characters ch
    WHERE ch.id = character_id
      AND ch.user_id = (SELECT auth.uid())
  )
  OR public.is_campaign_owner(campaign_id)
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.characters ch
    WHERE ch.id = character_id
      AND ch.user_id = (SELECT auth.uid())
  )
  OR public.is_campaign_owner(campaign_id)
);

CREATE POLICY "Owners and DMs can remove campaign characters"
ON public.campaign_characters
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.characters ch
    WHERE ch.id = character_id
      AND ch.user_id = (SELECT auth.uid())
  )
  OR public.is_campaign_owner(campaign_id)
);

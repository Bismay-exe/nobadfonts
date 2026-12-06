-- Allow public read access to favorites so /:username/favourites can display
-- any user's liked fonts while writes remain scoped to auth.uid() = user_id.
DROP POLICY IF EXISTS "Public favorites are viewable by everyone" ON public.favorites;
CREATE POLICY "Public favorites are viewable by everyone"
  ON public.favorites
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Support 'oldest' (plus 'editor-picks', 'featured', and 'alpha') in search_fonts
CREATE OR REPLACE FUNCTION public.search_fonts(
  query text DEFAULT NULL::text,
  filter_category text DEFAULT NULL::text,
  sort_by text DEFAULT 'trending'::text,
  filter_tags text[] DEFAULT NULL::text[],
  limit_val integer DEFAULT 16,
  offset_val integer DEFAULT 0
)
RETURNS SETOF public.fonts
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  RETURN QUERY
  SELECT f.*
  FROM public.fonts f
  WHERE
    (
      query IS NULL
      OR f.name ILIKE '%' || query || '%'
      OR f.designer ILIKE '%' || query || '%'
    )
    AND
    (
      filter_tags IS NULL
      OR filter_tags = '{}'
      OR f.tags && filter_tags
    )
  ORDER BY
    CASE WHEN sort_by = 'newest' THEN f.created_at END DESC,
    CASE WHEN sort_by = 'oldest' THEN f.created_at END ASC,
    CASE WHEN sort_by = 'popular' THEN f.downloads END DESC,
    CASE WHEN sort_by = 'trending' THEN f.downloads_7d END DESC,
    CASE WHEN sort_by = 'editor-picks' THEN (CASE WHEN f.is_editors_pick THEN 0 ELSE 1 END) END ASC,
    CASE WHEN sort_by = 'featured' THEN (CASE WHEN f.is_featured THEN 0 ELSE 1 END) END ASC,
    CASE WHEN sort_by IN ('alphabetical', 'alpha') THEN f.name END ASC,
    f.created_at DESC
  LIMIT limit_val
  OFFSET offset_val;
END;
$function$;

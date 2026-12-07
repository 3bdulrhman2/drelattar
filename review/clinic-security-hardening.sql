-- elattar.site — RLS/function hardening from the Dec 2026 security review.
-- Every policy on appointments, patient_comments, clinic_settings, clinic_staff and
-- clinic_booking_sync already gates on is_clinic_staff(), which requires an active
-- membership; this file only closes the leftovers found in the live catalog.
-- Run only when the owner says «طبق ع الاساسي». Safe to re-run.
BEGIN;

-- These two functions check active staff inside, but PUBLIC could call them.
REVOKE EXECUTE ON FUNCTION public.set_clinic_presence_geo(double precision, double precision, integer) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.set_clinic_presence_gps(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_clinic_presence_geo(double precision, double precision, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_clinic_presence_gps(boolean) TO authenticated;

-- Pin the search_path of the two public helpers that read settings.
ALTER FUNCTION public.clinic_public_content() SET search_path = pg_catalog, public;
ALTER FUNCTION public.clinic_review_image(text) SET search_path = pg_catalog, public;

-- Public intake now runs through /api/book-appointment and /api/patient-comment,
-- which verify the Turnstile token before calling these functions. Closing anon
-- execute is what makes that verification mandatory instead of optional.
REVOKE EXECUTE ON FUNCTION public.book_appointment(uuid, text, text, date, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.submit_patient_comment(uuid, text, text, smallint) FROM anon;
REVOKE EXECUTE ON FUNCTION public.submit_patient_comment(uuid, text, text) FROM anon;

-- The public booking page still needs get_booking_no(uuid) after an insert, so it
-- stays callable by anon on purpose: it returns a 6-digit number for a uuid the
-- caller already holds.

COMMIT;

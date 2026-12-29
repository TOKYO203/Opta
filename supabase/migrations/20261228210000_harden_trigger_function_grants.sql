-- Trigger functions are invoked by PostgreSQL triggers, not through the
-- PostgREST RPC surface. Remove their default PUBLIC execute privilege so they
-- are not advertised as callable RPC endpoints. Trigger execution itself does
-- not depend on the invoking role's EXECUTE privilege.
revoke all on function public.courier_applications_link_applicant()
  from public, anon, authenticated;
revoke all on function public.handle_auth_user_profile()
  from public, anon, authenticated;
revoke all on function public.orders_record_status_history()
  from public, anon, authenticated;
revoke all on function public.seller_profiles_fill_from_application()
  from public, anon, authenticated;
revoke all on function public.seller_profiles_link_applicant()
  from public, anon, authenticated;

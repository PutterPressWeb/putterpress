// Only account pages are protected here. Mutations must still authenticate and
// authorise their caller in the server action or database function.
export function protectedPortalRoute(pathname) {
  return ['/admin', '/dashboard'].some(prefix => pathname === prefix || pathname.startsWith(prefix + '/'));
}
export function protectedPortalNavigation(method, pathname) {
  return (method === 'GET' || method === 'HEAD') && protectedPortalRoute(pathname);
}
export function verifiedPortalUser(result) {
  const user = result?.data?.user;
  return !result?.error && Boolean(user?.id && user.email_confirmed_at);
}

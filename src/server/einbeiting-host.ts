export const EINBEITING_HOST = "einbeiting.einargudni.com";

const PAGES: Record<string, string> = {
  "/": "/einbeiting",
  "/privacy": "/einbeiting/privacy",
};

// The app's own hostname. Its pages are the static files in public/einbeiting*; everything else belongs to
// the main site.
export const einbeitingHost = (
  request: Request,
  assets: Pick<Fetcher, "fetch">,
): Promise<Response> | undefined => {
  const url = new URL(request.url);
  if (url.hostname !== EINBEITING_HOST) return undefined;
  const page = PAGES[url.pathname];
  if (page) return assets.fetch(new Request(new URL(page, url), request));
  return Promise.resolve(
    Response.redirect(`https://einargudni.com${url.pathname}${url.search}`, 302),
  );
};

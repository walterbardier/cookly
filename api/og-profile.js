const SITE_ORIGIN = "https://cookly-wb.vercel.app";
const DEFAULT_LOGO_URL = `${SITE_ORIGIN}/cookly-icon-logo.png`;
const DEFAULT_DESC = "Descubre, crea y comparte tus recetas favoritas en Cookly.";

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default async function handler(req, res) {
  const rawUsername = String(req.query.username || "")
    .replace(/^@+/, "")
    .trim()
    .toLowerCase();

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  let profile = null;

  if (rawUsername && supabaseUrl && supabaseKey) {
    try {
      const endpoint = `${supabaseUrl}/rest/v1/profiles?select=name,username,bio,avatar&username=ilike.${encodeURIComponent(
        rawUsername
      )}&limit=1`;

      const response = await fetch(endpoint, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      });

      if (response.ok) {
        const rows = await response.json();
        if (Array.isArray(rows) && rows.length > 0) {
          profile = rows[0];
        }
      }
    } catch {
      // cae a metadata por defecto si falla la consulta
    }
  }

  const handle = profile?.username || rawUsername;
  const title = profile?.name
    ? `${profile.name}${handle ? ` (@${handle})` : ""} — Cookly`
    : handle
      ? `@${handle} — Cookly`
      : "Cookly";

  const description =
    profile?.bio && String(profile.bio).trim().length > 0
      ? String(profile.bio).trim()
      : DEFAULT_DESC;

  const image =
    profile?.avatar && String(profile.avatar).trim().length > 0
      ? String(profile.avatar).trim()
      : DEFAULT_LOGO_URL;

  const canonicalUrl = handle
    ? `${SITE_ORIGIN}/${encodeURIComponent(handle)}`
    : SITE_ORIGIN;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  res.status(200).send(`<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta property="og:type" content="profile" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
  </head>
  <body>
    <script>window.location.replace(${JSON.stringify(canonicalUrl)});</script>
  </body>
</html>`);
}
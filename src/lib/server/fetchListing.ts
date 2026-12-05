import "server-only";

export interface FetchedListing {
  ok: boolean;
  text: string;
  error?: string;
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(br|p|div|li|h\d|tr|dt|dd)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#36;|&dollar;/g, "$")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/**
 * Fetch one public listing page the user pasted, on their behalf.
 * Many listing sites block automated requests; callers fall back to asking
 * the user to paste the page text.
 */
export async function fetchListing(url: string): Promise<FetchedListing> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, text: "", error: "That doesn't look like a valid URL." };
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return { ok: false, text: "", error: "Only http(s) links are supported." };
  const host = parsed.hostname;
  if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) || host.endsWith(".local"))
    return { ok: false, text: "", error: "Private network addresses aren't allowed." };

  try {
    const res = await fetch(parsed, {
      headers: {
        "User-Agent": "UnderwriteListingReader/0.1 (fetches one page a user pasted)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return { ok: false, text: "", error: `The site returned ${res.status}. It probably blocks automated readers — paste the listing text instead.` };
    const html = (await res.text()).slice(0, 2_000_000);
    const text = htmlToText(html);
    if (text.length < 300 || /captcha|access denied|are you a robot|enable javascript/i.test(text.slice(0, 2000)))
      return { ok: false, text: "", error: "The site blocked the page or needs JavaScript. Copy the listing text from your browser and paste it here." };
    return { ok: true, text: text.slice(0, 60_000) };
  } catch (e) {
    return { ok: false, text: "", error: `Couldn't load the page (${e instanceof Error ? e.message : "network error"}). Paste the listing text instead.` };
  }
}

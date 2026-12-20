/** Request a smaller Cloudinary delivery image without changing stored media. */
export function imageDeliveryUrl(source: string, width: number): string {
  try {
    const url = new URL(source);
    if (url.protocol !== "https:" || url.host !== "res.cloudinary.com" || url.search) return source;
    const separator = "/image/upload/";
    const index = url.pathname.indexOf(separator);
    if (index < 0 || !Number.isFinite(width) || width < 1) return source;
    const start = index + separator.length;
    const publicPath = url.pathname.slice(start);
    // Signed and already transformed deliveries must keep their original URL.
    if (!publicPath || publicPath.startsWith("s--") ||
      /^(?:[a-z]{1,5}_[^/]+)(?:\/|$)/.test(publicPath) || /\.svg$/i.test(publicPath)) return source;
    const size = Math.min(2560, Math.max(64, Math.round(width)));
    url.pathname = `${url.pathname.slice(0, start)}f_auto,q_auto,c_limit,w_${size}/${publicPath}`;
    return url.href;
  } catch {
    return source;
  }
}

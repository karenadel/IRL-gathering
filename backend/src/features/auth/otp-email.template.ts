type OtpEmailOptions = {
  code: string;
  expiresInMinutes: number;
  purpose: "verification" | "password-reset";
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

/** Table layout and inline styles keep the email usable without web fonts or images. */
export function renderOtpEmail({ code, expiresInMinutes, purpose }: OtpEmailOptions): string {
  const reset = purpose === "password-reset";
  const title = reset ? "A fresh start." : "Your real life starts here.";
  const label = reset ? "RESET YOUR PASSWORD" : "VERIFY YOUR EMAIL";
  const intro = reset
    ? "Use this code to reset your IRL password and get back to your community."
    : "One small step before the big plans. Enter this code in IRL to verify your email and join your community.";
  const safeCode = escapeHtml(code);
  const minutes = Number.isFinite(expiresInMinutes) ? Math.max(1, Math.floor(expiresInMinutes)) : 10;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${reset ? "Reset your IRL password" : "Verify your IRL email"}</title>
</head>
<body style="margin:0;padding:0;background-color:#f5efe9;color:#281421;-webkit-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${reset ? "Your password reset code" : "Your email verification code"} is ready. Valid for ${minutes} minutes.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5efe9">
    <tr><td align="center" style="padding:32px 16px;">
      <!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border-collapse:separate;">
        <tr><td bgcolor="#43142c" style="padding:30px 28px;border-radius:24px 24px 0 0;background-color:#43142c;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="color:#fff4de;font-family:Georgia,'Times New Roman',serif;font-size:46px;line-height:1;font-weight:bold;font-style:italic;letter-spacing:-4px;">irl<span style="color:#ffc0de;">.</span></td>
            <td align="right" style="color:#ffc0de;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.7;letter-spacing:2px;font-weight:bold;">IN REAL LIFE<br>TOGETHER</td>
          </tr></table>
        </td></tr>
        <tr><td bgcolor="#fbf7ef" style="padding:34px 28px 30px;background-color:#fbf7ef;border-left:1px solid #e9dbe2;border-right:1px solid #e9dbe2;">
          <p style="margin:0 0 14px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:2px;font-weight:bold;">${label}</p>
          <h1 style="margin:0 0 16px;color:#281421;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">${title}</h1>
          <p style="margin:0 0 26px;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.8;">${intro}</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;">
            <tr><td align="center" bgcolor="#f3dfe9" style="padding:24px 12px;border:1px solid #e8bed3;border-radius:16px;background-color:#f3dfe9;">
              <p style="margin:0 0 10px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:2px;font-weight:bold;">YOUR ${reset ? "RESET" : "VERIFICATION"} CODE</p>
              <p dir="ltr" style="margin:0;color:#43142c;font-family:'Courier New',Courier,monospace;font-size:34px;line-height:1.4;font-weight:bold;letter-spacing:6px;">${safeCode}</p>
            </td></tr>
          </table>
          <p style="margin:16px 0 26px;text-align:center;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;">Valid for <strong style="color:#7c0e44;">${minutes} ${minutes === 1 ? "minute" : "minutes"}</strong>. Keep this code to yourself.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding-top:22px;border-top:1px solid #e9dbe2;">
            <p style="margin:0;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.8;">Didn't request this? You can safely ignore this email. Never share your code with anyone.</p>
          </td></tr></table>
        </td></tr>
        <tr><td bgcolor="#43142c" style="padding:22px 28px;border-radius:0 0 24px 24px;background-color:#43142c;">
          <p style="margin:0;color:#fff4de;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.4;">In real life, <em style="color:#ffc0de;">together.</em></p>
        </td></tr>
        <tr><td align="center" style="padding:22px 12px 4px;">
          <p style="margin:0;color:#786b73;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.8;letter-spacing:1px;">IRL GATHERING &nbsp;&middot;&nbsp; FIND YOUR PEOPLE. MAKE A PLAN.</p>
          <p style="margin:6px 0 0;color:#786b73;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;">This is an automated email. Please do not reply.</p>
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}

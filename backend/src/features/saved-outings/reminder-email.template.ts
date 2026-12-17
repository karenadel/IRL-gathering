type ReminderEmailInput = {
  studentName: string;
  title: string;
  startAt: Date;
  venueName: string;
  generalArea: string | null;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export function renderReminderEmail(input: ReminderEmailInput): string {
  const date = new Intl.DateTimeFormat("en-EG", {
    timeZone: "Africa/Cairo", dateStyle: "full",
  }).format(input.startAt);
  const time = new Intl.DateTimeFormat("en-EG", {
    timeZone: "Africa/Cairo", timeStyle: "short",
  }).format(input.startAt);
  const title = escapeHtml(input.title);
  const name = escapeHtml(input.studentName);
  const venue = escapeHtml(input.venueName);
  const area = input.generalArea ? escapeHtml(input.generalArea) : null;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>Your IRL outing reminder</title>
</head>
<body style="margin:0;padding:0;background-color:#f5efe9;color:#281421;-webkit-text-size-adjust:100%;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${title} starts within the next day. Here's your plan.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5efe9">
    <tr><td align="center" style="padding:32px 16px;">
      <!--[if mso]><table role="presentation" width="560" align="center"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;border-collapse:separate;">
        <tr><td bgcolor="#43142c" style="padding:30px 28px;border-radius:24px 24px 0 0;background-color:#43142c;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="color:#fff4de;font-family:Georgia,'Times New Roman',serif;font-size:46px;line-height:1;font-weight:bold;font-style:italic;letter-spacing:-4px;">irl<span style="color:#ffc0de;">.</span></td>
            <td align="right" style="color:#ffc0de;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.7;letter-spacing:2px;font-weight:bold;">GOOD PLANS.<br>REAL CONNECTIONS.</td>
          </tr></table>
        </td></tr>
        <tr><td bgcolor="#fbf7ef" style="padding:34px 28px 30px;background-color:#fbf7ef;border-left:1px solid #e9dbe2;border-right:1px solid #e9dbe2;">
          <p style="margin:0 0 14px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:2px;font-weight:bold;">YOUR OUTING REMINDER</p>
          <h1 style="margin:0 0 16px;color:#281421;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">A little reminder.<br><em style="color:#7c0e44;">A real-life plan.</em></h1>
          <p style="margin:0 0 8px;color:#281421;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.8;">Hi ${name},</p>
          <p style="margin:0 0 26px;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.8;">An outing you saved starts within the next day. Here are the details to keep your plans close.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;">
            <tr><td bgcolor="#f3dfe9" style="padding:24px;border:1px solid #e8bed3;border-radius:16px;background-color:#f3dfe9;">
              <p style="margin:0 0 10px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:2px;font-weight:bold;">ON YOUR CALENDAR</p>
              <h2 style="margin:0 0 24px;color:#43142c;font-family:Georgia,'Times New Roman',serif;font-size:27px;line-height:1.25;font-weight:normal;overflow-wrap:anywhere;">${title}</h2>
              <p style="margin:0 0 5px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:1.5px;font-weight:bold;">WHEN</p>
              <p style="margin:0 0 6px;color:#281421;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;font-weight:bold;">${escapeHtml(date)}</p>
              <p style="margin:0 0 22px;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;">${escapeHtml(time)} &middot; Cairo time</p>
              <p style="margin:0 0 5px;color:#7c0e44;font-family:Arial,Helvetica,sans-serif;font-size:10px;line-height:1.5;letter-spacing:1.5px;font-weight:bold;">WHERE</p>
              <p style="margin:0;color:#281421;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;font-weight:bold;overflow-wrap:anywhere;">${venue}</p>
              ${area ? `<p style="margin:5px 0 0;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;overflow-wrap:anywhere;">${area}</p>` : ""}
            </td></tr>
          </table>
          <p style="margin:22px 0;color:#655a61;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.8;">Open the outing in IRL to check the latest details and your participation status. Saving an outing doesn't reserve a place.</p>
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

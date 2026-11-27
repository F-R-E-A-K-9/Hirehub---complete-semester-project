import nodemailer from "nodemailer";

/*
 * Mail sending.
 *  MAIL_MODE=gmail    -> send through Gmail OAuth2 (needs EMAIL_USER, CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN)
 *  MAIL_MODE=console  -> do not send anything, print the email to the server terminal instead.
 *                        Handy for demos and development: you can read the OTP from the terminal.
 *  If MAIL_MODE is not set, gmail is used when the credentials exist, otherwise console.
 */

const hasGmailCredentials = () =>
  Boolean(process.env.EMAIL_USER && process.env.CLIENT_ID && process.env.CLIENT_SECRET && process.env.REFRESH_TOKEN);

const mailMode = () => {
  const mode = (process.env.MAIL_MODE || "").toLowerCase();
  if (mode === "console" || mode === "gmail") return mode;
  return hasGmailCredentials() ? "gmail" : "console";
};

const createTransporter = () =>
  nodemailer.createTransport({
    service: "gmail",
    auth: {
      type: "OAuth2",
      user: process.env.EMAIL_USER,
      clientId: process.env.CLIENT_ID,
      clientSecret: process.env.CLIENT_SECRET,
      refreshToken: process.env.REFRESH_TOKEN,
    },
  });

const wrap = (heading, bodyHtml) => `
  <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; padding: 24px; border: 1px solid #ddd9d0; border-radius: 8px; color: #16202a;">
    <h2 style="color: #0f6e56; margin: 0 0 12px;">Job Hunt</h2>
    <h3 style="margin: 0 0 12px;">${heading}</h3>
    ${bodyHtml}
    <p style="color: #888; font-size: 12px; margin-top: 24px;">IIIT Manipur student portal</p>
  </div>`;

export async function sendMail({ to, subject, html, text }) {
  if (mailMode() === "console") {
    console.log(`\n[mail:console] to=${to}\n  subject: ${subject}\n  ${text || "(html body omitted)"}\n`);
    return;
  }
  await createTransporter().sendMail({
    from: `"Job Hunt" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
}

export const sendOtpEmail = (to, otp) =>
  sendMail({
    to,
    subject: "Your Job Hunt verification code",
    text: `OTP: ${otp}`,
    html: wrap(
      "Verify your email",
      `<p>Use the code below. It expires in 10 minutes.</p>
       <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; text-align: center; padding: 16px 0;">${otp}</div>`,
    ),
  });

// Notification emails must never break the main request, so they swallow their own errors.
export async function notify(to, subject, heading, message) {
  try {
    await sendMail({ to, subject, text: message, html: wrap(heading, `<p>${message}</p>`) });
  } catch (error) {
    console.warn("Notification email failed:", error.message);
  }
}

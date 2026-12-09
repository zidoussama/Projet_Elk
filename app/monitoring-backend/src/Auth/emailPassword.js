const nodemailer = require("nodemailer");

async function sendResetPasswordEmail({ user, url }) {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;

    if (!SMTP_HOST || !SMTP_FROM) {
        throw new Error("Password reset email requires SMTP_HOST and SMTP_FROM to be configured");
    }

    if ((SMTP_USER && !SMTP_PASSWORD) || (!SMTP_USER && SMTP_PASSWORD)) {
        throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together");
    }

    const port = Number(SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("SMTP_PORT must be a valid port number");
    }

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: SMTP_SECURE === "true",
        ...(SMTP_USER ? { auth: { user: SMTP_USER, pass: SMTP_PASSWORD } } : {})
    });

    await transporter.sendMail({
        from: SMTP_FROM,
        to: user.email,
        subject: "Reset your Monitoring Backend password",
        text: `Use this link to reset your password: ${url}`
    });
}

function getEmailPasswordOptions() {
    return {
        enabled: true,
        requireEmailVerification: false,
        minPasswordLength: 8,
        sendResetPassword: sendResetPasswordEmail
    };
}

module.exports = {
    getEmailPasswordOptions,
    sendResetPasswordEmail
};

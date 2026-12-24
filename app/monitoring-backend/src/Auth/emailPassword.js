const nodemailer = require("nodemailer");

function createSmtpTransporter(messagePrefix) {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD } = process.env;

    if (!SMTP_HOST || !process.env.SMTP_FROM) {
        throw new Error(`${messagePrefix} requires SMTP_HOST and SMTP_FROM to be configured`);
    }

    if ((SMTP_USER && !SMTP_PASSWORD) || (!SMTP_USER && SMTP_PASSWORD)) {
        throw new Error("SMTP_USER and SMTP_PASSWORD must be configured together");
    }

    const port = Number(SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("SMTP_PORT must be a valid port number");
    }

    const password = SMTP_PASSWORD?.replace(/\s+/g, "");

    return nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: SMTP_SECURE === "true",
        ...(SMTP_USER ? { auth: { user: SMTP_USER, pass: password } } : {})
    });
}

async function sendResetPasswordEmail({ user, url }) {
    const transporter = createSmtpTransporter("Password reset email");

    await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: user.email,
        subject: "Reset your Monitoring Backend password",
        text: `Use this link to reset your password: ${url}`
    });
}

async function sendTemporaryPasswordEmail({ user, temporaryPassword, expiresAt }) {
    if (typeof temporaryPassword !== "string" || !temporaryPassword) {
        throw new Error("A generated temporary password is required before sending account credentials");
    }
    if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
        throw new Error("A valid temporary-password expiry is required before sending account credentials");
    }

    const transporter = createSmtpTransporter("Temporary credential email");
    await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: user.email,
        subject: "Your temporary LogSight password",
        text: [
            `Hello ${user.name},`,
            "",
            "A LogSight account has been created for you.",
            `Email: ${user.email}`,
            `Temporary password: ${temporaryPassword}`,
            `Expires: ${expiresAt.toISOString()}`,
            "",
            "Sign in and change this password before using the application.",
            "If you did not expect this message, contact your LogSight administrator."
        ].join("\n")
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
    sendResetPasswordEmail,
    sendTemporaryPasswordEmail
};

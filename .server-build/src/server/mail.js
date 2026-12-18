import nodemailer from 'nodemailer';
function gmailTransport() {
    const { GMAIL_USER, GMAIL_APP_PASSWORD } = process.env;
    if (!GMAIL_USER || !GMAIL_APP_PASSWORD)
        throw new Error('Set GMAIL_USER and GMAIL_APP_PASSWORD');
    return nodemailer.createTransport({
        service: 'gmail',
        auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD.replace(/\s/g, '') },
        connectionTimeout: 10000,
        socketTimeout: 20000,
    });
}
export async function verifyMail() {
    await gmailTransport().verify();
}
export async function sendMail(to, subject, text) {
    return gmailTransport().sendMail({ from: process.env.GMAIL_USER, to, subject, text });
}

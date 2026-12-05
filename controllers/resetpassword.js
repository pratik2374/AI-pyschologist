const crypto = require("crypto");
const bcrypt = require("bcrypt");
const User   = require("../models/User");
const { sendmail } = require("../utils/mailsender");
const { appUrl }   = require("../config/env");
const { MIN_PASSWORD_LENGTH } = require("./Auth");

const RESET_TOKEN_TTL_MS = 10 * 60 * 1000;
const GENERIC_SENT_MESSAGE = "If an account with that email exists, a reset link has been sent";

// Only the hash is stored, so a database leak does not expose usable reset links.
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");


// ─── Send reset password link ──────────────────────────────────────────────────
exports.resetPasswordLink = async (req, res) => {
    try {
        const email = req.body?.email?.trim().toLowerCase();

        if (!email) {
            return res.status(400).json({ success: false, message: "Email address is required" });
        }

        const user = await User.findOne({ email }).select("_id").lean();

        // Same response whether or not the account exists
        if (!user) {
            return res.status(200).json({ success: true, message: GENERIC_SENT_MESSAGE });
        }

        const token = crypto.randomBytes(32).toString("hex");

        await User.updateOne(
            { _id: user._id },
            {
                resetPasswordToken:  hashToken(token),
                resetPasswordExpiry: new Date(Date.now() + RESET_TOKEN_TTL_MS)
            }
        );

        const resetUrl = `${appUrl()}/reset-password/${token}`;

        await sendmail(
            email,
            "Reset your Dr. Aria password",
            `<p style="font-family:sans-serif">
                You requested a password reset. Click the link below to set a new password:
                <br/><br/>
                <a href="${resetUrl}" style="color:#6366f1">${resetUrl}</a>
                <br/><br/>
                This link expires in <strong>10 minutes</strong>.
                If you did not request this, you can safely ignore this email.
            </p>`
        );

        return res.status(200).json({ success: true, message: GENERIC_SENT_MESSAGE });

    } catch (err) {
        console.error("[ResetPassword] Failed to send reset link:", err.message);
        return res.status(500).json({ success: false, message: "Error occurred while sending reset link" });
    }
};


// ─── Reset password ────────────────────────────────────────────────────────────
exports.resetPassword = async (req, res) => {
    try {
        const { token } = req.params;
        const { newPassword, confirmPassword } = req.body ?? {};

        if (typeof newPassword !== "string" || typeof confirmPassword !== "string" || !newPassword) {
            return res.status(400).json({ success: false, message: "Both password fields are required" });
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({ success: false, message: "Passwords do not match" });
        }

        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Atomic consume: a token can only ever be used once, even under concurrent requests.
        const user = await User.findOneAndUpdate(
            {
                resetPasswordToken:  hashToken(token),
                resetPasswordExpiry: { $gt: new Date() }
            },
            {
                $set:   { password: hashedPassword, passwordChangedAt: new Date() },
                $unset: { resetPasswordToken: "", resetPasswordExpiry: "" }
            }
        ).select("_id").lean();

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This reset link is invalid or has expired. Please request a new one."
            });
        }

        return res.status(200).json({ success: true, message: "Password reset successfully" });

    } catch (err) {
        console.error("[ResetPassword] Failed to reset password:", err.message);
        return res.status(500).json({ success: false, message: "Error occurred while resetting password" });
    }
};

const jwt  = require("jsonwebtoken");
const User = require("../models/User");


/**
 * Verifies a session token and that it is still current: the account exists and the
 * token was issued no earlier than the last password change (so a reset signs out
 * every other device). Returns the decoded payload, or null if the session is invalid.
 */
const verifySession = async (token) => {
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.SECRET_KEY);
    } catch {
        return null;
    }

    const user = await User.findById(decoded.userid).select("passwordChangedAt").lean();
    if (!user) return null;

    // `iat` has 1-second resolution: a token issued in the same second as the change stays valid.
    const changedAtSec = user.passwordChangedAt ? Math.floor(user.passwordChangedAt.getTime() / 1000) : 0;
    return decoded.iat >= changedAtSec ? decoded : null;
};

exports.verifySession = verifySession;


// ─── AuthN — verify the session cookie ─────────────────────────────────────────
exports.AuthN = async (req, res, next) => {
    const token = req.cookies?.token;

    if (!token) {
        return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const decoded = await verifySession(token);
    if (!decoded) {
        return res.status(401).json({ success: false, message: "Invalid or expired session. Please log in again." });
    }

    req.decoded = decoded;
    next();
};


// ─── isVisitor — allow only Visitor role ──────────────────────────────────────
exports.isVisitor = (req, res, next) => {
    if (req.decoded?.role !== "Visitor") {
        return res.status(403).json({
            success: false,
            message: "Access denied"
        });
    }
    next();
};


// ─── isAdmin — allow only Admin role ──────────────────────────────────────────
exports.isAdmin = (req, res, next) => {
    if (req.decoded?.role !== "Admin") {
        return res.status(403).json({
            success: false,
            message: "Access denied"
        });
    }
    next();
};

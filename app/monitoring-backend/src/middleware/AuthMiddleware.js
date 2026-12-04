require('dotenv').config();

const authenticate = async (req, res, next) => {
    try {
        const { auth, fromNodeHeaders } = req.app.locals;
        if (!auth || !fromNodeHeaders) {
            console.error("Authentication services are not initialized");
            return res.status(500).json({
                message: 'Authentication service unavailable'
            });
        }

        const session = await auth.api.getSession({
            headers: fromNodeHeaders(req.headers)
        });
        if (!session) {
            return res.status(401).json({
                message: 'Authentication required'
            });
        }

        req.user = session.user;
        req.authSession = session.session;

        return next();
    } catch (error) {
        console.error("Error validating authentication session:", error.message);
        return res.status(500).json({
            message: 'Unable to validate authentication session'
        });
    }
};

module.exports = authenticate;
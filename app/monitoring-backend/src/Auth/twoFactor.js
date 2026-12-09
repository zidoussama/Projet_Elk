const { twoFactor } = require("better-auth/plugins");

function createTwoFactorPlugin() {
    return twoFactor({
        issuer: "Monitoring Backend"
    });
}

module.exports = { createTwoFactorPlugin };

const { z } = require("zod");

function profileText(maxLength) {
    return {
        type: "string",
        required: false,
        validator: { input: z.string().trim().max(maxLength) }
    };
}

function getAdditionalUserFields() {
    return {
        firstName: profileText(80),
        lastName: profileText(80)
    };
}

module.exports = { getAdditionalUserFields };

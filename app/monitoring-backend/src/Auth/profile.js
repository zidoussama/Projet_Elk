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
        lastName: profileText(80),
        mustChangePassword: {
            type: "boolean",
            required: false,
            defaultValue: false,
            input: false
        },
        temporaryPasswordExpiresAt: {
            type: "date",
            required: false,
            defaultValue: null,
            input: false
        },
        passwordChangedAt: {
            type: "date",
            required: false,
            defaultValue: null,
            input: false
        },
        provisionedBy: {
            type: "string",
            required: false,
            defaultValue: null,
            input: false,
            returned: false
        },
        bootstrapEmailPending: {
            type: "boolean",
            required: false,
            defaultValue: false,
            input: false,
            returned: false
        }
    };
}

module.exports = { getAdditionalUserFields };

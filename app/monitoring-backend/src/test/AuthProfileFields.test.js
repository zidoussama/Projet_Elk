const { getAdditionalUserFields } = require("../Auth/profile");

describe("Better Auth temporary-password fields", () => {
    it("marks security state as server-managed and hides the provisioner reference", () => {
        const fields = getAdditionalUserFields();

        expect(fields.mustChangePassword).toMatchObject({
            type: "boolean",
            required: false,
            defaultValue: false,
            input: false
        });
        expect(fields.temporaryPasswordExpiresAt).toMatchObject({
            type: "date",
            required: false,
            defaultValue: null,
            input: false
        });
        expect(fields.passwordChangedAt).toMatchObject({
            type: "date",
            required: false,
            defaultValue: null,
            input: false
        });
        expect(fields.provisionedBy).toMatchObject({
            type: "string",
            required: false,
            defaultValue: null,
            input: false,
            returned: false
        });
        expect(fields.bootstrapEmailPending).toMatchObject({
            type: "boolean",
            required: false,
            defaultValue: false,
            input: false,
            returned: false
        });
    });
});

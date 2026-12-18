const {
    generateTemporaryPassword,
    getTemporaryPasswordTtlHours,
    isPasswordPolicyValid
} = require("../Auth/temporaryPassword");

describe("temporary password helpers", () => {
    it("generates a long password that satisfies the application password policy", () => {
        const firstPassword = generateTemporaryPassword();
        const secondPassword = generateTemporaryPassword();

        expect(firstPassword).toHaveLength(32);
        expect(firstPassword).not.toBe(secondPassword);
        expect(isPasswordPolicyValid(firstPassword)).toBe(true);
    });

    it("uses the documented default TTL and rejects invalid configured values", () => {
        expect(getTemporaryPasswordTtlHours(undefined)).toBe(24);
        expect(getTemporaryPasswordTtlHours("48")).toBe(48);
        expect(() => getTemporaryPasswordTtlHours("0")).toThrow(
            "TEMP_PASSWORD_TTL_HOURS must be an integer between 1 and 720"
        );
        expect(() => getTemporaryPasswordTtlHours("not-a-number")).toThrow(
            "TEMP_PASSWORD_TTL_HOURS must be an integer between 1 and 720"
        );
    });

    it("enforces the existing 12-character, letter, number, and special-character policy", () => {
        expect(isPasswordPolicyValid("LongPassword123!")).toBe(true);
        expect(isPasswordPolicyValid("short1!")).toBe(false);
        expect(isPasswordPolicyValid("lettersOnlyPassword!")).toBe(false);
        expect(isPasswordPolicyValid("LettersAndDigits123")).toBe(false);
    });
});

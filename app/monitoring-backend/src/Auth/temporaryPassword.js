const { randomInt } = require("node:crypto");

const UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{}";
const ALL_CHARACTERS = `${UPPERCASE}${LOWERCASE}${DIGITS}${SYMBOLS}`;
const DEFAULT_TTL_HOURS = 24;
const MAX_TTL_HOURS = 720;

function isPasswordPolicyValid(password) {
    return typeof password === "string" &&
        password.length >= 12 &&
        /[a-z]/i.test(password) &&
        /\d/.test(password) &&
        /[^a-z\d]/i.test(password);
}

function generateTemporaryPassword(length = 32) {
    if (!Number.isInteger(length) || length < 12) {
        throw new Error("Temporary passwords must contain at least twelve characters");
    }

    const characters = [
        UPPERCASE[randomInt(UPPERCASE.length)],
        LOWERCASE[randomInt(LOWERCASE.length)],
        DIGITS[randomInt(DIGITS.length)],
        SYMBOLS[randomInt(SYMBOLS.length)]
    ];

    while (characters.length < length) {
        characters.push(ALL_CHARACTERS[randomInt(ALL_CHARACTERS.length)]);
    }

    for (let index = characters.length - 1; index > 0; index -= 1) {
        const swapIndex = randomInt(index + 1);
        [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }

    return characters.join("");
}

function getTemporaryPasswordTtlHours(value = process.env.TEMP_PASSWORD_TTL_HOURS) {
    if (value === undefined || value === "") {
        return DEFAULT_TTL_HOURS;
    }

    const ttlHours = Number(value);
    if (!Number.isInteger(ttlHours) || ttlHours < 1 || ttlHours > MAX_TTL_HOURS) {
        throw new Error(`TEMP_PASSWORD_TTL_HOURS must be an integer between 1 and ${MAX_TTL_HOURS}`);
    }

    return ttlHours;
}

function getTemporaryPasswordExpiry(now = new Date(), ttlHours = getTemporaryPasswordTtlHours()) {
    return new Date(now.getTime() + ttlHours * 60 * 60 * 1000);
}

module.exports = {
    DEFAULT_TTL_HOURS,
    generateTemporaryPassword,
    getTemporaryPasswordExpiry,
    getTemporaryPasswordTtlHours,
    isPasswordPolicyValid
};

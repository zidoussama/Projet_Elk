const { ObjectId } = require("mongodb");

function getAuthUserIdFilter(userId) {
    if (typeof userId !== "string" || !userId) {
        throw new TypeError("A valid Better Auth user ID is required");
    }

    const alternatives = [{ id: userId }, { _id: userId }];
    if (ObjectId.isValid(userId)) {
        alternatives.push({ _id: new ObjectId(userId) });
    }

    return { $or: alternatives };
}

function normalizeAuthUser(user) {
    if (!user) {
        return null;
    }

    const id = user.id ?? user._id?.toString();
    if (typeof id !== "string" || !id) {
        throw new Error("MongoDB returned an account without a Better Auth user ID");
    }

    return { ...user, id };
}

module.exports = { getAuthUserIdFilter, normalizeAuthUser };

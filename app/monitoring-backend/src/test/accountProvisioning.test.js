const {
    bootstrapSuperAdmin,
    findUserByEmail,
    provisionAccount,
    reissueTemporaryPassword
} = require("../services/accountProvisioning");
const { isPasswordPolicyValid } = require("../Auth/temporaryPassword");
const { ObjectId } = require("mongodb");
const { getAuthUserIdFilter } = require("../services/authUserIdentity");

function createDatabase({ existingUser = null } = {}) {
    const userCollection = {
        findOne: vi.fn().mockResolvedValue(existingUser),
        updateOne: vi.fn().mockResolvedValue({ matchedCount: 1 })
    };
    const auditCollection = {
        insertOne: vi.fn().mockResolvedValue({ acknowledged: true })
    };

    return {
        collection: vi.fn((name) => {
            if (name === "user") return userCollection;
            if (name === "authAuditEvent") return auditCollection;
            throw new Error(`Unexpected collection: ${name}`);
        }),
        userCollection,
        auditCollection
    };
}

describe("account provisioning", () => {
    beforeEach(() => {
        vi.stubEnv("TEMP_PASSWORD_TTL_HOURS", "24");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("normalizes MongoDB's ObjectId into a Better Auth user ID", async () => {
        const mongoId = new ObjectId("507f1f77bcf86cd799439011");
        const database = createDatabase({
            existingUser: { _id: mongoId, email: "root@example.com", role: "superadmin" }
        });

        const user = await findUserByEmail(database, "root@example.com");

        expect(user.id).toBe(mongoId.toHexString());
    });

    it("creates an analyst account from email and role, then emails but never returns its credential", async () => {
        const database = createDatabase();
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const auth = {
            api: {
                createUser: vi.fn().mockResolvedValue({
                    user: {
                        id: "new-user",
                        email: "analyst@example.com",
                        name: "analyst",
                        role: "analyst"
                    }
                })
            }
        };

        const result = await provisionAccount({
            auth,
            database,
            headers: { cookie: "session" },
            email: "analyst@example.com",
            role: "analyst",
            actorUserId: "admin-1",
            isSuperAdmin: false,
            sendTemporaryPasswordEmail,
            now: new Date("2026-01-01T00:00:00.000Z")
        });

        const call = auth.api.createUser.mock.calls[0][0];
        expect(call.body).toMatchObject({
            email: "analyst@example.com",
            name: "analyst",
            data: {
                mustChangePassword: true,
                temporaryPasswordExpiresAt: new Date("2026-01-02T00:00:00.000Z"),
                passwordChangedAt: null,
                provisionedBy: "admin-1"
            }
        });
        expect(call.body.password).toBe(sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword);
        expect(sendTemporaryPasswordEmail).toHaveBeenCalledWith(expect.objectContaining({
            user: { email: "analyst@example.com", name: "analyst" },
            expiresAt: new Date("2026-01-02T00:00:00.000Z")
        }));
        expect(result).not.toHaveProperty("temporaryPassword");
        expect(result.user).toMatchObject({
            id: "new-user",
            mustChangePassword: true
        });
        expect(database.auditCollection.insertOne).toHaveBeenCalledTimes(3);
        for (const [event] of database.auditCollection.insertOne.mock.calls) {
            expect(JSON.stringify(event)).not.toContain(call.body.password);
        }
    });

    it("reports credential delivery failure without returning the generated password", async () => {
        const auth = {
            api: {
                createUser: vi.fn().mockResolvedValue({
                    user: {
                        id: "new-user",
                        email: "analyst@example.com",
                        name: "analyst",
                        role: "analyst"
                    }
                })
            }
        };

        await expect(provisionAccount({
            auth,
            database: createDatabase(),
            headers: {},
            email: "analyst@example.com",
            role: "analyst",
            actorUserId: "admin-1",
            isSuperAdmin: false,
            sendTemporaryPasswordEmail: vi.fn().mockRejectedValue(new Error("SMTP unavailable"))
        })).rejects.toMatchObject({
            code: "TEMPORARY_CREDENTIAL_DELIVERY_FAILED"
        });
    });

    it("does not allow a regular administrator to provision an admin account", async () => {
        const auth = { api: { createUser: vi.fn() } };

        await expect(provisionAccount({
            auth,
            database: createDatabase(),
            headers: {},
            email: "admin@example.com",
            role: "admin",
            actorUserId: "admin-1",
            isSuperAdmin: false
        })).rejects.toMatchObject({ code: "ROLE_NOT_ALLOWED" });

        expect(auth.api.createUser).not.toHaveBeenCalled();
    });

    it("does not recreate or reset an existing Super Admin account", async () => {
        const database = createDatabase({
            existingUser: { id: "existing", email: "root@example.com", role: "superadmin" }
        });
        const auth = { api: { createUser: vi.fn() } };
        const sendTemporaryPasswordEmail = vi.fn();

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail
        });

        expect(result).toMatchObject({ created: false, userId: "existing", emailSent: false });
        expect(result).not.toHaveProperty("temporaryPassword");
        expect(auth.api.createUser).not.toHaveBeenCalled();
        expect(sendTemporaryPasswordEmail).not.toHaveBeenCalled();
    });

    it("refuses to silently promote an existing analyst bootstrap account", async () => {
        const database = createDatabase({
            existingUser: { id: "existing", email: "root@example.com", role: "analyst" }
        });

        await expect(bootstrapSuperAdmin({
            auth: { api: { createUser: vi.fn() } },
            database,
            email: "root@example.com",
            name: "Root Admin"
        })).rejects.toMatchObject({ code: "BOOTSTRAP_ACCOUNT_NOT_ADMIN" });
    });

    it("promotes a configured admin to Super Admin and emails a generated password if still temporary", async () => {
        const existingUser = {
            id: "existing",
            email: "root@example.com",
            name: "Root Admin",
            role: "admin",
            mustChangePassword: true,
            bootstrapEmailPending: false
        };
        const database = createDatabase({ existingUser });
        const hash = vi.fn().mockResolvedValue("hashed-temporary-password");
        const updatePassword = vi.fn().mockResolvedValue(undefined);
        const deleteUserSessions = vi.fn().mockResolvedValue(undefined);
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const auth = {
            $context: Promise.resolve({
                password: { hash },
                internalAdapter: {
                    findCredentialAccount: vi.fn().mockResolvedValue({ userId: "existing" }),
                    updatePassword,
                    deleteUserSessions
                }
            })
        };

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail
        });

        expect(database.userCollection.updateOne).toHaveBeenCalledWith(
            { ...getAuthUserIdFilter("existing"), role: "admin" },
            { $set: { role: "superadmin", bootstrapEmailPending: true } }
        );
        expect(result).toMatchObject({ created: false, userId: "existing", emailSent: true });
        const temporaryPassword = sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword;
        expect(isPasswordPolicyValid(temporaryPassword)).toBe(true);
        expect(hash).toHaveBeenCalledWith(temporaryPassword);
        expect(sendTemporaryPasswordEmail).toHaveBeenCalledWith(expect.objectContaining({
            user: { email: "root@example.com", name: "Root Admin" },
            temporaryPassword
        }));
        expect(updatePassword).toHaveBeenCalledWith("existing", "hashed-temporary-password");
    });

    it("creates the bootstrap account with a temporary password and emails it", async () => {
        const database = createDatabase();
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const auth = {
            api: {
                createUser: vi.fn().mockResolvedValue({
                    user: {
                        id: "bootstrap-user",
                        email: "root@example.com",
                        name: "Root Admin",
                        role: "superadmin"
                    }
                })
            }
        };

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail,
            now: new Date("2026-01-01T00:00:00.000Z")
        });

        const body = auth.api.createUser.mock.calls[0][0].body;
        expect(body).toMatchObject({
            email: "root@example.com",
            name: "Root Admin",
            role: "superadmin",
            data: {
                mustChangePassword: true,
                temporaryPasswordExpiresAt: new Date("2026-01-02T00:00:00.000Z"),
                passwordChangedAt: null,
                provisionedBy: null,
                bootstrapEmailPending: true
            }
        });
        expect(body.password).toHaveLength(32);
        expect(isPasswordPolicyValid(body.password)).toBe(true);
        expect(body.password).toBe(sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword);
        expect(sendTemporaryPasswordEmail).toHaveBeenCalledWith(expect.objectContaining({
            user: { email: "root@example.com", name: "Root Admin" },
            expiresAt: new Date("2026-01-02T00:00:00.000Z")
        }));
        expect(result).toMatchObject({ created: true, userId: "bootstrap-user", emailSent: true });
        expect(result).not.toHaveProperty("temporaryPassword");
        expect(database.userCollection.updateOne).toHaveBeenCalledWith(
            { ...getAuthUserIdFilter("bootstrap-user"), bootstrapEmailPending: true },
            { $set: { bootstrapEmailPending: false } }
        );
        for (const [event] of database.auditCollection.insertOne.mock.calls) {
            expect(JSON.stringify(event)).not.toContain(body.password);
        }
    });

    it("retries email delivery for a bootstrap account marked pending and rotates its temporary password", async () => {
        const database = createDatabase({
            existingUser: {
                id: "bootstrap-user",
                email: "root@example.com",
                name: "Root Admin",
                role: "superadmin",
                mustChangePassword: true,
                bootstrapEmailPending: true
            }
        });
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const hash = vi.fn().mockResolvedValue("hashed-temporary-password");
        const updatePassword = vi.fn().mockResolvedValue(undefined);
        const deleteUserSessions = vi.fn().mockResolvedValue(undefined);
        const auth = {
            $context: Promise.resolve({
                password: { hash },
                internalAdapter: {
                    findCredentialAccount: vi.fn().mockResolvedValue({ userId: "bootstrap-user" }),
                    updatePassword,
                    deleteUserSessions
                }
            })
        };

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail,
            now: new Date("2026-01-01T00:00:00.000Z")
        });

        expect(result).toMatchObject({ created: false, userId: "bootstrap-user", emailSent: true });
        const temporaryPassword = sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword;
        expect(isPasswordPolicyValid(temporaryPassword)).toBe(true);
        expect(hash).toHaveBeenCalledWith(temporaryPassword);
        expect(updatePassword).toHaveBeenCalledWith("bootstrap-user", "hashed-temporary-password");
        expect(deleteUserSessions).toHaveBeenCalledWith("bootstrap-user");
        expect(database.userCollection.updateOne).toHaveBeenCalledWith(
            { ...getAuthUserIdFilter("bootstrap-user"), bootstrapEmailPending: true },
            expect.objectContaining({ $set: expect.objectContaining({ bootstrapEmailPending: false }) })
        );
        expect(result).not.toHaveProperty("temporaryPassword");
    });

    it("creates a credential for a pending bootstrap account that has none", async () => {
        const database = createDatabase({
            existingUser: {
                id: "bootstrap-user",
                email: "root@example.com",
                name: "Root Admin",
                role: "superadmin",
                mustChangePassword: true,
                bootstrapEmailPending: true
            }
        });
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const hash = vi.fn().mockResolvedValue("hashed-temporary-password");
        const linkAccount = vi.fn().mockResolvedValue(undefined);
        const updatePassword = vi.fn().mockResolvedValue(undefined);
        const auth = {
            $context: Promise.resolve({
                password: { hash },
                internalAdapter: {
                    findCredentialAccount: vi.fn().mockResolvedValue(null),
                    linkAccount,
                    updatePassword,
                    deleteUserSessions: vi.fn().mockResolvedValue(undefined)
                }
            })
        };

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail
        });

        const temporaryPassword = sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword;
        expect(hash).toHaveBeenCalledWith(temporaryPassword);
        expect(linkAccount).toHaveBeenCalledWith({
            providerId: "credential",
            accountId: "bootstrap-user",
            password: "hashed-temporary-password",
            userId: "bootstrap-user"
        });
        expect(updatePassword).not.toHaveBeenCalled();
        expect(result).toMatchObject({ created: false, userId: "bootstrap-user", emailSent: true });
    });

    it("leaves a newly created bootstrap credential pending when SMTP delivery fails", async () => {
        const database = createDatabase();
        const auth = {
            api: {
                createUser: vi.fn().mockResolvedValue({
                    user: {
                        id: "bootstrap-user",
                        email: "root@example.com",
                        name: "Root Admin",
                        role: "superadmin"
                    }
                })
            }
        };

        await expect(bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail: vi.fn().mockRejectedValue(new Error("SMTP unavailable"))
        })).rejects.toMatchObject({ code: "TEMPORARY_CREDENTIAL_DELIVERY_FAILED" });

        expect(auth.api.createUser.mock.calls[0][0].body.data.bootstrapEmailPending).toBe(true);
        expect(database.auditCollection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
            eventType: "temporary_password_delivery_failed",
            targetUserId: "bootstrap-user"
        }));
    });

    it("returns no credential when a concurrent bootstrap wins the unique-email race", async () => {
        const database = createDatabase();
        let lookupCount = 0;
        database.userCollection.findOne.mockImplementation(async () => {
            lookupCount += 1;
            return lookupCount === 1 ? null : { id: "winner", email: "root@example.com", role: "superadmin" };
        });
        const auth = {
            api: {
                createUser: vi.fn().mockRejectedValue(Object.assign(new Error("duplicate key"), { code: 11000 }))
            }
        };
        const sendTemporaryPasswordEmail = vi.fn();

        const result = await bootstrapSuperAdmin({
            auth,
            database,
            email: "root@example.com",
            name: "Root Admin",
            sendTemporaryPasswordEmail
        });

        expect(result).toMatchObject({ created: false, userId: "winner", emailSent: false });
        expect(result).not.toHaveProperty("temporaryPassword");
        expect(sendTemporaryPasswordEmail).not.toHaveBeenCalled();
    });

    it("reissues and emails an expired user's password while revoking their sessions", async () => {
        const target = {
            id: "target-user",
            email: "analyst@example.com",
            name: "Analyst",
            role: "analyst"
        };
        const database = createDatabase({ existingUser: target });
        const sendTemporaryPasswordEmail = vi.fn().mockResolvedValue(undefined);
        const auth = {
            api: {
                setUserPassword: vi.fn().mockResolvedValue({ status: true }),
                revokeUserSessions: vi.fn().mockResolvedValue({ success: true })
            }
        };

        const result = await reissueTemporaryPassword({
            auth,
            database,
            headers: { cookie: "superadmin-session" },
            email: target.email,
            actorUserId: "superadmin-1",
            sendTemporaryPasswordEmail,
            now: new Date("2026-01-01T00:00:00.000Z")
        });

        const password = sendTemporaryPasswordEmail.mock.calls[0][0].temporaryPassword;
        expect(database.userCollection.updateOne).toHaveBeenCalledWith(
            getAuthUserIdFilter(target.id),
            {
                $set: {
                    mustChangePassword: true,
                    temporaryPasswordExpiresAt: new Date("2026-01-02T00:00:00.000Z"),
                    passwordChangedAt: null
                }
            }
        );
        expect(auth.api.setUserPassword).toHaveBeenCalledWith({
            headers: { cookie: "superadmin-session" },
            body: { userId: target.id, newPassword: password }
        });
        expect(auth.api.revokeUserSessions).toHaveBeenCalledWith({
            headers: { cookie: "superadmin-session" },
            body: { userId: target.id }
        });
        expect(sendTemporaryPasswordEmail).toHaveBeenCalledWith(expect.objectContaining({
            user: { email: target.email, name: target.name },
            expiresAt: new Date("2026-01-02T00:00:00.000Z")
        }));
        expect(database.auditCollection.insertOne).toHaveBeenCalledWith(expect.objectContaining({
            eventType: "temporary_password_emailed",
            actorUserId: "superadmin-1",
            targetUserId: target.id
        }));
        expect(result).not.toHaveProperty("temporaryPassword");
        expect(JSON.stringify(database.auditCollection.insertOne.mock.calls)).not.toContain(password);
    });
});
